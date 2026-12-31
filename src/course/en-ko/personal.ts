import type { Line, SavedPhrase } from '../../core/types.ts';
import { fromIdea } from './frames.ts';
import { nounFor } from '../../lang/ko/lookup.ts';

/** Only use an explicit example the course can reconstruct, and only in a
 * matching context. Saving an example never sets a fact in a profile. */
function subject(p: SavedPhrase) {
  if (p.source !== 'frame' || typeof p.en !== 'string') return;
  const b = fromIdea(p.en);
  if (!b || b.missing || b.ko !== p.ko) return;
  if (b.frame === 'like' || b.frame === 'interest') return 'interests';
  const topic = b.slotEn && nounFor(b.slotEn)?.topic;
  if (b.frame === 'from' && topic === 'places') return 'from';
  if ((b.frame === 'iam' && topic === 'jobs') || (b.frame === 'workin' && topic === 'fields')) return 'work';
}

export const favorite = (p: SavedPhrase) => subject(p) === 'interests';

const topics: Record<string, ReturnType<typeof subject>> = {
  'like.2':'interests', 'talk:table:like':'interests',
  'from.2':'from', 'from.m1':'from', 'talk:table:from':'from',
  'from.6':'work', 'job.m1':'work', 'talk:table:job':'work',
};

export function personalExample(phrases: SavedPhrase[], cue: string): Line | undefined {
  const topic = topics[cue];
  if (!topic) return;
  const p = [...phrases].sort((a, b) => b.at - a.at).find(p => subject(p) === topic);
  if (p) return { ko: p.ko, en: p.en, who: 'you' };
}

export function examples(models: Line[], first?: Line) {
  return first ? [first, ...models.filter(m => m.ko !== first.ko)] : models;
}
