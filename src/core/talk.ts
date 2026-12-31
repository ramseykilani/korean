/** Runs an authored conversation. Pure: the caller supplies chance and keeps the state. */
import type { Expect, Judgement, Learner, Line, RehearsalPlace } from './types.ts';

export interface TalkBranch { lines?: number[]; item?: string; expect: Expect; go: string | ((s: Record<string, string | boolean | undefined>, chance: (p: number) => boolean) => string); set?: Record<string, string | boolean | undefined>; ack?: Line[] }
export interface TalkMoment {
  say: Line[]; ask: string; asks?: Record<number, string>; on: TalkBranch[]; back?: Line; end?: boolean;
  /** Lead with a relevant example for an already-known choice. */
  suggest?: (vars:TalkState['vars']) => Line | undefined;
}
/** A course can acknowledge details and skip questions already answered.
 * Only small flags go in vars. The learner's raw answer stays in this turn. */
export type Follow = (where:string, item:string | undefined, answer:string, next:string, vars:TalkState['vars']) =>
  { at?:string; ack?:Line; lineIndex?:number } | undefined;
export interface TalkMap { start: string; who: string; moments: Record<string, TalkMoment>; follow?:Follow }
export interface TalkKit {
  judge: (answer: string, e: Expect, o?: { spoken?: boolean }) => Judgement;
  landed: (j: Judgement) => boolean;
  repair: Record<'again' | 'slow' | 'mean' | 'english', Expect>;
  askBack: RegExp;
  puzzled: Line[];
  english: Line;
}
export type TalkState = { at: string; vars: Record<string, string | boolean | undefined>; last?: Line; misses: number };

export type TalkTurn =
  | { kind: 'moved'; state: TalkState; says: Line[]; judgement: Judgement; item?: string; end: boolean }
  | { kind: 'repeat'; state: TalkState; says: Line[]; slow: boolean; meaning: boolean; item?: string }
  | { kind: 'puzzled'; state: TalkState; says: Line[]; judgement?: Judgement; item?: string };

const one = <T,>(list: T[], rnd: () => number) => list[Math.floor(rnd() * list.length)];

export function openTalk(map: TalkMap, rnd: () => number = Math.random): { state: TalkState; line: Line } {
  const line = one(map.moments[map.start].say, rnd);
  return { state: { at: map.start, vars: {}, last: line, misses: 0 }, line };
}

/** The next line and branching choices can be reconstructed from the course.
 * Never serialize the transcript or a live discussion to resume a rehearsal. */
export function saveTalk(id: string, map: TalkMap, state: TalkState, help: boolean, touched = Date.now()): RehearsalPlace | undefined {
  const m = map.moments[state.at];
  if (!m || m.end) return;
  const line = m.say.findIndex(l => l.ko === state.last?.ko);
  if (line >= 0) return { id, at: state.at, line, vars: state.vars, help, touched };
}
export function resumeTalk(id: string, map: TalkMap, saved?: RehearsalPlace): TalkState | undefined {
  if (!saved || saved.id !== id || !Object.hasOwn(map.moments, saved.at)) return;
  const m = map.moments[saved.at], last = m.say[saved.line];
  if (last && !m.end) return { at: saved.at, vars: saved.vars, last, misses: 0 };
}

export function talkPlace(l:Learner,id:string) {
  return l.rehearsal?.id === id ? l.rehearsal : l.pausedTalks?.find(p=>p.id===id);
}

/** A conversation reached through a saved phrase is a detour. Keep a
 * single position per guided conversation so there's a way back. */
export function rememberTalk(l:Learner,id:string,place?:RehearsalPlace):Learner {
  const others = (l.pausedTalks ?? []).filter(p=>p.id!==id && p.id!==l.rehearsal?.id);
  if (l.rehearsal && l.rehearsal.id!==id) others.unshift(l.rehearsal);
  return {...l,rehearsal:place,pausedTalks:others.length ? others : undefined};
}

/** A variation can change the question itself. Use the exact same prompt
 * and valid replies for teaching, accepting a reply and resuming it later. */
export function activeMoment(map: TalkMap, state: TalkState): TalkMoment {
  const m = map.moments[state.at];
  const i = m.say.findIndex(l => l.ko === state.last?.ko);
  return { ...m, ask: m.asks?.[i] ?? m.ask, on: m.on.filter(b => !b.lines || b.lines.includes(i)) };
}

/** Don't assume every visitor already knows how to order a drink. Support
 * comes back after a miss. Having a model in view affects the whole turn. */
export function modelNeeded(l: Learner, moment: TalkMoment) {
  if (moment.end) return false;
  // Knowing how to ask a side question doesn't mean the learner can
  // answer the main prompt yet. Use the item we'd demonstrate first.
  const item=moment.on.find(b=>b.item)?.item;
  return !item || !(['say', 'type'] as const).some(s => {
    const e = l.evidence[item]?.[s];
    return e && e.said !== 'more' && (e.said === 'know' || (e.last !== 'missed' && (e.solo > 0 || e.helped > 0)));
  });
}

export function takeTurn(map: TalkMap, kit: TalkKit, state: TalkState, answer: string, o: { spoken?: boolean; rnd?: () => number } = {}): TalkTurn {
  const rnd = o.rnd ?? Math.random, here = activeMoment(map, state);
  const as = (l: Line): Line => ({ ...l, who: map.who });
  const is = (e: Expect) => kit.judge(answer, e, o).verdict === 'fine';

  // "Say that again" and its relatives work everywhere, as they do with people.
  if (is(kit.repair.slow)) return { kind: 'repeat', state, says: [state.last!], slow: true, meaning: false, item: 'slow' };
  if (is(kit.repair.mean)) return { kind: 'repeat', state, says: [state.last!], slow: true, meaning: true, item: 'mean' };
  if (/^\s*(네|예)\s*\?+\s*$/.test(answer) || is(kit.repair.again)) return { kind: 'repeat', state, says: [state.last!], slow: false, meaning: false, item: 'pardon' };
  if (is(kit.repair.english)) return { kind: 'repeat', state, says: [as(kit.english), state.last!], slow: true, meaning: false };

  const tries = here.on.map((b) => ({ b, j: kit.judge(answer, b.expect, o) }));
  // The full reply the course just offered wins over a permissive match
  // on the beginning of that reply in a different branch.
  const key = (s:string) => s.normalize('NFC').replace(/[^\p{L}\p{N}]/gu, '');
  const whole = key(answer);
  const hit = tries.find(t => t.j.verdict === 'fine' && t.b.expect.models.some(m => key(m.ko) === whole))
    ?? tries.find((t) => t.j.verdict === 'fine') ?? tries.find((t) => kit.landed(t.j));
  const askedBack = kit.askBack.test(answer) && here.back;
  if (hit) {
    const vars = { ...state.vars, ...hit.b.set };
    // A saved line is the starting point only. Once used it must not
    // displace the next appropriate example or suggest asking it again.
    delete vars.phrase;
    const proposed = typeof hit.b.go === 'string' ? hit.b.go : hit.b.go(vars, (p) => rnd() < p);
    const follow = map.follow?.(state.at, hit.b.item, answer, proposed, vars);
    const at = follow?.at ?? proposed;
    const next = map.moments[at];
    const line = (follow?.lineIndex != null && next.say[follow.lineIndex]) || one(next.say, rnd);
    const ack = askedBack ? here.back : follow?.ack ?? (hit.b.ack ? one(hit.b.ack, rnd) : undefined);
    const says = ack ? [ack, line] : [line];
    return { kind: 'moved', state: { at, vars, last: line, misses: 0 }, says, judgement: hit.j, item: hit.b.item, end: !!next.end };
  }
  if (askedBack) return { kind: 'repeat', state, says: [here.back!, state.last!], slow: false, meaning: false, item: 'and-you' };
  const off = tries.find((t) => t.j.verdict === 'wrong' || t.j.verdict === 'offtopic');
  const misses = state.misses + 1;
  // After an answer that parses but doesn't fit, people simply ask again. Otherwise they say they didn't catch it.
  return { kind: 'puzzled', state: { ...state, misses }, says: off?.j.verdict === 'offtopic' ? [state.last!] : [as(one(kit.puzzled, rnd))], judgement: off?.j, item: off?.b.item };
}
