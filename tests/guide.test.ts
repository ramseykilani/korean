import { describe, expect, it } from 'vitest';
import { DAY, declare, introduce, record } from '../src/core/evidence.ts';
import { closingTurn, openingTurn, understood } from '../src/core/guide.ts';
import { outsideReadiness, pickOutsideTask } from '../src/core/select.ts';
import { fresh, parseLearner } from '../src/core/store.ts';
import type { Learner, Observation, Scene } from '../src/core/types.ts';
import { EXCHANGES } from '../src/course/en-ko/exchanges.ts';
import { ITEMS, SCENES } from '../src/course/en-ko/index.ts';

const T = DAY * 400;
function through(scene: Scene, how: 'say' | 'type' | 'tap', help: 'none' | 'text' = 'text') {
  let l = fresh('en-ko', T);
  l.scenes[scene.id] = { at:scene.steps.length, log:[], touched:T, sample:{ko:'벤', en:'Ben'} };
  scene.steps.forEach((x, step) => {
    if ('item' in x) l = introduce(l, x.item, T);
    if (x.kind !== 'reply') return;
    l.scenes[scene.id].log.push({ step, how, ko:x.expect.slot ? '저는 벤이에요.' : x.expect.models[0].ko });
    if (how !== 'tap') l = record(l, { item:x.item, skill:how, ok:true, open:true, help, cue:x.id }, T);
  });
  return l;
}

describe('The path a learner gets without choosing exercises', () => {
  for (const scene of SCENES) it(scene.title + ' starts from an actual attempt and does not quiz someone who skipped or succeeded alone', () => {
    const plan = (l: Learner) => closingTurn(l, scene, EXCHANGES, T);
    for (const how of ['say','type'] as const) {
      const l = through(scene, how), turn = plan(l);
      const selected = EXCHANGES.find(x => x.reply.id === turn?.cue);
      expect(selected?.scene).toBe(scene.id);
      expect(selected?.step).toBeLessThan(scene.steps.length - 1);
      expect(plan(through(scene, how, 'none'))).toBeUndefined();
      l.scenes[scene.id].turn = turn;
      const parsed = parseLearner(JSON.stringify(l), 'en-ko');
      expect(parsed.ok && parsed.learner.scenes[scene.id].turn).toEqual(turn);
    }
    const skipped = through(scene, 'tap');
    expect(plan(skipped)).toBeUndefined();
    expect(outsideReadiness(skipped, scene, ITEMS, T)).toBe('none');
  });
  it('requires actual independent use before claiming someone is ready to speak in the world', () => {
    let l = fresh('en-ko', T);
    for (const i of ITEMS.filter(x => x.scene === 'coffee')) l = declare(l, i.id, ['hear','say'], 'know', T);
    expect(outsideReadiness(l, SCENES[3], ITEMS, T)).toBe('none');
  });
  it('returns to a familiar exchange after a gap, without breaking into a saved lesson or a new interest', () => {
    const l = through(SCENES[0], 'say');
    l.scenes.hello.finished = T;
    const start = (m: Learner, now = T + 200 * DAY) => openingTurn(m, SCENES[1], EXCHANGES, now);
    expect(start(l, T + 10000)).toBeUndefined();
    const first = start(l);
    expect(first).toMatchObject({ when:'opening', channel:'read' });
    expect(start({ ...l, current:'hello' })).toBeUndefined();
    expect(start({ ...l, today:{topic:'food',at:T + 200 * DAY} })).toBeUndefined();
    expect(start({ ...l, scenes:{ ...l.scenes, from:{ at:2, log:[], touched:T } } })).toBeUndefined();
    l.scenes.hello.revisited = { cue:first!.cue, at:T };
    expect(start(l)?.cue).not.toBe(first?.cue);
  });
  it('requires a fitting unaided answer after the audio ended, and hearing a prompt twice is still one prompt', () => {
    const x = EXCHANGES.find(x => x.reply.id === 'hello.7')!;
    const turn = { cue:x.reply.id, when:'closing', channel:'hear' } as const;
    const answer: Observation = { item:x.reply.item, skill:'say', cue:'r', ok:true, help:'none', open:true, verdict:'fine', by:'course' };
    expect(understood(x, turn, answer, true)).toMatchObject({ item:x.prompt!.item, skill:'hear', open:false, cue:x.prompt!.id });
    expect(understood(x, { ...turn, channel:'read' }, answer, true)?.skill).toBe('read');
    expect(understood(x, turn, answer, false)).toBeUndefined();
    for (const change of [{ help:'text' }, { help:'hint' }, { by:'self' }, { by:'model' }, { ok:false }, { verdict:'spelling' }] as const) {
      expect(understood(x, turn, { ...answer,...change }, true)).toBeUndefined();
    }
  });
  it('keeps a media return close to the actual topic even with many shared interests', () => {
    const l = fresh('en-ko', T);
    for (let i = 0; i < 30; i++) {
      const pick = pickOutsideTask(l, ['coffee'], ['food','people','travel'], ITEMS, { now:T });
      expect(pick?.kind !== 'mine' && pick?.item.scene).toBe('coffee');
    }
    expect(l.evidence).toEqual({});
  });
});
