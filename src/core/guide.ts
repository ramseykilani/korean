import { DAY, reach, standing } from './evidence.ts';
import type { Learner, Observation, ReturnTurn, Scene, Step, TurnLog } from './types.ts';

export interface Exchange {
  scene: string;
  step: number;
  situation: string;
  prompt?: Extract<Step, { kind: 'catch' | 'read' }>;
  reply: Extract<Step, { kind: 'reply' }>;
}

export const attempted = (x?: TurnLog): x is TurnLog & { ko: string; how: 'say' | 'type' } =>
  !!x?.ko && (x.how === 'say' || x.how === 'type');

function familiarPrompt(l: Learner, { prompt }: Exchange) {
  return !prompt || l.introductions?.[prompt.item] != null || !!l.evidence[prompt.item]?.[prompt.kind === 'read' ? 'read' : 'hear']?.solo;
}

/** A counterexample to "finished means learned". The learner must have
 * produced this reply. Seeing, selecting or skipping it won't trigger a test. */
export function closingTurn(l: Learner, scene: Scene, exchanges: Exchange[], now = Date.now()): ReturnTurn | undefined {
  const place = l.scenes[scene.id];
  if (!place) return;
  const candidates = exchanges.flatMap(x => {
    if (x.scene !== scene.id || x.step >= scene.steps.length - 2) return [];
    const log = place.log.find(g => g.step === x.step);
    if (!attempted(log)) return [];
    const e = l.evidence[x.reply.item]?.[log.how];
    if (!e || e.said === 'know' || e.last === 'missed' || (e.last === 'solo' && e.said !== 'more')) return [];
    if (x.reply.expect.slot && !l.prefs.name && !place.sample) return [];
    if (!familiarPrompt(l, x)) return [];
    // Do not ask for a line someone just said, even after seeing its example.
    if (place.log.some(g => {
      const step = scene.steps[g.step];
      return g.step > x.step && step?.kind === 'reply' && step.item === x.reply.item;
    })) return [];
    const familiar = x.prompt && standing(l.evidence[x.prompt.item]?.hear, now) === 'shown';
    const value = (x.prompt && !familiar ? 2 : 0) + (e.said === 'more' ? 2 : 0) - x.step / scene.steps.length;
    return [{ x, value }];
  });
  const selected = candidates.sort((a, b) => b.value - a.value)[0]?.x;
  if (selected) return { cue: selected.reply.id, when: 'closing', channel: !selected.prompt ? 'situation' : selected.prompt.kind === 'read' ? 'read' : 'hear' };
}

/**
 * A return isn't a reset. Choose at most one useful exchange before *new*
 * material. A direct link, a new topic or a saved place always takes priority.
 * No queue accumulates, even after a year. A passed turn also buys space.
 */
export function openingTurn(l: Learner, destination: Scene, exchanges: Exchange[], now = Date.now()): ReturnTurn | undefined {
  if (l.current || l.scenes[destination.id] || (l.today && now - l.today.at < DAY)) return;
  const recently = Object.values(l.scenes).some(p => now - Math.max(p.touched, p.revisited?.at ?? 0) < DAY / 4);
  if (recently) return;
  const last = Object.values(l.scenes).flatMap(p => p.revisited ?? []).sort((a, b) => b.at - a.at)[0];
  const choices = exchanges.flatMap(x => {
    const p = l.scenes[x.scene], g = p?.log.find(entry => entry.step === x.step);
    if (!p?.finished || !attempted(g) || (x.reply.expect.slot && !l.prefs.name && !p.sample)) return [];
    const e = l.evidence[x.reply.item]?.[g.how];
    if (!e || e.said === 'know' || e.last === 'missed' || reach(e, now) > .72 || (e.last === 'solo' && standing(e, now) === 'shown')) return [];
    const prompt = x.prompt;
    if (!familiarPrompt(l, x)) return [];
    // A single familiar message lets reading emerge without a placement form.
    const read = prompt && !l.evidence[prompt.item]?.read?.solo && Object.keys(l.introductions ?? {}).length >= 3;
    const channel: ReturnTurn['channel'] = !prompt ? 'situation' : read || prompt.kind === 'read' ? 'read' : 'hear';
    const score = 1 - reach(e, now) + (e.said === 'more' ? 1 : 0) + (read ? .35 : 0)
      + (prompt ? .1 : 0) - (last?.cue === x.reply.id ? .9 : 0);
    return [{ cue: x.reply.id, channel, score }];
  });
  const top = choices.sort((a, b) => b.score - a.score)[0];
  if (top) return { cue: top.cue, channel: top.channel, when: 'opening' };
}

/** A fitting response is a modest comprehension signal, never proof by itself.
 * A script, a translation, self-comparison, a retry or missing audio cannot
 * establish what the learner understood. Reuse the original cue identity. */
export function understood(x: Exchange, turn: ReturnTurn, reply: Observation | undefined, independent: boolean): Observation | undefined {
  if (!x.prompt || turn.channel === 'situation' || !independent || !reply?.ok || reply.help !== 'none' ||
    reply.by !== 'course' || reply.verdict !== 'fine' || reply.item !== x.reply.item) return;
  return { item: x.prompt.item, cue: x.prompt.id, skill: turn.channel, ok: true, help: 'none', open: false, applied:true };
}
