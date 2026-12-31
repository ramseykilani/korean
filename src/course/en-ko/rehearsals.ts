/**
 * Conversations that work with no model at all. Each is a small map of moments; which way it goes
 * depends on what the learner says and on chance, so no two visits need to be the same.
 */
import type { Expect, Line } from '../../core/types.ts';
import { L, nameReply, say, trap } from './write.ts';
import { CHECK_DRINK, DRINK, ORDER_DRINK, FROM, HOT, ICED, INTERESTS, PAST, REASON, SHOP, SIZE, STAY, TAKEOUT, WORK } from './responses.ts';
import type { Follow } from '../../core/talk.ts';
import { afterQuestion, cafeFollow, storyFollow, tableFollow } from './follow.ts';

export type State = Record<string, string | boolean | undefined>;
type Go = string | ((s: State, chance: (p: number) => boolean) => string);
export interface Branch { lines?: number[]; item?: string; expect: Expect; go: Go; set?: State; ack?: Line[] }
export interface Moment {
  /** One is chosen at random. */
  say: Line[];
  suggest?: (vars:State) => Line | undefined;
  /** What the learner might want to do here, in English. */
  ask: string;
  asks?: Record<number,string>;
  on: Branch[];
  /** If the learner turns the question round. */
  back?: Line;
  end?: boolean;
}
export interface Rehearsal {
  follow?: Follow;
  id: string; title: string; own: string; who: string; blurb: string; scene: string; topics: string[];
  start: string; moments: Record<string, Moment>;
}

// Listen for a complete decision. A polite 네 can start a refusal, and
// 아니에요, 제가 살게요 is an offer to pay. Never decide from a prefix.
const noThanks = '(아니요|아뇨|아니에요|괜찮아요|괜찮습니다|없어요|됐어요|필요 없어요|필요가 없어요)+';
const decline = [
  noThanks,
  '(네|아니요|아뇨|저는|제가|고마워요|감사합니다|죄송해요|미안해요|오늘은|다음에|그때는|좀|너무|지금은|토요일은|이번 주말은|그 시간은|커피를|커피)* (안 돼요|싫어요|어려워요|늦어요|바빠요|시간 없어요|시간이 없어요|일해야 돼요|일이 있어요|못 만나요|못 가요|갈 수 없어요|못 갈 것 같아요|안 가요|안 갈래요|가지 않을래요|안 마셔요|안 마실래요|다음에요|다음에 봐요|다음에 같이 해요)',
  '미안해요|죄송해요',
];
const accept = ['네|예|그럼요|(네|예)?(좋아요|그래요|물론이죠|시간 있어요|괜찮아요|좋죠)(같이 가요|만나요)?'];
const receipt = {
  yes: say([['네, 주세요.', 'Yes, please.']], ['(네|예|응)(좋아요|주세요|필요해요|그래요)?', '(좋아요|그래요|주세요|있어요|물론이죠)']),
  no: say([['아니요, 괜찮아요.', 'No, thank you.'], ['영수증은 괜찮아요.', 'No receipt, thanks.']], [noThanks, '영수증(은|이)? (괜찮아요|필요 없어요)']),
};

export const REPAIR = {
  again: say([['다시 한번 말씀해 주세요.', 'Please say that again.']], ['(죄송해요|죄송합니다|미안해요|네)? (다시|한번 더|다시 한번|한번만 더) (말씀해 주세요|말해 주세요|말씀해 주시겠어요|얘기해 주세요|요)', '(죄송해요|죄송합니다)? (잘)? 못 (들었어요|알아들었어요)', '뭐라고요|뭐라고 하셨어요|잘 안 들려요', '(잘)? 모르겠어요']),
  slow: say([['천천히 말씀해 주세요.', 'Please speak slowly.']], ['(죄송해요|죄송하지만)? (조금|좀|조금만)? (더)? 천천히 (좀)? (말씀해 주세요|말해 주세요|말씀해 주시겠어요|얘기해 주세요|해 주세요|부탁해요|부탁드려요|요)?']),
  mean: say([['무슨 뜻이에요?', 'What does that mean?']], ['.*(무슨 뜻이에요|무슨 말이에요|뜻이 뭐예요)']),
  english: say([['영어 하세요?', 'Do you speak English?']], ['(혹시)? 영어(로)? (하세요|하실 수 있어요|할 수 있어요|말해 주세요|말씀해 주세요|얘기해 주세요|해 주세요|돼요|해도 돼요|할까요)']),
};
/** What people say when you haven’t been understood. */
export const PUZZLED: Line[] = [
  L('staffA', '네? 뭐라고 하셨어요?', 'Sorry? What did you say?'),
  L('staffA', '죄송해요, 잘 못 들었어요.', 'Sorry, I didn’t quite catch that.'),
];
export const ENGLISH: Line = L('staffA', '조금요. 그런데 한국어 잘하시네요!', 'A little. But your Korean is good!');

const beforeOrdering: Branch = {
  item:'have-q', expect:say([['디카페인 있어요?', 'Do you have decaf?'], ['오트 밀크도 있어요?', 'Do you have oat milk too?']], [CHECK_DRINK]), go:'available',
};
const orderAfterQuestion: Branch = {
  item:'juseyo', expect:say([['디카페인 라떼 한 잔 주세요.', 'One decaf latte, please.'],
    ['라떼 한 잔 주세요. 우유는 오트 밀크로 바꿔 주세요.', 'A latte with oat milk, please.'],
    ['아메리카노 하나 주세요.', 'One americano, please.']], [ORDER_DRINK]), go:'temp',
};

export const REHEARSALS: Rehearsal[] = [
  {
    id: 'cafe', title: 'A café you’ve never been to', own: '처음 가는 카페', who: 'staffA', scene: 'coffee', topics: ['food', 'travel'],
    follow: cafeFollow,
    blurb: 'Order, choose, pay. They might be out of something.', start: 'hello',
    moments: {
      hello: {
        say: [L('staffA', '어서 오세요. 주문하시겠어요?', 'Welcome. Would you like to order?'), L('staffA', '안녕하세요. 뭐 드릴까요?', 'Hello. What can I get you?'), L('staffA', '주문 도와드릴게요.', 'I can take your order.')],
        ask: 'Order a drink.',
        on: [
          { item: 'juseyo', expect: say([['아메리카노 하나 주세요.', 'One americano, please.'], ['라떼 한 잔 주세요.', 'One latte, please.'], ['녹차 주세요.', 'Green tea, please.']], [ORDER_DRINK], [trap(`.*${DRINK}.* (줘|줄래)`, 'register', 'Correct Korean, too casual here. 주세요.', '아메리카노 하나 주세요.')]), go: (_, c) => (c(0.3) ? 'soldout' : 'temp') },
          beforeOrdering,
          { expect: say([['뭐가 맛있어요?', 'What’s good here?']], ['(여기)? (뭐가|어떤 게|뭐) (제일)? (맛있어요|좋아요|인기 있어요|있어요)', '.*추천.*']), go: 'recommend' },
          { expect: say([['잠시만요.', 'Just a moment.']], ['(잠시만요|잠깐만요|조금만 기다려 주세요|아직이요|좀 더 볼게요)']), go: 'wait' },
        ],
      },
      wait: { say: [L('staffA', '네, 천천히 고르세요.', 'Of course, take your time.')], ask: 'Whenever you’re ready, order.', on: [{ item: 'juseyo', expect: say([['라떼 한 잔 주세요.', 'One latte, please.']], [ORDER_DRINK]), go: 'temp' },beforeOrdering] },
      available: {
        say:[L('staffA', '네, 가능해요. 뭐 드릴까요?', 'Yes, we can do that. What would you like?')],
        ask:'They have it. Order your drink.', suggest:afterQuestion,
        on:[orderAfterQuestion, beforeOrdering,
          {expect:say([['아니요, 괜찮아요.', 'No, thanks.']], ['(아니요|아뇨)? (괜찮아요|다음에 올게요|됐어요)']), go:'leave'}],
      },
      recommend: {
        say: [L('staffA', '저희는 유자차가 인기 있어요.', 'Our yuja tea is popular.')], ask: 'Try it, or order something else.',
        on: [{ item: 'juseyo', expect: say([['그럼 유자차 하나 주세요.', 'One yuja tea, then.']], [ORDER_DRINK, '(네|좋아요|그럼)* (그거|그걸로|그걸|그거로) (하나)? (주세요|할게요)', '(네)? 좋아요']), go: 'temp' }],
      },
      soldout: {
        say: [L('staffA', '죄송해요, 그건 지금 안 돼요. 다른 걸로 드릴까요?', 'Sorry, that’s not available right now. Can I get you something else?'), L('staffA', '아, 죄송합니다. 그건 다 나갔어요.', 'Oh, I’m sorry. We’ve sold out of that.')],
        ask: 'They’re out. Choose something else.',
        on: [
          { item: 'juseyo', expect: say([['그럼 녹차 주세요.', 'Green tea then, please.'], ['그럼 아메리카노 주세요.', 'An americano then, please.']], [ORDER_DRINK]), go: 'temp' },
          { expect: say([['그럼 괜찮아요.', 'Never mind, then.']], ['(그럼|아)? (괜찮아요|다음에 올게요|아니에요|됐어요)(.*)']), go: 'leave' },
          { expect: say([['그럼 뭐 있어요?', 'What do you have, then?']], ['(그럼)? (뭐|뭐가|어떤 거) (있어요|돼요|맛있어요)']), go: 'recommend' },
        ],
      },
      temp: {
        say: [L('staffA', '따뜻한 걸로 드릴까요, 아이스로 드릴까요?', 'Would you like it hot or iced?'), L('staffA', '아이스예요, 따뜻한 거예요?', 'Iced, or hot?')],
        ask: 'Hot or iced?',
        on: [{ item: 'choose', expect: say([['따뜻한 걸로 주세요.', 'Hot, please.'], ['아이스로 주세요.', 'Iced, please.']], [HOT,ICED], [trap('네', 'offtopic', 'She offered two, so she still doesn’t know. Pick one: 따뜻한 거요.', '따뜻한 거요.')]), go: (_, c) => (c(0.4) ? 'size' : 'here') }],
      },
      size: {
        say: [L('staffA', '사이즈는 어떤 걸로 드릴까요?', 'What size would you like?')], ask: 'Choose a size.',
        on: [{ item: 'choose', expect: say([['작은 걸로 주세요.', 'Small, please.'], ['큰 걸로 주세요.', 'Large, please.'], ['보통이요.', 'Regular.']], [SIZE], [trap('네', 'offtopic', 'Which size, though? 작은 거요, or 큰 거요.', '작은 거요.')]), go: 'here' }],
      },
      here: {
        say: [L('staffA', '드시고 가세요?', 'Will you be having it here?'), L('staffA', '드시고 가세요, 포장이세요?', 'For here, or to go?'), L('staffA', '매장에서 드시나요?', 'Are you having it in?'), L('staffA', '포장이세요?', 'Is it to go?')],
        ask: 'Staying, or taking it with you?',
        // “Yes” only makes sense after a yes/no question. Its meaning
        // flips between "having it here?" and "is this to go?".
        asks:{0:'Tell her whether you’re staying.',2:'Tell her whether you’re staying.',3:'Tell her if it’s to go.'},
        on: [
          { item: 'takeout', expect: say([['포장해 주세요.', 'To go, please.'], ['포장이요.', 'To go.']], TAKEOUT, [trap('포장 주세요', 'understandable', '포장 is something people do: 포장해 주세요.', '포장해 주세요.')]), set: { togo: true }, go: 'else' },
          { item: 'stay', expect: say([['먹고 갈게요.', 'I’ll have it here.'], ['여기서 마실게요.', 'I’ll drink it here.']], STAY, [trap('.*드시고 (갈게요|가요|갈 거예요)', 'wrong', '드시다 honors the other person. For yourself, 먹고 갈게요.', '먹고 갈게요.')]), go: 'else' },
          { lines:[0,2], expect:say([['네.', 'Yes.']], ['예']), go:'else' },
          { lines:[0,2], expect:say([['아니요.', 'No.']], ['아뇨']), set:{togo:true}, go:'else' },
          { lines:[3], expect:say([['네.', 'Yes.']], ['예']), set:{togo:true}, go:'else' },
          { lines:[3], expect:say([['아니요.', 'No.']], ['아뇨']), go:'else' },
        ],
      },
      else: {
        say: [L('staffA', '더 필요한 거 있으세요?', 'Do you need anything else?'), L('staffA', '케이크도 있는데, 같이 드릴까요?', 'We have cake too. Would you like some with it?')],
        ask: 'Anything else?',
        on: [
          { item: 'no-thanks', expect: say([['아니요, 괜찮아요.', 'No, I’m fine, thanks.'], ['그게 다예요.', 'That’s all.']], [noThanks, '(아니요|아뇨)?(그게 다예요|그거면 돼요|다예요)']), go: 'pay' },
          { item: 'juseyo', expect: say([['네, 케이크도 하나 주세요.', 'Yes, a piece of cake too, please.']], ['.*(주세요|주시겠어요|할게요|이요)', '네', '네 좋아요']), go: 'pay' },
        ],
      },
      pay: {
        say: [L('staffA', '육천오백 원입니다. 결제는 어떻게 하시겠어요?', 'That’s 6,500 won. How would you like to pay?'), L('staffA', '모두 구천 원입니다.', 'That’s 9,000 won altogether.'), L('staffA', '사천오백 원입니다. 카드 여기 꽂아 주세요.', 'That’s 4,500 won. Please insert your card here.')],
        ask: 'Pay.',
        on: [{ item: 'by-card', expect: say([['카드로 할게요.', 'By card, please.'], ['네, 여기요.', 'Here you are.']], ['.*(카드|현금|페이|여기요|여기 있어요|여기 있습니다).*', '네', '네 알겠어요', '네 감사합니다'], [trap('카드를 할게요', 'understandable', '“By” card is 카드로.', '카드로 할게요.')]), go: 'receipt' },
          { item: 'how-much', expect: say([['얼마라고요?', 'How much, sorry?']], ['.*얼마.*']), go: 'pay' }],
      },
      receipt: {
        say: [L('staffA', '영수증 드릴까요?', 'Would you like the receipt?'), L('staffA', '영수증 필요하세요?', 'Do you need the receipt?')], ask: 'Yes, or no thanks.',
        on: [{ item: 'no-thanks', expect: receipt.no, go: 'bye' }, { item: 'receipt', expect: receipt.yes, go: 'bye' }],
      },
      bye: { say: [L('staffA', '네, 잠시만 기다려 주세요. 감사합니다!', 'Okay, just a moment please. Thank you!')], ask: '', on: [], end: true },
      leave: { say: [L('staffA', '네, 다음에 또 오세요!', 'Okay, do come again!')], ask: '', on: [], end: true },
    },
  },
  {
    id: 'table', title: 'Someone new at the table', own: '새로운 사람', who: 'seoyeon', scene: 'from', topics: ['people', 'interests'],
    follow: tableFollow,
    blurb: 'Names, where you’re from, what you love. She’s curious, and she’ll follow what you say.', start: 'hello',
    moments: {
      hello: {
        say: [L('seoyeon', '안녕하세요! 저는 서연이에요.', 'Hello! I’m Seoyeon.'), L('seoyeon', '안녕하세요. 여기 앉아도 돼요?', 'Hello. May I sit here?')], ask: 'Say hello and introduce yourself.', asks: { 1:'Invite her to sit down.' },
        on: [
          { lines: [1], expect: say([['네, 괜찮아요.', 'Yes, that’s fine.']], ['(네|그럼요|물론이죠|앉으세요|괜찮아요|안녕하세요)+']), go: 'name' },
          { lines: [0], item: 'im', expect: { ...nameReply, traps: [] }, go: 'from', ack: [L('seoyeon', '만나서 반가워요!', 'Nice to meet you!')] },
          { lines: [0], item: 'hello', expect: say([['안녕하세요. 반가워요.', 'Hello. Nice to meet you.']], ['(네|안녕하세요|그럼요|앉으세요|반가워요|반갑습니다|물론이죠|만나서|저도)+']), go: 'name' },
        ],
      },
      name: { say: [L('seoyeon', '이름이 뭐예요?', 'What’s your name?')], ask: 'Tell her your name.', on: [{ item: 'im', expect: { ...nameReply, traps: [] }, go: 'from', ack: [L('seoyeon', '만나서 반가워요!', 'Nice to meet you!')] }] },
      from: {
        say: [L('seoyeon', '어디에서 왔어요?', 'Where are you from?'), L('seoyeon', '어느 나라에서 왔어요?', 'Which country are you from?')], ask: 'Tell her where you’re from.',
        back: L('seoyeon', '저는 광주에서 왔어요.', 'I’m from Gwangju.'),
        on: [{ item: 'from', expect: say([['영국에서 왔어요.', 'I’m from the UK.'], ['미국에서 왔어요.', 'I’m from the US.']], FROM, [trap('(.*[^에])에 왔어요', 'understandable', '에 points to a place, 에서 comes from it: …에서 왔어요.', '영국에서 왔어요.')]), go: (_, c) => (c(0.5) ? 'job' : 'why') }],
      },
      job: {
        say: [L('seoyeon', '무슨 일 하세요?', 'What do you do?')], ask: 'Tell her about your work.', back: L('seoyeon', '저는 간호사예요.', 'I’m a nurse.'),
        on: [{ item: 'job', expect: say([['저는 디자이너예요.', 'I’m a designer.'], ['회사에 다녀요.', 'I work at a company.']], WORK, [trap('.*하세요', 'wrong', 'About yourself, leave out the 세: 해요.', '디자인 일을 해요.')]), go: 'why', ack: [L('seoyeon', '와, 멋있어요!', 'Oh, that’s cool!'), L('seoyeon', '아, 그렇구나. 재미있겠어요.', 'Oh, I see. That must be interesting.')] }],
      },
      why: {
        say: [L('seoyeon', '왜 한국어를 배워요?', 'Why are you learning Korean?'), L('seoyeon', '한국어는 언제부터 배웠어요?', 'How long have you been learning Korean?')],
        ask: 'Tell her why you’re learning Korean.', asks: { 1:'Tell her when you started learning.' },
        on: [
          { lines:[1], expect: say([['작년부터 배웠어요.', 'Since last year.']], ['.+(부터요|부터 배웠어요|부터 배워요|됐어요|전이요|전에요|시작했어요)']), go:'like' },
          { lines:[0], item: 'because', expect: say([['한국 음식을 좋아해서요.', 'Because I like Korean food.']],
            ['(?!.*(안|못|별로) 좋아).+ 좋아해서(요|한국어를 배워요|배워요)']), go:'more', ack:[L('seoyeon','아, 그렇구나!', 'Ah, I see!')] },
          { lines:[0], item: 'because', expect: say([['한국 친구가 있어서요.', 'Because I have a Korean friend.']], [...REASON, '.+(서 배워요|서 한국어를 배워요|고 싶어요|재미있어요|때문에요)', '.*한국(어|음식|드라마|영화|문화|음악)(이|가|을|를)? (좋아요|좋아해요)']), go: 'like', ack: [L('seoyeon', '정말요? 한국어 잘하시네요!', 'Really? Your Korean is good!'), L('seoyeon', '아, 그렇구나!', 'Ah, I see!')] }],
      },
      like: {
        say: [L('seoyeon', '요즘 뭐에 관심이 있어요?', 'What are you into these days?'), L('seoyeon', '시간 있을 때 뭐 하는 거 좋아해요?', 'What do you like doing when you have time?')],
        ask: 'Tell her about something you like.',
        back: L('seoyeon', '저는 등산을 좋아해요. 산에 가면 기분이 좋아요.', 'I like hiking. Being in the mountains puts me in a good mood.'),
        on: [
          { item:'like', expect:{ question:false, ...say([['저는 음악을 좋아해요.', 'I like music.'], ['요즘 요리에 관심이 있어요.', 'I’m into cooking these days.']], [...INTERESTS, '.+(재미있어요|읽어요|배우고 있어요|배워요|만들어요|듣고 있어요|찍어요)', '.*(영화|드라마|공연)(를|을)? 봐요', '.*(산책|요리|수영|운동|등산|독서|여행|게임|공부)(을|를)? 해요'], [trap('.+(을|를) 좋아요', 'understandable', 'With 을/를 it’s 좋아해요. With 이/가 it’s 좋아요.', '음악을 좋아해요.')]) }, go:'more',
            ack:[L('seoyeon', '오, 재미있겠네요!', 'Oh, that sounds interesting!'), L('seoyeon', '진짜요? 저도 관심 있어요!', 'Really? I’m interested in that too!')] },
          { item:'like-q', expect:{ question:true, ...say([['요리 좋아해요?', 'Do you like cooking?']], ['(?!.*(뭐|무엇|어떤|누구|왜|안|못|별로|저는|제가)).+(좋아해요|좋아하세요)']) }, go:'mutual' },
        ],
      },
      mutual: {
        say:[L('seoyeon', '네, 좋아해요. 그쪽은요?', 'Yes, I do. How about you?')],
        ask:'She likes it. Tell her whether you do too.',
        on:[
          {item:'like',expect:say([['저도 좋아해요.', 'I like it too.']], ['(네)?(저도|저는|전)?(정말|아주)?(좋아해요|좋아합니다|좋아요)',...INTERESTS]),go:'more'},
          {expect:say([['저는 별로 안 좋아해요.', 'I don’t really like it.']], ['(아니요)?(저는|전)?(별로)?(안 좋아해요|안 좋아합니다|좋아하지 않아요|별로예요)']),go:'invite'},
        ],
      },
      more: {
        say: [L('seoyeon', '왜 좋아해요?', 'What do you like about it?'), L('seoyeon', '언제 시작했어요?', 'When did you start?'), L('seoyeon', '저도 해 보고 싶어요. 어려워요?', 'I’d like to try it too. Is it hard?')],
        ask: 'Tell her why you like it.', asks: { 1:'Tell her when you started.', 2:'Tell her how hard it is.' }, back: L('seoyeon', '저는 요즘 사진을 찍어요. 재미있어요!', 'I’ve been taking photos lately. It’s fun!'),
        on: [
          { lines:[1], expect: say([['작년에 시작했어요.', 'I started last year.']], ['.*(시작했어요|부터요|됐어요|전에요|전이요)']), go:'invite' },
          { lines:[2], expect: say([['어렵지만 재미있어요.', 'It’s hard, but it’s fun.']], ['.*(재미있어요|쉽지 않아요|어려워요|쉬워요|어렵지 않아요)', '네|아니요']), go:'invite' },
          { lines:[0], item: 'because', expect: say([['재미있어서요.', 'Because it’s fun.']], [...REASON, '.*재미있어요']), go: 'invite', ack: [L('seoyeon', '아, 그렇군요.', 'Ah, I see.'), L('seoyeon', '맞아요, 저도 그렇게 생각해요.', 'Yes, I think so too.')] }],
      },
      invite: {
        say: [L('seoyeon', '다음에 같이 커피 마실까요?', 'Shall we have a coffee together some time?'), L('seoyeon', '이번 주말에 시간 있어요? 친구들이랑 만날 거예요.', 'Are you free this weekend? I’m meeting some friends.')], ask: 'Accept, or decline kindly.',
        on: [
          { lines:[1], item:'accept', expect:say([['네, 시간 있어요.', 'Yes, I’m free.']], accept), go:'bye' },
          { lines:[0], item: 'accept', expect: say([['네, 좋아요!', 'Yes, I’d love to!']], accept), go: 'bye' },
          { lines:[0], item:'cant', expect:say([['아니요, 괜찮아요.', 'No, thanks.']], decline), go:'later' },
          { lines:[1], item: 'cant', expect: say([['미안해요. 이번 주말은 좀 어려워요.', 'Sorry, this weekend’s a bit difficult.']], decline), go: 'later' },
        ],
      },
      later: { say: [L('seoyeon', '괜찮아요! 다음에 봐요.', 'No problem! See you another time.')], ask: '', on: [], end: true },
      bye: { say: [L('seoyeon', '좋아요! 그럼 그때 봐요.', 'Great! See you then.')], ask: '', on: [], end: true },
    },
  },
  {
    id: 'plans', title: 'A call about Saturday', own: '토요일 약속', who: 'doyun', scene: 'when', topics: ['people', 'work'],
    blurb: 'Settle a day, a time and a place. His first idea may not suit you.', start: 'hello',
    moments: {
      hello: { say: [L('doyun', '여보세요? 저 도윤이에요. 지금 통화 괜찮아요?', 'Hello? It’s Doyun. Is now a good time to talk?'), L('doyun', '여보세요? 지금 뭐 해요?', 'Hello? What are you doing?')], ask: 'Say you can talk.', asks:{ 1:'Tell him what you’re doing.' }, on: [
        { lines:[0], expect: say([['네, 괜찮아요.', 'Yes, it’s fine.']], ['(여보세요)?(네|예|안녕하세요|괜찮아요|괜찮습니다|통화 돼요|통화 괜찮아요)', '여보세요']), go:'day' },
        { lines:[1], item:'doing', expect: say([['네, 집에 있어요.', 'Yes, I’m at home.']], ['.*(고 있어요|좀 바빠요|집에 있어요|회사에 있어요|일해요|공부해요|쉬어요)']), go: 'day' }] },
      day: {
        say: [L('doyun', '토요일에 시간 있어요? 같이 저녁 먹을까요?', 'Are you free on Saturday? Shall we have dinner?'), L('doyun', '이번 주말에 영화 볼까요?', 'Shall we see a movie this weekend?')], ask: 'Say yes, or suggest another day.',
        on: [
          { item: 'reschedule', expect: say([['토요일은 좀 어려워요. 일요일은 어때요?', 'Saturday’s a bit difficult. How about Sunday?']], ['.*(월요일|화요일|수요일|목요일|금요일|일요일|다음 주|내일|모레).*(어때요|괜찮아요|돼요|있어요|갈까요|만날까요|어떠세요|좋아요)']), go: 'time', ack: [L('doyun', '네, 저도 그날 괜찮아요.', 'Sure, that day works for me too.')] },
          { item: 'cant', expect: say([['미안해요. 토요일은 못 가요.', 'Sorry, I can’t on Saturday.']], decline), go: 'other' },
          { item: 'accept', expect: say([['네, 좋아요.', 'Yes, sounds good.'], ['네, 시간 있어요.', 'Yes, I’m free.']], accept), go: 'time' },
        ],
      },
      other: { say: [L('doyun', '아, 그래요? 그럼 언제가 좋아요?', 'Oh, I see. When’s good for you, then?')], ask: 'Suggest a day.', on: [{ item: 'free', expect: say([['일요일 괜찮아요.', 'Sunday’s good.'], ['다음 주 금요일은 어때요?', 'How about next Friday?']], ['.*(월요일|화요일|수요일|목요일|금요일|토요일|일요일|다음 주|내일|모레|주말).*']), go: 'time' }] },
      time: {
        say: [L('doyun', '몇 시에 만날까요?', 'What time shall we meet?'), L('doyun', '몇 시가 좋아요?', 'What time’s good?')], ask: 'Suggest a time.',
        on: [{ item: 'time', expect: say([['여섯 시 어때요?', 'How about six?'], ['일곱 시에 만나요.', 'Let’s meet at seven.']], ['.*(한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|열한|열두) 시.*'], [trap('.*(일|이|삼|사|오|육|칠|팔|구|십) 시.*', 'understandable', 'Hours use 하나, 둘, 셋: 여섯 시, 일곱 시.', '여섯 시 어때요?')]), go: (_, c) => (c(0.45) ? 'clash' : 'place') }],
      },
      clash: {
        say: [L('doyun', '음, 그 시간은 좀… 한 시간 늦게 만날까요?', 'Hmm, that’s a bit… Shall we meet an hour later?'), L('doyun', '아, 저 그때까지 일해야 돼요. 여덟 시는 어때요?', 'Ah, I have to work until then. How about eight?')], ask: 'Is that all right?',
        on: [
          { item: 'agree-plan', expect: say([['네, 괜찮아요.', 'Yes, that’s fine.']], ['네|(네)?(좋아요|괜찮아요|그래요|알겠어요)', '(네|좋아요)?(그때|그 시간에)?(만나요|봐요)']), go: 'place' },
          { item: 'propose', expect: say([['좀 늦어요. 일곱 시 반은 어때요?', 'That’s a bit late. How about half past seven?']], ['.*(시|시 반)(은|는)? (어때요|괜찮아요)']), go: 'place' },
          { item: 'cant', expect:say([['그 시간은 좀 어려워요.', 'That time is a bit difficult.']], decline), go:'later' },
        ],
      },
      place: {
        say: [L('doyun', '어디에서 만날까요?', 'Where shall we meet?')], ask: 'Suggest a place to meet.',
        on: [{ item: 'at-past', expect: say([['역 앞에서 만나요.', 'Let’s meet in front of the station.'], ['카페에서 만날까요?', 'Shall we meet at a café?']], ['.+에서(요|만나요|봐요|만날까요|볼까요|어때요)', '.*(앞|출구|역|카페|집|극장|식당)(은|는)? (어때요|요|이요)'], [trap('.*(앞|역|카페|식당|집|극장)에 (만나요|만날까요|봐요)', 'understandable', 'Meeting happens in a place, so 에서: 역 앞에서.', '역 앞에서 만나요.')]), go: 'bye', ack: [L('doyun', '좋아요, 거기서 봐요.', 'Great, see you there.')] }],
      },
      later: { say:[L('doyun', '알겠어요. 다음에 다시 얘기해요.', 'Okay. Let’s talk about it another time.')], ask:'', on:[], end:true },
      bye: { say: [L('doyun', '늦으면 전화할게요. 끊을게요!', 'I’ll call if I’m late. Bye for now!')], ask: '', on: [], end: true },
    },
  },
  {
    id: 'shop', title: 'Looking for something', own: '뭐 찾으세요?', who: 'staffC', scene: 'is-there', topics: ['shopping', 'travel', 'home'],
    blurb: 'You need an umbrella, or whatever you like. Ask, compare, pay.', start: 'hello',
    moments: {
      hello: {
        say: [L('staffC', '어서 오세요. 뭐 찾으세요?', 'Welcome. What are you looking for?'), L('staffC', '찾으시는 거 있으세요?', 'Are you looking for anything in particular?')], ask: 'Ask if they have an umbrella.',
        on: [
          { expect: say([['그냥 구경할게요.', 'I’m just looking.']], ['.*(구경|보고 있어요|둘러볼게요|괜찮아요).*']), go: 'browse' },
          { item: 'have-q', expect: say([['혹시 우산 있어요?', 'Do you have an umbrella?']], SHOP), go: 'color' },
        ],
      },
      browse: { say: [L('staffC', '네, 천천히 보세요.', 'Of course, take your time.')], ask: 'When you’re ready, ask for something.', on: [{ item: 'have-q', expect: say([['저기요, 우산 있어요?', 'Excuse me, do you have umbrellas?']], [...SHOP, '.+얼마예요']), go: 'color' }] },
      color: {
        say: [L('staffC', '네, 있어요. 무슨 색으로 드릴까요?', 'Yes, we do. What color would you like?'), L('staffC', '네, 이쪽에 있어요. 큰 거랑 작은 거 있어요.', 'Yes, over here. There’s a large one and a small one.')], ask: 'Choose one or ask the price.',
        on: [
          { item: 'how-much', expect: say([['이거 얼마예요?', 'How much is this one?']], ['.*얼마.*']), go: 'price' },
          { lines:[0], item: 'choose', expect: say([['파란색으로 주세요.', 'The blue one, please.']], ['.*(색|이거|저거|그거|이걸로|저걸로|그걸로).*']), go: (_, c) => (c(0.4) ? 'none' : 'price') },
          { lines:[1], item: 'choose', expect: say([['작은 걸로 주세요.', 'The small one, please.']], ['.*(작은|큰|이거|저거|그거|이걸로|저걸로|그걸로).*']), go: (_, c) => (c(0.4) ? 'none' : 'price') },
        ],
      },
      none: { say: [L('staffC', '아, 그건 지금 없네요. 이건 어떠세요?', 'Ah, we don’t have that at the moment. How about this one?')], ask: 'Ask the price, take it or decline.', on: [{ item: 'how-much', expect: say([['그건 얼마예요?', 'How much is that one?']], ['.*얼마.*']), go: 'price' }, { item: 'take-this', expect: say([['네, 그걸로 할게요.', 'Yes, I’ll take that one.']], ['네|좋아요', '(네|좋아요|괜찮아요)?((이|그|저)(걸로|거|것으로))?(하나)?(할게요|주세요|살게요)']), go: 'price' }, { item: 'no-thanks', expect: say([['괜찮아요. 다음에 올게요.', 'No thanks. I’ll come back another time.']], ['.*(다음에|아니요|아뇨|안 살게요|안 살래요|됐어요|생각해 볼게요).*', '(네)?(괜찮아요|괜찮습니다)']), go: 'bye' }] },
      price: {
        say: [L('staffC', '만 이천 원이에요.', 'It’s 12,000 won.'), L('staffC', '팔천 원이에요. 오늘 세일이에요.', 'It’s 8,000 won. It’s on sale today.')], ask: 'Take it, or not.',
        on: [{ item: 'take-this', expect: say([['이걸로 할게요.', 'I’ll take this one.'], ['네, 주세요.', 'Yes, please.']], ['((이|그|저)(걸로|거|것으로))?(하나)?(할게요|주세요|살게요)', '(네)? 좋아요']), go: 'pay' }, { item: 'no-thanks', expect: say([['좀 비싸네요. 다음에 올게요.', 'It’s a bit expensive. I’ll come back another time.']], ['.*(비싸|다음에|괜찮아요|아니요|생각해 볼게요).*']), go: 'bye' }],
      },
      pay: { say: [L('staffC', '현금이세요, 카드세요?', 'Cash, or card?'), L('staffC', '봉투 필요하세요?', 'Do you need a bag?')], ask: 'Tell him how you’ll pay.', asks:{ 1:'Say whether you need a bag.' }, on: [
        { lines:[0], item:'by-card', expect: say([['카드로 할게요.', 'By card, please.']], ['.*(카드|현금)(로|으로)?(요|할게요|할 거예요|계산할게요|결제할게요|입니다)']), go:'bye' },
        { lines:[1], item:'no-thanks', expect:say([['아니요, 괜찮아요.', 'No, thank you.']], [noThanks]), go:'bye' },
        { lines:[1], item:'juseyo', expect:say([['네, 주세요.', 'Yes, please.']], ['(네)?(봉투)?(하나)?주세요', '네|필요해요']), go:'bye' }] },
      bye: { say: [L('staffC', '감사합니다. 안녕히 가세요!', 'Thank you. Goodbye!')], ask: '', on: [], end: true },
    },
  },
  {
    id: 'monday', title: 'Monday morning', own: '월요일 아침', who: 'jiwoo', scene: 'yesterday', topics: ['people', 'home', 'ideas'],
    follow: storyFollow,
    blurb: 'What you did, how it was, and what you think. True or invented.', start: 'hello',
    moments: {
      hello: {
        say: [L('jiwoo', '주말 잘 보냈어요? 뭐 했어요?', 'Did you have a good weekend? What did you do?'), L('jiwoo', '어제 뭐 했어요?', 'What did you do yesterday?')], ask: 'Tell her one thing you did.', back: L('jiwoo', '저는 하루 종일 청소했어요. 힘들었어요.', 'I cleaned all day. It was exhausting.'),
        on: [{ item: 'did', expect: say([['친구를 만났어요.', 'I met a friend.'], ['집에서 쉬었어요.', 'I rested at home.'], ['영화를 봤어요.', 'I saw a movie.']], [PAST], [trap('(주말에)?(친구(를)?|집에서|영화(를)?|밥(을)?|여행(을)?|운동(을)?)?(가요|해요|봐요|먹어요|만나요|쉬어요|일해요|마셔요)', 'understandable', 'She’ll follow. For what’s done, add ㅆ: 갔어요, 했어요, 봤어요.', '집에서 쉬었어요.')]), go: (_, c) => (c(0.5) ? 'who' : 'how'), ack: [L('jiwoo', '오, 좋네요!', 'Oh, nice!'), L('jiwoo', '아, 그랬구나.', 'Ah, right.')] }],
      },
      who: { say: [L('jiwoo', '누구랑요?', 'Who with?'), L('jiwoo', '혼자요?', 'On your own?')], ask: 'Say who you were with.', on: [{ item: 'did', expect: say([['친구랑요.', 'With a friend.'], ['네, 혼자요.', 'Yes, alone.']], ['((네|아니요)?혼자|.+(랑|하고)(같이)?|.+(와|과) 같이)(요|였어요|갔어요|했어요)?', '네|아니요']), go: 'how' }] },
      how: {
        say: [L('jiwoo', '어땠어요?', 'How was it?'), L('jiwoo', '재미있었어요?', 'Was it fun?')], ask: 'Say how it was.',
        on: [{ item: 'was', expect: say([['정말 좋았어요.', 'It was really good.'], ['좀 피곤했어요.', 'It was a bit tiring.'], ['재미있었어요.', 'It was fun.']], ['.*(았|었|였|했|셨|웠|렸)(어요|습니다|는데요)', '네|아니요|아뇨', '그냥 그랬어요'], [trap('.*(좋아요|재미있어요|피곤해요)', 'understandable', 'It’s over, so 좋았어요, 재미있었어요.', '재미있었어요.')]), go: 'week' }],
      },
      again: {
        say:[L('jiwoo', '다음에도 같이 할 거예요?', 'Will you do it together again?')],
        ask:'Tell her if you’d like to do it again.',
        on:[
          {expect:say([['네, 또 같이 하고 싶어요.', 'Yes, I’d like to do it together again.']], ['(네|예|그럼요|물론이죠)', '(네)?(다음에도|또)?(같이)?(하고 싶어요|할 거예요|만들 거예요|만들고 싶어요)']),go:'week'},
          {expect:say([['아직 모르겠어요.', 'I’m not sure yet.']], ['(아니요|아뇨|아직 모르겠어요|글쎄요|아마도요)']),go:'week'},
        ],
      },
      week: {
        say: [L('jiwoo', '저는 이번 주에 너무 바쁠 것 같아요.', 'I think I’ll be very busy this week.'), L('jiwoo', '아, 월요일은 진짜 힘든 것 같아요.', 'Ugh, Mondays are really tough, I think.')], ask: 'React. Agree, sympathize, or see it differently.',
        on: [
          { lines:[1], item: 'differ', expect: say([['글쎄요, 저는 월요일이 좋아요.', 'Hm, I like Mondays, actually.']], ['(음|글쎄요).*', '.*다르게.*', '저는 .*(좋아요|괜찮아요)']), go: 'really', },
          { lines:[0], item:'react', expect:say([['진짜요? 무슨 일 있어요?', 'Really? Is something going on?'], ['힘내세요!', 'Hang in there!']], ['.*(저도|그래요|진짜요|정말요|힘내세요|화이팅|파이팅|무슨 일|왜요|어떡해요).*']), go:'lunch' },
          { lines:[1], item: 'agree', expect: say([['맞아요. 저도 그렇게 생각해요.', 'Yes, I think so too.']], ['(?!.*(아니요|아뇨|틀려요|않아요)).*(맞아요|저도|그래요|진짜요|정말요|그러게요|괜찮아요).*', '네']), go: 'lunch' },
        ],
      },
      really: { say: [L('jiwoo', '진짜요? 왜요?', 'Really? Why?')], ask: 'Give a reason.', on: [{ item: 'because', expect: say([['조용해서요.', 'Because it’s quiet.'], ['새로 시작할 수 있어서요.', 'Because you can start afresh.']], REASON), go: 'lunch', ack: [L('jiwoo', '하하, 재미있네요.', 'Ha, that’s interesting.')] }] },
      lunch: {
        say: [L('jiwoo', '커피 마실까요? 제가 살게요.', 'Shall we get a coffee? It’s on me.')],
        ask: 'Accept, decline or offer to pay.',
        on: [
          { item:'promise', expect:say([['아니에요, 제가 살게요!', 'No, no, I’ll get it!']], ['(아니에요|아니요|네|좋아요)?(오늘은|이번에는)?(제가|내가)(살게요|낼게요|계산할게요)']), go:'bye' },
          { item:'accept', expect:say([['네, 좋아요! 고마워요.', 'Yes, great! Thanks.']], [...accept, '(와)?(좋아요|감사합니다|고마워요|가요|같이 가요)']), go:'bye' },
          { item:'cant', expect:say([['오늘은 좀 어려워요. 고마워요.', 'Not today, thanks.'], ['아니요, 괜찮아요.', 'No, thanks.']], decline), go:'later' },
        ],
      },
      later: { say:[L('jiwoo', '네, 그럼 다음에 봐요.', 'Okay, see you another time.')], ask:'', on:[], end:true },
      bye: { say: [L('jiwoo', '하하, 좋아요. 가요!', 'Haha, okay. Let’s go!')], ask: '', on: [], end: true },
    },
  },
];
export const rehearsalById = (id: string) => REHEARSALS.find((r) => r.id === id);
