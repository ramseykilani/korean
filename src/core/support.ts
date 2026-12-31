import { DAY, reach, standing } from './evidence.ts';
import type { Evidence, Help, Learner, Observation, Skill } from './types.ts';

// An unaided response to a written message also tells us something about
// decoding Hangul. Ordinary multiple-choice taps never get this shortcut.
// Let a separate skill estimate decide when the meaning is secure.
const usedInWriting = (e: Evidence | undefined, now: number) => !!e && e.solo > 0 && e.last === 'solo'
  && e.said !== 'more' && (standing(e, now) === 'shown' || (e.appliedAt != null && now - e.appliedAt < 30 * DAY));

/** Reading support adapts to what the person could do in writing. Never infer it
 * from listening, the number of visits, or choosing one of the model replies. */
export function handlesScript(l: Learner, now = Date.now()): boolean {
  let count = 0;
  for (const row of Object.values(l.evidence)) {
    if ([row.read, row.type].some(e => usedInWriting(e,now)) && ++count >= 3) return true;
  }
  return false;
}

/** Let the learner see the pronunciation again when an item becomes difficult.
 * An unfamiliar name is a new sound even in a familiar sentence. */
export function needsPronunciation(l: Learner, item?: string, now = Date.now(), cue?:string): boolean {
  const row = item ? l.evidence[item] : undefined;
  if (row?.read?.last === 'missed' || row?.type?.last === 'missed') return true;
  if (!handlesScript(l, now)) return true;
  // A personal phrase, untracked variant or a newly encountered line has
  // no evidence of its own. Unrelated spelling successes can't supply it.
  if (!item) return true;
  return ![row?.read, row?.type].some(e => usedInWriting(e,now) && (!cue || e?.cues.includes(cue)));
}

/** A simultaneous transcript, an unfinished recording, a reveal or a guess
 * cannot tell us whether the listener understood by ear. Support can inform a
 * review without promoting it to unaided knowledge. */
export function choiceObservation(input: {
  item?: string; skill: 'hear' | 'read'; cue: string; help: Help; heard: boolean;
  correct?: boolean; guessed: boolean;
}): Observation | undefined {
  const { item, skill, cue, help, heard, correct, guessed } = input;
  if (!item || guessed || correct === undefined) return;
  if (skill === 'hear' && (!heard || help === 'text')) return;
  if (!correct && help !== 'none' && help !== 'replay') return;
  return { item, skill, cue, ok: correct, help, open: false };
}

/** The course teaches each expression in context. Unseen variants still deserve
 * an introduction. Review offers a fresh challenge once there is a foothold. */
export function teachFirst(l: Learner, item: string | undefined, skill: 'read' | 'hear', inLesson: boolean, now = Date.now()) {
  if (!item || item.startsWith('lt-')) return false;
  const evidence = l.evidence[item]?.[skill];
  if (standing(evidence, now) === 'shown') return false;
  if (evidence?.last === 'missed' || evidence?.said === 'more') return inLesson || (l.introductions?.[item] ?? 0) <= evidence.at;
  if (inLesson) return true;
  return !evidence?.solo && l.introductions?.[item] == null;
}

/** A familiar intention can be expressed with language the learner has
 * never met. Don't hide a first explanation just because the skill is strong. */
export function metCue(l: Learner, item: string | undefined, cue: string) {
  return l.forms?.[cue] != null || (!!item && Object.values(l.evidence[item] ?? {}).some(e => e?.cues.includes(cue)));
}

/** One exercise per turn. Change the context after an independent success,
 * never because someone clicked through an example or used a transcript. */
export function varyListening(l: Learner, item: string, cue: string, now = Date.now()): boolean {
  const row = l.evidence[item];
  if (row?.hear?.said || row?.hear?.last === 'missed' || row?.hear?.cues.includes(cue)) return false;
  return [row?.hear, row?.say].some((e) => e?.last === 'solo' && e.solo > 0 && reach(e, now) >= 0.5);
}

export function showReply(l: Learner, item: string | undefined, only?: Skill, repeat = false) {
  if (!item) return true;
  const row = l.evidence[item];
  const skills: Skill[] = only ? [only] : ['say', 'type'];
  const exposure = l.introductions?.[item];
  // A later turn can invite recall after an example. The example remains a click away.
  if (repeat || only) {
    if (skills.some((s) => row?.[s]?.last === 'missed' && (exposure ?? 0) <= row[s]!.at)) return true;
    if (repeat || exposure != null || skills.some((s) => !!row?.[s])) return false;
  }
  return !skills.some((s) => row?.[s] && (row[s]?.said === 'know' || (row[s]?.last === 'solo' && row[s]?.said !== 'more')));
}
