/** Recording for comparison stays on this page. Transcription can send speech to a provider. */
import { accessCode, learner, live } from './state.ts';

interface Recognition { lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean; start(): void; stop(): void; abort(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null }
const Recognizer = (globalThis as Record<string, unknown>).SpeechRecognition ?? (globalThis as Record<string, unknown>).webkitSpeechRecognition;
/** Browser recognition may send audio to the browser's maker, so it can be switched off. */
export const browserListens = !!Recognizer;
function recognition() {
  if (learner().prefs.speak !== 'recognize') return null;
  return live().stt ? 'service' : browserListens ? 'browser' : null;
}
export const willRecognize = () => recognition() !== null;

export type Heard = { ok: true; text: string | null; url: string | null } | { ok: false; why: 'denied' | 'nomic' };

export class Mic {
  // Fix the route when the learner clicks. A service coming online mid-take
  // must not turn a local recording into an upload or transcribe it twice.
  private readonly route = recognition();
  private cancelled = false;
  private transcription?: AbortController;
  private rec?: MediaRecorder;
  private stream?: MediaStream;
  private chunks: Blob[] = [];
  private sr?: Recognition;
  private text: string | null = null;
  private srDone?: Promise<void>;
  private began = 0;
  private meter?: () => void;
  onQuiet?: () => void;
  level = 0;

  async start(allowPauses = false): Promise<{ ok: true } | { ok: false; why: 'denied' | 'nomic' }> {
    try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { return { ok: false, why: ['NotAllowedError', 'SecurityError'].includes((e as Error).name) ? 'denied' : 'nomic' }; }
    // Permission can arrive after Cancel or after the learner leaves.
    if (this.cancelled) { this.release(); return { ok: false, why: 'nomic' }; }
    this.began = performance.now();
    try {
      this.rec = new MediaRecorder(this.stream);
      this.rec.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data); };
      this.rec.start();
    } catch { this.release(); return { ok: false, why: 'nomic' }; }
    this.measure();
    if (this.route === 'browser') {
      try {
        const sr = new (Recognizer as new () => Recognition)();
        // In continuous mode each result event contains all final phrases
        // so far. Wait for Done speaking across clause boundaries.
        sr.lang = 'ko-KR'; sr.interimResults = false; sr.maxAlternatives = 1; sr.continuous = allowPauses;
        sr.onresult = (e) => { this.text = Array.from(e.results).map((r) => r[0].transcript).join(' ').trim() || null; };
        this.srDone = new Promise((done) => { sr.onend = () => { done(); if (this.text) this.onQuiet?.(); }; sr.onerror = () => done(); });
        sr.start(); this.sr = sr;
      } catch { this.srDone = undefined; }
    }
    return { ok: true };
  }
  private measure() {
    try {
      const ctx = new AudioContext(), an = ctx.createAnalyser(); an.fftSize = 512;
      ctx.createMediaStreamSource(this.stream!).connect(an);
      const buf = new Uint8Array(an.fftSize); let raf = 0;
      const tick = () => { an.getByteTimeDomainData(buf); let s = 0; for (const x of buf) s += ((x - 128) / 128) ** 2; this.level = Math.min(1, Math.sqrt(s / buf.length) * 5); raf = requestAnimationFrame(tick); };
      tick(); this.meter = () => { cancelAnimationFrame(raf); void ctx.close(); };
    } catch { /* no meter */ }
  }
  async stop(): Promise<Heard> {
    const seconds = (performance.now() - this.began) / 1000;
    this.meter?.(); this.meter = undefined;
    try { this.sr?.stop(); } catch { /* already stopped */ }
    const blob = await new Promise<Blob | null>((done) => {
      if (!this.rec || this.rec.state === 'inactive') return done(null);
      this.rec.onstop = () => done(new Blob(this.chunks, { type: this.rec!.mimeType }));
      this.rec.stop();
    });
    this.release();
    if (this.srDone) await Promise.race([this.srDone, new Promise((r) => setTimeout(r, 2500))]);
    if (!this.cancelled && this.route === 'service' && recognition() === 'service' && blob?.size) {
      const request = this.transcription = new AbortController();
      const limit = setTimeout(() => request.abort(), 15_000);
      try {
        const r = await fetch('api/listen', { method: 'POST', headers: { 'content-type': blob.type.split(';')[0] || 'audio/webm', 'x-seconds': seconds.toFixed(1), 'x-access-code': accessCode() }, body: blob, signal: request.signal });
        if (r.ok) this.text = (await r.json()).text || null;
      } catch { /* keep the recording for listening back */ }
      finally { clearTimeout(limit); this.transcription = undefined; }
    }
    return { ok: true, text: this.text, url: !this.cancelled && !this.text && blob?.size ? URL.createObjectURL(blob) : null };
  }
  private release() { this.stream?.getTracks().forEach((t) => t.stop()); this.stream = undefined; }
  cancel() {
    this.cancelled = true;
    this.transcription?.abort();
    this.onQuiet = undefined;
    this.meter?.(); this.meter = undefined;
    try { this.sr?.abort(); } catch { /* already stopped */ }
    try { if (this.rec?.state === 'recording') this.rec.stop(); } finally { this.release(); }
  }
}
