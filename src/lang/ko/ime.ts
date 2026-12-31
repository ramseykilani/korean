/**
 * A two-set (두벌식) Hangul composer, so a learner can type Korean on any keyboard
 * without installing anything. It reads physical keys, exactly like a Korean layout.
 * If the operating system's own Korean input is active, the text field leaves it alone.
 */
import { CODAS, isSyllable, join, toJamo } from './hangul.ts';
import { romanize } from './pronounce.ts';

const PLAIN = 'KeyQㅂ KeyWㅈ KeyEㄷ KeyRㄱ KeyTㅅ KeyYㅛ KeyUㅕ KeyIㅑ KeyOㅐ KeyPㅔ KeyAㅁ KeySㄴ KeyDㅇ KeyFㄹ KeyGㅎ KeyHㅗ KeyJㅓ KeyKㅏ KeyLㅣ KeyZㅋ KeyXㅌ KeyCㅊ KeyVㅍ KeyBㅠ KeyNㅜ KeyMㅡ';
const SHIFT = 'KeyQㅃ KeyWㅉ KeyEㄸ KeyRㄲ KeyTㅆ KeyOㅒ KeyPㅖ';
const parse = (s: string) => Object.fromEntries(s.split(' ').map((p) => [p.slice(0, 4), p.slice(4)]));
export const LAYOUT: Record<string, string> = parse(PLAIN);
export const LAYOUT_SHIFT: Record<string, string> = { ...LAYOUT, ...parse(SHIFT) };

const isVowel = (j: string) => j >= 'ㅏ';
const V2: Record<string, string> = { ㅗㅏ: 'ㅘ', ㅗㅐ: 'ㅙ', ㅗㅣ: 'ㅚ', ㅜㅓ: 'ㅝ', ㅜㅔ: 'ㅞ', ㅜㅣ: 'ㅟ', ㅡㅣ: 'ㅢ' };
const C2: Record<string, string> = { ㄱㅅ: 'ㄳ', ㄴㅈ: 'ㄵ', ㄴㅎ: 'ㄶ', ㄹㄱ: 'ㄺ', ㄹㅁ: 'ㄻ', ㄹㅂ: 'ㄼ', ㄹㅅ: 'ㄽ', ㄹㅌ: 'ㄾ', ㄹㅍ: 'ㄿ', ㄹㅎ: 'ㅀ', ㅂㅅ: 'ㅄ' };

const splitKeys = new Map(Object.entries({...V2,...C2}).map(([keys,j]) => [j,keys]));
const physical = new Map(Object.entries(LAYOUT_SHIFT).map(([code,j]) => [j,{code,shift:true}]));
for (const [code,j] of Object.entries(LAYOUT)) physical.set(j,{code,shift:false});
physical.set(' ',{code:'Space',shift:false});
export function strokes(text:string) {
  return [...toJamo(text)].flatMap(j => [...(splitKeys.get(j) ?? j)]);
}

/** Detect copying the *visible* sound guide, even if a two-set layout has
 * already composed the letters. Never record a key stream or try to
 * reverse-transliterate unknown words. Only an exact match can be used. */
export function copiedSound(model:string | undefined, value:string) {
  if (!model || !value || /[a-z0-9]/i.test(model)) return false;
  const sound = romanize(model,true).replace(/[^a-z]/gi,'').toLowerCase();
  const raw = strokes(value.replace(/[\s\p{P}]/gu,'')).map(j =>
    physical.get(j)?.code.slice(3) ?? j).join('').toLowerCase();
  return !!sound && raw === sound && value !== model;
}

/** Use only the example already on screen. Reconstruct the next key from
 * composed text, so backspace, paste and a restored draft all work alike.
 * A consonant may look like the end of the previous syllable until the next
 * vowel arrives. A text-prefix comparison would lose the learner there. */
export function typingHint(example:string, value:string) {
  const clean = (s:string) => s.normalize('NFC').replace(/[.,!?，。！？]/gu,'').replace(/\s+/g,' ');
  const target = clean(example).trim();
  if (!target) return;
  const typed = strokes(clean(value).trimStart());
  let offset = 0;
  const different = () => ({kind:'different' as const, prefix:compose(typed.slice(0,offset))});
  for (const syllable of target.match(/[가-힣 ]|[^가-힣 ]+/gu) ?? []) {
    // Names without a known Korean spelling, numbers and other literal
    // text shouldn't make the keyboard guide disappear for the whole line.
    if (syllable !== ' ' && !isSyllable(syllable)) {
      const literal = [...syllable];
      for (const [index,c] of literal.entries()) {
        if (offset === typed.length) return {kind:'literal' as const, text:literal.slice(index).join('')};
        if (typed[offset] !== c) return different();
        offset++;
      }
      continue;
    }
    const letters = strokes(syllable);
    const keys = letters.map(j => ({...physical.get(j)!, j}));
    for (const [index,key] of keys.entries()) {
      if (offset === typed.length) return { kind:'next' as const, syllable, keys, key, index };
      if (typed[offset] !== key.j) {
        // A single unshifted key (에 instead of 예, for example). Only
        // offer the change if every other keystroke matches the model.
        if (key.shift && LAYOUT[key.code] === typed[offset]) {
          const repaired = typed.with(offset,key.j);
          const goal = strokes(target);
          if (repaired.every((j,i) => j === goal[i])) {
            return {kind:'shift' as const,key,got:typed[offset],text:compose(repaired)};
          }
        }
        return different();
      }
      offset++;
    }
  }
  return offset === typed.length ? {kind:'complete' as const} : different();
}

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
