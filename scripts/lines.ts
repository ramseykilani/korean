/** Every Korean line the course can speak or show, with its voice. Shared by the audio build and the content check. */
import type { Line, Expect } from '../src/core/types.ts';
import { ITEMS, SCENES } from '../src/course/en-ko/index.ts';
import { BUILDER_SYLLABLES, LETTER_PARTS } from '../src/course/en-ko/letters.ts';
import { ENGLISH, PUZZLED, REHEARSALS, REPAIR } from '../src/course/en-ko/rehearsals.ts';
import { MEDIA } from '../src/course/en-ko/media.ts';
import { confirmationLines } from '../src/course/en-ko/follow.ts';
import { join } from '../src/lang/ko/hangul.ts';

export interface Spoken { ko: string; who: string }
export function courseLines(): (Line & { who: string; from: string })[] {
  const out: (Line & { who: string; from: string })[] = [];
  const add = (l: Line | undefined, from: string) => { if (l && !l.ko.includes('{')) out.push({ ...l, who: l.who ?? 'you', from }); };
  const exp = (e: Expect, from: string) => { e.models.forEach((m) => add(m, from)); e.traps?.forEach((t) => t.better && add({ ko: t.better, en: '' }, from)); };
  for (const s of SCENES) {
    for (const st of s.steps) {
      if ('line' in st) add(st.line, s.id);
      if (st.kind === 'reply') exp(st.expect, st.id);
      if ('note' in st) st.note?.examples?.forEach((l) => add(l, `${s.id} note`));
    }
    add({ ko: s.face, en: '', who: 'jiwoo' }, `${s.id} face`);
  }
  for (const i of ITEMS) {
    i.get.forEach((c) => add(c.line, c.id));
    i.make.forEach((c) => { add(c.after, c.id); exp(c.expect, c.id); });
  }
  for (const p of LETTER_PARTS) {
    p.letters?.forEach((l) => { add({ ko: l.j, en: l.hear, who: 'letters' }, p.id); if (l.word) add({ ko: l.word[0], en: l.word[1], who: 'letters' }, p.id); });
    p.flow?.forEach((f) => f.pairs.forEach(([ko, en]) => add({ ko, en, who: 'letters' }, p.id)));
  }
  for (const syl of BUILDER_SYLLABLES) add({ ko: join(syl), en: '', who: 'letters' }, 'builder');
  for (const r of REHEARSALS) for (const m of Object.values(r.moments)) {
    m.say.forEach((l) => add(l, `talk ${r.id}`)); add(m.back, `talk ${r.id}`);
    m.on.forEach((b) => { b.ack?.forEach((l) => add(l, `talk ${r.id}`)); exp(b.expect, `talk ${r.id}`); });
  }
  for (const l of confirmationLines()) add(l,'follow-up');
  const voices = [...new Set(REHEARSALS.map((r) => r.who))];
  for (const w of voices) [...PUZZLED, ENGLISH].forEach((l) => add({ ...l, who: w }, 'talk'));
  Object.values(REPAIR).forEach((e) => exp(e, 'repair'));
  MEDIA.forEach((m) => add({ ko: m.listen[0], en: m.listen[1], who: 'jiwoo' }, `media ${m.id}`));
  return out;
}
