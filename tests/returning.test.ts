import { describe, expect, it } from 'vitest';
import { DAY, record } from '../src/core/evidence.ts';
import { rememberRound, resumeReview, reviewRound, ROUND_GAP } from '../src/core/review.ts';
import { fresh, parseLearner } from '../src/core/store.ts';
import { pickTask } from '../src/core/select.ts';
import { needsPronunciation } from '../src/core/support.ts';
import { ITEMS, SCENES } from '../src/course/en-ko/index.ts';
import { nextUse } from '../src/course/en-ko/next-use.ts';
import { compose, copiedSound, LAYOUT, strokes, typingHint } from '../src/lang/ko/ime.ts';

const T = 100 * DAY;
const start = () => fresh('en-ko', T);
const write = {skill:'type',ok:true,help:'none',open:true} as const;

describe('Typing an example without a Korean layout', () => {
  it.each(['안녕하세요.', '저는 벤이에요.', '괜찮아요.', '값이 비쌌어요.', '의자에 앉았어요.', '커피 한 잔 주세요.'])('tracks the next key of %s at every partial composition', phrase => {
    let text = '', word:string[] = [], before = '';
    for (const j of strokes(phrase.slice(0,-1))) {
      const hint=typingHint(phrase,text);
      if (hint?.kind !== 'next') throw Error(`${text} lost the guide`);
      expect(hint.key.j).toBe(j);
      if (j===' ') {before=text+' ';word=[];} else word.push(j);
      text = before + compose(word);
    }
    expect(typingHint(phrase,text)?.kind).toBe('complete');
  });
  it('keeps alternate answers possible and never infers an answer without an example', () => {
    expect(typingHint('', '')).toBeUndefined();
    expect(typingHint('안녕하세요.', '안녕히')?.kind).toBe('different');
    expect(typingHint('안녕하세요.', '')).toMatchObject({kind:'next',key:{code:'KeyD',j:'ㅇ'}});
    expect(typingHint('비싸요.', '비')).toMatchObject({kind:'next',key:{code:'KeyT',shift:true}});
  });
  it('recognizes a copied sound only for the exact displayed example', () => {
    const guide = 'an-nyeong-ha-se-yo';
    for (const raw of [guide,guide.replaceAll('-','')]) {
      const composed=raw.split('-').map(s => compose([...s].map(k=>LAYOUT['Key'+k.toUpperCase()]))).join('-');
      expect(copiedSound('안녕하세요!',composed)).toBe(true);
      expect(copiedSound('안녕하세요.',raw)).toBe(true);
      expect(copiedSound(undefined,composed)).toBe(false);
      expect(copiedSound('안녕히 가세요.',composed)).toBe(false);
    }
  });
  it('uses writing evidence for this wording and gives an unknown phrase its own guide', () => {
    const l = ['im','nice','from'].reduce((s,item) => record(s,{...write, item,cue:item+'.1'},T),start());
    expect(needsPronunciation(l,'im',T,'im.1')).toBe(false);
    expect(needsPronunciation(l,'im',T,'im.2')).toBe(true);
    expect(needsPronunciation(l,undefined,T)).toBe(true);
    expect(needsPronunciation(l,'mine:coffee',T)).toBe(true);
    const later = record(l,{...write,item:'mine:coffee',cue:'mine:coffee'},T);
    expect(needsPronunciation(later,'mine:coffee',T)).toBe(false);
    expect(needsPronunciation(later,'mine:other',T)).toBe(true);
  });
});

describe('A stopping point is not a proficiency claim', () => {
  it('picks a real supported reply after a course of skips', () => {
    const l=start();
    for (const s of SCENES) l.scenes[s.id]={at:s.steps.length,finished:T,touched:T,log:[]};
    const next=nextUse(l,T);
    expect(next).toMatchObject({kind:'review',review:{skill:'say',intent:'first',support:'example'}});
    if (next.kind!=='review') throw Error();
    const task = resumeReview({...l,review:next.review},ITEMS);
    expect(task?.kind).toBe('make');
    expect(Object.keys(l.evidence)).toHaveLength(0);
  });
  it('offers transfer for a supported reply and a relevant conversation for a solo reply', () => {
    const l=record(start(),{...write,item:'juseyo',cue:'coffee.2',help:'text'},T);
    expect(nextUse(l,T)).toMatchObject({kind:'review',review:{intent:'transfer',item:'juseyo'}});
    const solo=record(l,{...write,item:'juseyo',cue:'coffee.2'},T+1);
    expect(nextUse(solo,T+1)).toMatchObject({kind:'conversation',id:'cafe'});
    expect(nextUse(solo,T+100*DAY).kind).not.toBe('conversation');
    l.phrases.push({id:'mine',ko:'저는 요리를 좋아해요.',en:'I like cooking.',source:'frame',at:T});
    expect(nextUse(l,T)).toMatchObject({kind:'phrase',phrase:{id:'mine'}});
  });
  it('restores only references for the right review, then allows another round after a break', () => {
    const l=start();
    const recent=ITEMS.map(i=>({item:i.id,skill:'say' as const,cue:i.make[0]?.id ?? i.id, text:'private line'}));
    l.introductions = Object.fromEntries(ITEMS.map(i=>[i.id,T]));
    const reviewed=rememberRound(l,{focus:'mix',touched:T,recent});
    const parsed=parseLearner(JSON.stringify(reviewed),'en-ko');
    if (!parsed.ok) throw Error(parsed.why);
    expect(JSON.stringify(parsed.learner.rounds)).not.toContain('private line');
    const round = reviewRound(parsed.learner,undefined,'mix',T+1);
    expect(round?.recent).toHaveLength(ITEMS.length);
    for (const extra of [false,true]) expect(pickTask(l,ITEMS,{recent:round!.recent,extra,now:T})).toBeNull();
    expect(reviewRound(parsed.learner,undefined,'hear',T+1)).toBeUndefined();
    expect(reviewRound(parsed.learner,{kind:'media',id:'market'},'mix',T+1)).toBeUndefined();
    expect(reviewRound(parsed.learner,undefined,'mix',T+ROUND_GAP)).toBeUndefined();
    expect(pickTask(l,ITEMS,{now:T+ROUND_GAP})).not.toBeNull();
    expect(nextUse(parsed.learner,T+1).kind).toBe('own');
  });
});
