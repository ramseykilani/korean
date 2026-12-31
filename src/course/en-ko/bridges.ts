import type { Learner, Scene, Step } from '../../core/types.ts';
import { DAY, reach } from '../../core/evidence.ts';
import { attempted } from '../../core/guide.ts';
import type { Task } from '../../core/select.ts';
import { itemById, SCENES } from './index.ts';
import { MEDIA, type Media } from './media.ts';

// Keep the invitation as small as the thing they did. These don't imply
// that a person is ready to follow a whole conversation in a noisy room.
const uses: Record<string,string> = {
  hello: 'Next time you walk into a Korean shop, try just the greeting.',
  im: 'At a language exchange, introduce yourself. You can switch back to English after your name.',
  nice: 'Try this when you meet someone who speaks Korean. A smile and one line are enough.',
  'and-you': 'When a conversation partner asks about you, try asking them the same question back.',
  pardon: 'If you miss a word at a language exchange, you can ask to hear it again.',
  slow: 'Try this when a Korean speaker is going a little too fast.',
  'how-say': 'Point to something you’re curious about and ask a Korean speaker what it’s called.',
  juseyo: 'At a Korean café, try ordering one thing in Korean. It’s fine to finish in English.',
  choose: 'Try giving just your drink preference in Korean next time.',
  stay: 'If you’re staying to eat, try saying so when you order.',
  takeout: 'Try asking for your order to go.',
  'how-much': 'If you see something interesting at a Korean market, try asking the price.',
  'by-card': 'Try telling the cashier you’d like to pay by card.',
  'have-q': 'In a Korean shop, try asking whether they have something you’re looking for.',
  'where-q': 'Try asking for directions to one place. A gesture might be all the answer you need.',
  like: 'Tell a language partner about one thing you actually like.',
  want: 'What would you love to do in Korea? Try telling a conversation partner.',
  doing: 'When you text a friend who speaks Korean, try telling them what you’re doing.',
  time: 'When you make plans with a Korean speaker, try suggesting the time.',
  shall: 'Invite a friend for a drink or a meal in Korean.',
  cant: 'If a time doesn’t work, try saying so in Korean.',
  did: 'Start a conversation at a meetup with one thing you did yesterday.',
  was: 'Try telling a friend what you thought of a film or a meal.',
  agree: 'When you hear an opinion you share, try saying so.',
  differ: 'At a language exchange, try saying you see it a little differently.',
};

/** A useful line is enough for a small invitation. Whole-scene readiness
 * still requires independent listening and production across several items. */
export function usefulReply(l: Learner, scene: Scene, now = Date.now()) {
  const place = l.scenes[scene.id];
  if (!place) return;
  const tried = place.log.filter(attempted);
  for (const skill of ['say','type'] as const) {
    for (const log of tried) {
      const step = scene.steps[log.step] as Step | undefined;
      if (step?.kind !== 'reply') continue;
      const e = l.evidence[step.item]?.[skill];
      if (!e?.solo || e.last !== 'solo' || e.said || reach(e, now) < .5) continue;
      if (e.cues[0] !== step.id && e.cues[0] !== `return:${step.id}`) continue;
      return { step, log, skill, suggestion: skill === 'say' ? uses[step.item] : undefined };
    }
  }
}

// Prefer the subject chosen today. Then consider useful prior contact, and
// how much Korean the learner has actually followed without a transcript.
export function rankedMedia(l: Learner, now = Date.now()): Media[] {
  const topic = l.today && now - l.today.at < DAY ? l.today.topic : undefined;
  const heard = Object.values(l.evidence).filter(e => e.hear?.solo && e.hear.last === 'solo' && reach(e.hear, now) > .35).length;
  const level = heard >= 12 ? 2 : heard >= 2 ? 1 : 0;
  const score = (m: Media) => {
    const related = SCENES.filter(s => m.after.includes(s.id));
    const match = related.some(s => topic && s.topics.includes(topic));
    const interest = related.some(s => s.topics.some(t => l.interests.includes(t)));
    const tried = related.some(s => l.scenes[s.id]?.log.some(attempted));
    const familiar = related.some(s => usefulReply(l,s,now));
    const gap = Math.abs(({gentle:0,some:1,stretch:2})[m.level] - level);
    return (match ? 12 : 0) + (interest ? 2 : 0) + (familiar ? 4 : tried ? 2 : 0) - gap * 2;
  };
  return [...MEDIA].sort((a,b) => score(b) - score(a));
}

/** First exchange when a learner explicitly comes back from a recommendation.
 * The cue is a request in English, so there is no mystery Korean to guess at. */
export const mediaReplies: Record<string, string> = {
  pororo:'hello', kitchen:'juseyo', firsttime:'from', market:'how-much', alone:'doing',
  hometown:'shall', reply:'did', island:'was', long:'opinion-q',
};

export function afterOuting(l: Learner, from: {kind:'media' | 'outside'; id:string}, now = Date.now()): Task | undefined {
  const scene = from.kind === 'outside' ? SCENES.find(s => s.id === from.id) : undefined;
  const example = scene?.steps.find(s => s.kind === 'reply');
  const id = scene ? usefulReply(l,scene,now)?.step.item ?? (example?.kind === 'reply' ? example.item : '') : mediaReplies[from.id];
  const item = id && itemById(id);
  if (!item || !item.make.length || item.scene === 'letters') return;
  const e = l.evidence[item.id]?.say;
  if (e?.said === 'know' || (e?.last === 'solo' && reach(e,now) > .72)) return;
  const cue = item.make.find(c => !e?.cues.includes(c.id)) ?? item.make[0];
  return { kind:'make', item, cue, skill:'say', why:'Use any words you picked up. An example is here if you need one.' };
}
