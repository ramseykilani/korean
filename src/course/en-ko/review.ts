import type { Item } from '../../core/types.ts';
import { get } from './write.ts';

/** A second, different recording for skills which had only one listening cue.
 * Reuse an authored reply, this time from the other side of the conversation.
 * Match the exact Korean so reordering examples cannot silently change an answer. */
const listenAgain: Record<string, [line: string, ask: string, right: string, other: string]> = {
  nice: ['만나서 반가워요.', 'When would you say this?', 'Meeting someone for the first time', 'Leaving after dinner'],
  'and-you': ['잘 지내요. 도윤 씨는요?', 'What happens after the speaker answers?', 'They ask Doyun the same question', 'They introduce Doyun'],
  pardon: ['다시 한번 말씀해 주세요.', 'What would help?', 'Say it again', 'Speak more quietly'],
  slow: ['조금 천천히 말씀해 주세요.', 'How should you change what you’re doing?', 'Slow down a little', 'Speak a little louder'],
  none: ['아니요, 없어요.', 'Are there any left?', 'None', 'A few'],
  mean: ['무슨 뜻이에요?', 'What should you do next?', 'Explain the meaning', 'Spell the word'],
  'how-say': ['이거 한국어로 뭐예요?', 'Which language do they want the word in?', 'Korean', 'English'],
  choose: ['큰 걸로 주세요.', 'Which size should you bring?', 'Large', 'Small'],
  'no-thanks': ['아니요, 괜찮아요.', 'You offered a refill. What now?', 'Leave the cup as it is', 'Fill it up again'],
  stay: ['여기서 먹을게요.', 'How should you serve this?', 'On a plate here', 'In a bag to go'],
  takeout: ['비빔밥 하나 포장해 주세요.', 'How do they want their bibimbap?', 'Packed to go', 'To eat here'],
  both: ['하나는 따뜻한 거, 하나는 아이스로 주세요.', 'What should you prepare?', 'One of each temperature', 'Two iced drinks'],
  'how-much': ['이 딸기 얼마예요?', 'What do they want to know about the strawberries?', 'The price', 'The weight'],
  'take-this': ['이걸로 할게요.', 'What just happened?', 'They chose this one', 'They asked for another option'],
  'by-card': ['카드 돼요?', 'What do they need to know?', 'Whether they can pay by card', 'Whether the price includes tax'],
  receipt: ['영수증 주세요.', 'What should you hand them?', 'The receipt', 'A bag'],
  'have-q': ['혹시 건전지 있어요?', 'What are they looking for?', 'Batteries', 'An umbrella'],
  'where-q': ['지하철역이 어디예요?', 'Where are they trying to go?', 'The subway station', 'A bus stop'],
  react: ['진짜요?', 'How did the listener react to the news?', 'Really?', 'Of course.'],
  'dont-like': ['공포 영화는 별로 안 좋아해요.', 'Would a horror movie be a good choice?', 'Probably not', 'It’s their favourite'],
  want: ['자고 싶어요.', 'What do they want to do?', 'Sleep', 'Go outside'],
  doing: ['카페에서 커피 마셔요.', 'What is happening at the café?', 'Someone is having coffee', 'Someone is making dinner'],
  'going-q': ['어디 가요?', 'Which answer would help?', 'My destination', 'My departure time'],
  going: ['서울역으로 가 주세요.', 'Where should the driver take them?', 'Seoul Station', 'The library'],
  often: ['네, 자주 봐요.', 'How often?', 'Often', 'Hardly ever'],
  'free-q': ['금요일에 시간 있어요?', 'Which day should you check?', 'Friday', 'Sunday'],
  free: ['일요일 오후에 시간 있어요.', 'When can they meet?', 'Sunday afternoon', 'Sunday morning'],
  'time-q': ['몇 시에 문 닫아요?', 'Which time should you give them?', 'Closing time', 'Opening time'],
  'agree-plan': ['네, 좋아요. 그때 봐요.', 'Is the plan settled?', 'Yes, see you then', 'They want to change the time'],
  accept: ['네, 좋아요!', 'You suggested a walk. How did they take it?', 'They’d like to go', 'They’d rather stay'],
  propose: ['치킨은 좀… 파스타는 어때요?', 'What do they suggest instead?', 'Pasta', 'Chicken'],
  cant: ['저는 수영 못 해요.', 'What did you learn about them?', 'They can’t swim', 'They swim every day'],
  'ask-why': ['무슨 일 있어요?', 'A friend sees you looking upset. What are they asking?', 'What happened', 'What time it is'],
  'have-to': ['저 이제 가야 돼요.', 'What needs to happen now?', 'They have to leave', 'They have to wait'],
  reschedule: ['화요일은 안 돼요. 목요일은 어때요?', 'What is the proposed replacement day?', 'Thursday', 'Tuesday'],
  'at-past': ['집에서 배웠어요.', 'Where did they learn?', 'At home', 'At school'],
  'how-q': ['영화 어땠어요?', 'What could you tell them?', 'How the film was', 'How much the ticket cost'],
  best: ['음식이 제일 좋았어요.', 'What did they like most?', 'The food', 'The beach'],
  but: ['어렵지만 재미있어요.', 'What makes up for the difficulty?', 'It’s fun', 'It’s short'],
  'opinion-q': ['이 영화 어떻게 생각해요?', 'What do they want to hear?', 'Your opinion of this film', 'The name of the director'],
  agree: ['맞아요.', 'Do they agree with you?', 'Yes', 'No'],
  differ: ['글쎄요, 저는 좀 다르게 생각해요.', 'How did they respond to your opinion?', 'They see it a little differently', 'They completely agree'],
};

export function addReview(item: Item): Item {
  const row = listenAgain[item.id];
  if (!row) return item;
  const [ko, ask, right, other] = row;
  const line = item.make.flatMap((m) => m.expect.models).find((m) => m.ko === ko);
  if (!line) return item; // The content check reports the missing recording before release.
  return { ...item, get: [...item.get, get(`${item.id}.listener`, line, ask, [right, other])] };
}
