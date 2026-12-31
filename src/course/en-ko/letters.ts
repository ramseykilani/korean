/** Hangul and the sounds behind it. Optional, skippable, and always there to come back to. */
import type { GetCue, Item, Line } from '../../core/types.ts';
import { get, L, type Who } from './write.ts';

export interface Letter { j: string; hear: string; like: string; word?: [ko: string, en: string] }
/** Both sides are demonstrated before the first listening or reading check. */
export const contrasts: Record<string, [string, string]> = {
  'lt-vowels':['고기','거기'], 'lt-cons':['카메라','라디오'], 'lt-strong':['방','빵'],
  'lt-more':['샤워','스웨터'], 'lt-final':['인터넷','콘서트'], 'lt-flow':['없어요','좋아요'],
};
export interface LetterPart {
  id: string;
  title: string;
  lead: string;
  body: string[];
  letters?: Letter[];
  builder?: { on: string[]; v: string[]; co?: string[] };
  /** Spelling beside sound. */
  flow?: { rule: string; pairs: [ko: string, en: string][] }[];
  item: string;
}

const sound = (id: string, who: Who, ask: string, ...o: [ko: string, en: string][]): GetCue =>
  get(id, L(who, o[0][0], o[0][1]), ask, o.map(([ko, en]) => `${ko} · ${en}`) as [string, ...string[]]);
const word = (id: string, ko: string, en: string, ...wrong: string[]): GetCue =>
  get(id, { who: 'staffA', ko, en } as Line, 'Sound it out. You already know this word.', [en, ...wrong], 'sign');

export const LETTER_PARTS: LetterPart[] = [
  {
    id: 'lt-vowels', item: 'lt-vowels', title: 'Six vowels', lead: 'A short stroke on a long one.',
    body: [
      'Hangul was designed, on purpose, in the 1440s, so that people could learn it quickly. Vowels are a long line with a short stroke. Which side the stroke is on tells you the sound.',
      'Every written syllable starts with a consonant. When there’s no consonant sound, a silent ring ㅇ holds the place.',
    ],
    letters: [
      { j: '아', hear: 'a', like: 'as in father', word: ['아이', 'child'] },
      { j: '어', hear: 'eo', like: 'between “uh” and “aw”, lips relaxed', word: ['어디', 'where'] },
      { j: '오', hear: 'o', like: 'as in “go”, but cut short, lips round', word: ['오늘', 'today'] },
      { j: '우', hear: 'u', like: 'as in moon', word: ['우유', 'milk'] },
      { j: '으', hear: 'eu', like: 'say “oo”, then spread your lips flat', word: ['음식', 'food'] },
      { j: '이', hear: 'i', like: 'as in see', word: ['이름', 'name'] },
    ],
  },
  {
    id: 'lt-cons', item: 'lt-cons', title: 'Consonants, and building a block', lead: 'The letters draw your mouth.',
    body: [
      'ㄱ is the back of your tongue rising to close the throat. ㄴ is the tip touching behind your teeth. ㅁ is a closed mouth, ㅅ is a tooth, and ㅇ is an open throat.',
      'Letters are stacked into square blocks, one block per syllable. Tall vowels (ㅏ ㅓ ㅣ) sit to the right of the consonant. Flat ones (ㅗ ㅜ ㅡ) sit underneath.',
    ],
    letters: [
      { j: '가', hear: 'g / k', like: 'between g and k', word: ['가게', 'shop'] },
      { j: '나', hear: 'n', like: 'as in no', word: ['나무', 'tree'] },
      { j: '다', hear: 'd / t', like: 'between d and t', word: ['다리', 'bridge, leg'] },
      { j: '라', hear: 'r / l', like: 'a quick tap, like the tt in “butter” in American English', word: ['라면', 'ramyeon'] },
      { j: '마', hear: 'm', like: 'as in me', word: ['마음', 'heart, mind'] },
      { j: '바', hear: 'b / p', like: 'between b and p', word: ['바다', 'sea'] },
      { j: '사', hear: 's', like: 'as in sun; before ㅣ it becomes “sh”', word: ['사람', 'person'] },
      { j: '자', hear: 'j', like: 'as in jam, lighter', word: ['자리', 'seat'] },
      { j: '하', hear: 'h', like: 'as in hat', word: ['하늘', 'sky'] },
    ],
    builder: { on: [...'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅎ'], v: [...'ㅏㅓㅗㅜㅡㅣ'] },
  },
  {
    id: 'lt-strong', item: 'lt-strong', title: 'Breath and tension', lead: 'Three sounds where English hears one.',
    body: [
      'Add a stroke to ㄱ and you get ㅋ, the same sound with a puff of air. Double it and you get ㄲ, tight and with no air at all. ㄷ ㅌ ㄸ, ㅂ ㅍ ㅃ and ㅈ ㅊ ㅉ work the same way, and ㅅ has a tense twin, ㅆ.',
      'Hold a hand in front of your mouth: you should feel ㅋ and almost nothing for ㄲ. Pitch helps too. Plain sounds start low, the other two start high.',
      'This is the hardest thing for English-speaking ears, and it comes with listening. Don’t wait for it before you talk to people. Context nearly always carries you.',
    ],
    letters: [
      { j: '카', hear: 'k', like: 'k with a clear puff', word: ['카드', 'card'] },
      { j: '타', hear: 't', like: 't with a puff', word: ['택시', 'taxi'] },
      { j: '파', hear: 'p', like: 'p with a puff', word: ['파티', 'party'] },
      { j: '차', hear: 'ch', like: 'as in chat', word: ['차', 'tea, car'] },
      { j: '까', hear: 'kk', like: 'the k in “sky”, tighter', word: ['꽃', 'flower'] },
      { j: '따', hear: 'tt', like: 'the t in “stay”, tighter', word: ['딸기', 'strawberry'] },
      { j: '빠', hear: 'pp', like: 'the p in “spy”, tighter', word: ['빵', 'bread'] },
      { j: '짜', hear: 'jj', like: 'a tight, dry j', word: ['짜요', 'it’s salty'] },
      { j: '싸', hear: 'ss', like: 's, pressed and sharp', word: ['쌀', 'rice'] },
    ],
  },
  {
    id: 'lt-more', item: 'lt-more', title: 'The rest of the vowels', lead: 'Two strokes add a y. Two vowels make a w.',
    body: [
      'Double the short stroke and a “y” slips in front: ㅏ becomes ㅑ. ㅐ and ㅔ were once two sounds. For most speakers today they’re the same, so only spelling tells them apart.',
      'Combine a flat vowel with a tall one and you slide from one to the other: ㅗ + ㅏ is ㅘ, “wa”.',
    ],
    letters: [
      { j: '야', hear: 'ya', like: 'as in yard', word: ['야구', 'baseball'] },
      { j: '여', hear: 'yeo', like: 'y + 어', word: ['여기', 'here'] },
      { j: '요', hear: 'yo', like: 'y + 오. You’ve been saying it at the end of every sentence', word: ['요리', 'cooking'] },
      { j: '유', hear: 'yu', like: 'as in you', word: ['유리', 'glass'] },
      { j: '애', hear: 'ae', like: 'as in “bed”', word: ['개', 'dog'] },
      { j: '에', hear: 'e', like: 'the same, for most people', word: ['세 개', 'three (things)'] },
      { j: '와', hear: 'wa', like: 'as in “wah”', word: ['과일', 'fruit'] },
      { j: '워', hear: 'wo', like: 'w + 어', word: ['뭐', 'what'] },
      { j: '위', hear: 'wi', like: 'as in we', word: ['귀', 'ear'] },
      { j: '외', hear: 'oe', like: 'like “we” in wet', word: ['회사', 'company'] },
      { j: '의', hear: 'ui', like: '으 sliding into 이', word: ['의자', 'chair'] },
    ],
  },
  {
    id: 'lt-final', item: 'lt-final', title: 'The floor of the block', lead: 'A consonant can sit underneath.',
    body: [
      'A syllable can end in a consonant, written at the bottom: 한, 국, 밥. At the bottom ㅇ finally makes a sound, the “ng” in “sing”.',
      'Final consonants are stopped, not released. Say “cup” and freeze with your lips shut: that’s the end of 밥. Because nothing is released, many letters end up sounding alike down there. 옷, 낮 and 꽃 all end in the same caught “t”.',
    ],
    builder: { on: [...'ㄱㄴㄷㅁㅂㅅㅎ'], v: [...'ㅏㅗㅜ'], co: [...'ㄱㄴㄷㄹㅁㅂㅇ'] },
    letters: [
      { j: '밥', hear: 'p', like: 'lips close, no puff', word: ['밥', 'rice, a meal'] },
      { j: '한', hear: 'n', like: 'as in “on”', word: ['한국', 'Korea'] },
      { j: '물', hear: 'l', like: 'tongue tip up, clearer than an English l', word: ['물', 'water'] },
      { j: '방', hear: 'ng', like: 'as in sing', word: ['방', 'room'] },
      { j: '옷', hear: 't', like: 'stopped, no “s” to be heard', word: ['옷', 'clothes'] },
      { j: '책', hear: 'k', like: 'stopped at the back', word: ['책', 'book'] },
      { j: '밤', hear: 'm', like: 'as in “calm”', word: ['밤', 'night'] },
    ],
  },
  {
    id: 'lt-flow', item: 'lt-flow', title: 'How words run together', lead: 'Spelling keeps the parts. Speech smooths them.',
    body: [
      'If you’ve ever thought a word sounded nothing like it’s written, it was probably one of these. There’s no need to memorize them. Knowing they exist is enough to stop doubting your ears.',
      'Anywhere in the app you can switch on “as it sounds” to see the spoken version in brackets.',
    ],
    flow: [
      { rule: 'A final consonant hops onto an empty ㅇ.', pairs: [['음악', 'music'], ['먹어요', 'eat'], ['없어요', 'there isn’t']] },
      { rule: 'Before ㄴ or ㅁ, a stopped sound turns nasal.', pairs: [['감사합니다', 'thank you'], ['작년', 'last year'], ['한국말', 'Korean language']] },
      { rule: 'A stop makes the next consonant tense.', pairs: [['학교', 'school'], ['식당', 'restaurant'], ['몇 시', 'what time']] },
      { rule: 'ㅎ vanishes between vowels, and puffs up its neighbors.', pairs: [['좋아요', 'good'], ['괜찮아요', 'it’s fine'], ['어떻게', 'how'], ['축하해요', 'congratulations']] },
      { rule: 'ㄴ next to ㄹ gives in and becomes ㄹ.', pairs: [['연락', 'contact'], ['설날', 'Lunar New Year']] },
      { rule: 'ㅌ and ㄷ before 이 soften.', pairs: [['같이', 'together']] },
    ],
  },
];

const item = (id: string, can: string, form: string, cues: GetCue[]): Item => ({ id, scene: 'letters', can, form, get: cues, make: [] });

export const letterItems: Item[] = [
  item('lt-vowels', 'Tell the basic vowels apart', 'ㅏ ㅓ ㅗ ㅜ ㅡ ㅣ', [
    sound('lt-vowels.1', 'jiwoo', 'Which one did you hear?', ['고기', 'meat'], ['거기', 'there']),
    sound('lt-vowels.2', 'minho', 'Which one did you hear?', ['거기', 'there'], ['고기', 'meat']),
    sound('lt-vowels.3', 'seoyeon', 'Which one did you hear?', ['어디', 'where'], ['오디', 'mulberry']),
    word('lt-vowels.4', '바나나', 'banana', 'panda', 'manor'),
    word('lt-vowels.5', '토마토', 'tomato', 'tomorrow', 'potato'),
  ]),
  item('lt-cons', 'Sound out simple blocks', '가 나 다 라 마 바 사', [
    word('lt-cons.1', '카메라', 'camera', 'caramel', 'karaoke'),
    word('lt-cons.2', '라디오', 'radio', 'ladder', 'video'),
    word('lt-cons.3', '버스', 'bus', 'boss', 'bath'),
    word('lt-cons.4', '피자', 'pizza', 'beer', 'pajamas'),
    word('lt-cons.5', '아이스크림', 'ice cream', 'eye cream', 'iced coffee'),
  ]),
  item('lt-strong', 'Hear plain, puffed and tense apart', 'ㄱ ㅋ ㄲ', [
    sound('lt-strong.1', 'jiwoo', 'Which one did you hear?', ['달', 'moon'], ['탈', 'mask'], ['딸', 'daughter']),
    sound('lt-strong.2', 'minho', 'Which one did you hear?', ['딸', 'daughter'], ['달', 'moon'], ['탈', 'mask']),
    sound('lt-strong.3', 'seoyeon', 'Which one did you hear?', ['풀', 'grass'], ['불', 'fire'], ['뿔', 'horn']),
    sound('lt-strong.4', 'jiwoo', 'Which one did you hear?', ['방', 'room'], ['빵', 'bread']),
    sound('lt-strong.5', 'seoyeon', 'Which one did you hear?', ['빵', 'bread'], ['방', 'room']),
    sound('lt-strong.6', 'jiwoo', 'Which one did you hear?', ['짜요', 'it’s salty'], ['자요', 'I’m sleeping'], ['차요', 'it’s cold to the touch']),
    word('lt-strong.7', '택시', 'taxi', 'text', 'deck'),
  ]),
  item('lt-more', 'Read the combined vowels', 'ㅘ ㅝ ㅟ ㅐ ㅔ', [
    word('lt-more.1', '샤워', 'shower', 'saw', 'sour'),
    word('lt-more.2', '스웨터', 'sweater', 'switch', 'shelter'),
    word('lt-more.3', '메뉴', 'menu', 'many', 'manual'),
    word('lt-more.4', '컴퓨터', 'computer', 'commuter', 'comforter'),
    word('lt-more.5', '와인', 'wine', 'one', 'lime'),
  ]),
  item('lt-final', 'Read closed syllables', '한 국 밥', [
    word('lt-final.1', '호텔', 'hotel', 'hostel', 'hot dog'),
    word('lt-final.2', '초콜릿', 'chocolate', 'cocktail', 'charcoal'),
    word('lt-final.3', '샌드위치', 'sandwich', 'Sunday', 'sandal'),
    word('lt-final.4', '인터넷', 'internet', 'interview', 'Italian'),
    word('lt-final.5', '콘서트', 'concert', 'concept', 'cassette'),
    sound('lt-final.6', 'jiwoo', 'Which one did you hear?', ['밤', 'night'], ['방', 'room'], ['반', 'half']),
  ]),
  item('lt-flow', 'Match what you hear to how it’s written', '먹어요 [머거요]', [
    sound('lt-flow.1', 'jiwoo', 'Which spelling goes with it?', ['없어요', 'there isn’t'], ['어서요', 'come on, hurry'], ['없었어요', 'there wasn’t']),
    sound('lt-flow.2', 'minho', 'Which spelling goes with it?', ['좋아요', 'good'], ['조용해요', 'it’s quiet'], ['추워요', 'it’s cold']),
    sound('lt-flow.3', 'seoyeon', 'Which spelling goes with it?', ['같이', 'together'], ['가지', 'eggplant'], ['값이', 'the price']),
  ]),
];

/** Every syllable the block builders can make, for audio. */
export const BUILDER_SYLLABLES = LETTER_PARTS.flatMap((p) => (p.builder ? p.builder.on.flatMap((on) => p.builder!.v.flatMap((v) => ['', ...(p.builder!.co ?? [])].map((co) => ({ on, v, co })))) : []));
