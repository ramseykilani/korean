/** One readable record of one learner on one course. Lives in the browser, with an optional copy on this computer or in their account. */
import type { Evidence, Learner, Prefs, RehearsalPlace, Skill } from './types.ts';

export const DEFAULT_PREFS: Prefs = { reads: 'no', roman: true, sounds: false, typing: 'app', speak: 'recognize', timing: true, theme: 'auto', outside: true, voice: 'high', earsFirst: false };

export function fresh(course: string, now = Date.now()): Learner {
  return { schema: 1, course, created: now, updated: now, evidence: {}, scenes: {}, drafts: {}, phrases: [], interests: [], pace: {}, shownOutside: {}, prefs: { ...DEFAULT_PREFS } };
}

export const storageKey = (course: string) => `yourself-in:${course}:v1`;

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

function position(s:unknown):RehearsalPlace|undefined {
  if (isObj(s) && typeof s.id === 'string' && typeof s.at === 'string' && typeof s.touched === 'number'
    && typeof s.line === 'number' && Number.isInteger(s.line) && isObj(s.vars)) {
    const vars = Object.fromEntries(Object.entries(s.vars).filter(([,v]) => typeof v === 'boolean' || typeof v === 'string')) as Record<string, boolean | string>;
    return { id:s.id, at:s.at, line:s.line, vars, help:s.help===true, touched:s.touched };
  }
}
type Places = Pick<Learner, 'review' | 'rounds' | 'rehearsal' | 'pausedTalks' | 'letters'>;
function places(x: Record<string, unknown>): Places {
  const r = x.review, s = x.rehearsal, skills = ['hear', 'read', 'say', 'type'];
  const saved: Places = {};
  if (Array.isArray(x.rounds)) saved.rounds = x.rounds.slice(0,10).flatMap(round => {
    if (!isObj(round) || typeof round.touched !== 'number' || !Array.isArray(round.recent) ||
        !(round.focus === 'mix' || skills.includes(String(round.focus)))) return [];
    const f = round.from;
    if (f !== undefined && (!isObj(f) || (f.kind !== 'media' && f.kind !== 'outside') || typeof f.id !== 'string')) return [];
    const recent = round.recent.slice(0,512).flatMap(v => isObj(v) && typeof v.item === 'string' && typeof v.cue === 'string'
      && skills.includes(String(v.skill)) ? [{item:v.item, cue:v.cue, skill:v.skill as Skill}] : []);
    return [{focus:round.focus as Skill | 'mix', touched:round.touched, recent, extra:round.extra === true || undefined,
      from: f ? {kind:f.kind as 'media'|'outside',id:f.id as string} : undefined}];
  });
  const letters = x.letters;
  if (isObj(letters) && typeof letters.part === 'string' && typeof letters.at === 'number' && Number.isInteger(letters.at) && typeof letters.touched === 'number') {
    saved.letters = { part: letters.part, at: letters.at, touched: letters.touched,
      ...(typeof letters.cue === 'string' ? {cue:letters.cue} : {}) };
  }
  if (isObj(r) && typeof r.item === 'string' && typeof r.cue === 'string' && typeof r.touched === 'number'
    && skills.includes(String(r.skill)) && (r.focus === 'mix' || skills.includes(String(r.focus)))) {
    saved.review = { item: r.item, cue: r.cue, skill: r.skill as Skill, focus: r.focus as Skill | 'mix', touched: r.touched };
    if (r.support === 'example' || r.support === 'hint') saved.review.support = r.support;
    if (r.intent === 'first' || r.intent === 'transfer') saved.review.intent = r.intent;
    const f = r.from;
    if (isObj(f) && (f.kind === 'media' || f.kind === 'outside') && typeof f.id === 'string') saved.review.from = { kind: f.kind, id: f.id };
  }
  const active=position(s);
  if (active) saved.rehearsal=active;
  if (Array.isArray(x.pausedTalks)) saved.pausedTalks=x.pausedTalks.map(position).filter((p):p is RehearsalPlace=>!!p && p.id!==active?.id);
  return saved;
}

/** Accepts only a record for this course. Knowledge must never move between languages by accident. */
export function parseLearner(raw: unknown, course: string): { ok: true; learner: Learner } | { ok: false; why: string } {
  let x = raw;
  if (typeof raw === 'string') { try { x = JSON.parse(raw); } catch { return { ok: false, why: 'That file isn’t readable JSON.' }; } }
  if (!isObj(x) || x.schema !== 1 || typeof x.course !== 'string') return { ok: false, why: 'That doesn’t look like a backup from this app.' };
  if (x.course !== course) return { ok: false, why: `That backup belongs to a different course (${x.course}). This one is ${course}, so nothing was changed.` };
  const base = fresh(course);
  const obj = <T,>(v: unknown, d: T): T => (isObj(v) ? (v as T) : d);
  const learner: Learner = {
    ...base,
    ...(isObj(x.introductions) ? { introductions: Object.fromEntries(Object.entries(x.introductions).filter(([, t]) => typeof t === 'number' && Number.isFinite(t))) as Record<string, number> } : {}),
    ...(isObj(x.forms) ? { forms: Object.fromEntries(Object.entries(x.forms).filter(([, t]) => typeof t === 'number' && Number.isFinite(t))) as Record<string, number> } : {}),
    ...places(x),
    ...(typeof x.lettersEnd === 'string' ? {lettersEnd:x.lettersEnd} : {}),
    created: typeof x.created === 'number' ? x.created : base.created,
    updated: typeof x.updated === 'number' ? x.updated : base.updated,
    evidence: {}, scenes: obj(x.scenes, {}), drafts: obj(x.drafts, {}), pace: obj(x.pace, {}), shownOutside: obj(x.shownOutside, {}),
    phrases: Array.isArray(x.phrases) ? x.phrases.filter((p) => isObj(p) && typeof p.ko === 'string' && typeof p.id === 'string') : [],
    interests: Array.isArray(x.interests) ? x.interests.filter((i) => typeof i === 'string') : [],
    prefs: { ...DEFAULT_PREFS, ...obj(x.prefs, {}) },
    ...(typeof x.current === 'string' ? { current: x.current } : {}),
    ...(isObj(x.today) ? { today: x.today as unknown as Learner['today'] } : {}),
    ...(isObj(x.suggested) && (x.suggested.kind === 'media' || x.suggested.kind === 'outside') && typeof x.suggested.id === 'string' && typeof x.suggested.at === 'number'
      ? { suggested: { kind: x.suggested.kind, id: x.suggested.id, at: x.suggested.at, ...(typeof x.suggested.dismissed === 'boolean' ? { dismissed: x.suggested.dismissed } : {}) } }
      : {}),
    ...(isObj(x.assistant) ? { assistant: x.assistant as unknown as Learner['assistant'] } : {}),
    ...(typeof x.epoch === 'number' ? { epoch: x.epoch } : {}),
    ...(isObj(x.gone) ? { gone: x.gone as Record<string, number> } : {}),
  };
  for (const [item, row] of Object.entries(obj<Record<string, unknown>>(x.evidence, {}))) {
    if (!isObj(row)) continue;
    const kept: Record<string, unknown> = {};
    for (const [skill, e] of Object.entries(row)) if (['hear', 'read', 'type', 'say'].includes(skill) && isObj(e) && typeof e.hold === 'number' && typeof e.at === 'number') kept[skill] = { solo: 0, helped: 0, missed: 0, last: 'helped', ...e, cues: Array.isArray(e.cues) ? e.cues : [] };
    if (Object.keys(kept).length) learner.evidence[item] = kept as Learner['evidence'][string];
  }
  return { ok: true, learner };
}

export const isBlank = (l: Learner) => !l.review && !l.rehearsal && !l.pausedTalks?.length && !l.letters && !l.lettersEnd && !Object.keys(l.drafts).length && !Object.keys(l.evidence).length && !Object.keys(l.introductions ?? {}).length && !Object.keys(l.scenes).length && !l.phrases.length && !l.interests.length;

/** Two copies of the same record: the newer one wins, but an empty one never replaces a real one. */
export function newer(a: Learner | null, b: Learner | null): Learner | null {
  if (!a || !b) return a ?? b;
  if (isBlank(a) !== isBlank(b)) return isBlank(a) ? b : a;
  return b.updated > a.updated ? b : a;
}

/** Two devices each learned something the other hasn't seen. Keep both; where they touch the same thing, the later one wins. */
export function merge(a: Learner, b: Learner): Learner {
  const [old, now] = a.updated > b.updated ? [b, a] : [a, b], epoch = Math.max(old.epoch ?? 0, now.epoch ?? 0);
  /** Nothing from before an erase or a restore survives it, unless it's part of what was restored. */
  const counts = (l: Learner, at: number) => (l.epoch ?? 0) === epoch || at > epoch;
  const chief = (now.epoch ?? 0) !== epoch || ((old.epoch ?? 0) === epoch && isBlank(now)) ? old : now, gone = { ...old.gone, ...now.gone };
  const out: Learner = { ...chief, updated: Math.max(old.updated, now.updated), evidence: {}, scenes: {}, phrases: [], shownOutside: {} };
  delete out.introductions;
  delete out.forms;
  for (const l of [old, now]) {
    for (const [id, at] of Object.entries(l.introductions ?? {})) if (counts(l, at) && !(id.startsWith('mine:') && gone[id.slice(5)])) {
      out.introductions ??= {};
      out.introductions[id] = Math.max(at, out.introductions[id] ?? 0);
    }
    for (const [id, at] of Object.entries(l.forms ?? {})) if (counts(l, at)) {
      out.forms ??= {};
      out.forms[id] = Math.max(at, out.forms[id] ?? 0);
    }
    for (const [item, row] of Object.entries(l.evidence)) for (const [skill, e] of Object.entries(row) as [Skill, Evidence][]) {
      const kept = out.evidence[item]?.[skill];
      if (counts(l, e.at) && !(item.startsWith('mine:') && gone[item.slice(5)]) && (!kept || e.at >= kept.at)) out.evidence[item] = { ...out.evidence[item], [skill]: e };
    }
    for (const [id, s] of Object.entries(l.scenes)) if (counts(l, s.touched)) {
      const kept = out.scenes[id], later = !kept || s.touched >= kept.touched ? s : kept, finished = later.finished ?? kept?.finished ?? s.finished;
      out.scenes[id] = finished ? { ...later, finished } : later;
    }
    for (const p of l.phrases) if (counts(l, p.at) && !gone[p.id] && !out.phrases.some((x) => x.id === p.id || x.ko === p.ko)) out.phrases.push(p);
    for (const [id, at] of Object.entries(l.shownOutside)) if (counts(l, at)) out.shownOutside[id] = Math.max(at, out.shownOutside[id] ?? 0);
  }
  out.phrases.sort((x, y) => y.at - x.at);
  if (Object.keys(gone).length) out.gone = gone;
  return out;
}
