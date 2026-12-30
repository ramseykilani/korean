/** Text to speech and speech to text through any OpenAI-compatible endpoint, hosted or on this computer. Audio of the learner is never written to disk. */
import { mkdirSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Config } from './config.ts';
import type { Budget } from './budget.ts';
import { clipName } from '../src/core/clip.ts';
import { ModelError } from './llm.ts';

export class Speech {
  private cfg: Config['speech'];
  private budget: Budget;
  private cache: string;
  constructor(cfg: Config['speech'], budget: Budget, dataDir: string) { this.cfg = cfg; this.budget = budget; this.cache = join(dataDir, 'speech'); }
  get tts() { return !!(this.cfg.baseUrl && this.cfg.ttsModel && this.cfg.ttsVoice); }
  get stt() { return !!(this.cfg.baseUrl && this.cfg.sttModel); }
  private get auth(): Record<string, string> { return this.cfg.key ? { authorization: `Bearer ${this.cfg.key}` } : {}; }
  private async guard(on: boolean) {
    if (!on) throw new ModelError('off', 'This speech service isn’t set up.');
    if (!this.budget.canTrack) throw new ModelError('budget', 'Configure a persistent budget store (KV_REST_API_URL) or provider spend cap (PROVIDER_SPEND_CAP_SET=1) for hosted live calls.');
    try {
      if (await this.budget.isSpent()) throw new ModelError('budget', 'This month’s limit for live services has been reached.');
    } catch (e) {
      if (e instanceof ModelError) throw e;
      throw new ModelError('busy', 'Could not verify the monthly spend ledger just now.');
    }
  }

  async speak(text: string): Promise<Buffer> {
    if (!this.tts) await this.guard(false);
    const file = join(this.cache, `${clipName(`${this.cfg.ttsModel}/${this.cfg.ttsVoice}`, text)}.audio`);
    try { return await readFile(file); } catch { /* not made yet */ }
    await this.guard(true);
    const ask = (response_format: string) => fetch(`${this.cfg.baseUrl}/audio/speech`, {
      method: 'POST', signal: AbortSignal.timeout(30_000), headers: { 'content-type': 'application/json', ...this.auth },
      body: JSON.stringify({ model: this.cfg.ttsModel, voice: this.cfg.ttsVoice, input: text, response_format, lang: 'ko' }),
    }).catch(() => { throw new ModelError('busy', 'The voice service couldn’t be reached.'); });
    let res = await ask('mp3');
    // Local servers often make WAV only.
    if (res.status === 400) res = await ask('wav');
    if (!res.ok) throw new ModelError('unusable', `The voice service returned an error (${res.status}).`);
    const audio = Buffer.from(await res.arrayBuffer());
    await this.budget.record({ speechChars: text.length, usd: (text.length * this.cfg.ttsPrice) / 1e6 }).catch(() => {});
    try { mkdirSync(this.cache, { recursive: true }); await writeFile(file, audio); } catch { /* ephemeral fs */ }
    return audio;
  }

  async listen(audio: Buffer, type: string, seconds: number): Promise<string> {
    await this.guard(this.stt);
    const form = new FormData();
    const ext = type.includes('mp4') ? 'mp4' : type.includes('ogg') ? 'ogg' : type.includes('wav') ? 'wav' : 'webm';
    form.append('file', new Blob([new Uint8Array(audio)], { type }), `speech.${ext}`);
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
