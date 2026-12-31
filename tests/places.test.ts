import { describe, expect, it } from 'vitest';
import { DAY, introduce, record } from '../src/core/evidence.ts';
import { bookmark, metForm, resumeReview } from '../src/core/review.ts';
import { pickTask, type Task } from '../src/core/select.ts';
import { fresh, merge, parseLearner } from '../src/core/store.ts';
import { modelNeeded, rememberTalk, resumeTalk, saveTalk, talkPlace } from '../src/core/talk.ts';
import { ITEMS, SCENES } from '../src/course/en-ko/index.ts';
import { REHEARSALS } from '../src/course/en-ko/rehearsals.ts';
import type { Learner } from '../src/core/types.ts';

const T = 1700000000000;
const roundTrip = (l: Learner) => {
  const result = parseLearner(JSON.stringify(l), l.course);
  if (!result.ok) throw Error(result.why);
  return result.learner;
};

describe('Remember what was on the screen separately from what the person can do', () => {
  it('teaching hello does not prepare someone for a test on goodbye', () => {
    const item = ITEMS.find(i => i.id === 'hello')!, scene = SCENES[0];
    const l = introduce(fresh('en-ko', T), item.id, T, 'hello.1');
    const goodbye: Task = { kind:'get', skill:'hear', item, cue:item.get.find(c => c.line.ko.includes('가세요'))!, why:'' };
    expect(metForm(l, goodbye, scene)).toBe(false);
    const seen = introduce(l, item.id, T+1, goodbye.cue.id);
    const later = merge(l, roundTrip(seen));
    expect(metForm(later, goodbye, scene)).toBe(true);
    expect(later.evidence).toEqual({});
    const pick = pickTask(later, ITEMS, { now:T+DAY, focus:'hear', random:() => .1 });
    expect(pick?.kind === 'get' && pick.cue.id).toBe(goodbye.cue.id);
    expect(merge(later, { ...fresh('en-ko', T+DAY), epoch:T+DAY }).forms).toBeUndefined();
  });
  it('restores the exact prompt and focus without mistaking one outing for another', () => {
    let count = 0;
    for (const item of ITEMS) {
      for (const task of [
        ...item.make.map(cue => ({ item, kind:'make' as const, cue, skill:'say' as const, why:'' })),
        ...item.get.map(cue => ({ item, kind:'get' as const, cue, skill:'read' as const, why:'' })),
      ]) {
        const from = { kind:'media' as const, id:'kitchen' };
        const l = roundTrip({ ...fresh('en-ko', T), review:bookmark(task, 'mix', from, T) });
        const again = resumeReview(l, ITEMS, from);
        expect(again && bookmark(again,'mix',from,T)).toEqual(l.review);
        expect(resumeReview(l, ITEMS, { ...from, id:'another' })).toBeUndefined();
        expect(resumeReview(l, [], from)).toBeUndefined();
        count++;
      }
    }
    expect(count).toBeGreaterThan(200);
  });
  it('does not cycle indefinitely through the same items in a sitting', () => {
    let l = fresh('en-ko', T);
    for (const item of ITEMS.slice(0, 6)) l = introduce(l, item.id, T);
    const recent = ITEMS.slice(0,6).map(i => ({ item:i.id, cue:'', skill:'hear' as const }));
    expect(pickTask(l, ITEMS, { now:T+DAY, recent })).toBeNull();
  });
  for (const map of REHEARSALS) it('guides and preserves every branch of ' + map.id + ' without copying its script', () => {
    const l = fresh('en-ko', T);
    for (const [at, moment] of Object.entries(map.moments)) {
      expect(modelNeeded(l, moment)).toBe(!moment.end);
      for (const last of moment.say) {
        const state = { at, vars:{ order:true }, last, misses:0 };
        const rehearsal = saveTalk(map.id, map, state, true, T);
        if (moment.end) { expect(rehearsal).toBeUndefined(); continue; }
        const stored = roundTrip({ ...l, rehearsal });
        expect(JSON.stringify(stored.rehearsal)).not.toContain(last.ko);
        expect(resumeTalk(map.id, map, stored.rehearsal)).toEqual(state);
        expect(resumeTalk('another', map, rehearsal)).toBeUndefined();
      }
    }
  });
  it('keeps a bookmark per conversation across a detour and removes only the one that ended', () => {
    const entry = (id:string) => {
      const map = REHEARSALS.find(r=>r.id === id)!;
      const state = {at:map.start,last:map.moments[map.start].say[0],vars:{},misses:0};
      return saveTalk(id,map,state,true,T)!;
    };
    const first = entry('plans'), second = entry('monday'), third = entry('cafe');
    let l = fresh('en-ko',T);
    for (const p of [first,second,third,first,second]) l = roundTrip(rememberTalk(l,p.id,p));
    expect(l.pausedTalks).toHaveLength(2);
    expect(JSON.stringify(l.pausedTalks)).not.toMatch(/[가-힣]/);
    expect(l.rehearsal).toEqual(second);
    l = roundTrip(rememberTalk(l,'monday'));
    expect(talkPlace(l,'monday')).toBeUndefined();
    expect(talkPlace(l,'cafe')).toEqual(third);
    expect(talkPlace(l,'plans')).toEqual(first);
  });
  it('leaves room for an independent reply after a supported order', () => {
    const map = REHEARSALS.find(r => r.id === 'cafe')!;
    const event = { item:'juseyo', skill:'say' as const, cue:'coffee.2', ok:true, help:'text' as const, open:true };
    const side = record(fresh('en-ko',T), {...event,item:'have-q'}, T);
    expect(modelNeeded(side, map.moments[map.start])).toBe(true);
    const l = record(side, event, T);
    expect(modelNeeded(l, map.moments[map.start])).toBe(false);
    expect(modelNeeded(record(l, { ...event, ok:false }, T+DAY), map.moments[map.start])).toBe(true);
  });
});
