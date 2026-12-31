/**
 * Judging Korean without a model. Authored answers come first, then a handful of rules that software
 * can apply reliably. Anything else is honestly "unsure": a false correction hurts more than silence.
 */
import type { Expect, Judgement } from '../../core/types.ts';
import { bare, distance, hasHangul } from './hangul.ts';
import { pronounce } from './pronounce.ts';
import { PAIRS, pick } from './particles.ts';
import { analyze, isNoun } from './lookup.ts';
import { missingName } from './names.ts';

/** Write patterns with ordinary spaces; they are removed before comparing. */
export function rx(source: string): RegExp {
  return new RegExp(`^(?:${source.replace(/\s+/g, '')})$`, 'u');
}

/** Small words people naturally put in front of an answer. */
const OPENERS = /^(?:네|예|아|음|어|저기요|그럼|그러면|그냥|저는|전|제가)+(?=.{2,})/u;
const variants = (s: string) => {
  const b = bare(s), t = b.replace(OPENERS, '');
  const forms = t === b ? [b] : [b, t];
  // A separate polite closing can accompany an otherwise complete reply.
  // Keep the whole form first, especially when thanks is itself the answer.
  for (const full of [...forms]) {
    const core = full.replace(/(?<=[요다까죠])(?:감사합니다|고맙습니다|고마워요|감사해요)$/u, '');
    if (core !== full) forms.push(core);
  }
  return forms;
};
const SPEECH_ENDINGS = /(?:요|다|까|죠|네)$/u;

/** 커피을 → 커피를. Only for nouns the course knows, so ordinary words are never "corrected". */
export function particleShape(text: string): { wrong: string; right: string } | null {
  for (const raw of text.normalize('NFC').split(/\s+/)) {
    const w = raw.replace(/[^\p{L}\p{N}]/gu, '');
    if (isNoun(w)) continue;
    for (const pair of ['을/를', '은/는', '으로/로', '이에요/예요', '과/와'] as const) {
      for (const p of PAIRS[pair]) {
        const noun = w.slice(0, -p.length);
        if (!w.endsWith(p) || !noun || !isNoun(noun)) continue;
        if (pair === '으로/로' && p === '로' && isNoun(w.slice(0, -2))) continue;
        const right = pick(noun, pair);
        if (right !== p) return { wrong: w, right: noun + right };
      }
    }
  }
  return null;
}

export interface JudgeOptions { spoken?: boolean }

export function judge(answer: string, expect: Expect, { spoken = false }: JudgeOptions = {}): Judgement {
  const by = 'course' as const;
  const text = answer.trim();
  // In Korean the same words can ask a question or make a statement.
  // Preserve the question mark where it changes which turn should follow.
  if (expect.question !== undefined && expect.question !== /[?？]\s*$/.test(text)) return {verdict:'unsure',by};
  if (expect.slot === 'name' && missingName(text)) return {
    by, verdict: 'wrong', why: spoken
      ? 'I didn’t catch the name. The microphone may have missed it. Try again or use the example.'
      : 'Put your name between 저는 and the ending. For example, 저는 마야예요.',
    better: expect.models[0]?.ko.includes('{') ? '저는 마야예요.' : expect.models[0]?.ko,
  };
  if (!hasHangul(text)) return { verdict: 'unsure', by, why: 'That isn’t in Hangul yet. The keyboard button under the box lets you type Korean on any keyboard.' };
  const forms = variants(text);
  // A personal example often includes “저는” (as for me). In a reply the
  // speaker is already clear. Only remove that explicit first-person topic,
  // never the first word in general or the negative in a longer sentence.
  const exact = expect.models.flatMap(m => /^저는\s+\S{2}/u.test(m.ko)
    ? [bare(m.ko), bare(m.ko.replace(/^저는\s+/u, ''))] : [bare(m.ko)]);
  if (forms.some((f) => exact.includes(f))) return { verdict: 'fine', by };

  for (const t of expect.traps ?? []) {
    if (spoken && t.verdict === 'spelling') continue;
    if (forms.some((f) => t.match.test(f))) return { verdict: t.verdict, why: t.why, better: t.better, by };
  }
  const shape = particleShape(text);
  const accepted = (fs: string[]) => fs.some((f) => (expect.accept ?? []).some((r) => typeof r === 'function' ? r(f) : r.test(f)));
  if (accepted(forms)) {
    if (shape && !spoken) return { verdict: 'understandable', by, why: `Anyone would follow you. The particle changes shape after this word: ${shape.right}.`, better: text.replace(shape.wrong, shape.right) };
    return { verdict: 'fine', by };
  }

  // Said the same, written differently: 먹을께요 for 먹을게요.
  const sound = (s: string) => bare(pronounce(s)).replace(/ㅔ/g, 'ㅐ');
  const same = expect.models.find((m) => sound(m.ko) === sound(text));
  if (same) return spoken ? { verdict: 'fine', by } : { verdict: 'spelling', by, why: 'It sounds right. It’s just written a little differently.', better: same.ko };

  // Everyday misspellings anywhere in an otherwise good answer.
  const tidy = text.replace(/([가-힣])께요/g, '$1게요').replace(/꺼(예요|에요)/g, '거예요').replace(/되요/g, '돼요').replace(/이예요/g, '이에요').replace(/어떻해/g, '어떡해');
  if (tidy !== text) {
    const f = variants(tidy);
    if (f.some((x) => exact.includes(x)) || accepted(f)) return spoken ? { verdict: 'fine', by } : { verdict: 'spelling', by, why: 'It sounds right. It’s just written a little differently.', better: tidy };
  }

  // Casual ending where polite was called for.
  const polite = forms.map((f) => f + '요');
  if (!SPEECH_ENDINGS.test(forms[0]) && (polite.some((p) => exact.includes(p)) || accepted(polite))) {
    return { verdict: 'register', by, why: 'Right words, in the casual style you’d use with a close friend. Add 요 to be polite.', better: text.replace(/[.!?~\s]*$/, '') + '요' };
  }
  if (shape && !spoken) {
    const fixed = text.replace(shape.wrong, shape.right), again = variants(fixed);
    if (again.some((f) => exact.includes(f)) || accepted(again)) {
      return { verdict: 'understandable', by, why: `Anyone would follow you. The particle changes shape after this word: ${shape.right}.`, better: fixed };
    }
  }
  // One or two keystrokes away from an answer that works.
  // Only when some word isn’t a real one: 세 시 for 네 시 is a different time, not a slip.
  const slip = text.split(/[^가-힣ㄱ-ㅣ]+/).some((w) => w && !analyze(w));
  if (!expect.slot && slip) {
    const near = expect.models.map((m) => ({ m, d: Math.min(...forms.map((f) => distance(f, bare(m.ko)))) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d > 0 && near.d <= Math.max(1, Math.floor(bare(near.m.ko).length / 4))) {
      return { verdict: 'spelling', by, why: 'Very close. Compare the two.', better: near.m.ko };
    }
  }
  return { verdict: 'unsure', by };
}

/** Did the meaning get across? Drives the conversation, separately from polish. */
export const landed = (j: Judgement) => j.verdict === 'fine' || j.verdict === 'understandable' || j.verdict === 'register' || j.verdict === 'spelling';
