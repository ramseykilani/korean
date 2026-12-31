import type { Follow } from '../../core/talk.ts';
import { bare } from '../../lang/ko/hangul.ts';
import { L } from './write.ts';
import type { Scene, TurnLog } from '../../core/types.ts';
import type { TalkMoment } from '../../core/talk.ts';
import { judge } from '../../lang/ko/check.ts';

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
    if (s.id === 'yesterday.2' && (!said.includes('만났') || said.includes('에서'))) ids = ['yesterday.3','yesterday.4'];
    if (s.id === 'hello.5' && /반가워요|반갑습니다/.test(said)) ids = ['hello.7'];
    if (!ids.length) continue;
    const indices = scene.steps.flatMap((step,i) => 'id' in step && ids.includes(step.id) ? [i] : []);
    if (!log.some(x => indices.includes(x.step))) indices.forEach(i => omit.add(i));
  }
  return omit;
}

/** Acknowledge only details we can recognize. Keep names and unrecognized
 * free text out of generated speech and saved conversation bookmarks. */
export const cafeFollow:Follow = (where, item, answer, proposed, vars) => {
  const line = bare(answer);
  if (item === 'juseyo' && where !== 'else') {
    const iced = /아이스|차가운|시원한|콜드브루/.test(line);
    const hot = /따뜻한|뜨거운|핫/.test(line);
    const decaf = line.includes('디카페인');
    const milk = [['오트', '오트 밀크', 'oat milk'], ['귀리우유', '귀리 우유', 'oat milk'], ['두유', '두유', 'soy milk'],
      ['아몬드밀크', '아몬드 밀크', 'almond milk'], ['락토프리우유', '락토프리 우유', 'lactose-free milk']].find(([key]) => line.includes(key));
    const detail = /포장|가지고갈게요|여기서마실게요|먹고갈게요/.test(line);
    vars.placeKnown = detail;
    vars.sizeKnown = /작은|큰|보통|중간|스몰|라지|레귤러|톨/.test(line);
    // Keep occasional stock changes for simple orders. Give a customized
    // order a chance to play out with all the requested details intact.
    if (proposed === 'soldout' && !(iced || hot || decaf || milk || detail || vars.sizeKnown)) return;
    const at = hot || iced ? (detail ? 'else' : 'here') : 'temp';
    const pieces = [decaf && ['디카페인','decaf'], iced ? ['아이스','iced'] : hot && ['따뜻한 걸로','hot'], milk && [milk[1],milk[2]]]
      .filter((p):p is string[] => !!p);
    const ack = pieces.length ? L('staffA', `네, ${pieces.map(p => p[0]).join(', ')} 알겠습니다.`, `Got it — ${pieces.map(p => p[1]).join(', ')}.`) : undefined;
    return { at, ack };
  }
  if (where === 'temp' || where === 'size') {
    if (proposed === 'size' && !vars.sizeKnown) return;
    return { at: vars.placeKnown ? 'else' : 'here' };
  }
};

export const tableFollow:Follow = (_where, item, answer) => {
  if (item === 'im' && /에서왔(어요|습니다)/.test(bare(answer))) return {at:'job'};
};

export const storyFollow:Follow = (where, item, answer) => {
  if (where !== 'hello' || item !== 'did') return;
  const line = bare(answer);
  const together = /(랑|하고같이|와같이|과같이|혼자|친구를?만났|같이|함께)/.test(line);
  const liked = /좋아하(셨|였|했)|좋아했|마음에들었/.test(line) && !/(안|못|별로|않)/.test(line);
  const reaction = liked || /(맛있|맛없|좋았|재밌|재미있|재미없|힘들|피곤했|싫어했|즐거웠|기뻤|행복했)/.test(line);
  if (reaction) return { at:'week', ack:liked ? L('jiwoo','마음에 들었다니 다행이네요!', 'I’m glad it went over well!') : L('jiwoo','아, 그랬구나.', 'Ah, I see.') };
  if (together) return { at:'how', ack: L('jiwoo','아, 그랬구나.', 'Ah, I see.') };
};
