import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

if (existsSync('.env')) process.loadEnvFile('.env');
const env = process.env;
const num = (v: string | undefined, d: number) => (v !== undefined && v !== '' && Number.isFinite(+v) ? +v : d);
const localUrl = (u?: string) => !!u && /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|host\.docker\.internal)(:|\/|$)/.test(u);

/** USD per million tokens, list prices checked December 2026. Override with LLM_PRICE_IN / LLM_PRICE_OUT. */
const PRICES: Record<string, [number, number]> = { 'claude-sonnet-5-6': [2, 10], 'claude-haiku-5-5': [0.1, 0.5], 'claude-opus-5-6': [4, 20] };

export type Provider = 'anthropic' | 'openai-compatible' | 'fixture' | 'off';

export function readConfig(e: NodeJS.ProcessEnv = env) {
  const provider: Provider = (e.LLM_PROVIDER as Provider) || (e.ANTHROPIC_API_KEY ? 'anthropic' : e.LLM_BASE_URL ? 'openai-compatible' : 'off');
  const model = e.LLM_MODEL || (provider === 'anthropic' ? 'claude-sonnet-5-6' : '');
  const [pin, pout] = localUrl(e.LLM_BASE_URL) || provider === 'fixture' ? [0, 0] : PRICES[model] ?? [5, 25];
  const host = e.HOST || '127.0.0.1';
  const local = ['127.0.0.1', 'localhost', '::1'].includes(host);
  const speechLocal = localUrl(e.SPEECH_BASE_URL);
  return {
    host, port: num(e.PORT, 5180), local,
    accessCode: e.ACCESS_CODE || '',
    /** Only this computer's own browser may use the disk copy. */
    disk: local && e.SAVE_TO_DISK !== '0',
    dataDir: resolve(e.DATA_DIR || 'data'),
    budget: num(e.MONTHLY_BUDGET_USD, 10),
    llm: {
      provider: provider === 'openai-compatible' && !(e.LLM_BASE_URL && model) ? ('off' as Provider) : provider,
      model, key: e.LLM_API_KEY || e.ANTHROPIC_API_KEY || '', baseUrl: (e.LLM_BASE_URL || '').replace(/\/$/, ''),
      effort: e.LLM_EFFORT ?? 'low', priceIn: num(e.LLM_PRICE_IN, pin), priceOut: num(e.LLM_PRICE_OUT, pout),
    },
    speech: {
      baseUrl: (e.SPEECH_BASE_URL || '').replace(/\/$/, ''), key: e.SPEECH_API_KEY || '',
      ttsModel: e.TTS_MODEL || '', ttsVoice: e.TTS_VOICE || '', sttModel: e.STT_MODEL || '',
      ttsPrice: num(e.TTS_PRICE_PER_MILLION_CHARS, speechLocal ? 0 : 15), sttPrice: num(e.STT_PRICE_PER_MINUTE, speechLocal ? 0 : 0.006),
    },
  };
}
export type Config = ReturnType<typeof readConfig>;
