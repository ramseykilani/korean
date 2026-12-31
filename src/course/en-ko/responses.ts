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
export const PAST = '.*(았|었|였|했|갔|왔|봤|샀|잤|셨|만났|먹었|쉬었|놀았|배웠|탔|썼|들었|걸었|만들었|찍었|읽었|줬|뒀|됐|웠|렸|냈|쳤|췄|켰|녔)(어요|습니다)';

/** Order details can come in any order before a drink, or as separate
 * requests after it. Share the same grammar across lessons and role play. */
export const DRINK = '(아메리카노|라떼|카페라떼|커피|카푸치노|바닐라라떼|디카페인|콜드브루|에스프레소|홍차|녹차|차|핫초코|유자차|레모네이드|주스|물)';
const milk = '(오트밀크|귀리우유|두유|오트|아몬드밀크|락토프리우유)';
const temp = '(따뜻한|뜨거운|차가운|시원한|아이스|핫)';
const size = '(작은|큰|보통|중간|스몰|라지|레귤러|톨)(사이즈(로)?)?';
const request = '(주세요|주시겠어요|할게요|부탁해요|부탁드려요|부탁합니다|부탁드립니다|마실게요|이요|요)';
const change = `(우유(는|를)?)? ${milk} (으)?로 (바꿔|변경해|해) (주세요|주실래요|주시겠어요)`;
const place = '(포장해 주세요|포장이요|가지고 갈게요|여기서 마실게요|먹고 갈게요)';
export const ORDER_DRINK = `(안녕하세요)?(그럼|네)?(${temp}|${milk}|디카페인|${size}){0,4} ${DRINK} (를|을)? (${size})? (하나|한 잔|두 잔|한 개|두 개|둘|세 잔|네 잔|다섯 잔)? (좀)? (포장해)? ${request} (${change}|${place}){0,2}`;
