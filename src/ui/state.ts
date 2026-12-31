/** The learner's record in the browser: saved on every change, mirrored to this computer or to their account when the server allows it. */
import type { Learner, Observation, Prefs, ReturnTurn, SavedPhrase, TurnLog } from '../core/types.ts';
import { closingTurn } from '../core/guide.ts';
import { EXCHANGES } from '../course/en-ko/exchanges.ts';
import { fresh, isBlank, merge, newer, parseLearner, storageKey } from '../core/store.ts';
import { conversationLevel } from '../course/en-ko/assistant.ts';
import { introduce, record } from '../core/evidence.ts';
import { judgePace, keepPace } from '../core/pace.ts';
import { COURSE, sceneById } from '../course/en-ko/index.ts';
import { Source, useSource } from './watch.ts';

/** Signed in, each person has their own copy in this browser. Not signed in, there is one more that belongs to nobody. */
const BASE = storageKey(COURSE.id), WHO = 'yourself-in:who', ASKED = 'yourself-in:asked';
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch { return false; } };
/** Whose copy is open. Remembered, so a lost connection or an expired sign-in never hides their progress. */
let me = get(WHO) ?? '';
const keyOf = (id: string) => (id ? `${BASE}:${id}` : BASE);
function read(id = me): Learner | null {
  const raw = get(keyOf(id)), r = raw ? parseLearner(raw, COURSE.id) : null;
  return r?.ok ? r.learner : null;
}
let state: Learner = read() ?? fresh(COURSE.id);
const source = new Source(), tell = source.tell;

export interface Status {
  llm: string | null; tts: boolean; stt: boolean; disk: boolean; needsCode: boolean; month: { usd: number; limit: number } | null;
  /** Whether this address has accounts at all, and who is signed in. */
  signIn: boolean; user: { id: string; email: string } | null;
}
let status: Status = { llm: null, tts: false, stt: false, disk: false, needsCode: false, month: null, signIn: false, user: null };
export const live = () => status;

/** What the account last had, and whether this browser has anything newer. */
type Mark = { rev: string; dirty: boolean };
const mark = (): Mark => { try { return JSON.parse(get(`${keyOf(me)}:sync`)!) ?? { rev: '', dirty: true }; } catch { return { rev: '', dirty: true }; } };
const setMark = (m: Mark) => put(`${keyOf(me)}:sync`, JSON.stringify(m));
const synced = () => !!me && status.user?.id === me;

let timer: ReturnType<typeof setTimeout> | undefined, waitingSince = 0, sending: Promise<void> | undefined, pulledAt = 0;
export let syncTrouble = false;
const troubled = (x: boolean) => { if (x !== syncTrouble) { syncTrouble = x; tell(); } };
/** Browsers cap what may still be sent as a page closes. Anything larger waits, marked, for the next visit. */
const SMALL = 60_000;
/** The account is written every few seconds at most; the copy on this computer almost at once. */
function mirror(now = false) {
  if (!status.disk && !synced()) return;
  clearTimeout(timer); waitingSince ||= Date.now();
  const send = () => { timer = undefined; waitingSince = 0; if (status.disk) toDisk(now); else void push(now); };
  if (now) send(); else timer = setTimeout(send, status.disk ? 800 : Math.max(0, Math.min(8000, waitingSince + 30_000 - Date.now())));
}
function toDisk(last: boolean) { fetch('api/learner', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(state), keepalive: last }).catch(() => {}); }

const account = (id: string, init: RequestInit = {}, rev?: string) =>
  fetch('api/learner', { ...init, headers: { 'x-user': id, ...(init.body ? { 'content-type': 'application/json', 'x-rev': rev ?? '' } : {}) }, signal: AbortSignal.timeout(15_000) });
/** One write at a time. If another device wrote first, combine the two and try again. */
async function push(last = false): Promise<void> {
  if (sending) { await sending; if (!mark().dirty) return; }
  if (!synced() || !mark().dirty) return;
  sending = (async () => {
    const id = me;
    for (let i = 0; i < 4 && synced() && me === id; i++) {
      const sent = state, text = JSON.stringify(sent);
      const r = await account(id, { method: 'PUT', body: text, keepalive: last && new Blob([text]).size < SMALL }, mark().rev).catch(() => null);
      if (me !== id) return;
      if (r?.status === 412) {
        const theirs = await r.json() as { learner: unknown; rev: string }, p = theirs.learner ? parseLearner(theirs.learner, COURSE.id) : null;
        if (p?.ok) hold(merge(state, p.learner));
        setMark({ rev: theirs.rev, dirty: true }); continue;
      }
      if (r?.ok) { setMark({ rev: (await r.json() as { rev: string }).rev, dirty: state !== sent }); troubled(false); if (state !== sent) mirror(); return; }
      if (r && (r.status === 401 || r.status === 409)) return void recheck(id);
      break;
    }
    troubled(true);
  })().catch(() => troubled(true)).finally(() => { sending = undefined; });
  return sending;
}
/** The account said no: someone signed out, or in, elsewhere. */
async function recheck(was: string) { await loadStatus(); if (synced() && me !== was) await pull(); }
/** Catch up with the account. Anything here that never reached it is kept. */
async function pull(): Promise<void> {
  const id = me; pulledAt = Date.now();
  const r = await account(id).catch(() => null);
  if (me !== id) return;
  if (r?.status === 401 || r?.status === 409) return void recheck(id);
  if (!r?.ok) return troubled(true);
  const x = await r.json() as { learner: unknown; rev: string }, p = x.learner ? parseLearner(x.learner, COURSE.id) : null, m = mark();
  const newHere = m.dirty && !(isBlank(state) && !state.epoch);
  if (p?.ok && x.rev !== m.rev) hold(newHere ? merge(state, p.learner) : p.learner);
  if (p?.ok || !x.learner) setMark({ rev: x.rev, dirty: newHere });
  troubled(false);
  if (newHere) await push();
}

export let storageTrouble = false;
/** Keep in this browser and show it, without calling it a change. */
function hold(l: Learner) { state = l; storageTrouble = !put(keyOf(me), JSON.stringify(state)); tell(); }
function save() {
  storageTrouble = !put(keyOf(me), JSON.stringify(state));
  if (me) { const m = mark(); if (!m.dirty) setMark({ ...m, dirty: true }); }
  mirror();
}

export const learner = () => state;
export function change(f: (l: Learner) => Learner) { state = { ...f(state), updated: Date.now() }; save(); tell(); }
/** Erasing or restoring starts a new epoch, so no other device can bring the old record back. */
export function replaceLearner(l: Learner) { const now = Date.now(); state = { ...l, updated: now, epoch: now }; save(); mirror(true); tell(); }
export function useLearner(): Learner { useSource(source); return state; }
export function useStatus(): Status { useLearner(); return status; }

const CODE = 'yourself-in:access';
export const accessCode = () => get(CODE) ?? '';
export async function setAccessCode(code: string) { put(CODE, code); await loadStatus(); }
export async function loadStatus() {
  try {
    const r = await fetch('api/status', { headers: accessCode() ? { 'x-access-code': accessCode() } : {}, signal: AbortSignal.timeout(6000) });
    if (r.ok && r.headers.get('content-type')?.includes('json')) {
      status = { ...status, ...await r.json() };
      // Someone else signed in: open their copy, and leave the last person's alone.
      if (status.user && status.user.id !== me) { me = status.user.id; put(WHO, me); clearTimeout(timer); timer = undefined; waitingSince = 0; state = read() ?? fresh(COURSE.id); }
      tell();
    }
  } catch { /* static hosting or offline: everything authored still works */ }
}
/** They were signed in here and aren't now. Their copy stays open; it just isn't being sent anywhere. */
export const lapsed = () => status.signIn && !!me && !status.user;

/** What this browser learned before anyone signed in. Offered, never assumed: it may be someone else's. */
export function unclaimed(): Learner | null { const l = synced() && get(ASKED) !== me ? read('') : null; return l && !isBlank(l) ? l : null; }
export function claim(yes: boolean) {
  const l = unclaimed();
  if (yes && l) { const all = merge(state, { ...l, epoch: state.epoch }); put(BASE, null); change(() => all); } else { put(ASKED, me); tell(); }
}
/** Leaves nothing of theirs in this browser, unless some of it hasn't reached their account yet. */
export async function signOut() {
  await push();
  const r = await fetch('api/auth/signout', { method: 'POST' }).catch(() => null);
  if (!r?.ok) return false;
  if (!mark().dirty) { put(`${keyOf(me)}:sync`, null); put(keyOf(me), null); }
  put(WHO, null); location.replace(location.pathname);
  return true;
}

/** Before first paint: if this browser is empty, look for a copy on this computer or in their account. */
export async function boot() {
  const arriving = new URLSearchParams(location.search).has('in');
  if (arriving) history.replaceState(null, '', location.pathname + location.hash);
  const ready = loadStatus().then(async () => {
    if (synced()) return pull();
    if (!status.disk) return;
    const r = await fetch('api/learner', { signal: AbortSignal.timeout(1500) }).then((x) => x.json()).catch(() => null);
    const p = r?.learner ? parseLearner(r.learner, COURSE.id) : null;
    const best = newer(state, p?.ok ? p.learner : null)!;
    if (best !== state) hold(best); else if (!isBlank(state)) mirror();
  });
  if (arriving || isBlank(state)) await Promise.race([ready, new Promise((r) => setTimeout(r, arriving ? 8000 : 1200))]);
}
addEventListener('storage', (e) => {
  if (e.key === WHO) return location.reload();
  if (e.key === keyOf(me)) { const l = read(); if (l && l.updated > state.updated) { state = l; tell(); } }
});
addEventListener('pagehide', () => { if (timer) mirror(true); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { if (timer) mirror(true); } else if (synced() && Date.now() - pulledAt > 60_000) void pull();
});
addEventListener('online', () => { if (synced()) void pull(); });

export const setPrefs = (p: Partial<Prefs>) => change((l) => ({ ...l, prefs: { ...l.prefs, ...p } }));
export const encounter = (item?: string, cue?: string) => { if (item) change((l) => introduce(l, item, Date.now(), cue)); };

/** Record something that was shown. `kind` groups tasks whose pace can fairly be compared. */
export function noteDown(o: Observation, kind?: string, ms: number | null = null) {
  change((l) => {
    const timed = l.prefs.timing && kind;
    const pace = timed ? judgePace(l.pace[kind], ms) : undefined;
    const next = record(l, pace ? { ...o, pace } : o);
    return timed && o.ok && o.help === 'none' ? { ...next, pace: { ...next.pace, [kind]: keepPace(l.pace[kind], ms) } } : next;
  });
}
export const setDraft = (key: string, text: string) => change((l) => { const drafts = { ...l.drafts }; if (text) drafts[key] = text; else delete drafts[key]; return { ...l, drafts }; });

export function openScene(id: string, opening?: ReturnTurn) {
  change(l => {
    const saved = l.scenes[id], touched = Date.now();
    const closed = saved && saved.at >= (sceneById(id)?.steps.length ?? Infinity) && !saved.turn;
    return { ...l, current: closed ? l.current : id, scenes: { ...l.scenes,
      [id]: saved ? { ...saved, touched } : { at: 0, log: [], touched, turn: opening } } };
  });
}
export function rememberLesson(id: string, stage: { followup: string } | { sample: { ko: string; en: string } } | { support: { cue: string; kind: 'hint' | 'prompt' | 'example' } }) {
  change((l) => ({ ...l, scenes: { ...l.scenes, [id]: { ...l.scenes[id], ...stage, touched: Date.now() } } }));
}
export function moveScene(id: string, at: number, log?: TurnLog, finished = false) {
  change((l) => {
    const p = l.scenes[id] ?? { at: 0, log: [], touched: 0 };
    const touched = Date.now(), scene = sceneById(id);
    const place = { ...p, at, followup: undefined, support: undefined, touched, log: log ? [...p.log.filter((x) => x.step !== log.step), log] : p.log };
    const scenes = { ...l.scenes, [id]: place };
    if (finished && scene) {
      place.turn = closingTurn({ ...l, scenes }, scene, EXCHANGES, touched);
      if (!place.turn) place.finished = touched;
    }
    return { ...l, current: finished && !place.turn ? undefined : id, scenes };
  });
}
export function finishTurn(id: string, cue: string, log?: Omit<TurnLog,'step'>) {
  change(l => {
    const p = l.scenes[id];
    if (p?.turn?.cue !== cue) return l;
    const touched = Date.now(), closed = p.turn.when === 'closing';
    return { ...l, current: closed ? undefined : id, scenes: { ...l.scenes, [id]: {
      ...p, turn: undefined, support: undefined, revisited: { cue, at: touched, closing:closed ? log : undefined }, touched, ...(closed ? { finished: touched } : {}),
    } } };
  });
}
export const restartScene = (id: string) => change((l) => ({ ...l, current: id, scenes: { ...l.scenes, [id]: { at: 0, log: [], touched: Date.now(), finished: l.scenes[id]?.finished } } }));

export function keepPhrase(p: Omit<SavedPhrase, 'id' | 'at'>): SavedPhrase {
  const old = state.phrases.find((x) => x.ko === p.ko);
  if (old) return old;
  const made = { ...p, id: Math.random().toString(36).slice(2, 9), at: Date.now() };
  change((l) => ({ ...l, phrases: [made, ...l.phrases] }));
  return made;
}
export const dropPhrase = (id: string) => change(l => {
  const key = `mine:${id}`, evidence = { ...l.evidence }, drafts = { ...l.drafts };
  const introductions = {...l.introductions};
  delete evidence[key]; delete drafts[key]; delete introductions[key];
  return { ...l, evidence, drafts, introductions, review: l.review?.item === key ? undefined : l.review,
    rounds: l.rounds?.map(r => ({ ...r, recent:r.recent.filter(x => x.item !== key) })),
    phrases: l.phrases.filter(p => p.id !== id), gone: { ...l.gone, [id]: Date.now() } };
});

/** Remember only what the app suggested outside, never whether the learner followed up. */
export const noteSuggested = (kind: 'media' | 'outside', id: string) => change((l) => ({ ...l, suggested: { kind, id, at: Date.now() } }));
export const dismissSuggested = () => change((l) => (l.suggested ? { ...l, suggested: { ...l.suggested, dismissed: true } } : l));

/** One line about the learner for a model: what they can do, never what they said or who they are. */
export const levelLine = (l: Learner = state) => conversationLevel(l);
