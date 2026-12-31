import { lastCoda } from '../../lang/ko/hangul.ts';
import { NOUNS } from './lexicon.ts';
import { drinks, menuOptions, milks } from './details.ts';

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
export const jobTitle = `(한국어|영어|수학|음악|미술|웹|게임|소프트웨어)?(${jobs}|프리랜서|교수|직장인|대학원생|공무원|가수|사업가)`;
export const WORK = [
  `(직업은|지금은|저는|현재)?${jobTitle}(이에요|예요|입니다)`,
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
// The phrase builder and the listener must agree about the menu.
function menu(words:string[]) {
  return '(' + [...new Set(words.map(w => w.replace(/\s/g,'')))].join('|') + ')';
}
export const DRINK = menu([...drinks.values(),'카페라떼','디카페인','디카페인커피']);
const milk = menu([...milks.values(),'귀리 우유','오트']);
const temp = '(따뜻한|뜨거운|차가운|시원한|아이스|핫)';
const size = '(작은|큰|보통|중간|스몰|라지|레귤러|톨)(사이즈(로)?)?';
const request = '(주세요|주시겠어요|할게요|부탁해요|부탁드려요|부탁합니다|부탁드립니다|마실게요|이요|요)';
const change = `(우유(는|를)?)? ${milk} (으)?로 (바꿔|변경해|해) (주세요|주실래요|주시겠어요)`;
const place = '(포장해 주세요|포장이요|가지고 갈게요|여기서 마실게요|먹고 갈게요)';
export const CHECK_DRINK = `(저기요)?(혹시)?(여기)?(${menu([...menuOptions.values(),'디카페인','카페라떼'])}|${milk})(은|는|이|가|도|으로|로)?(있어요|있나요|있습니까|돼요|되나요|가능해요|가능한가요)`;
const order = (quantity:string) => `(안녕하세요)?(그럼|네)?(${temp}|${milk}|디카페인|${size}){0,4} ${DRINK} (를|을)? (${size})? ${quantity} (좀)? (포장해)? ${request} (${change}|${place}){0,2}`;
export const ORDER_DRINK = order('(하나|한 잔|두 잔|한 개|두 개|둘|세 잔|네 잔|다섯 잔)?');
export const ORDER_ONE = order('(하나|한 잔|한 개)?');
export const ORDER_TWO = order('(두 잔|두 개|둘)');

// A correction names the rejected option first. Match the final choice
// as a complete phrase. Merely mentioning an option grants no credit.
const responseStart = '(아니요|아뇨|네)?';
const correction = '(말고|말고요|아니고|아니에요|대신)';
const inside = '(여기서|여기에서|매장에서)';
const refusal = `(포장|테이크아웃)(은|이)? ${correction}`;
export const STAY = [
  `${responseStart} (${refusal})? ${inside}? (먹고|마시고) (갈게요|가요|갈 거예요)`,
  `${responseStart} (${refusal})? ${inside} (먹을게요|마실게요|먹어요|마셔요|먹을 거예요|마실 거예요|요)`,
  `${responseStart} (매장이요|매장에서요|먹을게요|마실게요)`,
];
const instead = `((매장|여기서|매장에서|먹고 가는 거|마시고 가는 거)(은|는)? ${correction})?`;
export const TAKEOUT = [
  `${responseStart} ${instead} 포장으로 주세요`,
  `${responseStart} ${instead} 포장(으로)? (해 주세요|할게요|이에요|이요|부탁해요|부탁드려요|부탁드립니다)`,
  `${responseStart} ${instead} (가져갈게요|가지고 갈게요|들고 갈게요|테이크아웃이요|테이크아웃 할게요|테이크아웃으로 주세요|테이크아웃 해 주세요)`,
];
const hot = '(따뜻한|뜨거운) (거|걸)|핫';
const iced = '(차가운|시원한) (거|걸)|아이스';
const choice = (yes:string,other:string) => `${responseStart} ((${other})(은|는)? ${correction})? (${yes})(으?로)? (주세요|할게요|부탁해요|부탁드려요|요|이요|주시겠어요)?`;
export const HOT = choice(hot,iced);
export const ICED = choice(iced,hot);
export const SIZE = choice('((제일)?(큰|작은|중간|보통)(거|걸|사이즈)?|스몰|라지|레귤러|톨)', '(큰|작은|중간|보통)(거|걸|사이즈)?|스몰|라지|레귤러|톨');
