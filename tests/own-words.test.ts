import { describe, expect, it } from 'vitest';
import { fromIdea, refill, swaps } from '../src/course/en-ko/frames.ts';
import { assistantText, defaultOptions, shareable } from '../src/course/en-ko/assistant.ts';
import { analyze, nounFor, search } from '../src/lang/ko/index.ts';
import { fresh } from '../src/core/store.ts';
import { record } from '../src/core/evidence.ts';

describe('bringing an idea, with no model', () => {
  it.each([
    ['I want to talk about philosophy', '철학에 대해 이야기하고 싶어요.'], ['I’m interested in tai chi', '저는 태극권에 관심이 있어요.'], ['I love cooking', '저는 요리를 좋아해요.'],
    ['I’m from Canada', '저는 캐나다에서 왔어요.'], ['I can’t eat pork', '저는 돼지고기를 못 먹어요.'], ['I went to Busan', '부산에 갔어요.'], ['Let’s go hiking', '같이 등산 갈까요?'], ['two coffees please', '커피 두 잔 주세요.'],
    ['I think films are important', '영화는 중요한 것 같아요.'], ['It was delicious', '맛있었어요.'], ['I want to make friends', '친구를 사귀고 싶어요.'], ['I’m tired', '피곤해요.'], ['Where is the bathroom?', '화장실이 어디예요?'], ['I missed you', '보고 싶었어요.'],
  ])('%s → %s', (en, ko) => expect(fromIdea(en)?.ko).toBe(ko));
  it('keeps the writer’s capitals', () => expect(fromIdea('i’m from Canada')?.en).toBe('I’m from Canada.'));
  it.each([
    ['I like to cook','저는 요리를 좋아해요.'],['I like a cook','저는 요리사를 좋아해요.'],
    ['I like to fish','저는 낚시를 좋아해요.'],['I like fish','저는 생선을 좋아해요.'],
    ['I like to read books','저는 책을 읽는 것을 좋아해요.'],
    ['I like to listen to music','저는 음악을 듣는 것을 좋아해요.'],
    ['I want to talk about my mom','엄마에 대해 이야기하고 싶어요.'],
    ['I’m learning how to cook Korean food','저는 한국 음식을 요리하는 법을 배우고 있어요.'],
    ['I like to make kimchi stew','저는 김치찌개를 끓이는 것을 좋아해요.'],
    ['Because I like cooking','요리를 좋아해서요.'],
    ['Do you like to cook?','요리 좋아해요?'],
  ])('distinguishes people, activities and topics in %s', (idea,ko)=>expect(fromIdea(idea)?.ko).toBe(ko));
  it('says what’s missing instead of guessing', () => {
    expect(fromIdea('Do you have spelt milk?')).toMatchObject({ missing: 'spelt milk' });
    expect(fromIdea('Do you have oat milk?')?.ko).toBe('혹시 오트 밀크 있어요?');
    expect(fromIdea('I want to disagree politely')).toBeNull();
    expect(fromIdea('Colourless green ideas sleep furiously')).toBeNull();
    expect(fromIdea('I like cooking with garlic because it reminds me of home')).toBeNull();
    expect(fromIdea('I want to cook with garlic because it reminds me of home')).toBeNull();
    expect(fromIdea('I want to talk to someone I met on the train')).toBeNull();
    expect(fromIdea('I like to cook but I want to stop')).toBeNull();
  });
  it('one gap can carry someone from cooking to philosophy', () => {
    const b = fromIdea('I’m interested in cooking')!;
    expect(b.ko).toBe('저는 요리에 관심이 있어요.');
    expect(refill(b.frame, nounFor('philosophy')!)!.ko).toBe('저는 철학에 관심이 있어요.');
    expect(new Set(swaps(b).map((w) => w.topic)).size).toBeGreaterThan(1);
  });
});

describe('lookup', () => {
  it('reads conjugated words backwards', () => {
    expect(analyze('먹었어요')).toMatchObject({ base: '먹다', verb: { dict: '먹다' } });
    expect(analyze('추워서')).toMatchObject({ base: '춥다' });
    expect(analyze('카페에서요')).toMatchObject({ base: '카페', adds: [{ part: '에서' }, { part: '요' }] });
    expect(analyze('지우예요')).toMatchObject({ name: true });
    expect(analyze('뷁뷁')).toBeNull();
  });
  it('works from English, British or American, singular or plural, past or present', () => {
    for (const [q, ko] of [['philosophy', '철학'], ['neighbor', '이웃'], ['tomatoes', '토마토'], ['berries', undefined], ['went', '가다'], ['elevator', '엘리베이터'], ['movies', '영화']] as const) expect(search(q)[0]?.ko).toBe(ko);
  });
});

describe('the note for another assistant', () => {
  const l = () => { const x = fresh('en-ko'); x.prefs.reads = 'yes'; return x; };
  it('changes with the choices', () => {
    const cook = { ...l(), interests: ['food'] }, o = defaultOptions(cook);
    expect(assistantText(cook, { ...o, interests: true })).toMatch(/food and cooking/);
    expect(assistantText(cook, o)).not.toMatch(/cooking/);
    expect(assistantText(cook, o)).toContain('마늘, ma-neul');
    expect(assistantText(cook, { ...o, pronunciation: false })).toMatch(/마늘.*without romanization/s);
    expect(assistantText(cook, { ...o, depth: 'phrases' })).toContain('cheon-cheon-hi ha-se-yo');
    expect(assistantText(cook, { ...o, depth: 'korean' })).toMatch(/reply in simple conversational Korean/);
    expect(assistantText(cook, { ...o, reads: false })).toMatch(/pronunciation guide/);
  });
  it('never carries private words, names, timings or drafts', () => {
    const x = l();
    x.prefs.name = '비밀이름'; x.drafts = { idea: 'my divorce', 'talk:open': '비밀 이야기' }; x.pace = { 'make-type': [4321] };
    x.scenes = { hello: { at: 3, touched: 1, log: [{ step: 2, ko: '비밀 대화' }] } };
    x.phrases = [{ id: 'a', ko: '저는 요리를 좋아해요.', en: 'I like cooking.', idea: 'something private I typed', at: 1, source: 'frame' }];
    const all = assistantText(x, { depth: 'phrases', interests: true, reads: true, phrases: shareable(x).map((p) => p.ko) });
    for (const secret of ['비밀', 'divorce', '4321', 'private I typed']) expect(all).not.toContain(secret);
    expect(all).toContain('저는 요리를 좋아해요.');
  });
  it('only mentions phrases that were chosen', () => {
    const x = record(l(), { item: 'juseyo', skill: 'type', cue: 'c', ok: true, help: 'none', open: true });
    expect(shareable(x).map((p) => p.ko)).toContain('… 주세요');
    expect(assistantText(x, defaultOptions(x))).not.toContain('주세요');
  });
});
