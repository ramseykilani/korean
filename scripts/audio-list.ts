/** Writes the list of clips the course needs, for scripts/synthesize.py. */
import { writeFileSync } from 'node:fs';
import { clipName } from '../src/core/clip.ts';
import { courseLines } from './lines.ts';
import { NOUNS, VERBS } from '../src/course/en-ko/lexicon.ts';
import { form } from '../src/lang/ko/conjugate.ts';
import { fromIdea, PHRASES, SPOKEN_FILLS } from '../src/course/en-ko/frames.ts';
import { courseNames } from '../src/lang/ko/names.ts';
import { attach } from '../src/lang/ko/particles.ts';
import { milks } from '../src/course/en-ko/details.ts';

const out = new Map<string, { file: string; who: string; ko: string }>();
const add = (who: string, ko: string) => {
  // The learner's model voice comes in two pitches; everyone else has one.
  for (const v of who === 'you' ? ['you-high', 'you-low'] : [who]) { const file = clipName(v, ko); out.set(file, { file, who: v, ko }); }
};
for (const l of courseLines()) add(l.who, l.ko);
for (const p of PHRASES) add('you', p.ko);
for (const f of SPOKEN_FILLS) add('you', f.ko);
// Whole, independently speakable sentences can be played in sequence.
// The same introduction works with any greeting, the same milk request
// with any order. Avoid generating a Cartesian product of whole dialogues.
for (const name of courseNames()) add('you', `저는 ${attach(name,'이에요/예요')}.`);
for (const milk of new Set(milks.values())) add('you', `우유는 ${attach(milk,'으로/로')} 바꿔 주세요.`);
for (const drink of ['coffee','latte','americano']) for (const count of ['one','two']) {
  for (const temp of ['','iced ','hot ']) for (const decaf of ['','decaf ']) {
    const order = fromIdea(`${count} ${temp}${decaf}${drink}${count==='two' ? 's' : ''}, please.`);
    if (!order || order.missing) throw Error(`Missing audio example for ${drink}`);
    add('you',order.ko);
  }
}
// Common ways of extending an introduction or telling a small story.
// Record the joined sounds of a story AND the parts a beginner can
// practise in isolation. Never stitch word fragments into a sentence.
function example(text:string) {
  const b = fromIdea(text);
  if (!b || b.missing) throw Error(`Missing phrase for ${text}`);
  add('you',b.ko);
  for (const part of b.pieces ?? []) add('you',part.ko);
}
for (const text of ['I live next door.', 'I’m learning Korean.', 'I like cooking.', 'Do you like cooking?', 'I like hiking.', 'I like music.']) example(text);
for (const idea of [
  'I’m a cook.', 'I’m learning how to cook.', 'I’m learning to cook Korean food.',
  'I’m learning Korean because I like cooking.', 'I’m learning Korean because I like Korean food.',
  'I like cooking with my mom.', 'I like to make kimchi stew.', 'I like to watch Korean movies.',
  'I like listening to music.', 'I like reading.', 'I like to read books.', 'I like to walk.',
  'I want to talk to my mom.', 'I want to talk about my mom.', 'I want to talk about cooking.',
  'I want to talk with my neighbors in Korean.', 'I want to talk to my friends about philosophy.',
  'I made kimchi stew with my mom last night. She loved it.',
]) example(idea);
for (const [who,pronoun] of [['mom','she'],['dad','he'],['friend','they'],['mother','she']]) {
  example(`With my ${who}.`);
  for (const dish of ['stew','kimchi stew','soup']) {
    example(`My ${who} loved the ${dish}.`);
    example(`I made ${dish} with my ${who}.`);
    for (const which of ['', 'your ']) {
      example(`I made ${which}${dish} with my ${who}, and ${pronoun} loved it.`);
    }
  }
  for (const reaction of ['liked', 'loved', 'didn’t like']) {
    example(`My ${who} ${reaction} it.`);
    example(`I made your kimchi stew with my ${who}, and ${pronoun} ${reaction} it.`);
  }
}
for (const n of NOUNS) if (n.topic !== 'places' || n.ko.length < 9) add('letters', n.ko);
for (const v of VERBS) add('letters', form(v, 'polite'));
const list = [...out.values()];
writeFileSync(process.argv[2] ?? 'audio-list.json', JSON.stringify(list));
const by: Record<string, number> = {};
for (const x of list) by[x.who] = (by[x.who] ?? 0) + 1;
console.log(list.length, by);
