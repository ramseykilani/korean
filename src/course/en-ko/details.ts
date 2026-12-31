/** Closed, composable slots for everyday details. Only return a line when
 * the whole idea fits. Never turn a partial translation into the user's words. */
import { nameInHangul } from '../../lang/ko/names.ts';
import { attach } from '../../lang/ko/particles.ts';
import { nounFor } from '../../lang/ko/lookup.ts';
import type { Built } from './frames.ts';

export const drinks = new Map(Object.entries({
  coffee:'커피', americano:'아메리카노', latte:'라떼', 'vanilla latte':'바닐라 라떼', cappuccino:'카푸치노',
  espresso:'에스프레소', tea:'차', 'green tea':'녹차', 'black tea':'홍차', 'hot chocolate':'핫초코',
  'yuja tea':'유자차', lemonade:'레모네이드', juice:'주스', water:'물', 'cold brew':'콜드브루',
  'matcha latte':'말차 라떼', 'green tea latte':'녹차 라떼', 'black coffee':'블랙커피', 'iced tea':'아이스티',
}));
export const milks = new Map(Object.entries({
  oat:'오트 밀크', almond:'아몬드 밀크', soy:'두유', soya:'두유', 'lactose free':'락토프리 우유',
}));
export const menuOptions = new Map<string,string>([...drinks,
  ['decaf coffee','디카페인 커피'],['decaf latte','디카페인 라떼'],['decaf americano','디카페인 아메리카노'],
  ['iced coffee','아이스 커피'],['iced latte','아이스 라떼'],['iced americano','아이스 아메리카노'],
]);
const count = new Map(Object.entries({one:'한', two:'두', three:'세', four:'네', five:'다섯', '1':'한', '2':'두', '3':'세', '4':'네', '5':'다섯'}));
const modifiers = new Map(Object.entries({
  hot:'따뜻한', warm:'따뜻한', cold:'아이스', iced:'아이스', ice:'아이스', decaf:'디카페인', decaffeinated:'디카페인',
  small:'작은', medium:'보통', regular:'보통', large:'큰',
}));

function drink(q: string, pair = false): Built | undefined {
  const ice = /,? (?:served )?over ice(?=,? (?:with |to go|for here)|$)/;
  const text = q.toLowerCase().replace(/-/g, ' ').replace(/,? please$/, '')
    .replace(/^((?:can|could|may) i) please /, '$1 ').replace(/^please,? /, '')
    .replace(/\b(oat|almond|soy)milk\b/g,'$1 milk')
    .replace(/^(.+?) with (.+?) milk,? (iced|hot|cold)$/, '$1, $3 with $2 milk')
    .replace(/^(i(?:'d| would) (?:like|love)|(?:can|could|may) i (?:get|have)) my /, '$1 a ');
  const have = text.match(/^(?:excuse me,? )?(?:do you have|is there|have you got) (?:(?:a|an|any) )?(.+)$/);
  if (have) {
    const name = have[1].replace(/^decaffeinated /,'decaf ');
    const item = name.endsWith(' milk') ? milks.get(name.slice(0,-5)) : menuOptions.get(name);
    if (item) return {ko:`혹시 ${item} 있어요?`,en:q + '?',frame:'isthere',slot:item,slotEn:name};
    return;
  }
  const order = text.replace(ice,'').match(/^(?:(?:(?:can|could|may) i (?:get|have|order)|i(?:'d| would) (?:like|love)|i'?ll (?:have|take)) )?(?:(a|an|one|two|three|four|five|[1-5]) )?(.+?)(?: with (.+?) milk)?(?:,? (to go|for here|to take away|for takeout))?$/);
  if (!order) return;
  const [, number, body, swap, place] = order;
  const words = body.replace(/^(.+?), (iced|hot|cold)$/, '$2 $1').replace(/s$/, '').split(' ');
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
  if (ice.test(text)) {
    if (extras.has('temp') && extras.get('temp') !== '아이스') return;
    extras.set('temp','아이스');
  }
  const base = drinks.get(words.join(' '));
  if (!base || (swap && (!milks.has(swap) || extras.has('milk')))) return;
  if (!extras.size && !swap && !place && !number && !/\bplease\b/i.test(q) && text === body) return;
  const withMilk = swap ? milks.get(swap) : extras.get('milk');
  if (extras.get('temp') && base === '아이스티') return;
  const name = [extras.get('decaf'), extras.get('temp'), base].filter(Boolean).join(' ');
  const size = extras.get('size');
  const cups = pair ? '두' : count.get(number) ?? '한';
  const drink = [size && wordsFor(modifiers,size),extras.has('decaf') && 'decaf',extras.has('temp') && (extras.get('temp') === '아이스' ? 'iced' : 'hot'),words.join(' ')].filter(Boolean).join(' ');
  const pieces = [{ko:`${name}${size ? ' ' + size + ' 사이즈로' : ''} ${cups} 잔 주세요.`,
    en:`${cups === '한' ? 'One' : cups === '두' ? 'Two' : number} ${drink}${cups === '한' ? '' : 's'}, please.`}];
  if (withMilk) pieces.push({ko:`우유는 ${attach(withMilk,'으로/로')} 바꿔 주세요.`,en:`Please switch to ${wordsFor(milks,withMilk)} milk.`});
  if (place) pieces.push(place === 'for here' ? {ko:'여기서 마실게요.',en:'I’ll drink it here.'} : {ko:'포장해 주세요.',en:'To go, please.'});
  const en = pair ? `Two ${drink}s${withMilk ? ' with '+wordsFor(milks,withMilk)+' milk' : ''}${place ? ' '+place : ''}, please.` : q + '.';
  return { ko:pieces.map(p=>p.ko).join(' '), pieces, en, frame:'order', slot:base, note:withMilk
    ? `${attach(withMilk,'으로/로')} 바꿔 주세요 asks them to switch the milk.`
    : '잔 counts cups. Put the drink before the number.' };
}

const wordsFor = (words:Map<string,string>, ko:string) => [...words].find(([,word]) => word === ko)?.[0];

/** Only adapt something the course can reproduce exactly. A matched
 * quantity is the sole change, so a milk or temperature never disappears. */
export function forTwo(idea:string, ko:string) {
  const text = idea.trim().replace(/[’‘]/g,"'").replace(/[.?!]+$/,'');
  const order = drink(text);
  if (order?.frame !== 'order' || order.ko !== ko || !ko.includes('한 잔')) return;
  const two = drink(text,true);
  if (two?.ko === ko.replace('한 잔','두 잔')) return {ko:two.ko,en:two.en,pieces:two.pieces};
}

const people = new Map(Object.entries({
  mom:'엄마', mum:'엄마', mother:'어머니', dad:'아빠', father:'아버지', grandmother:'할머니', grandma:'할머니',
  grandpa:'할아버지', grandfather:'할아버지', parents:'부모님', friend:'친구', friends:'친구들', family:'가족',
  husband:'남편', wife:'아내', daughter:'딸', son:'아들', kids:'아이들', children:'아이들', 'younger sister':'여동생',
  'younger brother':'남동생', neighbour:'이웃', neighbor:'이웃', neighbours:'이웃들', neighbors:'이웃들', 'korean friends':'한국 친구들', 'korean friend':'한국 친구',
  partner:'파트너', girlfriend:'여자 친구', boyfriend:'남자 친구', coworker:'동료', coworkers:'동료들',
}));
export const person = (s: string) => people.get(s.toLowerCase().replace(/^(?:my|a|our) /, ''));
function reaction(who: string, how: string, what = '') {
  const senior = /^(엄마|어머니|아빠|아버지|할머니|할아버지|부모님)$/.test(who);
  const happy = /didn't|did not/.test(how) ? '별로 안 ' : /loved|really/.test(how) ? '정말 ' : '';
  return `${attach(who,'이/가')} ${what ? attach(what,'을/를')+' ' : ''}${happy}${senior ? '좋아하셨어요' : '좋아했어요'}.`;
}

export const dishName = (name:string) => name.toLowerCase().replace(/^kimchi (?:jj?|ch)igae$/, 'kimchi stew');

function story(q: string, pastAction: (text:string) => string | undefined): Built | undefined {
  const only = q.match(/^(.+?) ((?:really )?(?:liked|loved|enjoyed)|(?:didn't|did not) (?:like|enjoy)) (?:the )?(.+)$/i);
  if (only && person(only[1])) {
    const what = /^it$/i.test(only[3]) ? '' : nounFor(dishName(only[3]))?.ko;
    if (what != null) return { ko:reaction(person(only[1])!, only[2].toLowerCase(),what), en:q + '.', frame:'reaction' };
  }
  const normalized = q.replace(/^(.+?) (yesterday|last night|last weekend)(?=$|[,!.]? (?:and )?(?:she|he|they|we) )/i, '$2 $1')
    .replace(/^((?:(?:yesterday|last night|last weekend),? )?)(my [\w ]+) and i (.+?)(?: together)?((?:[,!.]? (?:and )?(?:she|he|they|we) (?:(?:really )?(?:liked|loved|enjoyed)|(?:didn't|did not) (?:like|enjoy)) it)?)$/i,
      '$1I $3 with $2$4');
  const m = normalized.match(/^(?:(yesterday|last night|last weekend),? )?i (.+?)(?: with (.+?))?(?:[,!.]? (?:and )?(she|he|they|we) ((?:really )?(?:liked|loved|enjoyed)|(?:didn't|did not) (?:like|enjoy)) it)?$/i);
  if (!m) return;
  const [,time, action, withWhom, pronoun, how] = m;
  const who = withWhom && person(withWhom);
  if ((withWhom && !who) || (pronoun && !who)) return;
  // Do not silently change who enjoyed it. If the pronoun may refer to a
  // different person, keep the original sentence for a fuller translation.
  if (who && /^(he|she)$/i.test(pronoun ?? '')) {
    const female = /^(엄마|어머니|할머니|아내|딸|여동생|여자 친구)$/.test(who);
    const male = /^(아빠|아버지|할아버지|남편|아들|남동생|남자 친구)$/.test(who);
    if (female && /^he$/i.test(pronoun) || male && /^she$/i.test(pronoun) || /^(부모님|친구들|가족|아이들|동료들)$/.test(who)) return;
  }
  const made = action.match(/^(?:made|cooked|prepared) (your )?(?:some |a |the )?(.+?)( using your recipe| from your recipe)?$/i);
  const dish = made && nounFor(dishName(made[2]));
  const recipe = !!(made?.[1] || made?.[3]);
  let verb: string | undefined;
  if (dish?.ko === '레시피' && recipe) verb = '요리했어요';
  else if (dish && dish.topic === 'food' && dish.ko !== '레시피') {
    verb = `${attach(dish.ko,'을/를')} ${/(국|찌개|탕|라면|수프)$/.test(dish.ko) ? '끓였어요' : '만들었어요'}`;
  } else if (who && /^(?:made|cooked|prepared) it$/i.test(action)) verb = '그걸 만들었어요';
  else if (who && !recipe) verb = pastAction(action);
  if (!verb) return;
  const when = time && (time.toLowerCase() === 'yesterday' ? '어제' : time.toLowerCase() === 'last night' ? '어젯밤에' : '지난 주말에');
  const subject = pronoun?.toLowerCase() === 'we' ? '우리 모두' : who;
  const pieces = [];
  if (when) pieces.push({ko:when,en:time});
  if (recipe) pieces.push({ko:'알려 주신 레시피로',en:'using the recipe you shared'});
  if (who) pieces.push({ko:attach(who,'이랑/랑'),en:`with ${withWhom}`});
  const did = recipe && dish?.ko === '레시피' ? 'cooked' : action.replace(/ (?:using|from) your recipe$/i,'').replace(/ your /i,' ');
  if (how && subject) {
    pieces.push({ko:verb.replace(/어요$/, '는데'),en:`I ${did}, and…`});
    pieces.push({ko:reaction(subject,how.toLowerCase()),en:`${pronoun} ${how} it.`});
  } else pieces.push({ko:verb+'.',en:`I ${did}.`});
  return { ko:pieces.map(p=>p.ko).join(' '), en:q + '.', pieces, frame:'did', slot:dish?.ko, note:who ? `${attach(who,'이랑/랑')} means “with ${withWhom}”.` : undefined };
}

export function detailedIdea(q:string, pastAction:(text:string) => string | undefined): Built | undefined {
  const intro = q.match(/^(?:(hello|hi|hey)[,.!]? )?(?:i'm|i am|my name is|my name's) ([\p{L}-]+)(?:[,.!]? (?:and )?(?:(?:it's |it is )?(?:nice|good|great|lovely)|(?:i'm |i am )?(?:glad|pleased|happy)) (to meet you)(,? too)?)?$/iu);
  const spelling = intro && nameInHangul(intro[2]);
  // An explicit name can stay in the learner's own script. Never invent a
  // Hangul spelling or interpret "I'm tired" as someone's name.
  const name = intro && (spelling ?? (/\bmy name(?: is|'s) /i.test(q) || (intro[3] && /^\p{Lu}/u.test(intro[2])) ? intro[2] : undefined));
  if (intro && name) {
    const pieces = [];
    if (intro[1]) pieces.push({ko:'안녕하세요.',en:'Hello.'});
    pieces.push({ko:`저는 ${spelling ? attach(name, '이에요/예요') : name+'입니다'}.`,en:`I’m ${intro[2]}.`});
    if (intro[3]) pieces.push(intro[4] ? {ko:'저도 반가워요.',en:'Nice to meet you too.'} : {ko:'만나서 반가워요.',en:'Nice to meet you.'});
    return { ko:pieces.map(p=>p.ko).join(' '), pieces,
      frame:'intro', slot:name, slotEn:intro[2], en:q + '.', note:spelling ? `${name} is one way to write ${intro[2]} in Korean.` : `Say ${name} as usual, then add 입니다 (im-ni-da).` };
  }
  return drink(q) ?? story(q,pastAction);
}
