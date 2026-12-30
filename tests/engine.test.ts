import { describe, expect, it } from 'vitest';
import { DAY, declare, evidenceFor, observe, reach, record, skillsOf, standing } from '../src/core/evidence.ts';
import { judgePace, keepPace, Stopwatch } from '../src/core/pace.ts';
import { nextScene, outsideReadiness, pickOutsideTask, pickTask, practiceMood, readyOutside, sceneState } from '../src/core/select.ts';
import { fresh, newer, parseLearner } from '../src/core/store.ts';
import type { Learner, Observation } from '../src/core/types.ts';
import { ITEMS, SCENES } from '../src/course/en-ko/index.ts';

const T = Date.UTC(2027, 0, 4, 9);
const obs = (o: Partial<Observation> = {}): Observation => ({ item: 'juseyo', skill: 'type', cue: 'juseyo.m1', ok: true, help: 'none', open: true, verdict: 'fine', by: 'course', ...o });
const reader = (): Learner => { const l = fresh('en-ko', T); l.prefs.reads = 'yes'; return l; };

describe('evidence', () => {
  it('the same right answer, with and without help, leads to different later practice', () => {
    const alone = record(reader(), obs(), T), helped = record(reader(), obs({ help: 'hint' }), T);
    const later = T + 1 * DAY, opts = { now: later, focus: 'type' as const, random: () => 0 };
    expect(pickTask(helped, ITEMS, opts)).toMatchObject({ kind: 'make', skill: 'type', item: { id: 'juseyo' } });
    expect(pickTask(helped, ITEMS, opts)!.why).toMatch(/help/);
    expect(pickTask(alone, ITEMS, opts)).toBeNull();
    expect(standing(evidenceFor(alone, 'juseyo', 'type'), later)).toBe('shown');
    expect(standing(evidenceFor(helped, 'juseyo', 'type'), later)).toBe('unsure');
  });
  it('comes back in a version not seen before', () => {
    const l = record(reader(), obs({ help: 'hint' }), T);
    const t = pickTask(l, ITEMS, { now: T + 2 * DAY, focus: 'type', random: () => 0 });
    expect(t?.kind === 'make' && t.cue.id).not.toBe('juseyo.m1');
  });
  it('keeps reading, hearing, typing and speaking apart', () => {
    let l = reader();
    for (let d = 0; d < 3; d++) l = record(l, obs({ skill: 'read', cue: `c${d}`, open: false }), T + d * 3 * DAY);
    expect(standing(evidenceFor(l, 'juseyo', 'read'), T + 7 * DAY)).toBe('shown');
    expect(evidenceFor(l, 'juseyo', 'hear')).toBeUndefined();
    expect(evidenceFor(l, 'juseyo', 'say')).toBeUndefined();
    expect(pickTask(l, ITEMS, { now: T + 7 * DAY, focus: 'hear' })).toMatchObject({ skill: 'hear' });
  });
  it('one lucky tap is weaker than an open answer', () => {
    expect(observe(undefined, obs({ open: false }), T).hold).toBeLessThan(observe(undefined, obs(), T).hold);
  });
  it('spaces out what holds, and brings back what slips', () => {
    let e = observe(undefined, obs(), T), at = T;
    const holds = [e.hold];
    for (let i = 0; i < 4; i++) { at += e.hold * DAY; e = observe(e, obs({ cue: `x${i}` }), at); holds.push(e.hold); }
    for (let i = 1; i < holds.length; i++) expect(holds[i]).toBeGreaterThan(holds[i - 1] * 1.5);
    expect(observe(e, obs({ ok: false }), at + DAY).hold).toBeLessThan(e.hold / 2);
  });
  it('repeating within minutes adds little', () => {
    const a = observe(undefined, obs(), T), b = observe(a, obs({ cue: 'other' }), T + 60_000);
    expect(b.hold).toBeLessThan(a.hold * 1.6);
  });
  it('managing after months away counts for the time away', () => {
    const e = observe(observe(undefined, obs(), T), obs({ cue: 'n' }), T + 90 * DAY);
    expect(e.hold).toBeGreaterThan(90);
  });
  it('time away lowers confidence and never records a failure', () => {
    const l = record(reader(), obs(), T), e = evidenceFor(l, 'juseyo', 'type')!;
    expect(standing(e, T + 365 * DAY)).toBe('unsure');
    expect(e.missed).toBe(0);
    expect(reach(e, T + 365 * DAY)).toBeLessThan(0.01);
  });
  it('“I know this” works at once, removes it from practice, and can be undone', () => {
    let l = record(reader(), obs({ ok: false }), T);
    expect(pickTask(l, ITEMS, { now: T + DAY, focus: 'type' })).not.toBeNull();
    l = declare(l, 'juseyo', ['type'], 'know', T);
    expect(standing(evidenceFor(l, 'juseyo', 'type'), T + 300 * DAY)).toBe('shown');
    expect(pickTask(l, ITEMS, { now: T + DAY, focus: 'type' })).toBeNull();
    l = declare(l, 'juseyo', ['type'], undefined, T);
    expect(pickTask(l, ITEMS, { now: T + DAY, focus: 'type' })).not.toBeNull();
    expect(declare(declare(reader(), 'shall', ['say'], 'know', T), 'shall', ['say'], undefined, T).evidence).toEqual({});
  });
});

describe('pace', () => {
  it('an interruption or a very long pause gives no reading at all', () => {
    let t = 1; const w = new Stopwatch(() => t);
    w.start(); t = 3001; expect(w.read()).toBe(3000);
    w.start(); t += 3 * 60_000; expect(w.read()).toBeNull();
    w.start(); w.interrupt(); t += 1000; expect(w.read()).toBeNull();
    expect(keepPace([1000], null)).toEqual([1000]);
  });
  it('a long interruption costs nothing', () => {
    expect(judgePace(Array(12).fill(2000), null)).toBeUndefined();
    expect(observe(undefined, obs({ pace: judgePace(Array(12).fill(2000), null) }), T).hold).toBe(observe(undefined, obs(), T).hold);
  });
  it('compares only with the learner’s own history, once there is enough', () => {
    expect(judgePace([2000, 2000], 20000)).toBeUndefined();
    expect(judgePace(Array(10).fill(2000), 2500)).toBe('usual');
    expect(judgePace(Array(10).fill(2000), 9000)).toBe('slow');
    expect(observe(undefined, obs({ pace: 'slow' }), T).hold).toBeLessThan(observe(undefined, obs(), T).hold);
  });
});

describe('choosing', () => {
  it('a new learner is offered the first scene and no practice', () => {
    expect(nextScene(reader(), SCENES, ITEMS)?.scene.id).toBe('hello');
    expect(pickTask(reader(), ITEMS)).toBeNull();
    expect(practiceMood(reader(), ITEMS)).toBe('none');
  });
  it('after a year away there is still no wall: one task at a time, never repeating itself', () => {
    let l = reader();
    for (const i of ITEMS) if (i.make.length) l = record(l, obs({ item: i.id, cue: i.make[0].id }), T);
    const recent: { item: string; cue: string; skill: 'hear' | 'read' | 'type' | 'say' }[] = [];
    for (let n = 0; n < 20; n++) {
      const t = pickTask(l, ITEMS, { now: T + 365 * DAY, recent })!;
      const id = t.kind === 'mine' ? '' : t.item.id;
      expect(recent.slice(0, 3).map((r) => r.item)).not.toContain(id);
      if (t.kind !== 'mine') recent.unshift({ item: id, cue: t.cue.id, skill: t.skill });
    }
  });
  it('interest changes what is offered, never what is believed', () => {
    let l = reader();
    l.scenes = { hello: { at: 1, log: [], finished: T, touched: T } };
    expect(nextScene(l, SCENES, ITEMS)?.scene.id).toBe('from');
    l = { ...l, interests: ['food'] };
    expect(nextScene(l, SCENES, ITEMS)?.scene.id).toBe('coffee');
    expect(l.evidence).toEqual({});
  });
  it('explicit curiosity today can reach across the whole course without erasing progress', () => {
    let l = reader();
    l.scenes = { hello: { at: 1, log: [], finished: T, touched: T } };
    l.today = { topic: 'ideas', at: T };
    expect(nextScene(l, SCENES, ITEMS, T)?.scene.id).toBe('think');
    l.today = { topic: 'shopping', at: T };
    expect(nextScene(l, SCENES, ITEMS, T)?.scene.id).toBe('pay');
    l.today = undefined;
    expect(nextScene(l, SCENES, ITEMS, T)?.scene.id).toBe('from');
  });
  it('reading alone never skips an unvisited scene, while preserving explicit skips and leaving known reading alone', () => {
    for (const s of SCENES) {
      let l = reader();
      const own = ITEMS.filter((i) => i.scene === s.id);
      for (const i of own) if (i.get.length) l = record(l, { item: i.id, skill: 'read', cue: 'test', ok: true, help: 'none', open: true }, T);
      expect(sceneState(l, s, ITEMS, T)).toBe('new');
      expect(pickTask(l, ITEMS, { now: T + 1000, focus: 'read' })).toBeNull();
      expect(pickTask(l, ITEMS, { now: T + 1000, focus: 'hear' })).not.toBeNull();
      expect(pickTask(l, ITEMS, { now: T + 1000, focus: 'say' })).not.toBeNull();
    }
    let onlyRead = reader();
    for (const i of ITEMS.filter((x) => x.scene === 'hello')) onlyRead = declare(onlyRead, i.id, ['read'], 'know', T);
    expect(sceneState(onlyRead, SCENES[0], ITEMS, T)).toBe('new');
    expect(nextScene(onlyRead, SCENES, ITEMS, T)?.scene.id).toBe('hello');
    let skipped = reader();
    for (const i of ITEMS.filter((x) => x.scene === 'hello')) skipped = declare(skipped, i.id, skillsOf(i), 'know', T);
    expect(sceneState(skipped, SCENES[0], ITEMS, T)).toBe('known');
    expect(nextScene(skipped, SCENES, ITEMS, T)?.scene.id).toBe('from');
  });
  it('distinguishes heard+typed from heard+spoken for outside invitations without gating on a microphone', () => {
    for (const s of SCENES.filter((x) => x.outside)) {
      let typed = reader(), spoken = reader();
      for (const i of ITEMS.filter((x) => x.scene === s.id)) {
        if (i.get.length) {
          typed = record(typed, { item: i.id, skill: 'hear', cue: 'c', ok: true, help: 'none', open: true }, T);
          spoken = record(spoken, { item: i.id, skill: 'hear', cue: 'c', ok: true, help: 'none', open: true }, T);
        }
        if (i.make.length) {
          typed = record(typed, { item: i.id, skill: 'type', cue: 'c', ok: true, help: 'none', open: true }, T);
          spoken = record(spoken, { item: i.id, skill: 'say', cue: 'c', ok: true, help: 'none', open: true }, T);
        }
      }
      expect(outsideReadiness(typed, s, ITEMS, T)).toBe('typed');
      expect(readyOutside(typed, s, ITEMS, T)).toBe(true);
      expect(outsideReadiness(spoken, s, ITEMS, T)).toBe('spoken');
    }
  });
  it('offers an optional unfamiliar exchange related to an outside suggestion without altering evidence', () => {
    const l = { ...reader(), suggested: { kind: 'media' as const, id: 'kitchen', at: T } };
    const t = pickOutsideTask(l, ['coffee', 'here', 'hello'], ['food', 'travel'], ITEMS, { now: T, random: () => 0 });
    expect(t).not.toBeNull();
    expect(l.evidence).toEqual({});
  });
  it('carries on from wherever someone last finished, then comes round to what they passed over', () => {
    const l = reader();
    l.scenes = { here: { at: 1, log: [], finished: T, touched: T } };
    expect(nextScene(l, SCENES, ITEMS)?.scene.id).toBe('pay');
    for (const s of SCENES.slice(5)) l.scenes[s.id] = { at: 1, log: [], finished: T, touched: T };
    expect(nextScene(l, SCENES, ITEMS)?.scene.id).toBe('hello');
  });
  it('someone who can’t read yet is only asked to listen and speak', () => {
    let l = record(fresh('en-ko', T), obs({ ok: false }), T);
    for (let i = 0; i < 20; i++) expect(['hear', 'say']).toContain(pickTask(l, ITEMS, { now: T + DAY })!.skill);
  });
});

describe('the saved record', () => {
  it('survives a round trip', () => {
    const l = { ...record(reader(), obs(), T), suggested: { kind: 'media' as const, id: 'kitchen', at: T } };
    const r = parseLearner(JSON.stringify(l), 'en-ko');
    expect(r.ok && r.learner).toEqual(l);
  });
  it('refuses a record from another course', () => {
    const r = parseLearner(JSON.stringify({ ...record(reader(), obs(), T), course: 'en-ja' }), 'en-ko');
    expect(r.ok).toBe(false);
    expect(!r.ok && r.why).toMatch(/different course/);
  });
  it('refuses nonsense and repairs partial data', () => {
    expect(parseLearner('nope', 'en-ko').ok).toBe(false);
    expect(parseLearner('{"schema":1}', 'en-ko').ok).toBe(false);
    const r = parseLearner({ schema: 1, course: 'en-ko', evidence: { a: { hear: 'x' }, b: { hear: { hold: 1, at: 2 } } }, phrases: [3] }, 'en-ko');
    expect(r.ok && Object.keys(r.learner.evidence)).toEqual(['b']);
    expect(r.ok && r.learner.phrases).toEqual([]);
  });
  it('an empty copy never replaces a real one', () => {
    const real = record(reader(), obs(), T), empty = fresh('en-ko', T + DAY);
    expect(newer(real, empty)).toBe(real);
    expect(newer(empty, real)).toBe(real);
  });
});
