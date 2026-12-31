/** Closed, composable slots for everyday details. Only return a line when
 * the whole idea fits. Never turn a partial translation into the user's words. */
import { nameInHangul } from '../../lang/ko/names.ts';
import { attach } from '../../lang/ko/particles.ts';
import { nounFor } from '../../lang/ko/lookup.ts';
import type { Built } from './frames.ts';

const drinks = new Map(Object.entries({
  coffee:'커피', americano:'아메리카노', latte:'라떼', 'vanilla latte':'바닐라 라떼', cappuccino:'카푸치노',
  espresso:'에스프레소', tea:'차', 'green tea':'녹차', 'black tea':'홍차', 'hot chocolate':'핫초코',
  'yuja tea':'유자차', lemonade:'레모네이드', juice:'주스', water:'물', 'cold brew':'콜드브루',
}));
const milks = new Map(Object.entries({
  oat:'오트 밀크', almond:'아몬드 밀크', soy:'두유', soya:'두유', 'lactose free':'락토프리 우유',
}));
const count = new Map(Object.entries({one:'한', two:'두', three:'세', four:'네', five:'다섯', '1':'한', '2':'두', '3':'세', '4':'네', '5':'다섯'}));
const modifiers = new Map(Object.entries({
  hot:'따뜻한', warm:'따뜻한', cold:'아이스', iced:'아이스', ice:'아이스', decaf:'디카페인', decaffeinated:'디카페인',
  small:'작은', medium:'보통', regular:'보통', large:'큰',
}));

function drink(q: string): Built | undefined {
  const text = q.toLowerCase().replace(/-/g, ' ').replace(/,? please$/, '');
  const have = text.match(/^(?:do you have|is there|have you got) (?:any )?(.+?) milk$/);
  const milk = have && milks.get(have[1]);
  if (milk) return { ko:`혹시 ${milk} 있어요?`, en:q + '?', frame:'isthere', slot:milk, slotEn:have![1] + ' milk' };
  const order = text.match(/^(?:(?:(?:can|could|may) i (?:get|have|order)|i(?:'d| would) like|i'?ll (?:have|take)|please) )?(?:(a|an|one|two|three|four|five|[1-5]) )?(.+?)(?: with (.+?) milk)?(?:,? (to go|for here|to take away|for takeout))?$/);
  if (!order) return;
  const [, number, body, swap, place] = order;
  const words = body.replace(/s$/, '').split(' ');
  const extras = new Map<string,string>();
  // Parse modifiers independently of the order in which the learner added them.
  while (words.length && !drinks.has(words.join(' '))) {
    const token = words.shift()!;
    const value = modifiers.get(token) ?? milks.get(token);
    if (!value) return;
    const key = milks.has(token) ? 'milk' : /작은|보통|큰/.test(value) ? 'size' : value === '디카페인' ? 'decaf' : 'temp';
    if (extras.has(key)) return;
    extras.set(key, value);
    if (key === 'milk' && words[0] === 'milk') words.shift();
  }
  const base = drinks.get(words.join(' '));
  if (!base || (swap && (!milks.has(swap) || extras.has('milk')))) return;
  if (!extras.size && !swap && !place && !number && !/please$/i.test(q) && text === body) return;
  const withMilk = swap ? milks.get(swap) : extras.get('milk');
  const name = [extras.get('decaf'), extras.get('temp'), base].filter(Boolean).join(' ');
  const size = extras.get('size');
  const ko = [`${name}${size ? ' ' + size + ' 사이즈로' : ''} ${count.get(number) ?? '한'} 잔 주세요.`,
    withMilk && `우유는 ${attach(withMilk,'으로/로')} 바꿔 주세요.`,
    place && (place === 'for here' ? '여기서 마실게요.' : '포장해 주세요.'),
  ].filter(Boolean).join(' ');
  return { ko, en:q + '.', frame:'order', slot:base, note:'잔 counts cups. Put the drink before the number.' };
}

const people = new Map(Object.entries({
  mom:'엄마', mum:'엄마', mother:'어머니', dad:'아빠', father:'아버지', grandmother:'할머니', grandma:'할머니',
  grandpa:'할아버지', grandfather:'할아버지', parents:'부모님', friend:'친구', friends:'친구들', family:'가족',
  husband:'남편', wife:'아내', daughter:'딸', son:'아들', kids:'아이들', children:'아이들', 'younger sister':'여동생',
  'younger brother':'남동생', partner:'파트너', girlfriend:'여자 친구', boyfriend:'남자 친구', coworker:'동료', coworkers:'동료들',
}));
const person = (s: string) => people.get(s.toLowerCase().replace(/^(?:my|a|our) /, ''));
function reaction(who: string, how: string) {
  const senior = /^(엄마|어머니|아빠|아버지|할머니|할아버지|부모님)$/.test(who);
  const happy = /loved|really/.test(how) ? '정말 ' : '';
  return `${attach(who,'이/가')} ${happy}${senior ? '좋아하셨어요' : '좋아했어요'}.`;
}

function story(q: string, pastAction: (text:string) => string | undefined): Built | undefined {
  const only = q.match(/^(.+?) ((?:really )?(?:liked|loved|enjoyed)) it$/i);
  if (only && person(only[1])) return { ko:reaction(person(only[1])!, only[2].toLowerCase()), en:q + '.', frame:'reaction' };
  const m = q.match(/^(?:(yesterday|last night|last weekend),? )?i (.+?)(?: with (.+?))?(?:[,!.]? (?:and )?(she|he|they|we) ((?:really )?(?:liked|loved|enjoyed)) it)?$/i);
  if (!m) return;
  const [,time, action, withWhom, pronoun, how] = m;
  const who = withWhom && person(withWhom);
  if ((withWhom && !who) || (pronoun && !who)) return;
  const made = action.match(/^(?:made|cooked|prepared) (your )?(?:some |a |the )?(.+?)( using your recipe| from your recipe)?$/i);
  const dish = made && nounFor(made[2].toLowerCase().replace(/^kimchi jji?gae$/, 'kimchi stew'));
  const recipe = !!(made?.[1] || made?.[3]);
  let verb: string | undefined;
  if (dish && dish.topic === 'food') {
    verb = `${attach(dish.ko,'을/를')} ${/(국|찌개|탕|라면|수프)$/.test(dish.ko) ? '끓였어요' : '만들었어요'}`;
  } else if (who && !recipe) verb = pastAction(action);
  if (!verb) return;
  const when = time && (time.toLowerCase() === 'yesterday' ? '어제' : time.toLowerCase() === 'last night' ? '어젯밤에' : '지난 주말에');
  const ko = [when, recipe && '알려 주신 레시피로', who && attach(who,'이랑/랑'), verb].filter(Boolean).join(' ');
  const subject = pronoun?.toLowerCase() === 'we' ? '우리' : who;
  const line = how && subject ? ko.replace(/어요$/, '는데') + ' ' + reaction(subject, how.toLowerCase()) : ko + '.';
  return { ko:line, en:q + '.', frame:'did', slot:dish?.ko, note:who ? `${attach(who,'이랑/랑')} means “with ${withWhom}”.` : undefined };
}

export function detailedIdea(q:string, pastAction:(text:string) => string | undefined): Built | undefined {
  const intro = q.match(/^(?:(hello|hi|hey)[,.!]? )?(?:i'm|i am|my name is|my name's) ([\p{L}-]+)(?:[,.!]? (?:it's )?(nice|good|great) to meet you)?$/iu);
  const name = intro && nameInHangul(intro[2]);
  if (intro && name) return {
    ko:`${intro[1] ? '안녕하세요. ' : ''}저는 ${attach(name, '이에요/예요')}.${intro[3] ? ' 만나서 반가워요.' : ''}`,
    frame:'intro', slot:name, slotEn:intro[2], en:q + '.', note:`${name} is one way to write ${intro[2]} in Korean.`,
  };
  return drink(q) ?? story(q,pastAction);
}
