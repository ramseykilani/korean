/** The learner's record in the browser: saved on every change, mirrored to this computer when the server allows it. */
import type { Learner, Observation, Prefs, SavedPhrase, TurnLog } from '../core/types.ts';
import { fresh, isBlank, newer, parseLearner, storageKey } from '../core/store.ts';
import { record } from '../core/evidence.ts';
import { judgePace, keepPace } from '../core/pace.ts';
import { COURSE } from '../course/en-ko/index.ts';
import { Source, useSource } from './watch.ts';

const KEY = storageKey(COURSE.id);
function read(): Learner | null {
  try { const raw = localStorage.getItem(KEY); if (!raw) return null; const r = parseLearner(raw, COURSE.id); return r.ok ? r.learner : null; } catch { return null; }
}
let state: Learner = read() ?? fresh(COURSE.id);
const source = new Source(), tell = source.tell;

export interface Status { llm: string | null; tts: boolean; stt: boolean; disk: boolean; needsCode: boolean; month: { usd: number; limit: number } | null }
let status: Status = { llm: null, tts: false, stt: false, disk: false, needsCode: false, month: null };
export const live = () => status;

let timer: ReturnType<typeof setTimeout> | undefined;
function toDisk(now = false) {
  if (!status.disk) return;
  clearTimeout(timer);
  const send = () => { timer = undefined; fetch('/api/learner', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(state), keepalive: now }).catch(() => {}); };
  if (now) send(); else timer = setTimeout(send, 800);
}
export let storageTrouble = false;
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); storageTrouble = false; } catch { storageTrouble = true; }
  toDisk();
}

export const learner = () => state;
export function change(f: (l: Learner) => Learner) { state = { ...f(state), updated: Date.now() }; save(); tell(); }
export function replaceLearner(l: Learner) { state = l; save(); tell(); }
export function useLearner(): Learner { useSource(source); return state; }
export function useStatus(): Status { useLearner(); return status; }

const CODE = 'yourself-in:access';
export const accessCode = () => { try { return localStorage.getItem(CODE) ?? ''; } catch { return ''; } };
export async function setAccessCode(code: string) { try { localStorage.setItem(CODE, code); } catch { /* private window */ } await loadStatus(); }
export async function loadStatus() {
  try {
    const r = await fetch('/api/status', { headers: accessCode() ? { 'x-access-code': accessCode() } : {}, signal: AbortSignal.timeout(1500) });
    if (r.ok && r.headers.get('content-type')?.includes('json')) { status = await r.json(); tell(); }
  } catch { /* static hosting or offline: everything authored still works */ }
}
/** Before first paint: if this browser is empty, look for the copy on this computer. */
export async function boot() {
  const ready = loadStatus().then(async () => {
    if (!status.disk) return;
    const r = await fetch('/api/learner', { signal: AbortSignal.timeout(1500) }).then((x) => x.json()).catch(() => null);
    const p = r?.learner ? parseLearner(r.learner, COURSE.id) : null;
    const best = newer(state, p?.ok ? p.learner : null)!;
    if (best !== state) { state = best; try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* full */ } tell(); } else if (!isBlank(state)) toDisk();
  });
  if (isBlank(state)) await Promise.race([ready, new Promise((r) => setTimeout(r, 1200))]);
}
addEventListener('storage', (e) => { if (e.key === KEY) { const l = read(); if (l && l.updated > state.updated) { state = l; tell(); } } });
addEventListener('pagehide', () => { if (timer) toDisk(true); });

export const setPrefs = (p: Partial<Prefs>) => change((l) => ({ ...l, prefs: { ...l.prefs, ...p } }));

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

export function openScene(id: string) { change((l) => ({ ...l, current: id, scenes: { ...l.scenes, [id]: l.scenes[id] ? { ...l.scenes[id], touched: Date.now() } : { at: 0, log: [], touched: Date.now() } } })); }
export function moveScene(id: string, at: number, log?: TurnLog, finished = false) {
  change((l) => {
    const p = l.scenes[id] ?? { at: 0, log: [], touched: 0 };
    return { ...l, current: finished ? undefined : id, scenes: { ...l.scenes, [id]: { ...p, at, touched: Date.now(), log: log ? [...p.log.filter((x) => x.step !== log.step), log] : p.log, ...(finished ? { finished: Date.now() } : {}) } } };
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
export const dropPhrase = (id: string) => change((l) => { const evidence = { ...l.evidence }; delete evidence[`mine:${id}`]; return { ...l, evidence, phrases: l.phrases.filter((p) => p.id !== id) }; });

/** Remember only what the app suggested outside, never whether the learner followed up. */
export const noteSuggested = (kind: 'media' | 'outside', id: string) => change((l) => ({ ...l, suggested: { kind, id, at: Date.now() } }));
export const dismissSuggested = () => change((l) => (l.suggested ? { ...l, suggested: { ...l.suggested, dismissed: true } } : l));

/** One line about the learner for a model: what they can do, never what they said or who they are. */
export function levelLine(l: Learner = state): string {
  const done = Object.values(l.scenes).filter((s) => s.finished).length;
  const base = done === 0 ? 'complete beginner, a few set phrases' : done < 5 ? 'beginner: greetings, ordering, simple present sentences' : done < 11 ? 'upper beginner: likes, plans, -고 싶어요, -(으)ㄹ까요' : 'lower intermediate: past tense, reasons with -아서, opinions with -것 같아요';
  return `${base}. ${l.prefs.reads === 'no' ? 'Cannot read Hangul yet.' : 'Reads Hangul.'}`;
}
