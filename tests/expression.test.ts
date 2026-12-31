import { describe, expect, it } from 'vitest';
import { activeMoment, resumeTalk, saveTalk, takeTurn, type TalkKit } from '../src/core/talk.ts';
import { ITEMS, SCENES } from '../src/course/en-ko/index.ts';
import { conversationFor, personalExample, savedIntroduction } from '../src/course/en-ko/personal.ts';
import { alignedPieces, fromIdea, knownParts } from '../src/course/en-ko/frames.ts';
import { forTwo, menuOptions, milks } from '../src/course/en-ko/details.ts';
import { lessonPath, understoodPart } from '../src/course/en-ko/follow.ts';
import { ENGLISH, PUZZLED, REHEARSALS, rehearsalById, REPAIR } from '../src/course/en-ko/rehearsals.ts';
import { ASK_BACK, judge, landed } from '../src/lang/ko/index.ts';

const kit:TalkKit = { judge,landed,repair:REPAIR,askBack:ASK_BACK,puzzled:PUZZLED,english:ENGLISH };
const turn = (id:string,at:string,text:string,which=0,chance=.99) => {
  const r = rehearsalById(id)!;
  const state = {at,vars:{},last:r.moments[at].say[which],misses:0};
  return takeTurn(r,kit,state,text,{rnd:()=>chance});
};

describe('Take a personal detail from English through a real turn', () => {
  it('checks unrelated course replies against the introduction as a group', () => {
    const name = rehearsalById('table')!.moments.name.on[0].expect;
    const others = [
      ...ITEMS.flatMap(i => i.make.map(q => q.expect)),
      ...SCENES.flatMap(s => s.steps.flatMap(q => q.kind==='reply' ? [q.expect] : [])),
      ...REHEARSALS.flatMap(r => Object.values(r.moments).flatMap(m => m.on.map(b => b.expect))),
    ].filter(q => !q.slot).flatMap(q => q.models.map(line => line.ko));
    const unrelated = new Set([...others, '그건 좋은 생각이에요.', '총 사천 원이에요.', '회의는 열 시예요.']);
    expect([...unrelated].filter(line => judge(line,name).verdict==='fine')).toEqual([]);
    // A name can look like an amount or a thing. An explicit introduction
    // still works, as does the name the learner actually chose.
    for (const line of ['제 이름은 이원이에요.', '저는 밥이에요.', '저는 이은지예요.', '엘리자베스예요.'])
      expect(judge(line,name).verdict,line).toBe('fine');
  });
  it('asks about the interest just shared and skips a job question even after a pause', () => {
    const r=rehearsalById('table')!;
    const first=turn('table','hello','안녕하세요 저는 벤이에요 선생님이에요');
    expect(first).toMatchObject({kind:'moved',item:'im',state:{at:'from'}});
    const place=saveTalk(r.id,r,first.state,false);
    expect(place?.vars).toEqual({workKnown:true});
    const next=takeTurn(r,kit,resumeTalk(r.id,r,place)!, '캐나다에서 왔어요.', {rnd:()=>0});
    expect(next).toMatchObject({kind:'moved',item:'from',state:{at:'why'}});
    for (const [at,answer] of [['hello','저는 벤이에요. 한국 음식을 좋아해요.'],['why','한국 음식을 좋아해서요.'],['like','커피를 좋아해요.']]) {
      const sent = turn('table',at,answer);
      expect(sent).toMatchObject({kind:'moved',state:{at:'more',last:{ko:'왜 좋아해요?'}}});
      expect(activeMoment(r,sent.state).ask).toBe('Tell her why you like it.');
    }
  });
  it('a name does not validate an unrelated clause, a question or a correction', () => {
    for (const ko of ['저는 벤이에요. 아메리카노 주세요.', '저는 벤이에요. 어디에서 왔어요?', '저는 벤이에요. 아니에요. 저는 마야예요.', '커피 주세요. 저는 벤이에요.', '저는 요리사예요. 음악을 좋아해요.'])
      expect(turn('table','name',ko).kind,ko).not.toBe('moved');
    expect(fromIdea('I want to talk to my friends about food and something nobody has ever tried.')).toBeNull();
  });
  it.each([
    ['포장 말고 여기서 먹을게요.', 'stay'], ['포장 아니에요. 여기서 마실게요.', 'stay'],
    ['매장 말고 포장해 주세요.', 'takeout'], ['먹고 가는 거 대신 포장이요.', 'takeout'],
  ])('takes the corrected choice in %s', (ko,item) => {
    for (let i=0;i<4;i++) {
      const t=turn('cafe','here',ko,i);
      expect(t).toMatchObject({kind:'moved',item,state:{at:'else'}});
      expect(!!t.state.vars.togo).toBe(item==='takeout');
    }
    for (const x of SCENES.find(s=>s.id==='here')!.steps) {
      if (x.kind==='reply' && (x.item==='stay'||x.item==='takeout'))
        expect(judge(ko,x.expect).verdict==='fine').toBe(x.item===item);
    }
  });
  it('checks a one-word reply against the question actually heard', () => {
    for (const ko of ['네.', '아니요.']) {
      for (const i of [0,2,3]) {
        const t=turn('cafe','here',ko,i);
        expect(t.kind).toBe('moved');
        expect(t.item).toBeUndefined();
        expect(!!t.state.vars.togo).toBe(i===3 ? ko==='네.' : ko==='아니요.');
      }
      expect(turn('cafe','here',ko,1).kind).toBe('puzzled');
    }
    expect(turn('cafe','temp','아이스는 싫어요.').kind).toBe('puzzled');
    expect(turn('cafe','temp','아이스 말고 따뜻한 걸로 주세요.').kind).toBe('moved');
    expect(turn('cafe','size','작은 건 싫어요.').kind).toBe('puzzled');
  });
  it('does not count another topic with the same ending as a name', () => {
    for (const ko of ['저는 요리사예요.', '저는 학생이에요.', '저는 캐나다 사람이에요.', '이거 얼마예요?'])
      expect(turn('table','name',ko).kind,ko).toBe('puzzled');
    for (const ko of ['저는 마야예요.', '안녕하세요. 제 이름은 가을이에요.', '저는 이슬이라고 해요.'])
      expect(turn('table','name',ko)).toMatchObject({kind:'moved',item:'im'});
  });
  it.each([
    ['I like to cook.', '저는 요리를 좋아해요.', 'table','like','more'],
    ['I’m a cook.', '저는 요리사예요.', 'table','job','why'],
    ['I’m learning to cook.', '저는 요리하는 법을 배우고 있어요.', 'table','like','more'],
    ['I like cooking with my mom.', '저는 엄마랑 요리하는 것을 좋아해요.', 'table','like','more'],
    ['I love to watch Korean movies.', '저는 한국 영화를 보는 것을 좋아해요.', 'table','like','more'],
    ['I’m learning Korean because I like cooking.', '요리를 좋아해서 한국어를 배워요.', 'table','why','more'],
    ['I’m learning Korean to talk to my friends.', '친구들이랑 이야기하고 싶어서 한국어를 배워요.', 'table','why','like'],
    ['I’m learning Korean because I have Korean friends.', '한국 친구들이 있어서 한국어를 배워요.', 'table','why','like'],
    ['I want to speak Korean with my friends.', '친구들이랑 한국어로 이야기하고 싶어요.', 'table','why','like'],
    ['I like talking to my friends.', '저는 친구들이랑 이야기하는 것을 좋아해요.', 'table','like','more'],
    ['I want to talk about philosophy with my friends.', '친구들이랑 철학에 대해 이야기하고 싶어요.', 'table','why','like'],
    ['I want to talk to my mom.', '엄마랑 이야기하고 싶어요.', 'table','why','like'],
    ['I want to talk with my neighbors in Korean.', '이웃들이랑 한국어로 이야기하고 싶어요.', 'table','why','like'],
    ['I want to talk to my friends about philosophy.', '친구들이랑 철학에 대해 이야기하고 싶어요.', 'table','why','like'],
    ['With my mom.', '엄마랑요.', 'monday','who','how'],
    ['For here, please.', '먹고 갈게요.', 'cafe','here','else'],
    ['Iced.', '아이스로 주세요.', 'cafe','temp','here'],
    ['No receipt, thanks.', '영수증은 괜찮아요.', 'cafe','receipt','bye'],
  ])('takes “%s” to a question it can answer and follows the meaning', (idea,ko,id,at,next) => {
    const b=fromIdea(idea);
    expect(b?.ko).toBe(ko);
    const phrase={ko,idea,en:b!.en,id:'mine',source:'frame' as const,at:1};
    const dest=conversationFor(phrase);
    expect(dest?.place).toMatchObject({at,id});
    const r=rehearsalById(id)!;
    const state=resumeTalk(id,r,dest!.place)!;
    expect(takeTurn(r,kit,state,ko,{rnd:()=>.99})).toMatchObject({kind:'moved',state:{at:next}});
  });
  it.each([
    ['Can I get it iced, please?', 'temp','choose'],['Hot','temp','choose'],
    ['A large one','size','choose'],['Small','size','choose'],['Medium','size','choose'],
    ['Just that, thanks','else','no-thanks'],['No, I’m fine.','else','no-thanks'],
    ['Cash','pay','by-card'],['I’ll pay by card','pay','by-card'],['Card, please','pay','by-card'],
    ['No','receipt','no-thanks'],['Yes','receipt','receipt'],
  ])('a short reply such as “%s” works at the counter', (idea,at,item) => {
    expect(turn('cafe',at,fromIdea(idea)!.ko)).toMatchObject({kind:'moved',item});
  });
  it.each([
    ['For here, please','stay'],['Eat in','stay'],['Dine-in, please','stay'],
    ['Takeout','takeout'],['Take away, please','takeout'],['I’ll take it to go','takeout'],
  ])('answers a counter question with “%s”', (idea,item) => {
    const line=fromIdea(idea)!;
    for (let i=0;i<4;i++) {
      const t = turn('cafe','here',line.ko,i);
      expect(t).toMatchObject({kind:'moved',item,state:{at:'else'}});
      expect(!!t.state.vars.togo).toBe(item==='takeout');
    }
    const s=SCENES.find(s=>s.id==='here')!.steps.find(x=>x.kind==='reply' && x.item===item);
    if (s?.kind!=='reply') throw Error(item);
    expect(judge(line.ko,s.expect).verdict).toBe('fine');
  });
  it.each(['Not today, thanks.','Thanks, but maybe another time.', 'No, I can’t make it.', 'No, thanks.', 'I don’t drink coffee.'])('listens to the decision in “%s”', idea=>{
    const ko=fromIdea(idea)!.ko;
    for (const [r,at] of [['monday','lunch'],['table','invite'],['plans','clash']]) {
      const t=turn(r,at,ko);
      expect(t).toMatchObject({kind:'moved',state:{at:'later'}});
      expect(t.says.at(-1)?.en).toContain('another time');
    }
  });
  it.each(['네, 안 돼요.', '네. 못 가요.', '네, 커피 안 마셔요.', '네, 저는 싫어요.', '아니요, 오늘은 어려워요.'])('never infers consent from the first word of %s', ko=>{
    expect(turn('monday','lunch',ko)).toMatchObject({kind:'moved',item:'cant',state:{at:'later'}});
    expect(turn('monday','how',ko).kind).not.toBe('moved');
    for (const i of [0,1]) expect(turn('plans','clash',ko,i)).toMatchObject({kind:'moved',item:'cant',state:{at:'later'}});
  });
  it('can still accept, pay, propose a different time and turn down a bag',()=>{
    expect(turn('monday','lunch','네, 좋아요. 고마워요.')).toMatchObject({item:'accept',state:{at:'bye'}});
    expect(turn('monday','lunch','아니에요, 제가 낼게요.')).toMatchObject({item:'promise',state:{at:'bye'}});
    expect(turn('plans','clash','아니요. 일곱 시는 어때요?')).toMatchObject({item:'propose',state:{at:'place'}});
    expect(turn('shop','pay',fromIdea('No, I don’t need one.')!.ko,1)).toMatchObject({item:'no-thanks',state:{at:'bye'}});
    expect(turn('table','name','아니요, 안 할 거예요.').kind).not.toBe('moved');
  });
  it.each([
    ['Hello, I’m Jordan. Nice to meet you.','안녕하세요. 저는 조던이에요. 만나서 반가워요.','hello.5','table','im','from'],
    ['Hello, I’m Jordan. I’m glad to meet you.','안녕하세요. 저는 조던이에요. 만나서 반가워요.','hello.5','table','im','from'],
    ['Hello, I’m Jordan. It’s nice to meet you too.','안녕하세요. 저는 조던이에요. 저도 반가워요.','hello.5','table','im','from'],
    ['Hi, I’m Alex and I live next door. Nice to meet you!','안녕하세요. 저는 알렉스예요. 옆집에 살아요. 만나서 반가워요.','hello.5','table','im','from'],
    ['Hi, my name is Jordan, I just moved in next door.','안녕하세요. 저는 조던이에요. 얼마 전에 옆집으로 이사 왔어요.','hello.5','table','im','from'],
    ['My name is Nia. Pleased to meet you!','저는 Nia입니다. 만나서 반가워요.','hello.5','table','im','from'],
    ['Hi! My name is Maya.','안녕하세요. 저는 마야예요.','hello.5','table','im','from'],
    ['I’m Ben and I’m from Canada.','저는 벤이에요. 캐나다에서 왔어요.','hello.5','table','im','job'],
    ['My name is Ben. I like to cook.','저는 벤이에요. 요리를 좋아해요.','hello.5','table','im','more'],
    ['I’m Alex. I’m into photography.','저는 알렉스예요. 사진에 관심이 있어요.','hello.5','table','im','more'],
    ['I’m Ben. I’m learning Korean.','저는 벤이에요. 한국어를 배우고 있어요.','hello.5','table','im','why'],
    ['Hello. I’m Maya. I’m from Canada. I’m a nurse.','안녕하세요. 저는 마야예요. 저는 캐나다에서 왔어요. 저는 간호사예요.','hello.5','table','im','why'],
    ['Can I get an iced decaf latte with oat milk, please?','디카페인 아이스 라떼 한 잔 주세요. 우유는 오트 밀크로 바꿔 주세요.','coffee.2','cafe','juseyo','here'],
    ['Could I get one decaf latte with oat milk over ice, please?','디카페인 아이스 라떼 한 잔 주세요. 우유는 오트 밀크로 바꿔 주세요.','coffee.2','cafe','juseyo','here'],
    ['Two large hot soy lattes to go please','따뜻한 라떼 큰 사이즈로 두 잔 주세요. 우유는 두유로 바꿔 주세요. 포장해 주세요.','coffee.2','cafe','juseyo','else'],
    ['I made your kimchi jjigae with my mom, and she loved it.','알려 주신 레시피로 엄마랑 김치찌개를 끓였는데 엄마가 정말 좋아하셨어요.','yesterday.2','monday','did','again'],
    ['My mom and I made your kimchi jjigae. She didn’t like it.','알려 주신 레시피로 엄마랑 김치찌개를 끓였는데 엄마가 별로 안 좋아하셨어요.','yesterday.2','monday','did','week'],
    ['I made kimchi stew with my mom last night. She loved it.','어젯밤에 엄마랑 김치찌개를 끓였는데 엄마가 정말 좋아하셨어요.','yesterday.2','monday','did','again'],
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
      if (ko.includes('안 좋아하셨어요')) expect(result.says[0].en).toBe('Ah, I see.');
      else if (ko.includes('좋아하셨어요')) expect(result.says[0].en).toContain('glad');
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
    const other={...fromIdea('I am Claire')!,at:2,id:'c',source:'frame' as const};
    expect(savedIntroduction([p])).toMatchObject({name:'조던',display:'Jordan'});
    expect(savedIntroduction([p,other])).toBeUndefined();
    expect(savedIntroduction([{...p,ko:other.ko}])).toBeUndefined();
  });
  it('lets an English-speaking learner ask for every fixed reply that the app itself teaches', () => {
    const forms = [
      ...SCENES.flatMap(s=>s.steps.flatMap(t=>t.kind==='reply' ? [t.expect] : [])),
      ...ITEMS.flatMap(i=>i.make.map(t=>t.expect)),
      ...REHEARSALS.flatMap(r=>Object.values(r.moments).flatMap(m=>m.on.map(t=>t.expect)))
    ];
    for (const expected of forms) for (const example of expected.models) {
      if (example.ko.includes('{')) continue; // names are tested with their real endings above
      const built=fromIdea(example.en);
      expect(built?.ko,example.en).toBeTruthy();
      expect(built?.missing,example.en).toBeUndefined();
      expect(judge(built!.ko,expected).verdict,`${example.en} → ${built!.ko}`).toBe('fine');
    }
  });
  it('turns a one-drink request into two only when that is the goal', () => {
    const order='Could I get one decaf latte with oat milk over ice, please?';
    const one = fromIdea(order)!;
    const two = forTwo(order,one.ko)!;
    expect(two.ko).toBe('디카페인 아이스 라떼 두 잔 주세요. 우유는 오트 밀크로 바꿔 주세요.');
    expect(two.en).toBe('Two decaf iced lattes with oat milk, please.');
    expect(fromIdea(two.en)?.ko).toBe(two.ko);
    expect(forTwo(order,two.ko)).toBeUndefined();
    const s = SCENES.find(x=>x.id==='coffee')!;
    const i = s.steps.findIndex(x=>'id' in x && x.id==='coffee.7');
    const reply = s.steps[i];
    if (reply.kind!=='reply') throw new Error('coffee.7 is missing');
    expect(judge(one.ko,reply.expect).verdict).toBe('offtopic');
    expect(judge(two.ko,reply.expect).verdict).toBe('fine');
    expect(lessonPath(s,[{step:i,ko:two.ko.replace('아이스','따뜻한')}]).has(i+1)).toBe(true);
  });
  it('preserves who liked what, a refusal, and the utterance used in conversation', () => {
    for (const [idea,ko] of [
      ['My mom loved the stew.','엄마가 찌개를 정말 좋아하셨어요.'],
      ['My friend enjoyed the soup.','친구가 국을 좋아했어요.'],
      ['My dad didn’t like the kimchi stew.','아빠가 김치찌개를 별로 안 좋아하셨어요.']
    ]) {
      const built=fromIdea(idea)!;
      expect(built.ko).toBe(ko);
      expect(conversationFor({...built,id:'t',at:1,source:'frame'})?.place).toMatchObject({id:'monday',at:'how'});
    }
  });
  it('identifies which pieces are supported and never shows a breakdown for a different reply', () => {
    const idea='I made your kimchi jjigae with my mom, and she loved it.';
    const built=fromIdea(idea)!;
    expect(alignedPieces(built.ko,built.pieces)?.length).toBeGreaterThan(1);
    expect(alignedPieces(built.ko.replace('엄마','아빠'),built.pieces)).toBeUndefined();
    const unknown='Hello. My name is Claire. I lost my favourite yellow spoon.';
    expect(fromIdea(unknown)).toBeNull();
    expect(knownParts(unknown).map(x=>x.line?.ko)).toEqual(['안녕하세요.','저는 클레어예요.',undefined]);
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

describe('Follow curiosity across turns', () => {
  const options = [...menuOptions, ...[...milks].map(([en,ko])=> [en+' milk',ko] as const), ['decaf','디카페인'] as const];
  it.each(options)('lets the learner ask about %s before ordering and keeps the detail on resume', (en,ko) => {
    const idea = `Do you have ${en}?`;
    const b = fromIdea(idea)!;
    expect(b?.ko).toContain(ko);
    const p = {id:'personal',source:'frame' as const,at:1,idea,ko:b.ko,en:b.en};
    const t = conversationFor(p)!;
    expect(t?.place.id).toBe('cafe');
    const r=rehearsalById('cafe')!;
    const start=resumeTalk('cafe',r,t.place)!;
    const ask=takeTurn(r,kit,start,p.ko);
    expect(ask).toMatchObject({kind:'moved',item:'have-q',state:{at:'available'}});
    const resumed=resumeTalk('cafe',r,saveTalk('cafe',r,ask.state,true))!;
    expect(resumed.vars.phrase).toBeUndefined();
    const order=activeMoment(r,resumed).suggest?.(resumed.vars);
    expect(order?.ko).toContain(ko);
    const outcome=takeTurn(r,kit,resumed,order!.ko);
    expect(outcome).toMatchObject({kind:'moved',item:'juseyo'});
    expect(outcome.state.at).toBe(/아이스|콜드브루|핫초코/.test(order!.ko) ? 'here' : 'temp');
  });
  it('answers a question instead of treating it as the learner’s opinion', () => {
    const q = fromIdea('Do you like cooking?')!;
    const p = {ko:q.ko,en:q.en,id:'cooking',source:'frame' as const,at:1};
    expect(conversationFor(p)?.place).toMatchObject({id:'table',at:'like'});
    expect(turn('table','like',q.ko)).toMatchObject({kind:'moved',item:'like-q',state:{at:'mutual'}});
    expect(turn('table','like','요리 좋아해요.')).toMatchObject({kind:'moved',item:'like',state:{at:'more'}});
    expect(turn('table','mutual','저는 별로 안 좋아해요.').state.at).toBe('invite');
  });
  it('lets a shared story continue and keeps people and time straight', () => {
    for (const sentence of ['I made your soup with my mom and she loved it.', 'My mom and I made your soup together. She loved it.']) {
      const line=fromIdea(sentence)!.ko;
      expect(line).toBe('알려 주신 레시피로 엄마랑 국을 끓였는데 엄마가 정말 좋아하셨어요.');
      expect(turn('monday','hello',line).state.at).toBe('again');
    }
    expect(fromIdea('I watched a movie with my friends yesterday')?.ko).toBe('어제 친구들이랑 영화를 봤어요.');
    expect(fromIdea('I made your recipe with my mom')?.ko).toBe('알려 주신 레시피로 엄마랑 요리했어요.');
    expect(fromIdea('I made soup with my mom and he liked it')).toBeNull();
    expect(fromIdea('My Korean is improving')).toBeNull();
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
