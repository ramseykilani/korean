import { lastCoda } from '../../lang/ko/hangul.ts';
import { NOUNS } from './lexicon.ts';

// A short answer such as “음악이요” works in context. Accepting *anything*
// ending in 요 would quietly give credit for almost every polite sentence.
function shortAnswer(...topics: string[]) {
  const words = NOUNS.filter(n => n.topic && topics.includes(n.topic) && /^[가-힣 ]+$/u.test(n.ko));
  return '(' + words.map(n => n.ko + (lastCoda(n.ko) ? '이요' : '요')).join('|') + ')';
}

export const LIKE = '(?!.*(안|못|별로) 좋아)(?!.*(뭐|무엇|무슨|어떤|누구|왜)) .+ (좋아해요|좋아합니다)';
export const INTERESTS = [
  LIKE, '(?!.*(뭐|무엇|어떤|누구|왜)).+(이|가) (정말|진짜|제일|너무)? 좋아요',
  '(?!.*(뭐|무엇|어떤|누구|왜)).+에 (많이|정말)? 관심(이)? (있어요|있습니다)',
  shortAnswer('interests', 'food', 'ideas', 'fields'),
];
export const FROM = [
  '(?!.*어디).+에서 (왔어요|왔습니다|왔는데요|살아요|요)(서연 씨는요|지우 씨는요|그쪽은요)?',
  '.+ (사람이에요|사람입니다)', shortAnswer('places'),
];
const jobs = NOUNS.filter(n => n.topic === 'jobs').map(n => n.ko).join('|');
export const WORK = [
  `(직업은|지금은|저는|현재)?(한국어|영어|수학|음악|미술|웹|게임|소프트웨어)?(${jobs}|프리랜서|교수|직장인|대학원생|공무원|가수|사업가)(이에요|예요|입니다)`,
  '.+(에서|에) (일해요|다녀요|일합니다|다닙니다|일하고 있어요|공부해요)',
  '(회사|학교|대학교|대학원|병원|은행) 다녀요', '(지금은|요즘)? 일 안 해요',
  '.+ 일(을)? 해요', '.+ 가르쳐요', shortAnswer('jobs'),
];
export const SHOP = [
  '(?!.*(관심|하고 싶어요|고 있어요$|좋아)).+ (있어요|있나요|있습니까|팔아요|찾아요|필요해요|사고 싶어요)',
  '.+ 찾고 있어요', shortAnswer('shopping','colours','food'),
  '(혹시)? (우산|옷|신발|가방|모자|재킷|스웨터)(을|를)? (한 개|하나)? 주세요',
];
export const REASON = ['.+(서요|니까요|때문이에요|거든요|기 때문이에요|아서 그래요|어서 그래요)', '그냥요'];
export const PAST = '.*(았|었|였|했|갔|왔|봤|샀|잤|마셨|만났|먹었|쉬었|놀았|배웠|탔|썼|들었|걸었|만들었|찍었|읽었)(어요|습니다)';
