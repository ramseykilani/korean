/** Short helpers so course files read like a script. The right choice is always written first; the app mixes them. */
import type { Choice, Expect, GetCue, Line, MakeCue, Note, Step, Trap } from '../../core/types.ts';
import { rx } from '../../lang/ko/check.ts';

export type Who = 'jiwoo' | 'doyun' | 'seoyeon' | 'minho' | 'staffA' | 'staffB' | 'staffC' | 'passerA' | 'passerB' | 'you';
export const L = (who: Who, ko: string, en: string): Line => ({ who, ko, en });
const choices = (right: string, ...wrong: string[]): Choice[] => [{ en: right, right: true }, ...wrong.map((en) => ({ en }))];

export const aside = (text: string): Step => ({ kind: 'aside', text });
export const line = (l: Line, note?: Note): Step => ({ kind: 'line', line: l, note });
export const hear = (id: string, item: string, l: Line, ask: string, opts: [string, ...string[]], note?: Note): Step =>
  ({ kind: 'catch', id, item, line: l, ask, choices: choices(...opts), note });
export const read = (id: string, item: string, look: 'sign' | 'message' | 'menu', l: Line, ask: string, opts: [string, ...string[]], note?: Note): Step =>
  ({ kind: 'read', id, item, look, line: l, ask, choices: choices(...opts), note });
export const reply = (id: string, item: string, ask: string, expect: Expect, note?: Note): Step => ({ kind: 'reply', id, item, ask, expect, note });

/** Models are [ko, en] pairs. `ok` and trap patterns are written with normal spacing. */
export function say(models: [string, string][], ok: string[] = [], traps: Trap[] = [], extra: Partial<Expect> = {}): Expect {
  return { models: models.map(([ko, en]) => ({ who: 'you', ko, en })), accept: ok.map(rx), traps, ...extra };
}
export const trap = (pattern: string, verdict: Trap['verdict'], why: string, better?: string): Trap => ({ match: rx(pattern), verdict, why, better });
export const note = (title: string, body: string | string[], examples: [string, string][] = []): Note =>
  ({ title, body: [body].flat(), examples: examples.map(([ko, en]) => ({ who: 'you', ko, en })) });
export const get = (id: string, l: Line, ask: string, opts: [string, ...string[]], look?: GetCue['look']): GetCue => ({ id, line: l, ask, choices: choices(...opts), look });
export const make = (id: string, ask: string, expect: Expect, after?: Line): MakeCue => ({ id, ask, expect, after });

const introduction = '(안녕하세요)? (제 이름은|이름은|저는|전)? .+ (이에요|예요|입니다|이라고 해요|라고 해요|이라고 합니다|라고 합니다|이라고 해|라고 불러 주세요)';
const welcome = '((저도)? (만나서|뵙게 돼서)? (반가워요|반갑습니다))?';
const origin = '((저는|전)? [가-힣]+에서 (왔어요|왔습니다))?';
export const nameReply: Expect = {
  slot: 'name',
  models: [{ who: 'you', ko: '저는 {name}{이에요/예요}.', en: 'I’m {name}.' }],
  accept: [rx(`${introduction} ${origin} ${welcome}`)],
  traps: [
    { match: rx('안녕하세요'), verdict: 'offtopic', why: 'That’s hello. Now your name: 저는, your name, then 이에요 or 예요.' },
    { match: rx('.+(이야|야)'), verdict: 'register', why: 'Friendly and casual. With someone you’ve just met, 이에요 or 예요 is a safer start.' },
  ],
  pieces: ['저는', '{name}{이에요/예요}'],
};
