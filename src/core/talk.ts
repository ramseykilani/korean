/** Runs an authored conversation. Pure: the caller supplies chance and keeps the state. */
import type { Expect, Judgement, Line } from './types.ts';

export interface TalkBranch { item?: string; expect: Expect; go: string | ((s: Record<string, string | boolean | undefined>, chance: (p: number) => boolean) => string); set?: Record<string, string | boolean | undefined>; ack?: Line[] }
export interface TalkMoment { say: Line[]; ask: string; on: TalkBranch[]; back?: Line; end?: boolean }
export interface TalkMap { start: string; who: string; moments: Record<string, TalkMoment> }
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

export function takeTurn(map: TalkMap, kit: TalkKit, state: TalkState, answer: string, o: { spoken?: boolean; rnd?: () => number } = {}): TalkTurn {
  const rnd = o.rnd ?? Math.random, here = map.moments[state.at];
  const as = (l: Line): Line => ({ ...l, who: map.who });
  const is = (e: Expect) => kit.judge(answer, e, o).verdict === 'fine';

  // "Say that again" and its relatives work everywhere, as they do with people.
  if (is(kit.repair.slow)) return { kind: 'repeat', state, says: [state.last!], slow: true, meaning: false, item: 'slow' };
  if (is(kit.repair.mean)) return { kind: 'repeat', state, says: [state.last!], slow: true, meaning: true, item: 'mean' };
  if (/^\s*(네|예)\s*\?+\s*$/.test(answer) || is(kit.repair.again)) return { kind: 'repeat', state, says: [state.last!], slow: false, meaning: false, item: 'pardon' };
  if (is(kit.repair.english)) return { kind: 'repeat', state, says: [as(kit.english), state.last!], slow: true, meaning: false };

  const tries = here.on.map((b) => ({ b, j: kit.judge(answer, b.expect, o) }));
  const hit = tries.find((t) => t.j.verdict === 'fine') ?? tries.find((t) => kit.landed(t.j));
  const askedBack = kit.askBack.test(answer) && here.back;
  if (hit) {
    const vars = { ...state.vars, ...hit.b.set };
    const at = typeof hit.b.go === 'string' ? hit.b.go : hit.b.go(vars, (p) => rnd() < p);
    const next = map.moments[at], line = one(next.say, rnd);
    const says = [...(askedBack ? [here.back!] : hit.b.ack ? [one(hit.b.ack, rnd)] : []), line];
    return { kind: 'moved', state: { at, vars, last: line, misses: 0 }, says, judgement: hit.j, item: hit.b.item, end: !!next.end };
  }
  if (askedBack) return { kind: 'repeat', state, says: [here.back!, state.last!], slow: false, meaning: false, item: 'and-you' };
  const off = tries.find((t) => t.j.verdict === 'wrong' || t.j.verdict === 'offtopic');
  const misses = state.misses + 1;
  // After an answer that parses but doesn't fit, people simply ask again. Otherwise they say they didn't catch it.
  return { kind: 'puzzled', state: { ...state, misses }, says: off?.j.verdict === 'offtopic' ? [state.last!] : [as(one(kit.puzzled, rnd))], judgement: off?.j, item: off?.b.item };
}
