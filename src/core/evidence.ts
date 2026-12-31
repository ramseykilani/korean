/**
 * What the app believes, and how it changes its mind.
 * Evidence is kept per ability and per skill, so reading a line never counts as hearing or saying it.
 */
import type { Evidence, Item, Learner, Observation, Skill, Standing } from './types.ts';

export const DAY = 86_400_000;
export const evidenceFor = (l: Learner, item: string, skill: Skill): Evidence | undefined => l.evidence[item]?.[skill];

/** Growth in days of reach for a success. Open answers are worth more than a tap that could be luck. */
const GROW = { open: 2.7, tap: 1.9 };
const FIRST = { open: 3, tap: 1.2 };
const MIN = 0.02;
const MAX = 240;

export function observe(prev: Evidence | undefined, o: Observation, now: number): Evidence {
  const e: Evidence = prev ? { ...prev, cues: [...prev.cues] } : { hold: 0, at: now, solo: 0, helped: 0, missed: 0, last: 'missed', cues: [] };
  const gap = prev ? Math.max(0, now - prev.at) / DAY : 0;
  const kind = o.open ? 'open' : 'tap';
  const fresh = !e.cues.includes(o.cue);

  if (!o.ok) {
    e.missed++; e.last = 'missed';
    e.hold = Math.max(MIN, Math.min(e.hold * 0.35, 2));
  } else if (o.help === 'none' || o.help === 'replay') {
    e.solo++; e.last = 'solo';
    if (o.applied && o.help === 'none') e.appliedAt = now;
    if (!o.open) e.recognized = [o.cue, ...(e.recognized ?? []).filter((id) => id !== o.cue)].slice(0, 4);
    let grow = GROW[kind];
    if (o.help === 'replay') grow = 1 + (grow - 1) * 0.75;
    // Slower than this person's own usual pace: right, but not yet easy.
    if (o.pace === 'slow') grow = 1 + (grow - 1) * 0.6;
    if (!fresh) grow = 1 + (grow - 1) * 0.5;
    if (o.verdict === 'understandable' || o.verdict === 'spelling' || o.verdict === 'register') grow = 1 + (grow - 1) * 0.45;
    if (o.by === 'self') grow = 1 + (grow - 1) * 0.6;
    const first = FIRST[kind] * (grow / GROW[kind]);
    // Doing it again a minute later proves little; after a real gap it proves a lot.
    const spaced = Math.min(1, 0.25 + gap / Math.max(e.hold, 0.5));
    // Managing it after a long time away counts for the whole time away.
    e.hold = Math.min(MAX, Math.max(first, e.hold * (1 + (grow - 1) * spaced), gap > e.hold ? gap * (kind === 'open' ? 1.2 : 0.9) : 0));
  } else {
    // Right, with help. It happened, and it isn't yet something they can do alone.
    e.helped++; e.last = 'helped';
    const hold = o.help === 'answer' ? 0.1 : o.help === 'text' ? 0.35 : 0.5;
    e.hold = Math.max(hold, Math.min(e.hold * 0.8, Math.max(hold, 6)));
  }
  e.at = now;
  if (o.by) e.lastBy = o.by; else delete e.lastBy;
  e.cues = [o.cue, ...e.cues.filter((c) => c !== o.cue)].slice(0, 6);
  // New evidence can overtake "I know this", but only a miss does so.
  if (!o.ok && e.said === 'know') delete e.said;
  if (o.ok && e.said === 'more' && o.help === 'none') delete e.said;
  return e;
}

/** 1 when just shown, 0.5 when `hold` days have passed. */
export function reach(e: Evidence | undefined, now: number): number {
  if (!e) return 0;
  if (e.said === 'know') return 0.98;
  if (e.said === 'more') return 0.2;
  return 2 ** -(Math.max(0, now - e.at) / DAY / Math.max(e.hold, MIN));
}

export function standing(e: Evidence | undefined, now: number): Standing {
  if (!e) return 'new';
  if (e.said === 'know') return 'shown';
  if (e.said === 'more') return 'unsure';
  if (e.recognized && e.recognized.length < 2) return 'unsure';
  // Old evidence fades to "unsure". It never turns into "forgotten".
  const strong = e.last === 'solo' && (e.hold >= 2.9 || e.solo >= 2) && e.hold >= 2;
  return strong && now - e.at < e.hold * 3 * DAY ? 'shown' : 'unsure';
}

/** Which skills an ability can be practised in at all. */
export function skillsOf(i: Item): Skill[] {
  return [...(i.get.length ? (['hear', 'read'] as const) : []), ...(i.make.length ? (['type', 'say'] as const) : [])];
}

export const met = (l: Learner, item: string) => l.introductions?.[item] != null || (!!l.evidence[item] && Object.keys(l.evidence[item]).length > 0);

/** Exposure makes an item available to revisit, never evidence of reading or speaking. */
export const introduce = (l: Learner, item: string, at = Date.now(), cue?: string): Learner =>
  ({ ...l, updated: at, introductions: { ...l.introductions, [item]: at },
    ...(cue && !item.startsWith('mine:') ? { forms: { ...l.forms, [cue]: at } } : {}) });

export function record(l: Learner, o: Observation, now = Date.now()): Learner {
  const before = l.evidence[o.item] ?? {};
  return { ...l, updated: now, evidence: { ...l.evidence, [o.item]: { ...before, [o.skill]: observe(before[o.skill], o, now) } } };
}

export function declare(l: Learner, item: string, skills: Skill[], said: 'know' | 'more' | undefined, now = Date.now()): Learner {
  const row = { ...(l.evidence[item] ?? {}) };
  for (const s of skills) {
    const e: Evidence = row[s] ? { ...row[s]! } : { hold: 0.5, at: now, solo: 0, helped: 0, missed: 0, last: 'helped', cues: [] };
    if (said) e.said = said; else delete e.said;
    // Taking back a claim on something never tried leaves no trace.
    if (!said && e.solo + e.helped + e.missed === 0) delete row[s]; else row[s] = e;
  }
  const evidence = { ...l.evidence, [item]: row };
  if (!Object.keys(row).length) delete evidence[item];
  return { ...l, evidence, updated: now };
}
