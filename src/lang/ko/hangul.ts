/** Hangul arithmetic: everything here works on precomposed syllables (NFC). */
export const ONSETS = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
export const VOWELS = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
export const CODAS = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];

export interface Syl { on: string; v: string; co: string }

const BASE = 0xac00;
export const isSyllable = (c: string) => c >= '가' && c <= '힣';
export const isJamo = (c: string) => c >= 'ㄱ' && c <= 'ㅣ';
export const hasHangul = (s: string) => /[가-힣ㄱ-ㅣ]/.test(s);

export function split(c: string): Syl {
  const n = c.charCodeAt(0) - BASE;
  return { on: ONSETS[Math.floor(n / 588)], v: VOWELS[Math.floor((n % 588) / 28)], co: CODAS[n % 28] };
}

export function join({ on, v, co }: Syl): string {
  return String.fromCharCode(BASE + ONSETS.indexOf(on) * 588 + VOWELS.indexOf(v) * 28 + CODAS.indexOf(co));
}

/** Final consonant of the last syllable: '' for none, null when the text does not end in Hangul. */
export function lastCoda(word: string): string | null {
  const c = word.trim().at(-1);
  if (!c) return null;
  if (isSyllable(c)) return split(c).co;
  // Digits are read aloud in Sino-Korean: 0 영, 1 일, 3 삼, 6 육, 7 칠, 8 팔 end in a consonant.
  if (/\d/.test(c)) return { '0': 'ㅇ', '1': 'ㄹ', '3': 'ㅁ', '6': 'ㄱ', '7': 'ㄹ', '8': 'ㄹ' }[c] ?? '';
  return null;
}

/** Flat jamo string, used for typing distance and highlighting near misses. */
export function toJamo(s: string): string {
  return [...s.normalize('NFC')].map((c) => {
    if (!isSyllable(c)) return c;
    const { on, v, co } = split(c);
    return on + v + co;
  }).join('');
}

export function distance(a: string, b: string): number {
  const x = toJamo(a), y = toJamo(b);
  let row = Array.from({ length: y.length + 1 }, (_, i) => i);
  for (let i = 1; i <= x.length; i++) {
    const next = [i];
    for (let j = 1; j <= y.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[y.length];
}

/** Compare form: no spaces, punctuation or case. */
export const bare = (s: string) => s.normalize('NFC').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
