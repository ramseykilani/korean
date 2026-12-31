import { bare } from '../../lang/ko/hangul.ts';
import { rx } from '../../lang/ko/check.ts';
import { INTERESTS, WORK, jobTitle } from './responses.ts';

// Stop at the first name ending. The rest belongs to the conversation.
// A price, refusal, nationality or job with the same ending isn't a name.
const start = /^(?:안녕하세요)?(제이름은|이름은|저는|전)?([\p{L}]{1,32}?)(이에요|예요|입니다|이라고해요|라고해요|이라고합니다|라고합니다|이라고해|라고불러주세요)/u;
const other = rx(`${jobTitle}|.*사람|.*(거|아니|얼마|뭐|어디)|저는|전|제이름은|이름은|안녕하세요`);
const quantity = rx('(모두|총|다해서)? ([0-9공영일이삼사오육칠팔구십백천만억]+|(열|스물)?(한|두|세|네|다섯|여섯|일곱|여덟|아홉)|열|스무|몇) (분|명|시|월|일|원|개|잔|살|층|번|장|년)');
// Names can also be ordinary words. Keep an explicit “my name is …”
// available for those. Without it, check who or what the sentence is about.
const statement = /씨(는|가)|(?:이|그|저)(?:건|게|것은|거는).+|.+지만.+|^.{2,}(?:은|는).{2,}$/u;
const details = {
  from: [rx('(?!.*어디)[가-힣]+에서 (왔어요|왔습니다)')],
  home: [rx('(?!.*어디)[가-힣]+에 살아요|(얼마 전에)? 옆집으로 이사 왔어요')],
  work: WORK.map(rx),
  interest: INTERESTS.map(rx),
  learning: [rx('한국어(를)? (배우고 있어요|공부하고 있어요|배워요|공부해요)')],
  greeting: [rx('(저도)? (만나서|뵙게 돼서)? (반가워요|반갑습니다)')],
};
const fields = Object.keys(details) as (keyof typeof details)[];

/** Check every clause, including when dictation drops the punctuation.
 * These flags guide one real reply. Never save a profile or a second score. */
export function introductionFacts(answer:string) {
  const form = bare(answer).replace(/^(네|예|음|저기요)(?=안녕하세요|저는|제이름은)/,'');
  const head = start.exec(form);
  if (!head) return;
  const [intro, marker, name, ending] = head;
  if (/아니요|아뇨|해요|세요|아요|어요|입니다|습니다/.test(name)) return;
  const named=marker?.endsWith('이름은') || ending.includes('라고');
  if (!named && (other.test(name) || quantity.test(name) || statement.test(name))) return;
  const rest = form.slice(intro.length).replace(/(?:감사합니다|고맙습니다|고마워요|감사해요)$/,'');
  const facts = new Set<keyof typeof details>();
  if (!rest) return facts;
  // Match whole endings rather than a single 요, which could start 요리.
  const parts = rest.split(/(?<=어요|아요|해요|예요|에요|와요|여요|워요|습니다|입니다|합니다|다닙니다)/u);
  for (const part of parts) {
    const line = part.replace(/^(저는|전)(?=.{2,})/,'');
    const key = fields.find(k=>details[k].some(rule=>rule.test(line)));
    if (!key || facts.has(key)) return;
    facts.add(key);
  }
  return facts;
}
