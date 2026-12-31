/** Particle shapes that depend on whether the word before ends in a consonant. */
import { lastCoda } from './hangul.ts';

export const PAIRS: Record<string, [afterConsonant: string, afterVowel: string]> = {
  '을/를': ['을', '를'], '은/는': ['은', '는'], '이/가': ['이', '가'], '과/와': ['과', '와'],
  '이랑/랑': ['이랑', '랑'], '이에요/예요': ['이에요', '예요'], '이요/요': ['이요', '요'], '이나/나': ['이나', '나'],
  '아/야': ['아', '야'], '으로/로': ['으로', '로'], '이라고/라고': ['이라고', '라고'],
};

export function pick(word: string, pair: keyof typeof PAIRS & string): string {
  const co = lastCoda(word);
  const [c, v] = PAIRS[pair];
  if (pair === '으로/로') return co && co !== 'ㄹ' ? c : v;
  return co ? c : v;
}
export const attach = (word: string, pair: string) => word + pick(word, pair);

export const PARTICLE_GLOSS: Record<string, string> = {
  을: 'marks the thing the action is done to', 를: 'marks the thing the action is done to',
  은: 'sets the topic: “as for …”', 는: 'sets the topic: “as for …”',
  이: 'marks who or what', 가: 'marks who or what',
  에: 'to / at / on (a destination, a place something is, or a time)', 에서: 'at, in (where something happens) / from',
  으로: 'by, with, as, towards', 로: 'by, with, as, towards', 도: 'too, also', 만: 'only',
  과: 'and, with', 와: 'and, with', 이랑: 'with, and (everyday)', 랑: 'with, and (everyday)', 하고: 'with, and',
  부터: 'from (a starting time)', 까지: 'until, as far as', 의: 'of, ’s', 요: 'a polite touch on a short answer', 이요: 'a polite touch on a short answer',
  한테: 'to (a person)', 보다: 'than', 이나: 'or', 나: 'or', 씨: 'polite, after someone’s first name',
};
