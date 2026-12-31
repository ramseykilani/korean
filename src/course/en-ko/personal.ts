import type { Line, SavedPhrase } from '../../core/types.ts';
import { fromIdea } from './frames.ts';
import { nounFor } from '../../lang/ko/lookup.ts';
import { nameInHangul } from '../../lang/ko/names.ts';
import { judge } from '../../lang/ko/check.ts';
import { activeMoment, saveTalk } from '../../core/talk.ts';
import { rehearsalById } from './rehearsals.ts';

/** Only use an explicit example the course can reconstruct, and only in a
 * matching context. Saving an example never sets a fact in a profile. */
function subject(p: SavedPhrase) {
  if (p.source !== 'frame' || typeof p.en !== 'string') return;
  const b = fromIdea(p.idea || p.en);
  if (!b || b.missing || b.ko !== p.ko) return;
  if (b.frame === 'like' || b.frame === 'interest') return 'interests';
  if (b.frame === 'intro') return 'intro';
  if (b.frame === 'order' || b.frame === 'please' && /커피|라떼|카푸치노|아메리카노|차 |주스/.test(b.ko)) return 'drink';
  if (b.frame === 'did') return 'story';
  const topic = b.slotEn && nounFor(b.slotEn)?.topic;
  if (b.frame === 'isthere' && topic === 'shopping') return 'shopping';
  if (b.frame === 'from' && topic === 'places') return 'from';
  if ((b.frame === 'iam' && topic === 'jobs') || (b.frame === 'workin' && topic === 'fields')) return 'work';
}

const topics: Record<string, ReturnType<typeof subject>> = {
  'hello.5':'intro', 'hello.9':'intro', 'im.m1':'intro', 'talk:table:hello':'intro', 'talk:table:name':'intro',
  'coffee.2':'drink', 'talk:cafe:hello':'drink', 'talk:cafe:wait':'drink',
  'yesterday.2':'story', 'did.m3':'story', 'talk:monday:hello':'story',
  'talk:shop:hello':'shopping', 'talk:shop:browse':'shopping',
  'like.2':'interests', 'talk:table:like':'interests',
  'from.2':'from', 'from.m1':'from', 'talk:table:from':'from',
  'from.6':'work', 'job.m1':'work', 'talk:table:job':'work',
};

const entries = {
  intro:['table','hello','im','Introduce yourself'],
  interests:['table','like','like','Talk about your interests'],
  from:['table','from','from','Say where you’re from'],
  work:['table','job','job','Talk about your work'],
  drink:['cafe','hello','juseyo','Order it at the café'],
  story:['monday','hello','did','Tell a friend about it'],
  shopping:['shop','hello','have-q','Ask for it in the shop'],
} as const;

/** Explicitly taking a saved phrase into a conversation is different from
 * silently choosing a personal example. Check the Korean against the actual
 * turn. A label, a model or a translation alone can’t grant a match. */
export function conversationFor(p: SavedPhrase) {
  const topic = subject(p);
  const options = topic ? [entries[topic]] : Object.values(entries);
  for (const [id,at,item,label] of options) {
    if (!topic && item === 'im' && !/(저는|제 이름은|라고 해요|라고 합니다)/.test(p.ko)) continue;
    if (!topic && item === 'did' && /(에서 왔어요|에서 왔습니다)/.test(p.ko)) continue;
    if (!topic && item === 'have-q' && !/우산|셔츠|바지|신발|가방|모자/.test(p.ko)) continue;
    const r = rehearsalById(id)!;
    const state = { at, vars:{phrase:p.id}, last:r.moments[at].say[0], misses:0 };
    if (!activeMoment(r,state).on.some(b => b.item === item && judge(p.ko,b.expect).verdict === 'fine')) continue;
    const place = saveTalk(id,r,state,true);
    if (place) return { label, place };
  }
}

export function personalExample(phrases: SavedPhrase[], cue: string, name?:string): Line | undefined {
  const topic = topics[cue];
  if (!topic) return;
  const p = [...phrases].sort((a, b) => b.at - a.at).find(p => subject(p) === topic &&
    (topic !== 'intro' || !!name && fromIdea(p.idea || p.en)?.slot === (nameInHangul(name) ?? name)));
  if (p) return { ko: p.ko, en: p.en, who: 'you' };
}

export function examples(models: Line[], first?: Line) {
  return first ? [first, ...models.filter(m => m.ko !== first.ko)] : models;
}
