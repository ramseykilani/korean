/** Writes the note a learner can give to an assistant they already use. Built here, from choices they can see. Nothing is sent. */
import type { AssistantOptions, Learner } from '../../core/types.ts';
import { standing } from '../../core/evidence.ts';
import { handlesScript } from '../../core/support.ts';
import { ITEMS } from './index.ts';

export const DEPTHS: { id: AssistantOptions['depth']; label: string; about: string; example: string }[] = [
  { id: 'words', label: 'A word here and there', about: 'Answers stay in English, with the odd Korean word beside its meaning.', example: 'Mince the garlic (마늘).' },
  { id: 'phrases', label: 'Short phrases, both languages', about: 'Now and then a whole phrase, with English next to it.', example: '천천히 하세요 (take your time).' },
  { id: 'korean', label: 'Korean first', about: 'Simple Korean replies, with English when something matters or gets hard.', example: '오늘은 뭐 만들어요?' },
];
const TOPIC: Record<string, string> = { people: 'getting to know people', food: 'food and cooking', travel: 'getting around', interests: 'hobbies and the arts', work: 'work', home: 'everyday life at home', shopping: 'shopping', ideas: 'ideas and conversation' };

/** Share only broad capabilities with the live model. A completed lesson or a
 * profile declaration alone does not tell us what someone could say. */
export function conversationLevel(l: Learner, now = Date.now()) {
  const proven = (skill: 'hear' | 'type' | 'say') => ITEMS.filter((i) => {
    const e = l.evidence[i.id]?.[skill];
    return i.scene !== 'letters' && e && e.solo > 0 && e.last === 'solo' && standing(e, now) === 'shown';
  });
  const voice = proven('say'), typed = proven('type'), ear = proven('hear');
  const message = voice.length > 8 && ear.length > 8 ? 'Use short everyday exchanges and adapt to each reply.' : 'Start with one short, polite Korean sentence at a time.';
  const reading = handlesScript(l, now) ? 'Has used written Korean independently.' : 'Offer reading support as needed.';
  const topics = [...new Set([...voice, ...typed].map((i) => i.can))].slice(0, 2).join(', ');
  return [message, reading, ear.length ? 'Has understood some spoken phrases.' : 'Listening level uncertain.',
    voice.length ? 'Has spoken independently.' : 'Speaking level uncertain.', topics && `Practised independently: ${topics}.`].filter(Boolean).join(' ').slice(0, 300);
}

export const defaultOptions = (l: Learner): AssistantOptions => ({ depth: 'words', interests: false, phrases: [], reads: handlesScript(l) });

/** Phrases someone could choose to share: things kept on purpose, and things shown unaided. Never whole conversations or ideas typed in private. */
export function shareable(l: Learner, now = Date.now()): { ko: string; en: string }[] {
  const shown = ITEMS.filter((i) => i.scene !== 'letters' && i.make.length && (['type', 'say'] as const).some((s) => standing(l.evidence[i.id]?.[s], now) === 'shown')).map((i) => ({ ko: i.form, en: i.can }));
  return [...l.phrases.map((p) => ({ ko: p.ko, en: p.en })), ...shown].slice(0, 16);
}

export function assistantText(l: Learner, o: AssistantOptions): string {
  const say = (['say', 'hear'] as const).map((s) => Object.values(l.evidence).filter((e) => standing(e[s], Date.now()) === 'shown').length);
  const out: string[] = [], hints = o.pronunciation !== false;
  out.push('I’m learning Korean.');
  if (o.depth === 'korean') {
    out.push('When we’re just talking, reply in simple conversational Korean (해요체) with short sentences and everyday words. Put English in brackets after anything I may not know, and switch to English if I seem lost or ask for it.');
    out.push('When I need real information, answer in English as usual, and use Korean only for a line or two.');
  } else {
    out.push('Answer my actual question in English as usual.');
    out.push(o.depth === 'words' ? 'Occasionally, when it fits naturally, pair one useful Korean word with its English meaning, like “Mince the garlic (마늘' + (hints ? ', ma-neul' : '') + ').”' : 'Now and then, when it fits naturally, include one short Korean phrase with its English meaning beside it, like “천천히 하세요' + (hints ? ' (cheon-cheon-hi ha-se-yo)' : '') + ', take your time.”');
    out.push('Many answers should stay entirely in English.');
  }
  out.push(hints ? 'Keep the Hangul and put a simple pronunciation guide in Latin letters right beside each Korean word or phrase. Separate syllables with hyphens and reflect how it sounds in context.' : 'Use Hangul without romanization.');
  if (say[0] < say[1]) out.push('I understand more than I can say, so give me time and easy openings if we speak Korean.');
  out.push('Prefer language I might use again in the topic we’re discussing, and reuse familiar words naturally.');
  if (o.interests && l.interests.length) out.push(`I especially enjoy ${list(l.interests.map((i) => TOPIC[i] ?? i))}, though I’ll often ask about other things.`);
  if (o.phrases.length) out.push(`I already know or am working on: ${o.phrases.join(' · ')}.`);
  out.push('Skip the Korean for urgent, sensitive or precision-critical instructions, and whenever I ask for English only. No quizzes, grammar lessons or reminders unless I ask.');
  out.push('If I ask to talk about a topic in Korean, use simple conversational Korean and help me express my own ideas.');
  return out.join(' ');
}
const list = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
