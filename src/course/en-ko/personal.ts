import type { Learner, Line, SavedPhrase } from '../../core/types.ts';
import { introduce } from '../../core/evidence.ts';
import { bare } from '../../lang/ko/hangul.ts';
import { fromIdea } from './frames.ts';
import { nounFor } from '../../lang/ko/lookup.ts';
import { nameInHangul } from '../../lang/ko/names.ts';
import { judge } from '../../lang/ko/check.ts';
import { activeMoment, saveTalk } from '../../core/talk.ts';
import { REHEARSALS, rehearsalById } from './rehearsals.ts';

/** Only use an explicit example the course can reconstruct, and only in a
 * matching context. Saving an example never sets a fact in a profile. */
function subject(p: SavedPhrase) {
  if (p.source !== 'frame' || typeof p.en !== 'string') return;
  const original = fromIdea(p.idea || p.en);
  // A learner may have swapped the topic before saving. Reconstruct only
  // what still agrees with the displayed Korean.
  const b = original?.ko === p.ko ? original : fromIdea(p.en);
  if (!b || b.missing || b.ko !== p.ko) return;
  if (b.frame === 'like' || b.frame === 'interest' || b.frame === 'learning') return 'interests';
  if (b.frame === 'reason' || b.frame === 'conversation') return 'goal';
  if (b.frame === 'company') return 'companion';
  if (b.frame === 'youlike') return 'question';
  if (b.frame === 'intro') return 'intro';
  if (b.frame === 'order' || b.frame === 'please' && /커피|라떼|카푸치노|아메리카노|차 |주스/.test(b.ko)) return 'drink';
  if (b.frame === 'did') return 'story';
  if (b.frame === 'reaction') return 'reaction';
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
  greeting:['table','hello','hello','Say hello to someone'],
  interests:['table','like','like','Talk about your interests'],
  question:['table','like','like-q','Ask what she likes'],
  from:['table','from','from','Say where you’re from'],
  work:['table','job','job','Talk about your work'],
  drink:['cafe','hello','juseyo','Order it at the café'],
  availability:['cafe','hello','have-q','Ask at the café'],
  story:['monday','hello','did','Tell a friend about it'],
  reaction:['monday','how','was','Say how it went'],
  companion:['monday','who','did','Say who you were with'],
  goal:['table','why','because','Say why you’re learning Korean'],
  shopping:['shop','hello','have-q','Ask for it in the shop'],
} as const;

/** Also support the other end of a conversation. A learner may want to
 * pay or decline a receipt without starting over at the café entrance.
 * Don't pick a random context for a short, ambiguous reply. */
function exactTurn(p:SavedPhrase) {
  const hits = [];
  if (bare(p.ko).length < 3) return;
  for (const r of REHEARSALS) for (const [at,m] of Object.entries(r.moments)) {
    const branch = m.on.find(b => b.expect.models.some(line => line.ko === p.ko));
    if (!branch || judge(p.ko,branch.expect).verdict !== 'fine') continue;
    const state = {at,vars:{phrase:p.id},last:m.say[branch.lines?.[0] ?? 0],misses:0};
    const place = saveTalk(r.id,r,state,true);
    if (place) hits.push({label:`Try it in “${r.title}”`,place});
    if (hits.length > 1) return;
  }
  return hits[0];
}

/** Explicitly taking a saved phrase into a conversation is different from
 * silently choosing a personal example. Check the Korean against the actual
 * turn. A label, a model or a translation alone can’t grant a match. */
export function conversationFor(p: SavedPhrase) {
  const topic = subject(p);
  if (!topic) {
    const exact = exactTurn(p);
    if (exact) return exact;
  }
  const options = topic ? [entries[topic]] : Object.values(entries);
  for (const [id,at,item,label] of options) {
    if (!topic && (at==='why' || at==='who')) continue;
    if (!topic && item === 'im' && !/(저는|제 이름은|라고 해요|라고 합니다)/.test(p.ko)) continue;
    if (!topic && item === 'did' && /(에서 왔어요|에서 왔습니다)/.test(p.ko)) continue;
    if (!topic && id === 'shop' && !/우산|셔츠|바지|신발|가방|모자/.test(p.ko)) continue;
    if (!topic && item === 'was') continue;
    if (/[?？]\s*$/.test(p.ko) && item !== 'have-q' && item !== 'like-q') continue;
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

/** A saved self-introduction can replace a fictional name in a practice
 * dialogue. It's still an example. Never infer a profile, replace a name
 * the learner chose, or guess among several different people. */
export function savedIntroduction(phrases:SavedPhrase[]) {
  let match: { name:string; display:string; phrase:SavedPhrase } | undefined;
  for (const p of phrases) {
    if (p.source !== 'frame' || typeof p.en !== 'string') continue;
    const b = fromIdea(p.idea || p.en);
    if (b?.frame !== 'intro' || b.ko !== p.ko || !b.slot || !b.slotEn) continue;
    if (match && b.slot !== match.name) return;
    if (!match || p.at > match.phrase.at) match = {name:b.slot,display:b.slotEn,phrase:p};
  }
  return match;
}

export function examples(models: Line[], first?: Line) {
  return first ? [first, ...models.filter(m => m.ko !== first.ko)] : models;
}

// A conversation can give a phrase its turn without also becoming a second
// scored exercise. Store references and times only, never a chat transcript.
export function usedInConversation(l:Learner, text:string, finished?:string, now=Date.now()):Learner {
  const key = bare(text);
  const saved = key && l.phrases.find(p => bare(p.ko) === key);
  const next = saved ? introduce(l,`mine:${saved.id}`,now) : l;
  return finished ? { ...next, forms:{...next.forms,[`talk:${finished}:end`]:now} } : next;
}
