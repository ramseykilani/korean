import { describe, expect, it } from 'vitest';
import { SCENES } from '../src/course/en-ko/index.ts';
import { changeFor, contextFor, teachingContext } from '../src/course/en-ko/line-context.ts';
import { analyze, romanize } from '../src/lang/ko/index.ts';
import { metCue } from '../src/core/support.ts';
import { fresh } from '../src/core/store.ts';

describe('one idea can take more than one form', () => {
  const minho = { ko:'안녕하세요. 저는 민호라고 합니다.', en:'Hello. My name is Minho.', who:'minho' };
  it('connects both sides of the word break to the same change in register', () => {
    const change = changeFor(minho,'민호라고');
    expect(change).toEqual(changeFor(minho,'합니다'));
    expect(change?.span).toEqual('라고 합니다');
    expect(change?.earlier.ko).toBe('저는 지우예요.');
    expect(romanize(change!.span, true)).toBe('ra-go ham-ni-da');
    expect(changeFor(minho,'저는')).toBeUndefined();
    expect(changeFor(minho,'안녕하세요')).toBeUndefined();
    expect(teachingContext(minho)).toContain('저는 지우예요.');
    expect(teachingContext({ko:'저는 민호라고 합니다.', en:'An unrelated example'})).toBe('');
  });
  it('can connect a short focus to the whole polite question', () => {
    const q = {ko:'성함이 어떻게 되세요?', en:'May I ask your name?'};
    for (const part of ['성함이','어떻게','되세요']) {
      expect(changeFor(q,part)?.earlier.ko).toBe('이름이 뭐예요?');
    }
    const l = fresh('en-ko'); l.forms = {'hello.4':1};
    expect(metCue(l,'name-q','hello.4')).toBe(true);
    expect(metCue(l,'name-q','hello.8')).toBe(false);
  });
  it('separates the name and the ending for other names, too', () => {
    expect(analyze('민호라고')).toMatchObject({base:'민호', en:'Minho', adds:[{part:'라고'}]});
    expect(analyze('서연이라고')).toMatchObject({base:'서연', en:'Seoyeon', adds:[{part:'이라고'}]});
    expect(analyze('민호이라고')?.name).toBeFalsy();
    expect(analyze('뭐라고')?.name).toBeFalsy();
  });
  it('compares only to a real earlier example from the same lesson, even if the learner started there', () => {
    for (const scene of SCENES) {
      const earlier = new Set<string>();
      let found = false;
      for (const step of scene.steps) {
        if (step.kind === 'aside') continue;
        const line = step.kind === 'reply' ? step.expect.models[0] : step.line;
        const context = contextFor(line);
        if (context?.guide?.[2]) {
          found = true;
          expect(earlier.has(context.earlier!.ko)).toBe(true);
          expect(teachingContext(line)).toContain(context.earlier!.ko);
          expect(teachingContext(line)).not.toContain('{name}');
        }
        earlier.add(line.ko);
      }
      expect(found,scene.id).toBe(true);
    }
  });
});
