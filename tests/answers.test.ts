/** The project's own check cases (research/korean-check-cases.md), plus near misses that must not be "corrected". */
import { describe, expect, it } from 'vitest';
import { judge, landed, withName, ASK_BACK, particleShape } from '../src/lang/ko/index.ts';
import { itemById, sceneById } from '../src/course/en-ko/index.ts';
import { REHEARSALS, PUZZLED, ENGLISH, REPAIR, rehearsalById } from '../src/course/en-ko/rehearsals.ts';
import { openTalk, takeTurn, type TalkKit } from '../src/core/talk.ts';
import type { Expect } from '../src/core/types.ts';

const step = (id: string): Expect => { const s = sceneById(id.split('.')[0])!.steps.find((x) => 'id' in x && x.id === id)!; if (s.kind !== 'reply') throw Error(id); return s.expect; };
const cue = (item: string, id: string) => itemById(item)!.make.find((m) => m.id === `${item}.${id}`)!.expect;

describe('A personal answer in context', () => {
  const interest = { models:[{ko:'저는 철학에 관심이 있어요.',en:'I’m interested in philosophy.'}] };
  it.each(['철학에 관심이 있어요.', '전 철학에 관심이 있어요', '저는 철학에 관심이 있어요'])('accepts %s', answer => {
    expect(judge(answer, interest).verdict).toBe('fine');
    expect(judge(answer, interest, { spoken:true }).verdict).toBe('fine');
  });
  it.each(['철학에 관심이 없어요.', '저는 요리에 관심이 있어요.', '철학에'])('does not silently accept %s', answer => {
    expect(landed(judge(answer, interest))).toBe(false);
  });
});

describe('“여기서 드시고 가세요?”', () => {
  const stay = step('here.2'), go = step('here.4');
  it.each([
    [stay, '먹고 갈게요.', 'fine'], [stay, '여기서 먹을게요.', 'fine'], [stay, '마시고 갈게요.', 'fine'], [go, '포장해 주세요.', 'fine'], [go, '포장이요.', 'fine'], [go, '가져갈게요.', 'fine'],
    [stay, '여기서 먹을 거예요.', 'fine'], [stay, '드시고 갈게요.', 'wrong'], [stay, '여기 먹을게요.', 'understandable'], [go, '포장해 줘.', 'register'], [stay, '먹을께요', 'spelling'], [stay, '여기서 먹을께요', 'spelling'],
    [go, '네.', 'offtopic'], [go, '포장 주세요.', 'understandable'], [stay, '네, 여기서 먹고 갈게요!', 'fine'], [stay, '저는 먹고 갈게요', 'fine'],
  ] as const)('%#: %s', (e, a, v) => expect(judge(a, e as Expect).verdict).toBe(v));
  it('never raises spelling when someone is speaking', () => expect(judge('여기서 먹을께요', stay, { spoken: true }).verdict).toBe('fine'));
  it('trap for honouring yourself explains and offers the fix', () => expect(judge('드시고 갈게요', stay)).toMatchObject({ better: '먹고 갈게요.' }));
});

describe('other contexts', () => {
  it.each([
    [cue('promise', 'm2'), '비가 올게요.', 'wrong'], [cue('promise', 'm2'), '내일 비가 올 거예요', 'fine'],
    [step('yesterday.4'), '카페에 만났어요', 'understandable'], [step('yesterday.4'), '카페에서 만났어요.', 'fine'], [step('yesterday.2'), '카페에서 친구를 만났어요.', 'fine'],
    [step('now.5'), '회사에서 가요', 'offtopic'], [step('coffee.2'), '커피을 주세요.', 'understandable'], [step('coffee.2'), '커피 주세요.', 'fine'], [step('coffee.2'), '커피를 주세요', 'fine'],
    [step('coffee.7'), '아메리카노 이 잔 주세요', 'understandable'], [step('when.4'), '삼 시 어때요?', 'understandable'], [step('like.2'), '음악을 좋아요', 'understandable'], [step('like.2'), '음악이 좋아요', 'fine'],
    [step('from.3'), '당신은요?', 'understandable'], [step('how-was.8'), '추웠어서 안 들어갔어요', 'understandable'], [step('think.3'), '아니에요, 틀렸어요', 'understandable'],
  ] as const)('%#: %s → %s', (e, a, v) => expect(judge(a, e as Expect).verdict).toBe(v));
  it('says it isn’t sure rather than inventing a correction', () => {
    expect(judge('고양이가 하늘을 날아요', step('here.2'))).toMatchObject({ verdict: 'unsure', by: 'course' });
    expect(judge('hello', step('hello.2')).verdict).toBe('unsure');
  });
  it('a different real word is not called a typo', () => {
    expect(judge('네 시 어때요?', step('when.4')).verdict).toBe('unsure');
    expect(judge('있어요', cue('none', 'm1')).verdict).toBe('unsure');
  });
  it('a real slip of the fingers is', () => expect(judge('안녕하새요', step('hello.2')).verdict).toBe('spelling'));
  it('dropping 요 is a matter of register, not grammar', () => expect(judge('커피 마셔', cue('doing', 'm1')).verdict).toBe('register'));
  it('particle shape is only judged on known nouns', () => {
    expect(particleShape('커피을 마셔요')).toEqual({ wrong: '커피을', right: '커피를' });
    for (const ok of ['저는 좋은 사람이에요', '서울로 가요', '집으로 가요', '먹는 거 좋아해요', '아이가 자요', '가을은 추워요', '카드로 할게요']) expect(particleShape(ok)).toBeNull();
  });
  it('names: any name works, and the ending follows its last sound', () => {
    const e = withName(step('hello.5'), '벤');
    expect(e.models[0].ko).toBe('저는 벤이에요.');
    expect(withName(step('hello.5'), '마야').models[0].ko).toBe('저는 마야예요.');
    expect(judge('저는 사라예요', e).verdict).toBe('fine');
    expect(judge('저는 Sam이에요', e).verdict).toBe('fine');
    expect(judge('제 이름은 벤입니다', e).verdict).toBe('fine');
    expect(judge('안녕하세요', e).verdict).toBe('offtopic');
  });
});

describe('conversations without a model', () => {
  const kit: TalkKit = { judge, landed, repair: REPAIR, askBack: ASK_BACK, puzzled: PUZZLED, english: ENGLISH };
  const seeded = (n: number) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  it.each(REHEARSALS.map((r) => [r.id, r] as const))('%s can always be finished, by many routes', (_, r) => {
    const routes = new Set<string>();
    for (let s = 1; s < 60; s++) {
      const rnd = seeded(s * 7919); let { state } = openTalk(r, rnd); const path = [state.at];
      for (let i = 0; i < 30 && !r.moments[state.at].end; i++) {
        const m = r.moments[state.at], b = m.on[Math.floor(rnd() * m.on.length)];
        const model = withName(b.expect, '벤').models[Math.floor(rnd() * b.expect.models.length)].ko;
        const t = takeTurn(r, kit, state, model, { rnd });
        expect(t.kind, `${r.id}.${state.at}: ${model}`).not.toBe('puzzled');
        state = t.state; path.push(state.at);
      }
      expect(r.moments[state.at].end, path.join('>')).toBe(true);
      routes.add(path.join('>'));
    }
    expect(routes.size).toBeGreaterThan(3);
  });
  it('repair phrases work at any moment and don’t lose your place', () => {
    const r = rehearsalById('cafe')!, { state } = openTalk(r, () => 0);
    for (const [say, slow] of [['다시 한번 말씀해 주세요', false], ['네?', false], ['천천히 말씀해 주세요', true], ['무슨 뜻이에요?', true]] as const) {
      expect(takeTurn(r, kit, state, say)).toMatchObject({ kind: 'repeat', slow, state: { at: 'hello' }, says: [state.last] });
    }
  });
  it('is puzzled, kindly, by something it can’t follow', () => {
    const r = rehearsalById('cafe')!, { state } = openTalk(r, () => 0);
    expect(takeTurn(r, kit, state, '고양이가 하늘을 날아요').kind).toBe('puzzled');
  });
  it('answers when the question is turned round', () => {
    const r = rehearsalById('table')!;
    const t = takeTurn(r, kit, { at: 'from', vars: {}, last: r.moments.from.say[0], misses: 0 }, '저는 캐나다에서 왔어요. 서연 씨는요?', { rnd: () => 0 });
    expect(t).toMatchObject({ kind: 'moved' });
    expect(t.says[0].ko).toContain('광주');
  });
  it('lets a personal phrase be used in a different conversation', () => {
    const r = rehearsalById('table')!;
    const t = takeTurn(r, kit, { at: 'like', vars: {}, last: r.moments.like.say[0], misses: 0 }, '저는 철학에 관심이 있어요.', { rnd: () => 0 });
    expect(t).toMatchObject({ kind: 'moved', judgement: { verdict: 'fine' } });
  });
});
