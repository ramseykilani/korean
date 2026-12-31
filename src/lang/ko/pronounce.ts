/**
 * Spelling to standard pronunciation, for "as it sounds" hints, spelling-only feedback and romanization.
 * Rule-based and deliberately modest: compounds with unpredictable tensing need an entry in EXCEPTIONS.
 */
import { isSyllable, join, split, type Syl } from './hangul.ts';

/** Irregular links. These hold for romanization too. */
const LINKS: Record<string, string> = {
  맛없: '마덦', 못해: '모태', 못하: '모타', 꽃잎: '꼰닙', 무슨일: '무슨닐', 서울역: '서울력', 십육: '심뉵',
};
/** Unpredictable tensing inside compounds. */
const TENSED: Record<string, string> = {
  여권: '여꿘', 김밥: '김빱', 비빔밥: '비빔빱', 볶음밥: '보끔빱', 아침밥: '아침빱', 만둣국: '만두꾹', 안과: '안꽈', 문자: '문짜',
  결정: '결쩡', 일정: '일쩡', 일주일: '일쭈일', 물고기: '물꼬기', 갈등: '갈뜽',
};

const TENSE: Record<string, string> = { ㄱ: 'ㄲ', ㄷ: 'ㄸ', ㅂ: 'ㅃ', ㅅ: 'ㅆ', ㅈ: 'ㅉ' };
const ASPIRATE: Record<string, string> = { ㄱ: 'ㅋ', ㄷ: 'ㅌ', ㅂ: 'ㅍ', ㅈ: 'ㅊ' };
const CLUSTER: Record<string, [string, string]> = {
  ㄳ: ['ㄱ', 'ㅅ'], ㄵ: ['ㄴ', 'ㅈ'], ㄶ: ['ㄴ', 'ㅎ'], ㄺ: ['ㄹ', 'ㄱ'], ㄻ: ['ㄹ', 'ㅁ'], ㄼ: ['ㄹ', 'ㅂ'],
  ㄽ: ['ㄹ', 'ㅅ'], ㄾ: ['ㄹ', 'ㅌ'], ㄿ: ['ㄹ', 'ㅍ'], ㅀ: ['ㄹ', 'ㅎ'], ㅄ: ['ㅂ', 'ㅅ'],
};
/** The seven sounds a syllable can actually end with. */
export function neutral(co: string): string {
  if ('ㄱㄲㅋㄳㄺ'.includes(co) && co) return 'ㄱ';
  if ('ㄷㅅㅆㅈㅊㅌㅎ'.includes(co) && co) return 'ㄷ';
  if ('ㅂㅍㅄㄿ'.includes(co) && co) return 'ㅂ';
  if (co === 'ㄵ' || co === 'ㄶ') return 'ㄴ';
  if ('ㄼㄽㄾㅀ'.includes(co) && co) return 'ㄹ';
  if (co === 'ㄻ') return 'ㅁ';
  return co;
}

interface Opts { tense?: boolean }

function word(w: string, tense: boolean): string {
  for (const [k, v] of Object.entries(tense ? { ...LINKS, ...TENSED } : LINKS)) {
    if (w.startsWith(k)) { w = v + w.slice(k.length); break; }
  }
  const s: Syl[] = [...w].map(split);
  for (let i = 0; i < s.length; i++) {
    const a = s[i], b = s[i + 1];
    if (a.v === 'ㅢ' && (a.on !== 'ㅇ' || i > 0)) a.v = 'ㅣ';
    if (a.v === 'ㅖ' && !['ㅇ', 'ㄹ'].includes(a.on)) a.v = 'ㅔ';
    if (a.v === 'ㅕ' && 'ㅈㅉㅊ'.includes(a.on)) a.v = 'ㅓ';
    if (!b) { a.co = neutral(a.co); continue; }
    const [c1, c2] = CLUSTER[a.co] ?? ['', a.co];

    // ㅎ at the end of a syllable
    if (c2 === 'ㅎ') {
      if (ASPIRATE[b.on]) { b.on = ASPIRATE[b.on]; a.co = c1; continue; }
      if (b.on === 'ㅅ') { b.on = 'ㅆ'; a.co = c1; continue; }
      if (b.on === 'ㅇ') {
        a.co = '';
        if (c1) b.on = c1;
        continue;
      }
      a.co = c1 || (b.on === 'ㄴ' ? 'ㄴ' : neutral('ㅎ'));
      if (c1 === 'ㄹ' && b.on === 'ㄴ') b.on = 'ㄹ';
      continue;
    }
    // stop + ㅎ
    if (b.on === 'ㅎ') {
      const last = c2 === 'ㅈ' ? 'ㅈ' : neutral(c2);
      if (ASPIRATE[last]) {
        b.on = c2 === 'ㄷ' && b.v === 'ㅣ' ? 'ㅊ' : ASPIRATE[last];
        a.co = c1;
        continue;
      }
    }
    // linking into a silent ㅇ
    if (b.on === 'ㅇ' && a.co && a.co !== 'ㅇ') {
      if ((c2 === 'ㄷ' || c2 === 'ㅌ') && b.v === 'ㅣ') b.on = c2 === 'ㄷ' ? 'ㅈ' : 'ㅊ';
      else b.on = c1 && c2 === 'ㅅ' && tense ? 'ㅆ' : c2;
      a.co = c1;
      continue;
    }
    const raw = a.co;
    a.co = raw === 'ㄺ' && b.on === 'ㄱ' ? 'ㄹ' : neutral(raw);
    if (tense && TENSE[b.on] && ('ㄱㄷㅂ'.includes(a.co) && a.co || 'ㄵㄼㄾㄻ'.includes(raw) && raw || (raw === 'ㄺ' && b.on === 'ㄱ'))) b.on = TENSE[b.on];
    // -(으)ㄹ게요 is said with a tense ㄲ
    if (tense && a.co === 'ㄹ' && b.on === 'ㄱ' && b.v === 'ㅔ' && s[i + 2]?.v === 'ㅛ') b.on = 'ㄲ';
    if ((b.on === 'ㄹ') && 'ㅁㅇㄱㅂ'.includes(a.co) && a.co) b.on = 'ㄴ';
    if ('ㄴㅁ'.includes(b.on)) a.co = ({ ㄱ: 'ㅇ', ㄷ: 'ㄴ', ㅂ: 'ㅁ' } as Record<string, string>)[a.co] ?? a.co;
    if (a.co === 'ㄴ' && b.on === 'ㄹ') a.co = 'ㄹ';
    else if (a.co === 'ㄹ' && b.on === 'ㄴ') b.on = 'ㄹ';
  }
  return s.map(join).join('');
}

export function pronounce(text: string, { tense = true }: Opts = {}): string {
  let t = text.normalize('NFC');
  // A few things that run together across a space in normal speech.
  t = t.replace(/(^|[^가-힣])못 (?=[가-힣])/g, '$1못').replace(/몇 (시|월|분|명|개)/g, '몇$1').replace(/무슨 일/g, '무슨일').replace(/([것거]) 같/g, (_, g) => (g === '것' ? '것같' : '거 같'));
  const parts = t.split(/([^가-힣]+)/);
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (!p || !isSyllable(p[0])) continue;
    let next = word(p, tense);
    if (tense && parts[i - 1] === ' ' && parts[i - 2] && split([...parts[i - 2]].at(-1)!).co === 'ㄹ' && /^(거예요|거야|거|수|것|것같.*)$/.test(p)) {
      const f = split(next[0]); f.on = TENSE[f.on] ?? f.on; next = join(f) + next.slice(1);
    }
    parts[i] = next;
  }
  return parts.join('');
}
const RR_ON: Record<string, string> = { ㄱ: 'g', ㄲ: 'kk', ㄴ: 'n', ㄷ: 'd', ㄸ: 'tt', ㄹ: 'r', ㅁ: 'm', ㅂ: 'b', ㅃ: 'pp', ㅅ: 's', ㅆ: 'ss', ㅇ: '', ㅈ: 'j', ㅉ: 'jj', ㅊ: 'ch', ㅋ: 'k', ㅌ: 't', ㅍ: 'p', ㅎ: 'h' };
const RR_V: Record<string, string> = { ㅏ: 'a', ㅐ: 'ae', ㅑ: 'ya', ㅒ: 'yae', ㅓ: 'eo', ㅔ: 'e', ㅕ: 'yeo', ㅖ: 'ye', ㅗ: 'o', ㅘ: 'wa', ㅙ: 'wae', ㅚ: 'oe', ㅛ: 'yo', ㅜ: 'u', ㅝ: 'wo', ㅞ: 'we', ㅟ: 'wi', ㅠ: 'yu', ㅡ: 'eu', ㅢ: 'ui', ㅣ: 'i' };
const RR_CO: Record<string, string> = { '': '', ㄱ: 'k', ㄴ: 'n', ㄷ: 't', ㄹ: 'l', ㅁ: 'm', ㅂ: 'p', ㅇ: 'ng' };

/** Revised Romanization, from the sound rather than the spelling. Only a bridge while learning the letters. */
export function romanize(text: string, syllables = false): string {
  // Give the actual reading for the two printed numbers taught in the
  // course. Don't assume other numerals (hours, counters, dates) read alike.
  const spoken = text.replace(/(^|[^\d,])3,500원/g,'$1삼천오백 원').replace(/(^|[^\d])1번/g,'$1일번');
  const said = pronounce(spoken, { tense: syllables });
  let out = '', prev = '', linked = false;
  for (const c of said) {
    if (!isSyllable(c)) { out += c; prev = ''; linked = false; continue; }
    const { on, v, co } = split(c);
    if (syllables && linked) out += '-';
    linked = true;
    out += (on === 'ㄹ' && prev === 'ㄹ' ? 'l' : RR_ON[on]) + RR_V[v] + (RR_CO[co] ?? '');
    prev = co;
  }
  return out;
}
