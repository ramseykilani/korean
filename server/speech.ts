/** Text to speech and speech to text through any OpenAI-compatible endpoint, hosted or on this computer. Audio of the learner is never written to disk. */
import type { Config } from './config.ts';
import type { Budget } from './budget.ts';
import { clipName } from '../src/core/clip.ts';
import { ModelError } from './llm.ts';

/** Somewhere to keep sentences already paid for. */
export interface Clips { get(name: string): Promise<Uint8Array | null>; put(name: string, audio: Uint8Array): Promise<void> }

export class Speech {
  private cfg: Config['speech'];
  private budget: Budget;
  private clips?: Clips;
  constructor(cfg: Config['speech'], budget: Budget, clips?: Clips) { this.cfg = cfg; this.budget = budget; this.clips = clips; }
  get tts() { return !!(this.cfg.baseUrl && this.cfg.ttsModel && this.cfg.ttsVoice); }
  get stt() { return !!(this.cfg.baseUrl && this.cfg.sttModel); }
  private get auth(): Record<string, string> { return this.cfg.key ? { authorization: `Bearer ${this.cfg.key}` } : {}; }
  private async guard(on: boolean) {
    if (!on) throw new ModelError('off', 'This speech service isn’t set up.');
    if (!this.budget.canTrack) throw new ModelError('budget', 'Live services are off until spending can be counted here.');
    try {
      if (await this.budget.isSpent()) throw new ModelError('budget', 'This month’s limit for live services has been reached.');
    } catch (e) {
      if (e instanceof ModelError) throw e;
      throw new ModelError('busy', 'Could not verify the monthly spend ledger just now.');
    }
  }

  async speak(text: string): Promise<Uint8Array> {
    if (!this.tts) await this.guard(false);
    const name = clipName(`${this.cfg.ttsModel}/${this.cfg.ttsVoice}`, text), made = await this.clips?.get(name);
    if (made) return made;
    await this.guard(true);
    const ask = (response_format: string) => fetch(`${this.cfg.baseUrl}/audio/speech`, {
      method: 'POST', signal: AbortSignal.timeout(30_000), headers: { 'content-type': 'application/json', ...this.auth },
      body: JSON.stringify({ model: this.cfg.ttsModel, voice: this.cfg.ttsVoice, input: text, response_format, lang: 'ko' }),
    }).catch(() => { throw new ModelError('busy', 'The voice service couldn’t be reached.'); });
    let res = await ask('mp3');
    // Local servers often make WAV only.
    if (res.status === 400) res = await ask('wav');
    if (!res.ok) throw new ModelError('unusable', `The voice service returned an error (${res.status}).`);
    const audio = new Uint8Array(await res.arrayBuffer());
    await this.budget.record({ speechChars: text.length, usd: (text.length * this.cfg.ttsPrice) / 1e6 }).catch(() => {});
    await this.clips?.put(name, audio).catch(() => {});
    return audio;
  }

  async listen(audio: Uint8Array, type: string, seconds: number): Promise<string> {
    await this.guard(this.stt);
    const form = new FormData();
    const ext = type.includes('mp4') ? 'mp4' : type.includes('ogg') ? 'ogg' : type.includes('wav') ? 'wav' : 'webm';
    form.append('file', new Blob([audio as BlobPart], { type }), `speech.${ext}`);
    form.append('model', this.cfg.sttModel);
    form.append('language', 'ko');
    form.append('response_format', 'json');
    const res = await fetch(`${this.cfg.baseUrl}/audio/transcriptions`, { method: 'POST', signal: AbortSignal.timeout(30_000), headers: this.auth, body: form })
      .catch(() => { throw new ModelError('busy', 'The listening service couldn’t be reached.'); });
    if (!res.ok) throw new ModelError('unusable', `The listening service returned an error (${res.status}).`);
    await this.budget.record({ listenSeconds: seconds, usd: (seconds / 60) * this.cfg.sttPrice }).catch(() => {});
    const j = await res.json() as { text?: string };
    return (j.text ?? '').trim();
  }
}
