/**
 * A two-set (두벌식) Hangul composer, so a learner can type Korean on any keyboard
 * without installing anything. It reads physical keys, exactly like a Korean layout.
 * If the operating system's own Korean input is active, the text field leaves it alone.
 */
import { CODAS, join } from './hangul.ts';

const PLAIN = 'KeyQㅂ KeyWㅈ KeyEㄷ KeyRㄱ KeyTㅅ KeyYㅛ KeyUㅕ KeyIㅑ KeyOㅐ KeyPㅔ KeyAㅁ KeySㄴ KeyDㅇ KeyFㄹ KeyGㅎ KeyHㅗ KeyJㅓ KeyKㅏ KeyLㅣ KeyZㅋ KeyXㅌ KeyCㅊ KeyVㅍ KeyBㅠ KeyNㅜ KeyMㅡ';
const SHIFT = 'KeyQㅃ KeyWㅉ KeyEㄸ KeyRㄲ KeyTㅆ KeyOㅒ KeyPㅖ';
const parse = (s: string) => Object.fromEntries(s.split(' ').map((p) => [p.slice(0, 4), p.slice(4)]));
export const LAYOUT: Record<string, string> = parse(PLAIN);
export const LAYOUT_SHIFT: Record<string, string> = { ...LAYOUT, ...parse(SHIFT) };

const isVowel = (j: string) => j >= 'ㅏ';
const V2: Record<string, string> = { ㅗㅏ: 'ㅘ', ㅗㅐ: 'ㅙ', ㅗㅣ: 'ㅚ', ㅜㅓ: 'ㅝ', ㅜㅔ: 'ㅞ', ㅜㅣ: 'ㅟ', ㅡㅣ: 'ㅢ' };
const C2: Record<string, string> = { ㄱㅅ: 'ㄳ', ㄴㅈ: 'ㄵ', ㄴㅎ: 'ㄶ', ㄹㄱ: 'ㄺ', ㄹㅁ: 'ㄻ', ㄹㅂ: 'ㄼ', ㄹㅅ: 'ㄽ', ㄹㅌ: 'ㄾ', ㄹㅍ: 'ㄿ', ㄹㅎ: 'ㅀ', ㅂㅅ: 'ㅄ' };

/** Turn a run of keystrokes (jamo) into composed text. */
export function compose(keys: string[]): string {
  let out = '', i = 0;
  while (i < keys.length) {
    const k = keys[i];
    if (isVowel(k)) {
      const two = V2[k + (keys[i + 1] ?? '')];
      out += two ?? k;
      i += two ? 2 : 1;
      continue;
    }
    if (!keys[i + 1] || !isVowel(keys[i + 1])) { out += k; i++; continue; }
    const on = k;
    let v = keys[i + 1];
    i += 2;
    const two = V2[v + (keys[i] ?? '')];
    if (two) { v = two; i++; }
    let co = '';
    const c1 = keys[i], c2 = keys[i + 1], c3 = keys[i + 2];
    const usable = (c?: string) => !!c && !isVowel(c) && CODAS.includes(c);
    if (usable(c1) && !(c2 && isVowel(c2))) {
      co = c1; i++;
      const pair = c2 && C2[c1 + c2];
      if (pair && !(c3 && isVowel(c3))) { co = pair; i++; }
    }
    out += join({ on, v, co });
  }
  return out;
}

export class Composer {
  private keys: string[] = [];
  get text() { return compose(this.keys); }
  get active() { return this.keys.length > 0; }
  /** Add a jamo; returns the composed text for the whole current run. */
  push(jamo: string) { this.keys.push(jamo); return this.text; }
  /** Backspace undoes one keystroke, as Korean keyboards do. */
  back() { this.keys.pop(); return this.text; }
  reset() { this.keys = []; }
}
