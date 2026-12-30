/** Verb and adjective forms for lookup, frames and glosses. Regular rules plus the common irregular families. */
import { join, split } from './hangul.ts';

export type Irregular = 'ㅂ' | 'ㄷ' | 'ㅅ' | '르' | 'ㅎ';
export interface Verb { dict: string; en: string; kind: 'v' | 'a'; irr?: Irregular }

const stemOf = (v: Verb) => v.dict.slice(0, -1);
const swap = (stem: string, f: (s: ReturnType<typeof split>) => Partial<ReturnType<typeof split>>) => {
  const s = split(stem.at(-1)!);
  return stem.slice(0, -1) + join({ ...s, ...f(s) });
};
const addCoda = (stem: string, co: string) => swap(stem, () => ({ co }));

/** The 아/어 base: 먹어, 가, 해, 마셔, 더워, 들어, 몰라. */
export function infinitive(v: Verb): string {
  const stem = stemOf(v);
  const last = split(stem.at(-1)!);
  if (last.on === 'ㅎ' && last.v === 'ㅏ' && !last.co) return stem.slice(0, -1) + '해';
  const bright = (x: string) => x === 'ㅏ' || x === 'ㅗ' || x === 'ㅑ';
  if (v.irr === 'ㅂ') return addCoda(stem, '') + (v.dict === '돕다' ? '와' : '워');
  if (v.irr === 'ㄷ') return addCoda(stem, 'ㄹ') + (bright(last.v) ? '아' : '어');
  if (v.irr === 'ㅅ') return addCoda(stem, '') + (bright(last.v) ? '아' : '어');
  if (v.irr === 'ㅎ') return swap(stem, () => ({ v: 'ㅐ', co: '' }));
  if (v.irr === '르') {
    const head = stem.slice(0, -1), p = split(head.at(-1)!);
    return addCoda(head, 'ㄹ') + (bright(p.v) ? '라' : '러');
  }
  if (last.co) return stem + (bright(last.v) ? '아' : '어');
  switch (last.v) {
    case 'ㅏ': case 'ㅓ': case 'ㅐ': case 'ㅔ': case 'ㅕ': return stem;
    case 'ㅗ': return swap(stem, () => ({ v: 'ㅘ' }));
    case 'ㅜ': return swap(stem, () => ({ v: 'ㅝ' }));
    case 'ㅣ': return swap(stem, () => ({ v: 'ㅕ' }));
    case 'ㅚ': return swap(stem, () => ({ v: 'ㅙ' }));
    case 'ㅡ': {
      const prev = stem.length > 1 ? split(stem.at(-2)!).v : 'ㅓ';
      return swap(stem, () => ({ v: bright(prev) ? 'ㅏ' : 'ㅓ' }));
    }
    default: return stem + '어';
  }
}

/** Stem before endings that start with (으): 먹으, 가, 더우, 들으, 만드(+세요). `co` is the consonant the ending adds, if any. */
function eu(v: Verb, co = ''): string {
  let stem = stemOf(v);
  if (v.irr === 'ㅂ') stem = addCoda(stem, '') + '우';
  else if (v.irr === 'ㄷ') stem = addCoda(stem, 'ㄹ') + '으';
  else if (v.irr === 'ㅅ') stem = addCoda(stem, '') + '으';
  else if (v.irr === 'ㅎ') stem = addCoda(stem, '');
  else {
    const c = split(stem.at(-1)!).co;
    if (c === 'ㄹ') stem = addCoda(stem, '');
    else if (c) stem += '으';
  }
  return co ? addCoda(stem, co) : stem;
}

const past = (v: Verb) => addCoda(infinitive(v), 'ㅆ');
const isL = (v: Verb) => split(stemOf(v).at(-1)!).co === 'ㄹ';

export const FORMS: { id: string; name: string; make: (v: Verb) => string; only?: 'v' | 'a' }[] = [
  { id: 'polite', name: 'everyday polite: now, or in general', make: (v) => infinitive(v) + '요' },
  { id: 'past', name: 'already happened', make: (v) => past(v) + '어요' },
  { id: 'future', name: 'a plan or a prediction', make: (v) => eu(v, 'ㄹ') + ' 거예요' },
  { id: 'will', name: 'I’ll do it, as an offer or a promise', make: (v) => eu(v, 'ㄹ') + '게요', only: 'v' },
  { id: 'shall', name: 'shall we…? / shall I…?', make: (v) => eu(v, 'ㄹ') + '까요', only: 'v' },
  { id: 'want', name: 'want to', make: (v) => stemOf(v) + '고 싶어요', only: 'v' },
  { id: 'please', name: 'polite request, or respectful question', make: (v) => eu(v) + '세요' },
  { id: 'cant', name: 'can’t', make: (v) => '못 ' + infinitive(v) + '요', only: 'v' },
  { id: 'dont', name: 'not', make: (v) => stemOf(v) + '지 않아요' },
  { id: 'formal', name: 'formal, as in announcements and service', make: (v) => (split(stemOf(v).at(-1)!).co && !isL(v) ? stemOf(v) + '습니다' : addCoda(isL(v) ? addCoda(stemOf(v), '') : stemOf(v), 'ㅂ') + '니다') },
  { id: 'formalpast', name: 'formal, already happened', make: (v) => past(v) + '습니다' },
  { id: 'because', name: 'so / because …', make: (v) => infinitive(v) + '서' },
  { id: 'if', name: 'if / when …', make: (v) => (isL(v) ? stemOf(v) : eu(v)) + '면' },
  { id: 'and', name: '… and', make: (v) => stemOf(v) + '고' },
  { id: 'but', name: '… but', make: (v) => stemOf(v) + '지만' },
  { id: 'pastbut', name: '… but (already happened)', make: (v) => past(v) + '지만' },
  { id: 'gerund', name: 'doing … (as a noun)', make: (v) => stemOf(v) + '는 거', only: 'v' },
  { id: 'gerundtopic', name: 'as for doing …', make: (v) => stemOf(v) + '는 건', only: 'v' },
  { id: 'seems', name: 'I think it’s …', make: (v) => eu(v, 'ㄴ') + ' 것 같아요', only: 'a' },
  { id: 'plain', name: 'casual, with close friends', make: (v) => infinitive(v) },
];
/** Special cases the rules above would get wrong. */
const FIXED: Record<string, Partial<Record<string, string>>> = {
  있다: { please: '있으세요', future: '있을 거예요', seems: '있는 것 같아요', dont: '있지 않아요' },
  없다: { please: '없으세요', seems: '없는 것 같아요', dont: '없지 않아요' },
  재미있다: { seems: '재미있는 것 같아요' }, 재미없다: { seems: '재미없는 것 같아요' }, 맛있다: { seems: '맛있는 것 같아요', please: '맛있으세요' }, 맛없다: { seems: '맛없는 것 같아요' },
  먹다: { please: '드세요' }, 마시다: { please: '드세요' }, 자다: { please: '주무세요' },
  만들다: { gerund: '만드는 거', gerundtopic: '만드는 건' }, 놀다: { gerund: '노는 거', gerundtopic: '노는 건' }, 살다: { gerund: '사는 거', gerundtopic: '사는 건' }, 알다: { gerund: '아는 거', gerundtopic: '아는 건' },
};

export function form(v: Verb, id: string): string {
  return FIXED[v.dict]?.[id] ?? FORMS.find((f) => f.id === id)!.make(v);
}
export const formsOf = (v: Verb) => FORMS.filter((f) => !f.only || f.only === v.kind).map((f) => ({ ...f, ko: form(v, f.id) }));
