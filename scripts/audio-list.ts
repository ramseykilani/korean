/** Writes the list of clips the course needs, for scripts/synthesize.py. */
import { writeFileSync } from 'node:fs';
import { clipName } from '../src/core/clip.ts';
import { courseLines } from './lines.ts';
import { NOUNS, VERBS } from '../src/course/en-ko/lexicon.ts';
import { form } from '../src/lang/ko/conjugate.ts';
import { PHRASES, SPOKEN_FILLS } from '../src/course/en-ko/frames.ts';

const out = new Map<string, { file: string; who: string; ko: string }>();
const add = (who: string, ko: string) => {
  // The learner's model voice comes in two pitches; everyone else has one.
  for (const v of who === 'you' ? ['you-high', 'you-low'] : [who]) { const file = clipName(v, ko); out.set(file, { file, who: v, ko }); }
};
for (const l of courseLines()) add(l.who, l.ko);
for (const p of PHRASES) add('you', p.ko);
for (const f of SPOKEN_FILLS) add('you', f.ko);
for (const n of NOUNS) if (n.topic !== 'places' || n.ko.length < 9) add('letters', n.ko);
for (const v of VERBS) add('letters', form(v, 'polite'));
const list = [...out.values()];
writeFileSync(process.argv[2] ?? 'audio-list.json', JSON.stringify(list));
const by: Record<string, number> = {};
for (const x of list) by[x.who] = (by[x.who] ?? 0) + 1;
console.log(list.length, by);
