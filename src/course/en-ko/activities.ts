/** Keep the relationship expressed by a verb or a preposition. In “talk
 * to a cook” the cook is a listener. In “like to cook” there is no person.
 * Only build a phrase when we can account for the entire complement. */
import { attach } from '../../lang/ko/particles.ts';
import { nounFor } from '../../lang/ko/lookup.ts';
import { dishName, person } from './details.ts';
import type { Built } from './frames.ts';

const hobbies = new Map(Object.entries({
  cook:'요리', read:'독서', write:'글쓰기', hike:'등산', 'go hiking':'등산', run:'달리기',
  walk:'산책', 'go for walks':'산책', swim:'수영', 'go swimming':'수영', dance:'춤', sing:'노래',
  draw:'그림 그리기', fish:'낚시', 'go fishing':'낚시', travel:'여행', study:'공부', 'play games':'게임',
  'practice tai chi':'태극권', 'practise tai chi':'태극권',
}));
const works = new Map(Object.entries({
  'korean dramas':'한국 드라마','korean shows':'한국 방송','korean tv shows':'한국 방송',
  'korean movies':'한국 영화','korean films':'한국 영화','korean music':'한국 음악',
  'korean food':'한국 음식','korean cooking':'한국 요리','korean cuisine':'한국 요리',
  'k-dramas':'한국 드라마','kdramas':'한국 드라마','k-pop':'케이팝','kpop':'케이팝',
  'video games':'비디오 게임',
}));
const nameOf = (s:string) => works.get(s) || nounFor(dishName(s))?.ko;
const withPerson = (who:string) => attach(who,'이랑/랑');

/** A full verb pattern, e.g. “make kimchi stew with my mom”. Leave
 * ambiguous words like "cook" alone when English didn't mark a verb. */
function activity(text:string, how=false) {
  const talking = conversation(text.replace(/^(?:how )?to /,''));
  if (talking) return talking.topic + (how ? ' 이야기하는 법' : ' 이야기하는 것');
  const m = text.match(/^(to |how to )?(.+?)(?: with (.+))?$/);
  if (!m) return;
  const [,to,body,companion] = m;
  if (!to && !/^\w+ing\b/.test(body)) return works.get(text);
  const who = companion && person(companion);
  if (companion && !who) return;
  const simple = to && !who && !how && hobbies.get(body);
  if (simple) return simple;
  const verbs = [
    [/^(?:cook|cooking)(?: (.+))?$/, '요리하는'],
    [/^(?:make|making) (.+)$/, '만드는'],
    [/^(?:read|reading)(?: (.+))?$/, '읽는'],
    [/^(?:watch|watching) (.+)$/, '보는'],
    [/^(?:listen|listening) to (.+)$/, '듣는'],
    [/^(?:eat|eating) (.+)$/, '먹는'],
    [/^(?:drink|drinking) (.+)$/, '마시는'],
    [/^(?:study|studying) (.+)$/, '공부하는'],
    [/^(?:learn|learning) (.+)$/, '배우는'],
    [/^(?:speak|speaking) (.+)$/, '말하는'],
    [/^(?:play|playing) (.+)$/, '하는'],
    [/^(?:talk|talking|chat|chatting) about (.+)$/, '이야기하는'],
    [/^(?:walk|walking)$/, '산책하는'],
    [/^(?:travel|traveling|travelling)$/, '여행하는'],
  ] as const;
  for (const [pattern,verb] of verbs) {
    const matched=body.match(pattern);
    if (!matched) continue;
    if (!matched[1] && !who && !to && !how) return;
    const noun = matched[1] && nameOf(matched[1]);
    if (matched[1] && !noun) return;
    let verbForm:string=verb;
    if (noun && /^(요리하는|만드는)$/.test(verb) && /(국|찌개|탕|라면|수프)$/.test(noun)) verbForm='끓이는';
    if (verb==='하는' && noun==='피아노') verbForm='치는';
    else if (verb==='하는' && (!noun || !/축구|야구|농구|테니스|게임|배드민턴|탁구|배구|골프/.test(noun))) return;
    const object = noun && (verb==='이야기하는' ? noun+'에 대해' : verb==='말하는' && noun.endsWith('어') ?
      attach(noun,'으로/로') : attach(noun,'을/를'));
    return [who && withPerson(who), object,verbForm,how?'법':'것'].filter(Boolean).join(' ');
  }
}

/** Preserve to, with and about until their role is known. Do not pass an
 * unresolved infinitive to the noun lookup as if it were a person's job. */
export function activityObject(text:string, frame:string) {
  const raw=text.toLowerCase();
  const learning=frame==='learning' && /^(?:how )?to /.test(raw);
  if (!learning && !['like','interest','dislike','favorite','youlike','goodat'].includes(frame)) return;
  return activity(raw,learning);
}

// Keep the person, language and subject distinct whichever comes first.
function conversation(text:string) {
  const m=text.match(/^(?:speak(?:ing)?|talk(?:ing)?|chat(?:ting)?)( (?:in )?korean)? (?:about (.+?) )?(?:to|with) (.+?)(?: about (.+?))?( in korean)?$/);
  if (!m) return;
  const [,lang,before,listener,after,langEnd]=m;
  const who=person(listener), about=before || after, what=about && nameOf(about);
  if (!who || (before && after) || (about && !what)) return;
  const topic=[withPerson(who),what && what+'에 대해',(lang || langEnd) && '한국어로'].filter(Boolean).join(' ');
  return {topic, who, en:listener};
}

export function personalGoal(q:string):Built|undefined {
  const line=q.toLowerCase();
  const rest=line.replace(/^(?:i(?:'m| am) (?:studying|learning)|i (?:study|learn)) korean /,'');
  const full=rest!==line;
  function reason(ko:string,en:string):Built {
    const main={ko:'한국어를 배워요.',en:'I’m learning Korean.'};
    return {ko:full ? ko+' '+main.ko : ko+'요.',en:q+'.',frame:'reason',pieces:full ? [{ko,en},main] : undefined};
  }
  const goal=rest.match(/^because i (?:like|love|enjoy) (.+)$/);
  if (goal) {
    const topic=activity(goal[1]) || nameOf(goal[1]);
    if (!topic) return;
    return {...reason(attach(topic,'을/를')+' 좋아해서','because I like '+goal[1]),slot:topic,slotEn:goal[1]};
  }
  const purpose=rest.match(/^(because i (?:want to|hope to|would like to)|to) (.+)$/);
  if (purpose && (full || purpose[1]!=='to')) {
    const talk=conversation(purpose[2]);
    if (talk) return reason(talk.topic+' 이야기하고 싶어서','because I want to '+purpose[2]);
  }
  const friends=rest.match(/^because i have (a korean friend|korean friends)$/);
  if (friends) return reason((friends[1]==='a korean friend' ? '한국 친구가' : '한국 친구들이')+' 있어서',
    'because I have '+(friends[1]==='a korean friend' ? 'a Korean friend' : 'Korean friends'));
  const wanted=line.match(/^(?:i want to|i hope to|i(?:'d| would) (?:like|love) to) (.+)$/);
  const talk=wanted && conversation(wanted[1]);
  if (talk) {
    const ko=talk.topic+' 이야기하고 싶어요.';
    return {ko, en:q+'.',frame:'conversation',slot:talk.who,slotEn:talk.en};
  }
  const withWhom=line.match(/^with (.+)$/);
  if (withWhom) {
    const who=person(withWhom[1]);
    if (who) return {ko:withPerson(who)+'요.',en:q+'.',frame:'company',slot:who,slotEn:withWhom[1]};
  }
}
