import type { Item, Learner, ReviewPlace, ReviewRound, Scene } from './types.ts';
import type { Focus, Task } from './select.ts';
import { metCue } from './support.ts';

// Going home, changing focus or reloading is still the same sitting. A
// break opens a new round. Round history never counts as learning evidence.
export const ROUND_GAP = 90 * 60 * 1000;
export function usedRecently(l:Learner, id:string, now:number) {
  const key = `mine:${id}`;
  const seen = Math.max(l.introductions?.[key] ?? -Infinity, l.evidence[key]?.say?.at ?? -Infinity, l.evidence[key]?.type?.at ?? -Infinity);
  return seen <= now && now - seen < ROUND_GAP;
}
export function reviewRound(l:Learner, from?:ReviewPlace['from'], focus?:Focus, now=Date.now()) {
  return l.rounds?.find(r => r.from?.kind === from?.kind && r.from?.id === from?.id
    && (!focus || r.focus === focus) && r.touched <= now && now - r.touched < ROUND_GAP);
}
export function rememberRound(l:Learner, round:ReviewRound):Learner {
  const others = (l.rounds ?? []).filter(r => round.touched - r.touched < ROUND_GAP &&
    (r.focus !== round.focus || r.from?.id !== round.from?.id || r.from?.kind !== round.from?.kind));
  return { ...l, review:undefined, rounds:[round,...others].slice(0,10) };
}

export function bookmark(task: Task, focus: Focus, from?: ReviewPlace['from'], touched = Date.now()): ReviewPlace {
  const item = task.kind === 'mine' ? `mine:${task.phrase.id}` : task.item.id;
  return { item, cue: task.kind === 'mine' ? item : task.cue.id, skill: task.skill, focus, from, touched };
}

/** Save only references, so changing the curriculum or deleting a saved phrase
 * can't leave a copy of the old text behind. A missing cue gets a fresh pick. */
export function resumeReview(l: Learner, items: Item[], from?: ReviewPlace['from']): Task | undefined {
  const b = l.review;
  if (!b || b.from?.kind !== from?.kind || b.from?.id !== from?.id) return;
  const { skill, cue: id } = b;
  const why = b.intent === 'first' ? 'Listen once, then try saying it.' :
    b.intent === 'transfer' ? 'The same idea in a new situation.' : 'Here’s where you left off.';
  const item = items.find(i => i.id === b.item);
  if (skill === 'hear' || skill === 'read') {
    const cue = item?.get.find(c => c.id === id);
    if (item && cue) return { kind: 'get', item, skill, cue, why };
  } else if (item) {
    const cue = item.make.find(c => c.id === id);
    if (cue) return { kind: 'make', item, skill, cue, why };
  } else {
    const phrase = l.phrases.find(p => `mine:${p.id}` === b.item);
    if (phrase) return { kind: 'mine', phrase, skill, why };
  }
}

/** "Greeting" includes both hello and goodbye. Knowing one doesn't give a
 * beginner enough information to guess the other. Match the actual line or an
 * attempt on this cue, even for learners returning with older saved places. */
export function metForm(l: Learner, task: Task, scene?: Scene): boolean {
  const { item, cue } = bookmark(task, 'mix');
  if (metCue(l, item, cue)) return true;
  if (!scene || task.kind === 'mine') return false;
  const place = l.scenes[scene.id];
  const same = (a: string, b: string) => a.replace(/[.?!\s]/g, '') === b.replace(/[.?!\s]/g, '');
  return scene.steps.some((s, at) => {
    if (s.kind === 'aside' || s.kind === 'line' || s.item !== item) return false;
    const log = place?.log.find(g => g.step === at);
    if (!log && !metCue(l, item, s.id)) return false;
    if (task.kind === 'get') return s.kind === 'reply'
      ? !!log?.ko && same(log.ko, task.cue.line.ko) : same(s.line.ko, task.cue.line.ko);
    return s.kind === 'reply' && (!!log?.ko || !!l.forms?.[s.id]) &&
      (!!(s.expect.slot && task.cue.expect.slot) || same(log?.ko || s.expect.models[0].ko, task.cue.expect.models[0].ko));
  });
}
