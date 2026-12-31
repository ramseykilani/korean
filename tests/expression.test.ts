import { describe, expect, it } from 'vitest';
import { activeMoment, resumeTalk, saveTalk, takeTurn, type TalkKit } from '../src/core/talk.ts';
import { SCENES } from '../src/course/en-ko/index.ts';
import { conversationFor, personalExample } from '../src/course/en-ko/personal.ts';
import { fromIdea } from '../src/course/en-ko/frames.ts';
import { lessonPath, understoodPart } from '../src/course/en-ko/follow.ts';
import { ENGLISH, PUZZLED, rehearsalById, REPAIR } from '../src/course/en-ko/rehearsals.ts';
import { ASK_BACK, judge, landed } from '../src/lang/ko/index.ts';

const kit:TalkKit = { judge,landed,repair:REPAIR,askBack:ASK_BACK,puzzled:PUZZLED,english:ENGLISH };
const turn = (id:string,at:string,text:string,which=0,chance=.99) => {
  const r = rehearsalById(id)!;
  const state = {at,vars:{},last:r.moments[at].say[which],misses:0};
  return takeTurn(r,kit,state,text,{rnd:()=>chance});
};

describe('Take a personal detail from English through a real turn', () => {
  it.each([
    ['Hello, I’m Jordan. Nice to meet you.','안녕하세요. 저는 조던이에요. 만나서 반가워요.','hello.5','table','im','from'],
    ['Hi! My name is Maya.','안녕하세요. 저는 마야예요.','hello.5','table','im','from'],
    ['I’m Ben and I’m from Canada.','저는 벤이에요. 캐나다에서 왔어요.','hello.5','table','im','job'],
    ['Can I get an iced decaf latte with oat milk, please?','디카페인 아이스 라떼 한 잔 주세요. 우유는 오트 밀크로 바꿔 주세요.','coffee.2','cafe','juseyo','here'],
    ['Two large hot soy lattes to go please','따뜻한 라떼 큰 사이즈로 두 잔 주세요. 우유는 두유로 바꿔 주세요. 포장해 주세요.','coffee.2','cafe','juseyo','else'],
    ['I made your kimchi jjigae with my mom, and she loved it.','알려 주신 레시피로 엄마랑 김치찌개를 끓였는데 엄마가 정말 좋아하셨어요.','yesterday.2','monday','did','week'],
    ['I watched a movie with a friend.','친구랑 영화를 봤어요.','yesterday.2','monday','did','how'],
    ['I had coffee with my friend.','친구랑 커피를 마셨어요.','yesterday.2','monday','did','how'],
    ['I made kimchi stew with my dad.','아빠랑 김치찌개를 끓였어요.','yesterday.2','monday','did','how'],
  ])('%s', (en,ko,cue,id,item,at) => {
    const built = fromIdea(en)!;
    expect(built?.ko).toBe(ko);
    const p = {source:'frame' as const, at:1, id:'demo', ko, en:built.en, idea:en};
    const scene = SCENES.find(s => s.id === cue.split('.')[0])!;
    const step = scene.steps.find(s => 'id' in s && s.id===cue);
    if (step?.kind !== 'reply') throw new Error(cue);
    expect(judge(ko,step.expect).verdict).toBe('fine');
    expect(personalExample([p],cue,built.slot)?.ko).toBe(ko);
    const target = conversationFor(p);
    expect(target?.place.id).toBe(id);
    const r = rehearsalById(id)!, start=resumeTalk(id,r,target?.place)!;
    expect(JSON.stringify(target)).not.toContain(ko);
    for (const spoken of [false,true]) for (const chance of [0,.42,.999]) {
      const result=takeTurn(r,kit,start,ko,{spoken,rnd:()=>chance});
      expect(result).toMatchObject({kind:'moved',item,state:{at}});
      if (ko.includes('오트')) expect(result.says[0].en).toContain('oat milk');
      if (ko.includes('좋아하셨어요')) expect(result.says[0].en).toContain('glad');
      const back = saveTalk(id,r,result.state,false);
      expect(JSON.stringify(back)).not.toContain(ko);
      expect(resumeTalk(id,r,back)?.last).toEqual(result.state.last);
    }
  });
  it('never substitutes a different name just because a phrase is saved', () => {
    const p={...fromIdea('I am Jordan')!,at:1,id:'test',source:'frame' as const};
    expect(personalExample([p],'hello.5','마야')).toBeUndefined();
    expect(personalExample([p],'hello.5')).toBeUndefined();
    expect(personalExample([p],'hello.5','조던')?.ko).toBe(p.ko);
  });
  it('preserves time, two interests and a second sentence where the patterns permit it', () => {
    expect(fromIdea('I eat breakfast')?.ko).toBe('아침을 먹어요.');
    expect(fromIdea('I ate breakfast yesterday')?.ko).toBe('어제 아침을 먹었어요.');
    expect(fromIdea('I like cooking and philosophy')?.ko).toBe('저는 요리와 철학을 좋아해요.');
    const thanks = fromIdea('I’d like a latte, please. Thank you.')!;
    expect(thanks.ko).toBe('라떼 한 잔 주세요. 감사합니다.');
    expect(turn('cafe','hello',thanks.ko).state.at).toBe('temp');
    expect(fromIdea('My name is Jordan. Something the course cannot translate.')).toBeNull();
  });
  it.each(['I’m surprised', 'I’m at the airport', 'A latte without oat milk, please', 'I made your dinner with Sam and I hated it', 'I want a decaf but no milk'])('does not silently convert %s into a simpler positive request', q => {
    const result = fromIdea(q);
    expect(!result || !!result.missing).toBe(true);
  });
  it('takes a complete clause only as an explicit alternative and never drops a reversal', () => {
    const map=rehearsalById('cafe')!;
    const moment=activeMoment(map,{at:'hello',vars:{},misses:0,last:map.moments.hello.say[0]});
    const order='아이스 라떼 한 잔 주세요.';
    const extra=order+' 친구가 곧 올 거예요.';
    expect(turn('cafe','hello',extra).kind).toBe('puzzled');
    expect(understoodPart(moment,extra)).toBe(order);
    expect(understoodPart(moment,order+' 아니요, 취소할게요.')).toBeUndefined();
  });
  it('retains place and size across an intervening question and reload', () => {
    const first=turn('cafe','hello',fromIdea('A large latte to go please')!.ko);
    expect(first.state.at).toBe('temp');
    const map=rehearsalById('cafe')!;
    const resumed=resumeTalk('cafe',map,saveTalk('cafe',map,first.state,false))!;
    const second=takeTurn(map,kit,resumed,'아이스로 주세요.',{rnd:()=>0});
    expect(second.state.at).toBe('else');
  });
  it.each(['아이스 라떼 한 잔 주세요. 감사합니다.','디카페인 아이스 라떼 한 잔 주세요.','뜨거운 커피 주세요.'])('does not ask hot or iced again after %s', ko => {
    for (const at of ['hello','wait','recommend','soldout']) expect(turn('cafe',at,ko).state.at).toBe('here');
  });
  it('changes the lesson path without changing stored indices or showing fictional history', () => {
    const coffee=SCENES.find(s=>s.id==='coffee')!, yesterday=SCENES.find(s=>s.id==='yesterday')!;
    expect([...lessonPath(coffee,[{step:2,ko:'아이스 라떼 주세요.'}])]).toEqual([3,4]);
    expect([...lessonPath(coffee,[{step:2,ko:'커피 한 잔 주세요.'}])]).toEqual([]);
    expect([...lessonPath(yesterday,[{step:2,ko:'엄마랑 요리했어요.'}])]).toEqual([3,4]);
    expect([...lessonPath(yesterday,[{step:2,ko:'친구를 만났어요.'}])]).toEqual([]);
  });
});

describe('A full answer determines consent', () => {
  it.each(['괜찮아요. 다음에 올게요.','아니요. 다음에 올게요.','괜찮아요.','네, 다음에 올게요.','아뇨, 됐어요.'])('declines the alternative with %s', ko => {
    expect(turn('shop','none',ko)).toMatchObject({kind:'moved',item:'no-thanks',end:true,state:{at:'bye'}});
  });
  it('keeps an explicit acceptance and a price question distinct',()=>{
    expect(turn('shop','none','네, 그걸로 할게요.')).toMatchObject({kind:'moved',item:'take-this'});
    expect(turn('shop','none','그건 얼마예요?')).toMatchObject({kind:'moved',item:'how-much'});
    expect(turn('table','invite','네, 미안해요. 이번 주말은 좀 어려워요.',1)).toMatchObject({item:'cant',state:{at:'later'}});
  });
});
