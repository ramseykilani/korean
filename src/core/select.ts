/**
 * Choosing something useful to do next. There is no queue and nothing is ever overdue:
 * this only runs when someone asks, and it may answer "nothing needs going over".
 */
import type { GetCue, Item, Learner, MakeCue, SavedPhrase, Scene, Skill } from './types.ts';
import { handlesScript } from './support.ts';
import { usedRecently } from './review.ts';
import { DAY, evidenceFor, met, reach, skillsOf, standing } from './evidence.ts';

export type Focus = 'mix' | Skill;
export type Task =
  | { kind: 'get'; item: Item; skill: 'hear' | 'read'; cue: GetCue; why: string }
  | { kind: 'make'; item: Item; skill: 'type' | 'say'; cue: MakeCue; why: string }
  | { kind: 'mine'; phrase: SavedPhrase; skill: 'type' | 'say'; why: string };

export interface PickOptions {
  now?: number;
  focus?: Focus;
  /** Items and cues seen in this sitting, newest first. */
  recent?: { item: string; cue: string; skill: Skill }[];
  topics?: string[];
  random?: () => number;
  /** Which productive skill to use when both would do. */
  prefer?: 'type' | 'say';
  /** Speaking isn't possible right now. */
  noVoice?: boolean;
  extra?: boolean;
}

/** An ability is open for practice once it has been met in any way. */
export const inPlay = (l: Learner, items: Item[]) => items.filter((i) => met(l, i.id));

const REACHABLE = 0.72;

export function pickTask(l: Learner, items: Item[], o: PickOptions = {}): Task | null {
  const now = o.now ?? Date.now(), rnd = o.random ?? Math.random, recent = o.recent ?? [], focus = o.focus ?? 'mix';
  const reads = handlesScript(l, now) || focus === 'read' || focus === 'type';
  const candidates: { item: Item; skill: Skill; score: number }[] = [];

  // Offer a reading opportunity once there's familiar material to read. Waiting
  // for proven literacy before ever trying a word would trap a new reader.
  const tryReading = Object.keys(l.introductions ?? {}).length >= 3;
  for (const item of inPlay(l, items)) {
    const back = recent.findIndex((r) => r.item === item.id);
    if (back >= 0) continue;
    for (const skill of skillsOf(item)) {
      if (focus !== 'mix' && skill !== focus) continue;
      const familiar = l.introductions?.[item.id] != null;
      if (skill === 'read' && !reads && !(tryReading && familiar)) continue;
      if (skill === 'type' && (!reads || (focus === 'mix' && o.prefer === 'say' && !o.noVoice))) continue;
      if (skill === 'say' && o.noVoice) continue;
      const e = evidenceFor(l, item.id, skill);
      if (e?.said === 'know') continue;
      let need: number;
      if (e) {
        const r = reach(e, now);
        need = 1 - r;
        if (!o.extra && r > REACHABLE) continue;
        if (e.last === 'missed') need += 0.25;
        if (e.last === 'helped') need += 0.15;
      } else {
        // Known through one skill, untested in another. Worth finding out, ears and mouth first.
        const known = skillsOf(item).some((s) => standing(evidenceFor(l, item.id, s), now) === 'shown');
        need = (known ? 0.62 : 0.4) + (skill === 'hear' ? 0.12 : skill === 'say' ? 0.1 : 0);
        // Reading is the least informative thing to ask of someone who already hears it.
        if (skill === 'read' && !reads && familiar) need += 0.1;
        else if (skill === 'read' && standing(evidenceFor(l, item.id, 'hear'), now) === 'shown') need -= 0.3;
        if (need < 0.35 && !o.extra) continue;
      }
      if (skill === o.prefer) need += 0.08;
      const lastSkill = recent[0]?.skill;
      if (focus === 'mix' && lastSkill === skill) need -= 0.18;
      if (o.topics?.length && item.topics?.some((t) => o.topics!.includes(t))) need += 0.12;
      candidates.push({ item, skill, score: need + rnd() * 0.12 });
    }
  }
  // Someone's own phrases come back too, as things they once wanted to say.
  const mine = l.phrases.filter((p) => p.source !== 'course' && !recent.some((r) => r.item === `mine:${p.id}`) && now - p.at > 0.02 * DAY && (o.extra || !usedRecently(l,p.id,now)));
  const canMine = (reads || focus === 'say' || (o.prefer === 'say' && !o.noVoice)) && focus !== 'hear' && focus !== 'read';
  for (const p of canMine ? mine : []) {
    const skill = focus === 'say' || (focus === 'mix' && o.prefer === 'say' && !o.noVoice) ? 'say' : 'type';
    const e = evidenceFor(l, `mine:${p.id}`, skill);
    const need = e ? 1 - reach(e, now) : 0.6;
    if (e?.said === 'know' || (need < 1 - REACHABLE && !o.extra)) continue;
    if (candidates.every((c) => c.score < need + 0.1)) return { kind: 'mine', phrase: p, skill, why: 'You wanted to be able to say this.' };
  }
  candidates.sort((a, b) => b.score - a.score);
  const top = candidates[0];
  if (!top) return null;
  const { item, skill } = top;
  const why = reason(l, item, skill, now);
  if (skill === 'hear' || skill === 'read') {
    const result = evidenceFor(l, item.id, skill);
    const simple = item.get.filter((cue) => cue.starter && (skill === 'read' || !cue.look));
    const useSimple = simple.length > 0 && (!result?.solo || result.last === 'missed');
    return { kind: 'get', item, skill, why, cue: reviewCue(useSimple ? simple : item.get, l, item.id, skill, recent, rnd) };
  }
  return { kind: 'make', item, skill, why, cue: reviewCue(item.make, l, item.id, skill, recent, rnd) };
}

/** First return to an example we actually taught. After they handle it,
 * change the setting. A hearing check never uses a sign or written message. */
function reviewCue<T extends { id: string; look?: string }>(cues: T[], l: Learner, item: string, skill: Skill, recent: {cue: string}[], rnd: () => number) {
  const pool = skill === 'hear' && cues.some(c => !c.look) ? cues.filter(c => !c.look) : cues;
  const e = evidenceFor(l, item, skill);
  const known = pool.filter(c => l.forms?.[c.id] != null);
  if (e?.last !== 'solo' && known.length) return freshCue(known, l, item, recent, rnd, skill === 'read');
  return freshCue(pool, l, item, recent, rnd, skill === 'read');
}

/** Prefer a version never seen, then the one seen longest ago. */
export function freshCue<T extends { id: string; look?: string }>(cues: T[], l: Learner, item: string, recent: { cue: string }[], rnd: () => number, reading = false): T {
  const seen = Object.values(l.evidence[item] ?? {}).flatMap((e) => e!.cues);
  const age = (c: T) => { const r = recent.findIndex((x) => x.cue === c.id); if (r >= 0) return r / 100; const i = seen.indexOf(c.id); return i < 0 ? 10 : 1 + i; };
  const pool = !reading && cues.some((c) => !c.look) ? cues.filter((c) => !c.look) : cues;
  return [...pool].map((c) => ({ c, s: age(c) + rnd() * 0.5 })).sort((a, b) => b.s - a.s)[0].c;
}

const SKILL_WORD: Record<Skill, string> = { hear: 'by ear', read: 'in writing', type: 'typing it yourself', say: 'out loud' };

export function reason(l: Learner, item: Item, skill: Skill, now: number): string {
  const e = evidenceFor(l, item.id, skill);
  if (!e) {
    if (l.introductions?.[item.id] != null) return 'Here’s a chance to use a phrase you’ve met.';
    const other = skillsOf(item).find((s) => standing(evidenceFor(l, item.id, s), now) === 'shown');
    return other ? `You’ve managed this ${SKILL_WORD[other]}. This tries it ${SKILL_WORD[skill]}.` : `You’ve met this, but not yet ${SKILL_WORD[skill]}.`;
  }
  if (e.said === 'more') return 'You asked to see more of this.';
  if (e.last === 'missed') return `Let’s take another look at this one.`;
  if (e.last === 'helped') return `You had some help with this last time.`;
  const days = (now - e.at) / DAY;
  return days >= 1.5 ? `It’s been ${days < 14 ? `${Math.round(days)} days` : days < 60 ? `${Math.round(days / 7)} weeks` : 'a while'} since this came up.` : 'A quick second look, in a new setting.';
}

/** Rough size of what practice could offer. Used to phrase an invitation, never shown as a number. */
export function practiceMood(l: Learner, items: Item[], now = Date.now()): 'none' | 'little' | 'some' {
  let n = 0;
  for (const i of inPlay(l, items)) for (const s of skillsOf(i)) {
    const e = evidenceFor(l, i.id, s);
    if (!e && l.introductions?.[i.id] != null && (s === 'hear' || s === 'say')) n++;
    if (e && !e.said && reach(e, now) < REACHABLE) n++;
    if (e?.said === 'more') n++;
  }
  return n === 0 ? 'none' : n < 4 ? 'little' : 'some';
}

/** What a scene looks like from here. Reading alone never marks an unvisited scene as known. */
export function sceneState(l: Learner, s: Scene, items: Item[], now = Date.now()): 'new' | 'open' | 'visited' | 'known' {
  const own = items.filter((i) => i.scene === s.id);
  if (own.length && own.every((i) => skillsOf(i).every((k) => evidenceFor(l, i.id, k)?.said === 'know'))) return 'known';
  const p = l.scenes[s.id];
  if (!p) {
    const shown = own.filter((i) => {
      const ear = !i.get.length || standing(evidenceFor(l, i.id, 'hear'), now) === 'shown';
      const voice = !i.make.length || standing(evidenceFor(l, i.id, 'say'), now) === 'shown';
      return ear && voice;
    }).length;
    return own.length && shown / own.length > 0.7 ? 'known' : 'new';
  }
  return p.finished ? 'visited' : 'open';
}

/** The next scene in the course that isn't already familiar. Today's mood reaches across the course; background interests break ties nearby. */
export function nextScene(l: Learner, scenes: Scene[], items: Item[], now = Date.now()): { scene: Scene; why: string } | null {
  // Carry on from the last scene finished, wherever in the course that was, then come round to what was passed over.
  const last = scenes.reduce((b, s, i) => ((l.scenes[s.id]?.finished ?? 0) > (b < 0 ? 0 : l.scenes[scenes[b].id]!.finished!) ? i : b), -1);
  const open = [...scenes.slice(last + 1), ...scenes.slice(0, last + 1)].filter((s) => ['new', 'open'].includes(sceneState(l, s, items, now)) && !(l.scenes[s.id]?.finished));
  if (!open.length) return null;
  const today = l.today && now - l.today.at < DAY ? l.today.topic : undefined;
  if (today) {
    const wanted = open.find((s) => s.topics.includes(today));
    if (wanted) return { scene: wanted, why: 'For what you’re in the mood for today.' };
  }
  const near = open.slice(0, 3);
  const liked = near.find((s) => s.topics.some((t) => l.interests.includes(t)));
  if (liked && liked !== near[0]) return { scene: liked, why: 'Close to something you said interests you.' };
  const done = scenes.some((s) => l.scenes[s.id]?.finished);
  return { scene: near[0], why: done ? 'It follows on from where you’ve been.' : 'A good place to begin.' };
}

export type OutsideReadiness = 'none' | 'typed' | 'spoken';

/** How ready a scene looks for real people: heard + spoken aloud, or heard + typed (not yet tried aloud). */
export function outsideReadiness(l: Learner, scene: Scene, items: Item[], now = Date.now()): OutsideReadiness {
  const own = items.filter((i) => i.scene === scene.id);
  if (!own.length) return 'none';
  const ear = own.filter((i) => i.get.length), mouth = own.filter((i) => i.make.length);
  const ok = (list: Item[], skills: Skill[]) => list.length > 0 && list.filter((i) => skills.some(s => {
    const e = evidenceFor(l, i.id, s);
    return e && e.solo > 0 && e.last === 'solo' && e.lastBy !== 'self' && standing(e, now) === 'shown';
  })).length >= Math.ceil(list.length * 0.5);
  if (!ok(ear, ['hear'])) return 'none';
  if (ok(mouth, ['say'])) return 'spoken';
  if (ok(mouth, ['say', 'type'])) return 'typed';
  return 'none';
}

/** Enough to try this with someone: heard it unaided and said or typed it unaided. */
export function readyOutside(l: Learner, scene: Scene, items: Item[], now = Date.now()): boolean {
  return outsideReadiness(l, scene, items, now) !== 'none';
}

/**
 * Pick an optional unfamiliar exchange related to an outside suggestion (media or real-world prompt).
 * May draw from related unvisited scenes so skills learned outside can be shown through performance alone.
 */
export function pickOutsideTask(
  l: Learner,
  relatedScenes: string[],
  relatedTopics: string[],
  items: Item[],
  o: PickOptions = {},
): Task | null {
  const now = o.now ?? Date.now(), rnd = o.random ?? Math.random, recent = o.recent ?? [], focus = o.focus ?? 'mix';
  const reads = handlesScript(l, now) || focus === 'read' || focus === 'type';
  const sceneSet = new Set(relatedScenes), topicSet = new Set(relatedTopics);
  const pool = items.filter((i) => i.scene !== 'letters' && (sceneSet.has(i.scene) || i.topics?.some((t) => topicSet.has(t))));
  const candidates: { item: Item; skill: Skill; score: number }[] = [];

  for (const item of pool) {
    const back = recent.findIndex((r) => r.item === item.id);
    if (back >= 0) continue;
    const direct = sceneSet.has(item.scene);
    const seenCues = new Set(Object.values(l.evidence[item.id] ?? {}).flatMap((e) => e!.cues));
    for (const skill of skillsOf(item)) {
      if (focus !== 'mix' && skill !== focus) continue;
      if ((skill === 'read' || skill === 'type') && !reads) continue;
      if (skill === 'type' && focus === 'mix' && o.prefer === 'say' && !o.noVoice) continue;
      if (skill === 'say' && o.noVoice) continue;
      const e = evidenceFor(l, item.id, skill);
      if (e?.said === 'know') continue;
      if (!o.extra && e && reach(e, now) > REACHABLE) continue;
      const cues = skill === 'hear' || skill === 'read' ? item.get : item.make;
      const hasFreshCue = cues.some((c) => !seenCues.has(c.id));
      let score = (direct ? 1.3 : 0.45) + (hasFreshCue ? 0.25 : 0);
      // Prefer items and skills not yet proven, ears and voice first, especially from unvisited scenes.
      if (!e) score += 0.22;
      if (!met(l, item.id)) score += 0.14;
      if (skill === 'hear') score += 0.12;
      if (skill === 'say') score += 0.1;
      if (skill === 'read') score -= 0.18;
      if (skill === o.prefer) score += 0.06;
      if (focus === 'mix' && recent[0]?.skill === skill) score -= 0.16;
      candidates.push({ item, skill, score: score + rnd() * 0.12 });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const top = candidates[0];
  if (!top) return null;
  const { item, skill } = top;
  const why = met(l, item.id) ? 'Here’s a familiar idea in a different situation.' : 'Here’s a phrase you might have come across.';
  if (skill === 'hear' || skill === 'read') return { kind: 'get', item, skill, why, cue: freshCue(item.get, l, item.id, recent, rnd, skill === 'read') };
  return { kind: 'make', item, skill, why, cue: freshCue(item.make, l, item.id, recent, rnd) };
}

