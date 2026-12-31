/** Calls to the optional model. Each returns null when it isn't available, and the caller carries on without it. */
import type { Judgement, Verdict } from '../core/types.ts';
import { accessCode, levelLine, live, loadStatus } from './state.ts';

export let lastTrouble = '';
async function post<T>(path: string, body: unknown, cancel?: AbortSignal): Promise<T | null> {
  if (!live().llm) return null;
  try {
    const timeout = AbortSignal.timeout(50_000);
    const r = await fetch(`api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-access-code': accessCode() }, body: JSON.stringify(body), signal: cancel ? AbortSignal.any([cancel, timeout]) : timeout });
    if (r.ok) { lastTrouble = ''; return await r.json() as T; }
    lastTrouble = (await r.json().catch(() => ({})) as { error?: string }).error ?? 'The live service didn’t answer.';
    if (r.status === 401 || r.status === 402 || r.status === 501) void loadStatus();
  } catch { if (!cancel?.aborted) lastTrouble = 'The live service didn’t answer.'; }
  return null;
}
const cut = (s: string, n: number) => s.slice(0, n);

export interface Turn { who: 'them' | 'learner'; ko: string }
export interface Converse { reply_ko: string; reply_en: string; verdict: Verdict; why: string; better: string; finished: boolean }
export const converse = (scene: string, turns: Turn[], carry: string[], spoken: boolean) =>
  post<Converse>('converse', { scene: cut(scene, 600), level: levelLine(), carry: carry.slice(0, 4).map((c) => cut(c, 200)), spoken, turns: turns.slice(-12).map((t) => ({ ...t, ko: cut(t.ko, 500) })) });

export async function checkAnswer(ask: string, heard: string, models: string[], answer: string, spoken: boolean): Promise<Judgement | null> {
  const r = await post<{ verdict: Verdict; why: string; better: string }>('check', { ask: cut(ask, 300), heard: cut(heard, 300), models: models.slice(0, 6), answer: cut(answer, 300), spoken });
  return r && { verdict: r.verdict, why: r.why || undefined, better: r.better || undefined, by: 'model' };
}
export interface Phrase { ko: string; en: string; note: string; caution: string; pieces: { ko: string; en: string }[]; variations: { ko: string; en: string }[] }
export const makePhrase = (idea: string, style = '', cancel?: AbortSignal) => post<Phrase>('phrase', { idea: cut(idea, 400), style:cut(style,60), level: levelLine() }, cancel);
export interface Explanation { question: string; answer: string }
export const explain = (line: string, english: string, question: string, context: string, selected: string | undefined,
  previous: Explanation | undefined, signal: AbortSignal) => post<{ text: string }>('explain', {
    line: cut(line, 300), english: cut(english, 300), question: cut(question, 300),
    context: cut(context, 700), selected: selected ? cut(selected, 100) : undefined,
    previous: previous && { question: cut(previous.question, 300), answer: cut(previous.answer, 700) },
  }, signal);
