import { describe, expect, it } from 'vitest';
import { compose, Composer, LAYOUT, LAYOUT_SHIFT } from '../src/lang/ko/ime.ts';
import { pronounce, romanize } from '../src/lang/ko/pronounce.ts';
import { form, type Verb } from '../src/lang/ko/conjugate.ts';
import { attach } from '../src/lang/ko/particles.ts';

describe('typing Hangul on a QWERTY keyboard', () => {
  const type = (s: string) => {
    let out = '';
    const c = new Composer();
    for (const ch of s) {
      if (ch === ' ') { out += c.text + ' '; c.reset(); continue; }
      const up = ch !== ch.toLowerCase();
      c.push((up ? LAYOUT_SHIFT : LAYOUT)[`Key${ch.toUpperCase()}`]);
    }
    return out + c.text;
  };
  it.each([
    ['dkssudgktpdy', '안녕하세요'], ['zjvl', '커피'], ['djqtdjdy', '없어요'], ['rhoscksgdkdy', '괜찮아요'],
    ['ekfrrhrl', '닭고기'], ['Rhc', '꽃'], ['djEoTdjdy', '어땠어요'], ['aksskt', '만낫'], ['rkqtdl', '값이'],
    ['dml', '의'], ['tnl', '쉬'], ['wleh', '지도'], ['dksw', '앉'], ['dkswk', '안자'],
  ])('%s → %s', (keys, want) => expect(type(keys)).toBe(want));
  it('backspace removes one keystroke, not a syllable', () => {
    const c = new Composer();
    for (const k of ['ㅎ', 'ㅏ', 'ㄴ']) c.push(k);
    expect(c.text).toBe('한');
    expect(c.back()).toBe('하');
    expect(c.back()).toBe('ㅎ');
  });
  it('keeps loose letters visible', () => expect(compose(['ㅋ', 'ㅋ'])).toBe('ㅋㅋ'));
});

describe('as it sounds', () => {
  it.each([
    ['먹을게요', '머글께요'], ['감사합니다', '감사함니다'], ['좋아요', '조아요'], ['없어요', '업써요'], ['괜찮아요', '괜차나요'],
    ['같이', '가치'], ['못 해요', '모태요'], ['한국말', '한궁말'], ['맛있어요', '마시써요'], ['맛없어요', '마덥써요'], ['연락', '열락'],
    ['읽어요', '일거요'], ['앉아요', '안자요'], ['작년', '장년'], ['축하해요', '추카해요'], ['어떻게', '어떠케'], ['음료', '음뇨'],
    ['학교', '학꾜'], ['몇 시', '멷씨'], ['할 거예요', '할 꺼예요'], ['김밥이에요', '김빠비에요'], ['반갑습니다', '반갑씀니다'], ['시계', '시게'],
    ['갈게요', '갈께요'], ['종로', '종노'], ['설날', '설랄'], ['독립', '동닙'], ['값이', '갑씨'], ['닭', '닥'], ['꽃이', '꼬치'], ['십육', '심뉵'],
    ['많이', '마니'], ['좋네요', '존네요'], ['못 가요', '몯까요'], ['못 먹어요', '몬머거요'], ['여덟 시', '여덜 시'], ['강아지', '강아지'], ['갈 것 같아요', '갈 껃까타요'], ['생각보다', '생각뽀다'], ['정류장', '정뉴장'],
  ])('%s → [%s]', (a, b) => expect(pronounce(a)).toBe(b));
  it.each([
    ['안녕하세요', 'annyeonghaseyo'], ['감사합니다', 'gamsahamnida'], ['먹을게요', 'meogeulgeyo'], ['한국어', 'hangugeo'], ['없어요', 'eopseoyo'], ['괜찮아요', 'gwaenchanayo'], ['신라', 'silla'],
  ])('romanizes %s', (a, b) => expect(romanize(a)).toBe(b));
});

describe('verb forms', () => {
  const v = (dict: string, irr?: Verb['irr'], kind: Verb['kind'] = 'v'): Verb => ({ dict, en: '', irr, kind });
  it.each([
    [v('가다'), 'polite', '가요'], [v('먹다'), 'polite', '먹어요'], [v('하다'), 'past', '했어요'], [v('마시다'), 'past', '마셨어요'], [v('보다'), 'past', '봤어요'],
    [v('배우다'), 'polite', '배워요'], [v('쓰다'), 'polite', '써요'], [v('바쁘다', undefined, 'a'), 'polite', '바빠요'], [v('덥다', 'ㅂ', 'a'), 'polite', '더워요'],
    [v('듣다', 'ㄷ'), 'polite', '들어요'], [v('듣다', 'ㄷ'), 'will', '들을게요'], [v('모르다', '르'), 'polite', '몰라요'], [v('만들다'), 'formal', '만듭니다'], [v('만들다'), 'shall', '만들까요'],
    [v('살다'), 'please', '사세요'], [v('살다'), 'if', '살면'], [v('먹다'), 'if', '먹으면'], [v('걷다', 'ㄷ'), 'shall', '걸을까요'], [v('쉬다'), 'polite', '쉬어요'], [v('어렵다', 'ㅂ', 'a'), 'seems', '어려운 것 같아요'],
    [v('작다', undefined, 'a'), 'seems', '작은 것 같아요'], [v('읽다'), 'cant', '못 읽어요'], [v('그렇다', 'ㅎ', 'a'), 'polite', '그래요'], [v('되다'), 'polite', '돼요'], [v('짓다', 'ㅅ'), 'past', '지었어요'], [v('부르다', '르'), 'past', '불렀어요'],
  ])('%o %s → %s', (verb, id, want) => expect(form(verb, id)).toBe(want));
});

describe('particle shape', () => {
  it.each([['커피', '을/를', '커피를'], ['빵', '을/를', '빵을'], ['서울', '으로/로', '서울로'], ['집', '으로/로', '집으로'], ['벤', '이에요/예요', '벤이에요'], ['사라', '이에요/예요', '사라예요']])(
    '%s + %s', (w, p, want) => expect(attach(w, p)).toBe(want));
});
