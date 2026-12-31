/** Voices. Recorded clips first, then a live voice if one is set up, then whatever Korean voice the browser has. */
import { useEffect, useState } from 'preact/hooks';
import { clipName } from '../core/clip.ts';
import { accessCode, learner, live } from './state.ts';
import { COURSE } from '../course/en-ko/index.ts';
import { Source, useSource } from './watch.ts';

// A model answer played into the mic could be mistaken for the learner's voice.
const capture = new Source();
let capturing = false;
export const useCapture = () => { useSource(capture); return capturing; };
export function setCapture(on: boolean) {
  if (capturing === on) return;
  capturing = on;
  if (on) stop();
  capture.tell();
}

const DIR = `audio/${COURSE.id}`;
const VOICES = ['jiwoo', 'doyun', 'seoyeon', 'minho', 'staffA', 'staffB', 'staffC', 'passerA', 'passerB', 'letters', 'you-high', 'you-low'];
let clips: Set<string> = new Set();
export const clipsReady = fetch(`${DIR}/index.json`,{ cache:'no-cache' }).then((r) => r.json()).then((l: string[]) => { clips = new Set(l); }).catch(() => {});

export type Played = 'ended' | 'stopped' | 'blocked' | 'none';
let element: HTMLAudioElement | null = null;
let finish: ((p: Played) => void) | null = null;
let playing = '', request = 0;
const subs = new Set<() => void>();
const set = (k: string) => { playing = k; subs.forEach((f) => f()); };
export function usePlaying(key: string): boolean {
  const [on, setOn] = useState(playing === key);
  useEffect(() => { const f = () => setOn(playing === key); subs.add(f); f(); return () => { subs.delete(f); }; }, [key]);
  return on;
}
const voiceFor = (who = 'you') => (who === 'you' ? `you-${learner().prefs.voice}` : who);
export const playKey = (text: string, who?: string) => `${voiceFor(who)}|${text}`;

function clipFor(text: string, who?: string): string | null {
  for (const v of [voiceFor(who), ...VOICES]) { const n = clipName(v, text); if (clips.has(n)) return `${DIR}/${n}.mp3`; }
  return null;
}
// Combine full sentences only, in a single voice. Never assemble a
// pronunciation from isolated words: connected Korean sounds different.
function sentences(text:string, who?:string) {
  const lines = text.trim().split(/(?<=[.!?])\s+/);
  if (lines.length < 2 || lines.length > 8) return;
  const files = lines.map(line=>clipName(voiceFor(who),line));
  if (files.every(f=>clips.has(f))) return files.map(f=>`${DIR}/${f}.mp3`);
}
const browserVoice = () => (typeof speechSynthesis === 'undefined' ? undefined : speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('ko')));
/** Whether anything at all can say this line. */
export const canSay = (text: string, who?: string) => !!clipFor(text, who) || !!sentences(text,who) || live().tts || !!browserVoice();

export function stop() {
  request++;
  element?.pause(); element = null;
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  const f = finish; finish = null; f?.('stopped'); set('');
}

export async function playUrl(url: string, key: string, rate = 1): Promise<Played> {
  if (capturing) return 'blocked';
  stop();
  return new Promise((done) => {
    const a = new Audio(url);
    element = a; a.playbackRate = rate; a.preservesPitch = true;
    const end = (p: Played) => { if (finish !== end) return; finish = null; element = null; set(''); done(p); };
    finish = end; set(key);
    a.onended = () => end('ended'); a.onerror = () => end('none');
    a.play().catch((e) => end((e as Error).name === 'NotAllowedError' ? 'blocked' : 'none'));
  });
}

export async function play(text: string, who?: string, rate = 1): Promise<Played> {
  if (capturing) return 'blocked';
  const ticket = ++request;
  await clipsReady;
  if (ticket !== request) return 'stopped';
  const key = playKey(text, who), clip = clipFor(text, who);
  if (clip) return playUrl(clip, key, rate);
  const sequence = sentences(text,who);
  if (sequence) {
    for (const file of sequence) {
      const result = await playUrl(file,key,rate);
      if (result !== 'ended') return result;
    }
    return 'ended';
  }
  if (live().tts) {
    try {
      const r = await fetch('api/speak', { method: 'POST', headers: { 'content-type': 'application/json', 'x-access-code': accessCode() }, body: JSON.stringify({ text }) });
      if (r.ok) {
        const blob = await r.blob();
        if (ticket !== request) return 'stopped';
        const url = URL.createObjectURL(blob);
        try { return await playUrl(url, key, rate); } finally { URL.revokeObjectURL(url); }
      }
    } catch { /* fall through to the browser */ }
  }
  if (ticket !== request) return 'stopped';
  const v = browserVoice();
  if (!v) return 'none';
  stop();
  return new Promise((done) => {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = v; u.lang = 'ko-KR'; u.rate = 0.9 * rate;
    const end = (p: Played) => { if (finish !== end) return; finish = null; set(''); done(p); };
    finish = end; set(key);
    u.onend = () => end('ended'); u.onerror = () => end('none');
    speechSynthesis.speak(u);
  });
}
if (typeof speechSynthesis !== 'undefined') speechSynthesis.getVoices();
