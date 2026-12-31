import type { Follow } from '../../core/talk.ts';
import { bare } from '../../lang/ko/hangul.ts';
import { L } from './write.ts';
import type { Line, Scene, TurnLog } from '../../core/types.ts';
import type { TalkMoment } from '../../core/talk.ts';
import { judge } from '../../lang/ko/check.ts';
import { attach } from '../../lang/ko/particles.ts';
import { menuOptions } from './details.ts';
import { introductionFacts } from './introduction.ts';

/** When the complete reply is beyond the script, show exactly which part
 * fits. Never act on a fragment without asking, especially a correction. */
export function understoodPart(moment:TalkMoment, text:string) {
  const parts = text.trim().split(/(?<=[.!?。！？])\s*|(?<=(?:요|니다|죠))\s+/u).filter(Boolean);
  if (parts.length < 2 || parts.length > 8 || /(말고|아니|대신|취소|안할|않|싫|못|말아|하지마|빼고|바꿀)/.test(bare(parts.slice(1).join('')))) return;
  for (let take=parts.length-1;take>0;take--) {
    const first = parts.slice(0,take).join(' ');
    if (moment.on.some(b => judge(first,b.expect).verdict === 'fine')) return first;
  }
}

const temperature = /아이스|차가운|시원한|콜드브루|따뜻한|뜨거운|핫/;

/** Keep the stored authored indices. When a question no longer makes
 * sense, leave it and its dependent answer out of both play and history. */
export function lessonPath(scene:Scene, log:TurnLog[]) {
  const omit = new Set<number>();
  for (const g of log) {
    const s = scene.steps[g.step];
    if (s?.kind !== 'reply' || !g.ko) continue;
    const said = bare(g.ko);
    let ids:string[] = [];
    if (s.id === 'coffee.2' && temperature.test(said)) ids = ['coffee.3','coffee.4'];
    if (s.id === 'coffee.7' && /따뜻한|뜨거운|핫/.test(said)) ids = ['coffee.8'];
    if (s.id === 'yesterday.2' && (!said.includes('만났') || said.includes('에서'))) ids = ['yesterday.3','yesterday.4'];
    if (s.id === 'hello.5' && /반가워요|반갑습니다/.test(said)) ids = ['hello.7'];
    if (!ids.length) continue;
    const indices = scene.steps.flatMap((step,i) => 'id' in step && ids.includes(step.id) ? [i] : []);
    if (!log.some(x => indices.includes(x.step))) indices.forEach(i => omit.add(i));
  }
  return omit;
}

const milkNames = [
  ['오트', '오트 밀크', 'oat milk'], ['귀리우유', '귀리 우유', 'oat milk'], ['두유', '두유', 'soy milk'],
  ['아몬드밀크', '아몬드 밀크', 'almond milk'], ['락토프리우유', '락토프리 우유', 'lactose-free milk'],
] as const;
// Only the short menu key survives a pause. The example after “Do you
// have …?” can then order the same thing instead of a random drink.
const menu = [
  ...milkNames.map(([key,ko,en]) => ({key, line:L('you', `라떼 한 잔 주세요. 우유는 ${attach(ko,'으로/로')} 바꿔 주세요.`, `A latte with ${en}, please.`)})),
  {key:'디카페인',line:L('you','디카페인 라떼 한 잔 주세요.','One decaf latte, please.')},
  ...[...menuOptions].map(([en,ko]) => ({key:bare(ko),line:L('you',`${ko} 한 잔 주세요.`,`One ${en}, please.`)})),
].sort((a,b) => b.key.length - a.key.length);
export function afterQuestion(vars:Record<string,string|boolean|undefined>) {
  return menu.find(option => option.key === vars.askedAbout)?.line;
}
function confirm(decaf:boolean, temperature:'iced'|'hot'|'', milk?:typeof milkNames[number]):Line | undefined {
  const details = [decaf && 'decaf', temperature, milk?.[2]].filter(Boolean);
  if (!details.length) return;
  const drink = [decaf && (temperature === 'iced' ? '디카페인' : '디카페인으로'),
    temperature === 'iced' ? '아이스로' : temperature === 'hot' ? '따뜻하게' : ''].filter(Boolean).join(' ');
  const change = milk && `우유는 ${attach(milk[1],'으로/로')} 바꿔 드릴게요.`;
  const reply = drink && change ? `${drink} 하고 ${change}` : change || `${drink} 해 드릴게요.`;
  return L('staffA', `네, ${reply}`, `Got it — ${details.join(', ')}.`);
}
const glad = L('jiwoo','마음에 들었다니 다행이네요!', 'I’m glad it went over well!');
const heard = L('jiwoo','아, 그랬구나.', 'Ah, I see.');
/** Enumerate the complete set of generated acknowledgements for offline
 * recordings and dictionary checks, using the very same wording at runtime. */
export function confirmationLines() {
  const lines = [glad,heard,...menu.map(m => m.line)];
  for (const d of [true,false]) for (const temp of ['iced','hot',''] as const) for (const milk of [...milkNames,undefined]) {
    const line=confirm(d,temp,milk);
    if (line) lines.push(line);
  }
  return lines;
}

/** Acknowledge only details we can recognize. Keep names and unrecognized
 * free text out of generated speech and saved conversation bookmarks. */
export const cafeFollow:Follow = (where, item, answer, proposed, vars) => {
  const line = bare(answer);
  if (item === 'have-q') {
    vars.askedAbout = menu.find(m => line.includes(m.key))?.key;
    return;
  }
  if (item === 'juseyo' && where !== 'else') {
    const iced = /아이스|차가운|시원한|콜드브루/.test(line);
    const hot = /따뜻한|뜨거운|핫/.test(line);
    const decaf = line.includes('디카페인');
    const milk = milkNames.find(([key]) => line.includes(key));
    const detail = /포장|가지고갈게요|여기서마실게요|먹고갈게요/.test(line);
    vars.placeKnown = detail;
    vars.sizeKnown = /작은|큰|보통|중간|스몰|라지|레귤러|톨/.test(line);
    // Keep occasional stock changes for simple orders. Give a customized
    // order a chance to play out with all the requested details intact.
    if (proposed === 'soldout' && !(iced || hot || decaf || milk || detail || vars.sizeKnown)) return;
    const at = hot || iced ? (detail ? 'else' : 'here') : 'temp';
    return { at, ack:confirm(decaf, iced ? 'iced' : hot ? 'hot' : '', milk) };
  }
  if (where === 'temp' || where === 'size') {
    if (proposed === 'size' && !vars.sizeKnown) return;
    return { at: vars.placeKnown ? 'else' : 'here' };
  }
};

export const tableFollow:Follow = (where, item, answer, proposed, vars) => {
  if (item === 'im') {
    const facts = introductionFacts(answer);
    if (facts?.has('interest')) return {at:'more', lineIndex:0};
    if (facts?.has('learning')) return {at:'why', lineIndex:0};
    if (facts?.has('work')) vars.workKnown = true;
    if (facts?.has('from')) return {at:vars.workKnown ? 'why' : 'job'};
  }
  if (where==='from' && proposed==='job' && vars.workKnown) return {at:'why'};
  if (item==='because' && proposed==='more') return {lineIndex:0};
  // A favourite food or a subject of interest doesn't imply an activity
  // someone could try, or have a date when they started doing it.
  if (item==='like' && proposed==='more' && !/(하는것|보는것|만드는것|읽는것|요리|등산|수영|산책|달리기|춤|운동|공부|치기|사진|게임|여행|배우고있어요|배워요)/.test(bare(answer)))
    return {lineIndex:0};
};

export const storyFollow:Follow = (where, item, answer) => {
  if (where !== 'hello' || item !== 'did') return;
  const line = bare(answer);
  const together = /(랑|하고같이|와같이|과같이|혼자|친구를?만났|같이|함께)/.test(line);
  const enjoyed = /좋아하(셨|였|했)|좋아했|마음에들었/.test(line);
  const liked = enjoyed && !/(안|못|별로|않)/.test(line.replace(/^안녕하세요/,''));
  const reaction = enjoyed || /(맛있|맛없|좋았|재밌|재미있|재미없|힘들|피곤했|싫어했|즐거웠|기뻤|행복했|좋아하지않)/.test(line);
  if (reaction) return { at:liked && together && !line.includes('혼자') ? 'again' : 'week', ack:liked ? glad : heard };
  if (together) return { at:'how', ack:heard };
};
