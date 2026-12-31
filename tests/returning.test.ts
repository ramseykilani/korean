import { describe, expect, it } from 'vitest';
import { DAY, record } from '../src/core/evidence.ts';
import { rememberRound, resumeReview, reviewRound, ROUND_GAP } from '../src/core/review.ts';
import { fresh, parseLearner } from '../src/core/store.ts';
import { pickTask } from '../src/core/select.ts';
import { needsPronunciation } from '../src/core/support.ts';
import { ITEMS, SCENES } from '../src/course/en-ko/index.ts';
import { nextUse } from '../src/course/en-ko/next-use.ts';
import { usedInConversation } from '../src/course/en-ko/personal.ts';
import { heardPart, needsRoom } from '../src/lang/ko/utterance.ts';
import { compose, copiedSound, LAYOUT, strokes, typingHint } from '../src/lang/ko/ime.ts';

const T = 100 * DAY;
const start = () => fresh('en-ko', T);
const write = {skill:'type',ok:true,help:'none',open:true} as const;

describe('Leaving room to finish a thought', () => {
  it('recognizes a clipped beginning or ending, not a learner choosing different words', () => {
    const example = '하나는 먹고 가고, 하나는 포장해 주세요.';
    expect(needsRoom(example)).toBe(true);
    expect(needsRoom('네, 갈게요.')).toBe(false);
    expect(needsRoom('엄마랑 김치찌개를 끓였는데 엄마가 정말 좋아하셨어요.')).toBe(true);
    expect(heardPart(example,'하나는 포장해 주세요')).toMatchObject({start:1,end:1});
    expect(heardPart(example,'하나는 먹고 가고')).toMatchObject({start:0,end:0});
    expect(heardPart(example,example)).toBeUndefined();
    expect(heardPart(example,'두 개 다 포장해 주세요.')).toBeUndefined();
    expect(heardPart(undefined,'하나는 먹고 가고')).toBeUndefined();
  });
});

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
  it('keeps guiding the Korean around names and numbers, even after a partial paste', () => {
    const example='저는 Nia입니다.';
    expect(typingHint(example,'저는 ')).toEqual({kind:'literal',text:'Nia'});
    expect(typingHint(example,'저는 N')).toEqual({kind:'literal',text:'ia'});
    expect(typingHint(example,'저는 Nia')).toMatchObject({kind:'next',syllable:'입'});
    expect(typingHint(example,'저는 Nia입니다')).toEqual({kind:'complete'});
    expect(typingHint('3시예요.','')).toEqual({kind:'literal',text:'3'});
    expect(typingHint('3시예요.','3')).toMatchObject({kind:'next',syllable:'시'});
  });
  it('can recover a shared prefix, including the middle of a syllable', () => {
    for (const [example,wrong,prefix] of [
      ['저는 Nia입니다.','저는 니','저는 '],
      ['저는 클레어예요.','저는 클리','저는 클ㄹ'],
      ['네.','네 네','네']
    ]) {
      expect(typingHint(example,wrong)).toEqual({kind:'different',prefix});
      expect(typingHint(example,prefix)?.kind).not.toBe('different');
    }
  });
  it('can explain a missing Shift, without overwriting any other difference', () => {
    expect(typingHint('저는 클레어예요.', '저는 클레어에요')).toMatchObject({kind:'shift',got:'ㅔ',key:{j:'ㅖ',code:'KeyP'},text:'저는 클레어예요'});
    expect(typingHint('저는 클레어예요.', '저는 클레어에요안녕')?.kind).toBe('different');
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
  it('doesn’t immediately suggest repeating the phrase or conversation just used', () => {
    const l=record(start(),{...write,item:'juseyo',cue:'coffee.2'},T);
    l.phrases=[{id:'drink',ko:'커피 한 잔 주세요.',en:'One coffee, please.',source:'frame',at:T-DAY}];
    expect(nextUse(l,T).kind).toBe('phrase');
    const done=usedInConversation(l,'커피 한잔 주세요','cafe',T);
    expect(done.evidence).toEqual(l.evidence);
    expect(done.introductions?.['mine:drink']).toBe(T);
    expect(nextUse(done,T+1).kind).toBe('review');
    expect(nextUse(done,T+ROUND_GAP).kind).toBe('phrase');
    expect(usedInConversation(l,'커피 두 잔 주세요',undefined,T)).toBe(l);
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
