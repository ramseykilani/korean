/**
 * Turning someone's own idea into Korean without a model. Each frame is a sentence pattern with one gap.
 * It covers a lot of what people first want to say, and it's honest about what it can't do.
 */
import { attach } from '../../lang/ko/particles.ts';
import { form, type Verb } from '../../lang/ko/conjugate.ts';
import { nounFor, verbFor, wordsIn } from '../../lang/ko/lookup.ts';
import { hasHangul } from '../../lang/ko/hangul.ts';
import { VERBS, type Word } from './lexicon.ts';
import { detailedIdea, person } from './details.ts';
import { activityObject, personalGoal } from './activities.ts';
import { courseReply } from './wording.ts';

export type Piece = {ko:string; en:string};
// A gloss or an alternative phrasing from a model isn't necessarily
// word-for-word. Display a breakdown only when all the pieces line up.
export function alignedPieces(ko:string, parts?:Piece[]) {
  if (!Array.isArray(parts) || parts.length < 2 || parts.length > 12 ||
      parts.some(p=>!p || typeof p.ko !== 'string' || typeof p.en !== 'string' || !p.ko.trim() || !p.en.trim())) return;
  const letters = (s:string) => s.normalize('NFC').replace(/[\s\p{P}]/gu,'');
  if (letters(parts.map(p=>p.ko).join('')) !== letters(ko)) return;
  return parts.map(p=>({ko:p.ko,en:p.en}));
}
export interface Built extends Piece { frame: string; slot?: string; slotEn?: string; note?: string; missing?: string; pieces?:Piece[] }
interface Frame {
  id: string;
  /** Shown as a pattern people can choose directly. */
  label: string;
  en: RegExp;
  build: (ko: string) => string;
  say: (en: string) => string;
  /** Topics whose nouns fit the gap. */
  fits: string[];
  note?: string;
  suffix?: string;
}
const F = (id: string, label: string, en: RegExp, build: Frame['build'], say: Frame['say'], fits: string[], note?: string): Frame => ({ id, label, en, build, say, fits, note });

export const FRAMES: Frame[] = [
  F('talk', 'I want to talk about …', /^(?:i(?:'d| would) (?:like|love) to|i want to|i wanna|let'?s|can we|could we) (?:talk|chat|discuss)(?: about)? (.+)$/, (n) => `${n}에 대해 이야기하고 싶어요.`, (e) => `I want to talk about ${e}.`, ['ideas', 'interests', 'food'], '…에 대해 is “about”. It works with any noun.'),
  F('interest', 'I’m interested in …', /^(?:i(?:'m| am)) (?:really |very |quite )?(?:interested in|into|curious about|fascinated by) (.+)$/, (n) => `저는 ${n}에 관심이 있어요.`, (e) => `I’m interested in ${e}.`, ['ideas', 'interests'], '관심 is interest: “I have interest in …”.'),
  F('dislike', 'I don’t really like …', /^i (?:don'?t|do not) (?:really |particularly )?(?:like|enjoy) (.+)$/, (n) => `${attach(n, '은/는')} 별로 안 좋아해요.`, (e) => `I don’t really like ${e}.`, ['food', 'interests'], '별로 안 is “not particularly”. It’s gentler than 싫어해요.'),
  F('favorite', 'My favorite thing is …', /^my favou?rite (?:\w+ )?is (.+)$/, (n) => `저는 ${attach(n, '을/를')} 제일 좋아해요.`, (e) => `I like ${e} best.`, ['food', 'interests', 'ideas'], '제일 is “the most”.'),
  F('like', 'I like …', /^i (?:really |also |just )*(?:like|love|enjoy|adore) (.+)$/, (n) => `저는 ${attach(n, '을/를')} 좋아해요.`, (e) => `I like ${e}.`, ['interests', 'food', 'ideas']),
  F('youlike', 'Do you like …?', /^do you (?:like|enjoy) (.+)$/, (n) => `${n} 좋아해요?`, (e) => `Do you like ${e}?`, ['interests', 'food'], 'To someone older, or a customer: 좋아하세요?'),
  F('learning', 'I’m learning …', /^i(?:'m| am) (?:learning|studying) (.+)$/, (n) => `저는 ${attach(n, '을/를')} 배우고 있어요.`, (e) => `I’m learning ${e}.`, ['interests', 'ideas'], '-고 있어요 is “in the middle of doing”.'),
  F('allergy', 'I’m allergic to …', /^i(?:'m| am) allergic to (.+)$/, (n) => `저는 ${n} 알레르기가 있어요.`, (e) => `I’m allergic to ${e}.`, ['food'], 'If this matters for your safety, also show it in writing, and have a Korean speaker check the wording.'),
  F('cannoteat', 'I can’t eat …', /^i (?:can'?t|cannot|can not) (?:eat|have|drink) (.+)$/, (n) => `저는 ${attach(n, '을/를')} 못 먹어요.`, (e) => `I can’t eat ${e}.`, ['food'], '못 is can’t. 안 먹어요 would be “I don’t”, by choice.'),
  F('donteat', 'I don’t eat …', /^i (?:don'?t|do not) (?:eat|drink) (.+)$/, (n) => `저는 ${attach(n, '을/를')} 안 먹어요.`, (e) => `I don’t eat ${e}.`, ['food'], '안 is by choice. 못 먹어요 is “I can’t”.'),
  F('from', 'I’m from …', /^i(?:'m| am| come) from (.+)$/, (n) => `저는 ${n}에서 왔어요.`, (e) => `I’m from ${e}.`, ['places']),
  F('live', 'I live in …', /^i(?:'m living| am living| live) in (.+)$/, (n) => `저는 ${n}에 살아요.`, (e) => `I live in ${e}.`, ['places']),
  F('workin', 'I work in …', /^i(?:'m working| am working| work) (?:in|with|on) (.+)$/, (n) => `저는 ${n} 쪽에서 일해요.`, (e) => `I work in ${e}.`, ['fields', 'ideas', 'interests'], '… 쪽 is “the … side of things”, a natural way to name a field.'),
  F('goodat', 'I’m not good at …', /^i(?:'m| am) (?:not (?:very |that |so )?good|bad|terrible) at (.+)$/, (n) => `저는 ${attach(n, '을/를')} 잘 못해요.`, (e) => `I’m not good at ${e}.`, ['interests'], ''),
  F('miss', 'I miss …', /^i miss (.+)$/, (n) => `${attach(n, '이/가')} 그리워요.`, (e) => `I miss ${e}.`, ['food', 'people', 'places'], 'For a person you’d love to see: … 보고 싶어요.'),
  F('tried', 'Have you ever tried …?', /^have you (?:ever )?(?:tried|eaten|had) (.+)$/, (n) => `${n} 먹어 봤어요?`, (e) => `Have you ever tried ${e}?`, ['food'], '-아/어 봤어요 is “have done it, at least once”.'),
  F('beento', 'Have you been to …?', /^have you (?:ever )?been to (.+)$/, (n) => `${n}에 가 봤어요?`, (e) => `Have you been to ${e}?`, ['places']),
  F('need', 'I need …', /^i need (?!to )(.+)$/, (n) => `${attach(n, '이/가')} 필요해요.`, (e) => `I need ${e}.`, ['shopping', 'home', 'travel'], '필요하다 is “to be needed”, so the thing takes 이 or 가.'),
  F('please', '… , please', /^(?:can i (?:have|get)|could i (?:have|get)|may i have|i(?:'d| would) like|i'?ll have) (?!to )(.+?)(?:,? please)?$|^(.+?),? please$/, (n) => `${n} 주세요.`, (e) => `${e[0].toUpperCase() + e.slice(1)}, please.`, ['food', 'shopping']),
  F('isthere', 'Is there …? Do you have …?', /^(?:excuse me,? )?(?:is there|are there|do you have|have you got) (.+)$/, (n) => `혹시 ${n} 있어요?`, (e) => `Is there ${e}? / Do you have ${e}?`, ['shopping', 'home', 'food'], '혹시 is “by any chance”. It makes any question gentler.'),
  F('where', 'Where is …?', /^(?:excuse me,? )?where(?:'s| is| are) (.+)$/, (n) => `${attach(n, '이/가')} 어디예요?`, (e) => `Where’s ${e}?`, ['places', 'travel']),
  F('howabout', 'How about …?', /^(?:how about|what about) (.+)$/, (n) => `${attach(n, '은/는')} 어때요?`, (e) => `How about ${e}?`, ['food', 'interests', 'time']),
  F('whatis', 'What is …?', /^what(?:'s| is| are) (.+)$/, (n) => `${attach(n, '이/가')} 뭐예요?`, (e) => `What’s ${e}?`, ['food', 'ideas']),
  F('iam', 'I’m a …', /^i(?:'m| am| work as) (?:a|an) (.+)$/, (n) => `저는 ${attach(n, '이에요/예요')}.`, (e) => `I’m a ${e}.`, ['jobs']),
];

/** Things people often want to say that don't come from a pattern. */
export const PHRASES: { ko: string; en: string; ask: RegExp; note?: string }[] = [
  ['안녕하세요.', 'Hello.', 'hello|hi|hey'],
  ['네.', 'Yes.', 'yes|yeah|yep'],
  ['아니요.', 'No.', 'no|nope'],
  ['알겠어요.', 'Okay.', 'okay|ok|got it|i understand'],
  ['좋아요.', 'Sounds good.', '(?:that )?sounds (?:good|great)|sure'],
  ['아니요, 괜찮아요.', 'No, I’m fine, thanks.', "no,? i(?:'m| am) (?:okay|ok|fine|good)(?:,? (?:thanks|thank you))?"],
  ['그게 다예요.', 'That’s all.', "(?:that(?:'s| is) (?:all|it)|just (?:that|this))(?:,? (?:thanks|thank you))?"],
  ['아이스로 주세요.', 'Iced, please.', "(?:(?:(?:can|could|may) i (?:get|have)|i(?:'d| would) like) (?:it|that) )?(?:iced|cold|over ice)(?:,? please)?"],
  ['따뜻한 걸로 주세요.', 'Hot, please.', "(?:(?:(?:can|could|may) i (?:get|have)|i(?:'d| would) like) (?:it|that) )?(?:hot|warm)(?:,? please)?"],
  ['작은 걸로 주세요.', 'Small, please.', '(?:a )?small(?: one)?(?:,? please)?'],
  ['큰 걸로 주세요.', 'Large, please.', '(?:a )?large(?: one)?(?:,? please)?'],
  ['보통이요.', 'Regular.', '(?:a )?(?:medium|regular)(?: one)?(?:,? please)?'],
  ['카드로 할게요.', 'By card, please.', "(?:(?:i(?:'ll| will) )?pay )?(?:(?:by|with) )?(?:my )?card(?:,? please)?"],
  ['현금으로 할게요.', 'Cash, please.', "(?:(?:i(?:'ll| will) )?pay )?(?:(?:in|with) )?cash(?:,? please)?"],
  ['영수증은 괜찮아요.', 'No receipt, thanks.', "no receipt(?:,? (?:please|thanks|thank you))?|i (?:don't|do not) need (?:a|the) receipt"],
  ['정말요?', 'Really?', 'really'],
  ['이거 뭐예요?', 'What’s this?', "what(?:'s| is) this"],
  ['저도요.', 'Me too.', 'me too|same here'],
  ['저도 좋아해요.', 'I like it too.', 'i like (?:it|that),? too'],
  ['지금 가야 해요.', 'I have to go now.', 'i (?:have|need) to go now'],
  ['여기서 먹을게요.', 'I’ll have it here.', "i(?:'ll| will) (?:have|eat) it here"],
  ['네, 먹고 갈게요.', 'Yes, I’ll have it here.', "yes,? i(?:'ll| will) (?:have|eat) it here"],
  ['여기서 마실게요.', 'I’ll drink it here.', "i(?:'ll| will) drink it here"],
  ['먹고 갈게요.', 'For here, please.', "(?:for here|eat[ -]?in|dine[ -]?in|eating (?:in|here))(?:,? please)?"],
  ['포장해 주세요.', 'To go, please.', "(?:to go|(?:to )?take[ -]?away|take[ -]?out|for (?:take[ -]?out|take[ -]?away)|i(?:'ll| will) take (?:it|that) (?:away|to go))(?:,? please)?"],
  ['아니요, 필요 없어요.', 'No, I don’t need one.', "(?:no,? )?i (?:don't|do not) need (?:one|it|any|anything else)(?:,? thanks)?"],
  ['네, 감사합니다.', 'Yes, thank you.', 'yes,? (?:thanks|thank you)'],
  ['다음에요.', 'Maybe another time.', '(?:maybe )?(?:some other time|another time|next time)(?:,? (?:please|thanks))?'],
  ['고마워요. 다음에요.', 'Thanks, maybe another time.', '(?:thanks|thank you),? (?:but )?(?:maybe )?(?:some other time|another time|next time)'],
  ['오늘은 좀 어려워요.', 'Today’s a bit difficult.', "(?:no,? )?(?:not today|i (?:can't|cannot) today)"],
  ['오늘은 좀 어려워요. 고마워요.', 'Not today, thanks.', '(?:no,? )?not today,? (?:thanks|thank you)'],
  ['미안해요. 못 가요.', 'Sorry, I can’t make it.', "(?:(?:no|sorry|i'm sorry),? )?i (?:can't|cannot) (?:make it|go|come)"],
  ['저는 커피를 안 마셔요.', 'I don’t drink coffee.', "(?:no,? )?i (?:don't|do not) drink coffee"],
  ['만나서 반가워요.', 'Nice to meet you.', "(?:(?:it's |it is )?(?:nice|good|great|lovely)|(?:i'm |i am )?(?:glad|pleased|happy)) to meet you"],
  ['저도 반가워요.', 'Nice to meet you too.', "(?:(?:it's |it is )?(?:nice|good|great|lovely)|(?:i'm |i am )?(?:glad|pleased|happy)) to meet you,? too"],
  ['이름이 뭐예요?', 'What’s your name?', "what(?:'s| is) your name"],
  ['옆집에 살아요.', 'I live next door.', 'i live next door'],
  ['얼마 전에 옆집으로 이사 왔어요.', 'I just moved in next door.', "i(?:'ve| have)? (?:just|recently) moved (?:in )?next door"],
  ['레시피 알려 주셔서 감사해요.', 'Thank you for sharing the recipe.', 'thank(?:s| you) for (?:sharing )?(?:the|your) recipe'],
  ['디카페인으로 되나요?', 'Can you make it decaf?', '(?:can|could) (?:you make (?:it|that)|i get (?:it|that)) decaf'],
  ['저는 채식해요.', 'I’m vegetarian.', "i('m| am) (a )?vegetarian", '채식 is eating plants. For no fish or stock either, say so: 고기, 생선, 육수도 못 먹어요.'],
  ['저는 비건이에요.', 'I’m vegan.', "i('m| am) (a )?vegan"],
  ['몰라요.', 'I don’t know.', "i (don't|do not) know"],
  ['잘 모르겠어요.', 'I’m not sure.', "i('m| am) not (really )?sure"],
  ['감사합니다.', 'Thank you.', 'thank(s| you)( very much| so much)?', '고마워요 is a little warmer, for people you know.'],
  ['괜찮아요.', 'It’s okay. / No, thanks.', "(it'?s (okay|ok|fine|all right)|no problem|no,? thanks?|no thank you|never ?mind|don'?t worry)"],
  ['저기요!', 'Excuse me! (to get someone’s attention)', 'excuse me'],
  ['죄송합니다.', 'I’m sorry.', "(i('m| am) )?(so |very )?sorry"],
  ['생일 축하해요!', 'Happy birthday!', 'happy birthday( to you)?'],
  ['축하해요!', 'Congratulations!', 'congrat(s|ulations)'],
  ['사랑해요.', 'I love you.', 'i love you'],
  ['보고 싶어요.', 'I miss you.', 'i miss you( so much)?', '보고 싶다 is literally “want to see”. For “I missed you”: 보고 싶었어요.'],
  ['보고 싶었어요.', 'I missed you.', 'i missed you( so much)?'],
  ['좀 도와주세요.', 'Please help me.', '(can|could|would) you (please )?help( me)?|help me|please help( me)?'],
  ['잘 자요.', 'Good night.', '(good ?night|sleep well)'],
  ['내일 봐요.', 'See you tomorrow.', 'see you tomorrow'],
  ['조심히 가세요.', 'Get home safely.', '(get home safe(ly)?|take care|safe travels)'],
  ['농담이에요.', 'I’m joking.', "(i('m| am) (just |only )?(joking|kidding)|just kidding)"],
  ['상황에 따라 달라요.', 'It depends.', '(it|that) depends( on the situation)?'],
  ['무슨 말이에요?', 'What do you mean?', 'what do you mean'],
  ['밥 먹었어요?', 'Have you eaten?', 'have you eaten( yet)?', 'Also simply a kind way to ask how someone is.'],
  ['정말 자랑스러워요.', 'I’m really proud of you.', "(how do i (say|tell .+) )?i('m| am) (so |really )?proud of you"],
  ['저 혼자 있고 싶어요.', 'I’d like to be alone.', '(i want to|i would like to|i\'d like to) be alone'],
  ['그 말을 들으니까 기뻐요.', 'I’m glad to hear that.', "i('m| am) (so |really )?(glad|happy) to hear that"],
  ['천천히 하세요.', 'Take your time.', '(take your time|no rush|no hurry)'],
  ['건배!', 'Cheers!', 'cheers'],
  ['잘 먹겠습니다.', 'I’ll eat well. (said before a meal)', '(bon app[eé]tit|before eating)', 'You say this to whoever cooked or paid. Afterwards: 잘 먹었습니다.'],
  ['아직 한국어를 잘 못해요.', 'My Korean isn’t good yet.', "(my korean (?:is bad|is poor|(?:isn't|is not) (?:very |that )?good)(?: yet)?|i (don't|do not|can't|cannot) speak korean( well| very well)?)"],
  ['한국어로 말하고 싶어요.', 'I’d like to speak in Korean.', "(i want to|i'd like to|i would like to|can we|could we) (speak|talk|practi[sc]e)( in)? korean"],
  ['사진 좀 찍어 주세요.', 'Could you take a photo, please?', '(can|could|would) you (please )?take (a|our|my) (photo|picture)( of (us|me))?( please)?'],
  ['덜 맵게 해 주세요.', 'Please make it less spicy.', '(please )?(can you |could you )?(make it )?(less|not (too|so)) spicy( please)?'],
].map(([ko, en, ask, note]) => ({ ko, en, ask: new RegExp(`^(?:${ask})$`), note }));

const COUNT: Record<string, string> = { a: '한', an: '한', one: '한', two: '두', three: '세', four: '네', five: '다섯' };
const CUPS = /커피|라떼|차$|아메리카노|주스|물|맥주|와인/;

const clean = (s: string) => s.trim().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').replace(/[.?!]+$/, '');
const strip = (s: string) => s.replace(/^(?:some|any|a|an|the|my|really|doing) /i, '').replace(/ (?:a lot|very much|so much|too|either|now|these days|right now)$/i, '');
/** True when an unmatched slot looks like a short missing noun phrase rather than a multi-part clause. */
const CLAUSE_WORD = /\b(because|since|when|while|although|though|unless|until|before|after|that|which|who|whom|whose|where|but|and|or|if|so|with|without|from|about|for|into|reminds?|makes?|helps?|feels?|think|know|want|need|like|love)\b/i;
const looksLikeNounSlot = (s: string) => {
  const words = s.trim().split(/\s+/).filter(Boolean);
  return words.length >= 1 && words.length <= 3 && !CLAUSE_WORD.test(s) && !/[,;:]/.test(s);
};

/** "learn taekwondo", "went to busan", "read a book" → verb plus what it's done to. */
function verbPhrase(text: string): { verb: Verb; past?:boolean; noun?: Word; nounEn?: string; to?: boolean; companion?:string; missing?: string } | null {
  if (/^make friends$/i.test(text)) return { verb: verbFor('date')!, noun: nounFor('friend')!, nounEn: 'friends' };
  const words = strip(text).split(' ');
  for (let n = Math.min(4, words.length); n > 0; n--) {
    const english = words.slice(0,n).join(' ').toLowerCase();
    let verb = verbFor(english, 'v');
    if (!verb) continue;
    const past = VERBS.find(v => v === verb)?.past?.split(/,\s*/).includes(english);
    let rest = words.slice(n).join(' ');
    if (/^with /.test(rest) || /^to /.test(rest) && /^(말하다|이야기하다)$/.test(verb.dict)) {
      const who=person(rest.replace(/^(with|to) /,''));
      return who ? {verb,past,companion:who} : null;
    }
    if (/^for /.test(rest)) return null;
    const to = /^(?:to|in|at) /.test(rest);
    rest = strip(rest.replace(/^(?:to|in|at) /, ''));
    if (!rest) return { verb, past };
    const noun = nounFor(rest);
    if (!noun && !looksLikeNounSlot(rest)) return null;
    if (noun && english === 'had' && CUPS.test(noun.ko)) verb = verbFor('drink')!;
    return { verb, past, noun: noun ?? undefined, nounEn: rest, to, missing: noun ? undefined : rest };
  }
  return null;
}
function phrase(vp: NonNullable<ReturnType<typeof verbPhrase>>, id: string): string {
  const n = vp.noun?.ko ?? (vp.missing ? '___' : '');
  const v = form(vp.verb, id);
  if (vp.companion) return `${attach(vp.companion,'이랑/랑')} ${v}`;
  if (!n) return v;
  if (vp.verb.dict === '말하다' && n.endsWith('어')) return `${attach(n,'으로/로')} ${v}`;
  const goes = ['가다', '오다', '다니다', '들어가다', '도착하다'].includes(vp.verb.dict);
  // 등산 가다, 캠핑 가다: outings you “go” take no particle.
  if (goes) return ['등산', '산책', '수영', '캠핑', '낚시', '여행', '스키', '구경'].includes(n) ? `${n} ${v}` : `${n}에 ${v}`;
  if (vp.to && vp.verb.dict !== '살다') return `${n}에서 ${v}`;
  if (vp.verb.dict === '살다') return `${n}에 ${v}`;
  // 요리하다 + 음식 etc. read best with the particle.
  return `${n === '___' ? '___을/를' : attach(n, '을/를')} ${v}`;
}

export const VERB_FRAMES = [
  { id: 'want', label: 'I want to …', en: /^(?:i(?:'d| would) (?:like|love) to|i want to|i wanna|i hope to) (.+)$/, form: 'want', pre: '', say: (e: string) => `I want to ${e}.` },
  { id: 'cant', label: 'I can’t …', en: /^i (?:can'?t|cannot) (.+)$/, form: 'cant', pre: '', say: (e: string) => `I can’t ${e}.` },
  { id: 'shall', label: 'Shall we …?', en: /^(?:shall we|let'?s|do you want to|would you like to|want to) (.+?)(?: together)?$/, form: 'shall', pre: '같이 ', say: (e: string) => `Shall we ${e}?` },
  { id: 'will', label: 'I’ll …', en: /^i(?:'ll| will) (.+)$/, form: 'will', pre: '제가 ', say: (e: string) => `I’ll ${e}.` },
  { id: 'going', label: 'I’m going to …', en: /^i(?:'m| am) (?:going|planning) to (.+)$/, form: 'future', pre: '', say: (e: string) => `I’m going to ${e}.` },
  { id: 'did', label: 'I …ed', en: /^(?:yesterday,? )?i (?!am |was |have |had to |don|can|will |like |need |want|think|feel|wish|hope)(.+?)(?: yesterday| last night| today)?$/, form: 'past', pre: '', say: (e: string) => `I ${e}.` },
] as const;

/** Match without caring about capitals, but keep the writer’s own in what we show back. */
const fit = (q: string, re: RegExp) => q.match(new RegExp(re.source, 'i'));

/** Split at whole thoughts, never at "and" between two ingredients or people. */
const partsOf = (idea:string) => clean(idea).split(/(?<=[.!?])\s+|(?:,?\s+and|,)\s+(?=i(?:'m| |'d))|,\s+(?=(?:(?:it(?:'s| is) )?(?:nice|good|great|lovely)|(?:i(?:'m| am) )?(?:glad|pleased|happy)) to meet you)/i);

/** An unsupported ending belongs to the learner too. Allow them to take a
 * useful piece away, without implying the rest has been translated. */
export function knownParts(idea:string) {
  const parts = partsOf(idea);
  if (parts.length < 2) return [];
  return parts.map(text => {
    const line = singleIdea(text);
    return {text, line:line && !line.missing ? line : undefined};
  });
}

export function fromIdea(idea: string): Built | null {
  const whole = singleIdea(idea);
  if (whole && !whole.missing) return whole;
  // Let complete, known ideas travel together. If even one part is
  // missing, keep the original request available for translation intact.
  const parts = partsOf(idea);
  if (parts.length < 2 || parts.length > 4) return whole;
  const firstPart = singleIdea(parts[0]);
  const lines = parts.map((part,i) => i===0 ? firstPart : singleIdea(i === 1 && firstPart?.frame === 'intro' &&
    /^what(?:'s| is) yours$/i.test(clean(part)) ? 'What’s your name?' : part));
  if (!lines.every((l):l is Built => !!l && !l.missing)) return null;
  const first = lines[0];
  const intro = lines.find(l => l.frame === 'intro');
  const pieces = lines.flatMap((l,i) => l.pieces ?? [{ko:i && first.frame === 'intro' ? l.ko.replace(/^저는 /,'') : l.ko, en:l.en}]);
  return { ko:pieces.map(p=>p.ko).join(' '), en:idea.trim(), frame:intro ? 'intro' : 'sequence', pieces, note:intro?.note,
    slot:(intro ?? first).slot, slotEn:(intro ?? first).slotEn };
}

function singleIdea(idea:string):Built | null {
  const built=fromPattern(idea);
  // "To go, please" and "To Seoul Station, please" are not requests
  // for an object. Prefer the real reply over a generic matching frame.
  if (built && !built.missing && ['intro','order','from','interest','like','workin','iam'].includes(built.frame)) return built;
  const known = courseReply(idea);
  return known && known.ko !== built?.ko ? {ko:known.ko,en:known.en,frame:'course'} : built;
}

function fromPattern(idea:string):Built | null {
  const q = clean(idea);
  if (!q || hasHangul(q)) return null;
  const set = PHRASES.find((p) => fit(q, p.ask));
  if (set) return { ko: set.ko, en: set.en, frame: 'set', note: set.note };
  const goal=personalGoal(q);
  if (goal) return goal;
  const detailed = detailedIdea(q, action => {
    const part = verbPhrase(action);
    return part && !part.missing && part.past ? phrase(part,'past') : undefined;
  });
  if (detailed) return /[.?!]$/.test(idea.trim()) ? { ...detailed, en:idea.trim() } : detailed;
  // "two coffees please"
  const count = fit(q, /^(?:(?:can|could|may) i (?:have|get) |i'?d like |i'?ll have )?(one|two|three|four|five) (.+?)(?:,? please)?$/);
  const counted = count && nounFor(count[2]);
  if (count && counted) return { ko: `${counted.ko} ${COUNT[count[1].toLowerCase()]} ${CUPS.test(counted.ko) ? '잔' : '개'} 주세요.`, en: `${count[1][0].toUpperCase()}${count[1].slice(1)} ${count[2]}, please.`, frame: 'please', slot: counted.ko, slotEn: count[2], note: 'The thing first, then how many. 잔 counts cups and 개 counts most other things.' };
  // "I'm tired", "I was busy"
  const me = fit(q, /^i(?:'m| am| was| feel| felt) (?:really |very |so |quite |a bit |a little )?(\w+)$/);
  const mood = me && verbFor(me[1], 'a');
  if (mood) return { ko: `${form(mood, /was|felt/i.test(q) ? 'past' : 'polite')}.`, en: idea.trim(), frame: 'is' };
  // "I think movies are important" / "Philosophy is difficult"
  const adj = fit(q, /^(?:(i think|i feel like|i feel) (?:that )?)?(.+?) (?:is|are|was|were) (?:really |very |so |quite |a bit |a little )?([\w ]+)$/);
  if (adj && !/^(?:what|where|who|how|when|why|my favou?rite.*|there|is|are|do)$/i.test(adj[2])) {
    const a = verbFor(adj[3], 'a'), nounEn = strip(adj[2]), noun = nounFor(nounEn) ?? (/^(it|this|that)$/i.test(adj[2]) ? { ko: '', en: '' } : null);
    if (a && noun !== null) {
      const past = /\b(?:was|were)\b/.test(q);
      const end = adj[1] ? form(a, 'seems') : form(a, past ? 'past' : 'polite');
      return { ko: `${noun.ko ? attach(noun.ko, '은/는') + ' ' : ''}${end}.`, en: idea.trim(), frame: 'is', slot: noun.ko, slotEn: nounEn, note: adj[1] ? '-(으)ㄴ 것 같아요 is how opinions are usually offered: “it seems …”.' : undefined };
    }
  }
  for (const f of FRAMES) {
    const m = fit(q, f.en);
    if (!m) continue;
    const object = m[1] ?? m[2] ?? '';
    const raw = strip(object);
    const activity=activityObject(raw,f.id);
    if (activity) return {ko:f.build(activity),en:idea.trim(),frame:f.id,slot:activity,slotEn:raw,note:f.note};
    // “I like to cook” cannot fall through to “I like a cook”. In
    // particular, do not offer a missing-noun box for an entire activity.
    if (f.id==='talk' && /^(?:with|to) /i.test(raw)) return null;
    if (/^(?:how )?to /i.test(raw) && f.id !== 'please') return null;
    if (f.id === 'like' || f.id === 'interest') {
      const pair = raw.split(/ and /i).map(x=>{
        const act=activityObject(x,f.id);
        return act ? {ko:act} : nounFor(strip(x));
      });
      if (pair.length===2 && pair[0] && pair[1]) {
        const ko = `${attach(pair[0].ko,'과/와')} ${pair[1].ko}`;
        return { ko:f.build(ko), en:idea.trim(), frame:f.id, slot:ko, slotEn:raw };
      }
    }
    const noun = nounFor(raw) ?? nounFor(m[1] ?? m[2] ?? '');
    if (noun) return { ko: f.build(noun.ko), en: f.say(raw), frame: f.id, slot: noun.ko, slotEn: raw, note: f.note };
    const vf = VERB_FRAMES.find((v) => v.id !== 'did' && fit(q, v.en));
    if (vf && verbPhrase(fit(q, vf.en)![1])) break;
    if (!looksLikeNounSlot(raw)) return null;
    return { ko: f.build('___'), en: f.say(raw), frame: f.id, slotEn: raw, missing: raw, note: f.note };
  }
  for (const f of VERB_FRAMES) {
    const m = fit(q, f.en);
    const vp = m && verbPhrase(m[1]);
    if (!vp || (f.id === 'did' && vp.missing)) continue;
    const pre = f.id === 'will' && vp.verb.dict === '하다' ? '' : f.pre;
    const now = f.id === 'did' && !vp.past && !/\b(yesterday|last night)\b/i.test(q);
    const ko = f.id === 'cant' && vp.verb.dict.endsWith('하다') && vp.verb.dict.length > 2 && !vp.noun
      ? `${vp.verb.dict.slice(0, -2)} 못 해요` : phrase(vp, now ? 'polite' : f.form);
    if (f.id === 'did') {
      const when = /\byesterday\b/i.test(q) ? '어제 ' : /\blast night\b/i.test(q) ? '어젯밤에 ' : /\btoday\b/i.test(q) ? '오늘 ' : '';
      return {ko:`${when}${ko}.`, en:idea.trim(),frame:now ? 'present' : 'did',slot:vp.noun?.ko,slotEn:vp.nounEn};
    }
    return { ko: `${pre}${ko}${f.id === 'shall' ? '?' : '.'}`, en: f.say(m![1]), frame: f.id, slot: vp.noun?.ko, slotEn: vp.nounEn, missing: vp.missing };
  }
  return null;
}

/** Other words that fit the same gap, nearest topic first. */
export function swaps(b: Built, interests: string[] = [], n = 8): Word[] {
  const f = FRAMES.find((x) => x.id === b.frame);
  if (!f || f.id === 'is') return [];
  const topic = nounFor(b.slotEn ?? '')?.topic;
  const order = [...new Set([topic && f.fits.includes(topic) ? topic : '', ...f.fits.filter((t) => interests.includes(t)), ...f.fits])].filter(Boolean) as string[];
  const lists = order.map((t) => wordsIn(t).filter((w) => w.ko !== b.slot && w.ko.length > 1));
  // Take a few from the nearest topic and then range wider, so cooking can lead to philosophy.
  const out: Word[] = [];
  lists.forEach((l, i) => { const step = Math.max(1, Math.floor(l.length / (n / 2))); for (let k = 0, c = 0; k < l.length && c < (i ? 3 : Math.ceil(n / 2)); k += step, c++) out.push(l[k]); });
  return out.slice(0, n);
}
export function refill(frame: string, word: Word | { ko: string; en: string }): Built | null {
  const f = FRAMES.find((x) => x.id === frame);
  if (!f) return null;
  const en = word.en.split(/[,;]/)[0].replace(/ \(.*?\)/g, '');
  return { ko: f.build(word.ko), en: f.say(en), frame, slot: word.ko, slotEn: en, note: f.note };
}

/** The combinations given a recorded voice in advance. */
export const SPOKEN_FILLS: Built[] = FRAMES.flatMap((f) => {
  const wide = ['like', 'talk', 'interest'].includes(f.id);
  return f.fits.slice(0, wide ? 2 : 1).flatMap((t) => wordsIn(t).slice(0, wide ? 24 : 4)).filter((w) => w.ko.length > 1).map((w) => refill(f.id, w)!);
});
