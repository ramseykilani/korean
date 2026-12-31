import type { Exchange } from '../../core/guide.ts';
import { SCENES } from './index.ts';

/**
 * A chance to use Korean when the English script is gone. Reuse words and
 * recordings the learner has actually encountered. Change the situation.
 * Some situations already give away the question. Those test production only.
 */
type Pair = [reply: string, situation: string, heard?: string];
export const PAIRS: Pair[] = [
  ['hello.5', 'You meet someone else at dinner.', 'hello.4'],
  ['hello.7', 'You’ve just exchanged names with another guest.', 'hello.6'],
  ['hello.2', 'A neighbour smiles at you in the lift. Greet them.'],
  ['from.2', 'A new friend wants to know a bit about you.', 'from.1'],
  ['from.6', 'You’re getting to know someone at a language exchange.', 'from.5'],
  ['again.1', 'The bus goes by just as your friend speaks. Ask them to repeat that.'],
  ['again.2', 'Your friend is racing through directions. Ask them to slow down.'],
  ['coffee.2', 'You’re at a different café. You’d like a hot coffee and nothing else.', 'coffee.1'],
  ['coffee.4', 'You’re at a different café. You’d like a hot coffee and nothing else.', 'coffee.3'],
  ['coffee.6', 'You’re at a different café. You’d like a hot coffee and nothing else.', 'coffee.5'],
  ['here.2', 'You’ve bought lunch at a food stall. You’re staying to eat. Tell the owner.'],
  ['here.4', 'You have a train to catch. Ask for your lunch to go.'],
  ['pay.5', 'At the till, you have a card and you don’t need a receipt.', 'pay.4'],
  ['pay.7', 'At the till, you have a card and you don’t need a receipt.', 'pay.6'],
  ['pay.1', 'You spot a scarf in a shop. There’s no price tag. Ask the price.'],
  ['is-there.1', 'You’ve opened your laptop at a hotel. Ask if they have Wi-Fi.'],
  ['is-there.3', 'You’re at a museum. Ask where the restroom is.'],
  ['like.2', 'You’re chatting with a new classmate. Answer for yourself.', 'like.1'],
  ['like.7', 'You’re chatting with a new classmate. Answer for yourself.', 'like.6'],
  ['now.2', 'A friend calls. You’re reading at home before work.', 'now.1'],
  ['now.5', 'You bump into someone at the door. You’re on your way to work.', 'now.4'],
  ['when.2', 'A friend calls about meeting up. Saturday at three works for you.', 'when.1'],
  ['when.4', 'A friend calls about meeting up. Saturday at three works for you.', 'when.3'],
  ['shall.2', 'You and a friend are hungry after a long walk. Suggest bibimbap.'],
  ['shall.5', 'A friend wants to invite Doyun to the cinema too. Say that’s a good idea.'],
  ['change.1', 'You have to cancel tomorrow’s trip. Apologize and say you can’t go.'],
  ['change.3', 'Your plans have changed. Explain that you have to work tomorrow.'],
  ['yesterday.2', 'You met a friend at a café yesterday. Answer your colleague.', 'yesterday.1'],
  ['yesterday.4', 'You met a friend at a café yesterday. Answer your colleague.', 'yesterday.3'],
  ['how-was.2', 'Your trip was wonderful. The sea was the best part.', 'how-was.1'],
  ['how-was.4', 'Your trip was wonderful. The sea was the best part.', 'how-was.3'],
  ['think.2', 'Someone at dinner says we work too much. Tell them you agree.'],
  ['think.3', 'A friend says being busy is good. You see it differently. Disagree gently.'],
];

export const EXCHANGES: Exchange[] = PAIRS.map(([id, situation, heard]) => {
  const scene = SCENES.find(s => s.steps.some(x => x.kind === 'reply' && x.id === id))!;
  const reply = scene.steps.find(x => x.kind === 'reply' && x.id === id);
  const prompt = scene.steps.find(x => (x.kind === 'catch' || x.kind === 'read') && x.id === heard);
  if (reply?.kind !== 'reply' || (!!heard !== !!prompt) || (prompt && prompt.kind !== 'catch' && prompt.kind !== 'read')) throw Error('Invalid exchange ' + id);
  return { scene: scene.id, reply, step: scene.steps.indexOf(reply), situation, prompt };
});
