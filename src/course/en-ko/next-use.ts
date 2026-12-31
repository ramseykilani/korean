import type { Learner, ReviewPlace, SavedPhrase } from '../../core/types.ts';
import { DAY, reach } from '../../core/evidence.ts';
import { outsideReadiness } from '../../core/select.ts';
import { reviewRound, ROUND_GAP, usedRecently } from '../../core/review.ts';
import { ITEMS, SCENES } from './index.ts';
import { conversationFor } from './personal.ts';
import { REHEARSALS } from './rehearsals.ts';

type NextUse = { title:string; why:string; label:string } & (
  | { kind:'phrase'; phrase:SavedPhrase }
  | { kind:'review'; review:ReviewPlace }
  | { kind:'conversation'; id:string }
  | { kind:'own' | 'outside' }
);

/** Finishing a path tells us where somebody went, not what they can do.
 * Choose a particular opportunity to express something, with support that
 * fits the evidence. No calendar targets or inferred speech from typing. */
export function nextUse(l:Learner, now=Date.now()):NextUse {
  const recent = reviewRound(l,undefined,'mix',now)?.recent ?? [];
  const tried = (id:string) => recent.some(r => r.item === id);
  const topic = l.today && now - l.today.at < DAY && l.today.topic;
  const matches = (id:string) => !topic || SCENES.find(s => s.id === id)?.topics.includes(topic);
  const finished = (id:string) => now - (l.forms?.[`talk:${id}:end`] ?? -Infinity) < ROUND_GAP;
  const mine = [...l.phrases].filter(p => p.source !== 'course' && !tried('mine:'+p.id) && !usedRecently(l,p.id,now)
    && !l.evidence['mine:'+p.id]?.say?.solo && !l.evidence['mine:'+p.id]?.type?.solo)
    .sort((a,b) => b.at - a.at).find(p => {
      const target = conversationFor(p);
      return !target || !finished(target.place.id);
    });
  if (mine) return {kind:'phrase', phrase:mine, title:'Start with your own words', why:mine.en || mine.idea || 'Hear your phrase and try saying it.',
    label:conversationFor(mine) ? 'Practise it in context' : 'Practise my phrase'};
  const independent = (item:string) => (['say','type'] as const).some(skill => {
    const e = l.evidence[item]?.[skill];
    return e?.last === 'solo' && e.lastBy !== 'self' && !e.said && e.solo > 0 && reach(e,now) >= .5;
  });
  const ready = SCENES.find(s => matches(s.id) && s.outside && outsideReadiness(l,s,ITEMS,now) === 'spoken');
  if (ready && l.prefs.outside) return {kind:'outside', title:'Try it with someone', why:ready.outside!, label:'Use Korean outside the app'};
  const conversation = REHEARSALS.find(r => !finished(r.id) && matches(r.scene) && r.moments[r.start].on.some(b => b.item && independent(b.item)));
  if (conversation) return {kind:'conversation',id:conversation.id,title:conversation.title,why:conversation.blurb,label:'Have a conversation'};
  const available = ITEMS.filter(i => i.make.length && i.scene !== 'letters' && !tried(i.id)
    && l.evidence[i.id]?.say?.said !== 'know' && !independent(i.id));
  const weight = (id:string) => Math.max(...(['say','type'] as const).map(skill => {
    const e = l.evidence[id]?.[skill];
    if (!e || e.said === 'know') return 0;
    return e.last === 'helped' ? 3 : e.last === 'missed' || e.said === 'more' ? 2 : 1;
  }));
  const item = available.sort((a,b) => Number(matches(b.scene)) - Number(matches(a.scene)) || weight(b.id) - weight(a.id))[0];
  if (item) {
    const row = l.evidence[item.id];
    const unseen = item.make.find(c => !row?.say?.cues.includes(c.id) && !row?.type?.cues.includes(c.id));
    const cue = unseen ?? item.make[0];
    const transfer = !!unseen && weight(item.id) === 3;
    return { kind:'review', review:{ item:item.id, cue:cue.id, focus:'mix', skill:'say', touched:now, support:'example', intent:transfer ? 'transfer' : 'first' },
      title:transfer ? 'Try a familiar reply somewhere new' : 'Start with one reply',
      why:cue.ask, label:transfer ? 'Try it with an example' : 'Hear it and say it' };
  }
  return {kind:'own',title:'A good place to stop.',why:'When you’re curious about a phrase, start with what you want to say.',label:'Put my idea into Korean'};
}
