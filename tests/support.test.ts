import { describe, expect, it } from 'vitest';
import { DAY, declare, introduce, met, record, standing } from '../src/core/evidence.ts';
import { fresh, isBlank, merge, parseLearner } from '../src/core/store.ts';
import { choiceObservation, handlesScript, needsPronunciation, showReply, teachFirst, varyListening } from '../src/core/support.ts';
import { pickTask } from '../src/core/select.ts';
import type { Learner, Observation } from '../src/core/types.ts';
import { ITEMS, SCENES } from '../src/course/en-ko/index.ts';
import { conversationLevel } from '../src/course/en-ko/assistant.ts';
import { fillName, judge, romanize, withName } from '../src/lang/ko/index.ts';
import { missingName, nameInHangul, validName } from '../src/lang/ko/names.ts';

const T = DAY * 49;
const start = () => fresh('en-ko', T);
const attempt = (o: Partial<Observation> = {}): Observation => ({
  item: 'hello', cue: 'hello.1', skill: 'hear', open: false, ok: true, help: 'none', ...o,
});
const allThree = (l: Learner, o: Partial<Observation>) =>
  ['hello', 'im', 'nice'].reduce((state, item) => record(state, attempt({ item, cue: item + '.1', ...o }), T), l);

describe('Learning an expression before being asked about it', () => {
  it('waits for an independent success before changing a listening example', () => {
    const seen = introduce(start(), 'im', T);
    const vary = (l: Learner) => varyListening(l, 'im', 'im.name', T);
    expect(vary(seen)).toBe(false);
    for (const help of ['hint', 'text', 'answer'] as const) {
      expect(vary(record(seen, attempt({ item: 'im', skill: 'say', open: true, help }), T))).toBe(false);
    }
    const spoken = record(seen, attempt({ item: 'im', skill: 'say', open: true }), T);
    expect(vary(spoken)).toBe(true);
    expect(varyListening(spoken, 'im', 'im.name', T + 200 * DAY)).toBe(false);
    expect(vary(record(spoken, attempt({ item: 'im', cue: 'im.name' }), T))).toBe(false);
    expect(vary(record(spoken, attempt({ item: 'im', ok: false }), T))).toBe(false);
    expect(vary(declare(spoken, 'im', ['hear'], 'more', T))).toBe(false);
  });
  it('uses just a new name for the first check before asking about relationships', () => {
    const seen = introduce(start(), 'im', T);
    const select = (l: Learner, now = T) => pickTask(l, ITEMS, { now, focus: 'hear', random: () => 0.7 });
    const task = select(seen);
    if (task?.kind !== 'get') throw Error('Missing first check');
    expect(task.cue.line.ko).toBe('저는 마야예요.');
    const tried = record(seen, attempt({ item: 'im', cue: 'im.name' }), T);
    const later = select(tried, T + 3 * DAY);
    if (later?.kind !== 'get') throw Error('Missing later listening check');
    expect(later.cue.id).not.toBe('im.name');
  });
  it('introduces every first encounter including direct links into later lessons', () => {
    for (const s of SCENES) for (const step of s.steps) {
      if (step.kind === 'catch' || step.kind === 'read') expect(teachFirst(start(), step.item, step.kind === 'read' ? 'read' : 'hear', true, T)).toBe(true);
      if (step.kind === 'reply') expect(showReply(start(), step.item)).toBe(true);
    }
  });
  it('revisits a demonstration without inventing a success or a failure', () => {
    const l = introduce(start(), 'hello', T);
    expect(met(l, 'hello')).toBe(true);
    expect(l.evidence).toEqual({});
    expect(l.pace).toEqual({});
    expect(teachFirst(l, 'hello', 'hear', true, T)).toBe(true);
    expect(teachFirst(l, 'hello', 'hear', false, T)).toBe(false);
    expect(showReply(l, 'hello')).toBe(true);
    expect(showReply(l, 'hello', 'say')).toBe(false);
    expect(showReply(l, 'hello', undefined, true)).toBe(false);
    expect(pickTask(l, ITEMS, { now: T, focus: 'hear' })).toMatchObject({ item: { id: 'hello' } });
  });
  it('offers a useful example again after a miss and then allows another attempt', () => {
    const l = record(introduce(start(), 'hello', T), attempt({ ok: false }), T + 1);
    expect(teachFirst(l, 'hello', 'hear', false, T + 2)).toBe(true);
    expect(teachFirst(introduce(l, 'hello', T + 3), 'hello', 'hear', false, T + 4)).toBe(false);
  });
  it('does not block people who already know the expression', () => {
    const l = declare(start(), 'hello', ['hear', 'say'], 'know', T);
    expect(teachFirst(l, 'hello', 'hear', true, T)).toBe(false);
    expect(showReply(l, 'hello')).toBe(false);
    expect(teachFirst(l, 'hello', 'read', true, T)).toBe(true);
  });
  it('separates a first tap and differently worded independent evidence', () => {
    const once = record(start(), attempt(), T);
    expect(teachFirst(once, 'hello', 'hear', true, T)).toBe(true);
    const repeats = record(record(once, attempt(), T + DAY * 2), attempt(), T + DAY * 4);
    expect(standing(repeats.evidence.hello.hear, T + DAY * 4)).toBe('unsure');
    const other = record(repeats, attempt({ cue: 'hello.g2' }), T + DAY * 5);
    expect(standing(other.evidence.hello.hear, T + DAY * 5)).toBe('shown');
    expect(teachFirst(other, 'hello', 'hear', true, T + DAY * 5)).toBe(false);
  });
  const choice = { item: 'im', cue: 'im.g2', skill: 'hear', correct: true, heard: true, help: 'none', guessed: false } as const;
  it('reveals, guesses, interrupted sound and a transcript never prove listening', () => {
    for (const event of [{ correct: undefined }, { guessed: true }, { guessed: true, correct: false }, { heard: false }, { help: 'text' as const }]) {
      expect(choiceObservation({ ...choice, ...event })).toBeUndefined();
    }
    expect(choiceObservation({ ...choice, help: 'hint' })).toMatchObject({ help: 'hint', open: false });
    expect(choiceObservation({ ...choice, help: 'hint', correct: false })).toBeUndefined();
    expect(choiceObservation({ ...choice, correct: false })).toMatchObject({ ok: false });
    expect(choiceObservation({ ...choice, skill: 'read', heard: false })).toMatchObject({ skill: 'read' });
  });
});

describe('Automatic reading support', () => {
  it('starts with sound cues and does not infer literacy from listening, visits or copying', () => {
    const l = start();
    l.prefs.reads = 'yes'; l.prefs.roman = false; // an old setting, not a skill assessment
    for (const o of [{ skill: 'say', open: true }, { skill: 'type', open: true, help: 'text' }, { skill: 'hear' }] as Partial<Observation>[]) {
      const next = allThree(l, o);
      expect(handlesScript(next, T)).toBe(false);
      expect(needsPronunciation(next, 'hello', T)).toBe(true);
    }
  });
  it('offers reading practice on familiar material without a placement test', () => {
    const l = ['hello','nice','im'].reduce((state, id) => introduce(state, id, T), start());
    const pool = ITEMS.filter((i) => i.id === 'hello');
    const tried = record(record(l, attempt(), T), attempt({ skill: 'say', open: true }), T);
    expect(pickTask(tried, pool, { now: T, random: () => 0 })).toMatchObject({ skill: 'read' });
  });
  it('fades help only with independent written evidence and restores it when needed', () => {
    const l = allThree(start(), { skill: 'type', open: true });
    expect(handlesScript(l, T)).toBe(true);
    expect(needsPronunciation(l, 'hello', T)).toBe(false);
    expect(needsPronunciation(l, 'stay', T)).toBe(true);
    const hard = record(l, attempt({ skill: 'read', ok: false }), T + 1);
    expect(needsPronunciation(hard, 'hello', T + 1)).toBe(true);
    expect(needsPronunciation(l, 'hello', T + DAY * 40)).toBe(true);
  });
});

describe('Saved lessons and returning learners', () => {
  it('loads an older file and round-trips an introduction and detour separately from skill evidence', () => {
    const l = start();
    expect(parseLearner(l, l.course)).toEqual({ ok: true, learner: l });
    const next = introduce(l, 'hello', T + 1);
    next.scenes.hello = { at: 3, touched: T, followup: 'hello.3', log: [], sample: { ko:'벤', en:'Ben' } };
    expect(parseLearner(JSON.stringify(next), l.course)).toEqual({ ok: true, learner: next });
    expect(isBlank(next)).toBe(false);
  });
  it('combines new encounters immutably while respecting erase and restore boundaries', () => {
    const a = introduce(start(), 'hello', T + 1), b = introduce(start(), 'im', T + 2);
    const together = merge(a, b);
    expect(together.introductions).toEqual({ hello:T + 1, im:T + 2 });
    expect(b.introductions).toEqual({ im:T + 2 });
    const clean = { ...start(), updated:T + 3, epoch:T + 3 };
    expect(isBlank(merge(together, clean))).toBe(true);
    expect(merge(together, introduce(clean, 'nice', T + 5)).introductions).toEqual({ nice:T + 5 });
  });
});

describe('Conversations after a lesson', () => {
  it('does not promote a spectator or send their drafts and personal details', () => {
    const l = start();
    for (const s of SCENES) l.scenes[s.id] = { at:s.steps.length, log:[], touched:T, finished:T };
    l.prefs.name = 'Private name';
    l.drafts.note = 'Private sentence';
    const guided = allThree(l, { skill:'say', open:true, help:'text' });
    expect(conversationLevel(guided, T)).toBe(conversationLevel(start(), T));
    const typed = allThree(l, { skill:'type', open:true });
    expect(conversationLevel(typed, T)).toContain('Speaking level uncertain');
    const spoken = allThree(typed, { skill:'say', open:true });
    expect(conversationLevel(spoken, T)).toContain('Has spoken independently');
    expect(conversationLevel(spoken, T)).not.toContain('Private');
    expect(conversationLevel(spoken, T).length).toBeLessThanOrEqual(300);
  });
  it('makes two independent listening examples possible for each spoken course ability', () => {
    for (const i of ITEMS.filter((x) => x.scene !== 'letters' && x.get.length)) {
      const audio = i.get.filter((c) => !c.look);
      expect(new Set(audio.map((c) => c.line.ko)).size, i.id).toBeGreaterThanOrEqual(2);
      expect(audio.every((c) => !!c.line.en), i.id).toBe(true);
    }
  });
});

describe('Names and sounds', () => {
  const st = SCENES[0].steps.find((x) => x.kind === 'reply' && x.expect.slot === 'name');
  if (st?.kind !== 'reply') throw new Error('Missing name exercise');
  const pattern = st.expect;
  it.each([['Ben', '벤', '저는 벤이에요.'], ['Ramsey', '램지', '저는 램지예요.'], ['Jiwoo','지우','저는 지우예요.'], ['Ji-u','지우','저는 지우예요.']])('keeps the English spelling for %s', (name, ko, sentence) => {
    expect(nameInHangul(name)).toBe(ko);
    expect(withName(pattern, ko, name).models[0]).toMatchObject({ ko:sentence, en:`I’m ${name}.` });
    expect(judge(sentence, withName(pattern, ko)).verdict).toBe('fine');
  });
  it('preserves an unfamiliar spelling, including a second name', () => {
    expect(fillName(pattern.models[0].ko, 'Ben Rivera')).toBe('저는 Ben Rivera입니다.');
    expect(fillName(pattern.models[0].ko, 'Zoë')).toBe('저는 Zoë입니다.');
    expect(validName('  ')).toBe(false);
    expect(validName('저는')).toBe(false);
    expect(validName('ㅈ')).toBe(false);
  });
  it.each(['저는 예요.', '저는 이에요.', '저는 입니다', '저는', '전 예요', '저는 ○○예요.', '안녕하세요. 저는예요.'])('does not accept a dropped name in %s', (text) => {
    expect(missingName(text)).toBe(true);
    for (const spoken of [false, true]) expect(judge(text, withName(pattern, '벤'), { spoken }).verdict).toBe('wrong');
  });
  it('makes unfamiliar spellings and sound changes visible at syllable boundaries', () => {
    expect(romanize('지우', true)).toBe('ji-u');
    expect(romanize('서연이에요', true)).toBe('seo-yeo-ni-e-yo');
    expect(romanize('이름이', true)).toBe('i-reu-mi');
    expect(romanize('없어요', true)).toBe('eop-sseo-yo');
    expect(romanize('마늘', true)).toBe('ma-neul');
  });
});
