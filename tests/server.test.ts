import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, request, type Server } from 'node:http';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { readConfig } from '../server/config.ts';
import { createApp } from '../server/app.ts';
import { fresh } from '../src/core/store.ts';

const up = async (s: Server) => { await new Promise<void>((r) => s.listen(0, '127.0.0.1', () => r())); return `http://127.0.0.1:${(s.address() as AddressInfo).port}`; };
const open: Server[] = [];
const start = async (env: Record<string, string>) => { const dir = mkdtempSync(join(tmpdir(), 'korean-')); const s = createApp(readConfig({ DATA_DIR: dir, ...env } as NodeJS.ProcessEnv)); open.push(s); return { url: await up(s), dir }; };
const post = (url: string, body: unknown, headers: Record<string, string> = {}) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
const check = { ask: 'Order', heard: '', models: ['커피 주세요.'], answer: '커피 줘', spoken: false };

/** Stands in for any OpenAI-compatible provider, and remembers what it was sent. */
let vendor = '', seen: { path: string; body: string; auth?: string }[] = [], reply: unknown = {}, usage = { prompt_tokens: 1_000_000, completion_tokens: 0 };
beforeAll(async () => {
  const s = createServer(async (req, res) => {
    const parts: Buffer[] = []; for await (const c of req) parts.push(c as Buffer);
    seen.push({ path: req.url!, body: Buffer.concat(parts).toString('utf8'), auth: req.headers.authorization });
    if (req.url!.endsWith('/audio/speech')) { res.writeHead(200, { 'content-type': 'audio/mpeg' }); return res.end('ID3fake'); }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(req.url!.endsWith('/transcriptions') ? { text: ' 커피 주세요 ' } : { choices: [{ message: { content: typeof reply === 'string' ? reply : JSON.stringify(reply) } }], usage }));
  });
  open.push(s); vendor = await up(s);
});
afterAll(() => open.forEach((s) => s.close()));

describe('without keys', () => {
  it('starts, says so, and refuses live calls politely', async () => {
    const { url } = await start({});
    expect(await (await fetch(`${url}/api/status`)).json()).toMatchObject({ llm: null, tts: false, stt: false, disk: true });
    const r = await post(`${url}/api/check`, check);
    expect(r.status).toBe(501);
  });
});

describe('the copy on this computer', () => {
  it('saves and returns the record, and rejects another course’s', async () => {
    const { url, dir } = await start({}), l = fresh('en-ko', 5);
    expect((await (await fetch(`${url}/api/learner`)).json()).learner).toBeNull();
    const put = (b: unknown) => fetch(`${url}/api/learner`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
    expect((await put(l)).status).toBe(200);
    expect((await (await fetch(`${url}/api/learner`)).json()).learner).toEqual(l);
    expect((await put({ ...l, course: 'en-es' })).status).toBe(400);
    expect(JSON.parse(readFileSync(join(dir, 'learner.json'), 'utf8')).course).toBe('en-ko');
    writeFileSync(join(dir, 'learner.json'), '{"schema":1,"course":"en-es"}');
    expect((await (await fetch(`${url}/api/learner`)).json()).learner).toBeNull();
  });
  it('is never offered on a public address', async () => {
    const { url } = await start({ HOST: '0.0.0.0' });
    expect((await fetch(`${url}/api/learner`)).status).toBe(404);
  });
});

describe('keeping others out', () => {
  it('refuses other websites and rebinding tricks', async () => {
    const { url } = await start({ LLM_PROVIDER: 'fixture' });
    expect((await post(`${url}/api/check`, check, { origin: 'https://evil.example' })).status).toBe(403);
    const port = new URL(url).port;
    const status = await new Promise<number>((done) => { request({ port, host: '127.0.0.1', path: '/api/learner', headers: { host: 'evil.example' } }, (r) => done(r.statusCode!)).end(); });
    expect(status).toBe(403);
  });
  it('a public address needs a code before it spends anything', async () => {
    const bare = await start({ HOST: '0.0.0.0', LLM_PROVIDER: 'fixture' });
    expect((await post(`${bare.url}/api/check`, check)).status).toBe(401);
    const { url } = await start({ HOST: '0.0.0.0', LLM_PROVIDER: 'fixture', ACCESS_CODE: 'open sesame' });
    expect((await (await fetch(`${url}/api/status`)).json())).toMatchObject({ llm: null, needsCode: true });
    expect((await post(`${url}/api/check`, check)).status).toBe(401);
    expect((await post(`${url}/api/check`, check, { 'x-access-code': 'wrong' })).status).toBe(401);
    expect((await post(`${url}/api/check`, check, { 'x-access-code': 'open sesame' })).status).toBe(200);
  });
  it('does not serve files outside the build', async () => {
    const { url } = await start({});
    for (const p of ['/..%2f..%2fpackage.json', '/%2e%2e/package.json', '/.env']) expect([404, 400]).toContain((await fetch(url + p)).status);
  });
  it('turns away malformed requests', async () => {
    const { url } = await start({ LLM_PROVIDER: 'fixture' });
    expect((await post(`${url}/api/check`, { answer: 3 })).status).toBe(400);
    expect((await fetch(`${url}/api/check`, { method: 'POST', body: 'x', headers: { 'content-type': 'text/plain' } })).status).toBe(415);
  });
});

describe('one swappable model', () => {
  const env = () => ({ LLM_BASE_URL: vendor, LLM_MODEL: 'any-model', LLM_API_KEY: 'secret-key', LLM_PRICE_IN: '1', LLM_PRICE_OUT: '2' });
  it('sends only a small prompt, and never lets the key out', async () => {
    const { url } = await start(env()); seen = []; reply = { verdict: 'register', why: 'Too casual.', better: '커피 주세요.' };
    const r = await post(`${url}/api/check`, check), text = await r.text();
    expect(JSON.parse(text)).toEqual(reply);
    expect(seen[0].auth).toBe('Bearer secret-key');
    expect(seen[0].body.length).toBeLessThan(6000);
    expect(text + (await (await fetch(`${url}/api/status`)).text())).not.toContain('secret-key');
  });
  it('treats a badly shaped reply as no reply', async () => {
    const { url } = await start(env());
    reply = { verdict: 'terrible' }; expect((await post(`${url}/api/check`, check)).status).toBe(502);
    reply = 'not json'; expect((await post(`${url}/api/check`, check)).status).toBe(502);
  });
  it('counts the cost and stops at the monthly limit', async () => {
    const { url, dir } = await start({ ...env(), MONTHLY_BUDGET_USD: '1.5' }); reply = { verdict: 'fine', why: '', better: '' };
    expect((await post(`${url}/api/check`, check)).status).toBe(200);
    expect((await (await fetch(`${url}/api/status`)).json()).month).toEqual({ usd: 1, limit: 1.5 });
    expect((await post(`${url}/api/check`, check)).status).toBe(200);
    expect((await post(`${url}/api/check`, check)).status).toBe(402);
    expect(readFileSync(join(dir, 'usage.json'), 'utf8')).not.toContain('커피');
  });
});

describe('the Claude adapter, against a stand-in for the Messages API', () => {
  it('asks for structured output and reads the reply; a refusal or cut-off becomes “no reply”', async () => {
    let stop = 'end_turn'; const got: any[] = [];
    const s = createServer(async (req, res) => {
      const parts: Buffer[] = []; for await (const c of req) parts.push(c as Buffer);
      got.push({ url: req.url, key: req.headers.authorization, body: JSON.parse(Buffer.concat(parts).toString('utf8')) });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'x', stop_reason: stop, stop_sequence: null, usage: { input_tokens: 500_000, output_tokens: 100_000 }, content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text: '{"verdict":"fine","why":"","better":""}' }] }));
    });
    open.push(s); const base = await up(s), old = { ...process.env };
    Object.assign(process.env, { ANTHROPIC_BASE_URL: base, ANTHROPIC_API_KEY: 'test-key' }); delete process.env.ANTHROPIC_AUTH_TOKEN;
    try {
      const { url } = await start({ ANTHROPIC_API_KEY: 'test-key' });
      const r = await post(`${url}/api/check`, check);
      expect(await r.json()).toEqual({ verdict: 'fine', why: '', better: '' });
      expect(got[0]).toMatchObject({ key: 'Bearer test-key', body: { model: 'claude-sonnet-5-6', output_config: { effort: 'low', format: { type: 'json_schema' } } } });
      expect(got[0].body.output_config.format.schema.properties.verdict).toBeTruthy();
      for (const k of ['temperature', 'thinking', 'tool_choice']) expect(got[0].body).not.toHaveProperty(k);
      expect((await (await fetch(`${url}/api/status`)).json()).month.usd).toBe(2);
      stop = 'refusal'; expect((await post(`${url}/api/check`, check)).status).toBe(502);
    } finally { process.env = old; }
  });
});

describe('speech', () => {
  it('makes each new sentence once, and never keeps the learner’s voice', async () => {
    const { url, dir } = await start({ SPEECH_BASE_URL: vendor, TTS_MODEL: 't', TTS_VOICE: 'v', STT_MODEL: 's' }); seen = [];
    for (let i = 0; i < 2; i++) expect((await post(`${url}/api/speak`, { text: '저는 철학을 좋아해요.' })).headers.get('content-type')).toBe('audio/mpeg');
    expect(seen.filter((x) => x.path.endsWith('/audio/speech')).length).toBe(1);
    const r = await fetch(`${url}/api/listen`, { method: 'POST', headers: { 'content-type': 'audio/webm', 'x-seconds': '3' }, body: 'my voice' });
    expect(await r.json()).toEqual({ text: '커피 주세요' });
    expect(existsSync(join(dir, 'recordings'))).toBe(false);
  });
});

describe('hosted serverless safety (Vercel)', () => {
  it('never trusts localhost defaults on VERCEL=1, disables disk, requires ACCESS_CODE, and refuses ephemeral hosted spend', async () => {
    const { url } = await start({ VERCEL: '1', LLM_BASE_URL: vendor, LLM_MODEL: 'm', LLM_API_KEY: 'k', ACCESS_CODE: 'secret' });
    expect((await fetch(`${url}/api/learner`)).status).toBe(404);
    expect((await post(`${url}/api/check`, check)).status).toBe(401);
    expect((await (await fetch(`${url}/api/status`, { headers: { 'x-access-code': 'secret' } })).json())).toMatchObject({ llm: null, disk: false });
    expect((await post(`${url}/api/check`, check, { 'x-access-code': 'secret' })).status).toBe(402);
  });

  it('enforces a shared remote budget store across separate instances (cold starts)', async () => {
    const kvData: Record<string, Record<string, number>> = {};
    const kv = createServer(async (req, res) => {
      const parts: Buffer[] = []; for await (const c of req) parts.push(c as Buffer);
      const [cmd, key, field, delta] = JSON.parse(Buffer.concat(parts).toString('utf8'));
      res.writeHead(200, { 'content-type': 'application/json' });
      if (cmd === 'HGETALL') {
        const flat = Object.entries(kvData[key] ?? {}).flatMap(([k, v]) => [k, String(v)]);
        return res.end(JSON.stringify({ result: flat }));
      }
      if (cmd === 'HINCRBYFLOAT') {
        kvData[key] ??= {};
        kvData[key][field] = (kvData[key][field] ?? 0) + Number(delta);
        return res.end(JSON.stringify({ result: String(kvData[key][field]) }));
      }
      res.end(JSON.stringify({ result: null }));
    });
    open.push(kv); const kvUrl = await up(kv);
    const sharedEnv = {
      VERCEL: '1', ACCESS_CODE: 'secret', LLM_BASE_URL: vendor, LLM_MODEL: 'm', LLM_API_KEY: 'k',
      LLM_PRICE_IN: '1', LLM_PRICE_OUT: '2', MONTHLY_BUDGET_USD: '1.5',
      KV_REST_API_URL: kvUrl, KV_REST_API_TOKEN: 'kv-tok',
    };
    reply = { verdict: 'fine', why: '', better: '' };
    const a = await start(sharedEnv), b = await start(sharedEnv);
    expect((await post(`${a.url}/api/check`, check, { 'x-access-code': 'secret' })).status).toBe(200);
    expect((await (await fetch(`${b.url}/api/status`, { headers: { 'x-access-code': 'secret' } })).json()).month).toEqual({ usd: 1, limit: 1.5 });
    expect((await post(`${b.url}/api/check`, check, { 'x-access-code': 'secret' })).status).toBe(200);
    expect((await post(`${a.url}/api/check`, check, { 'x-access-code': 'secret' })).status).toBe(402);
  });
});
