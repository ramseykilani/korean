import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createHosted, type Env } from '../functions/api/[[route]].ts';
import router from '../router/index.ts';
import { Auth, SESSION } from '../server/auth.ts';
import { fresh, merge } from '../src/core/store.ts';
import { assistantText, defaultOptions } from '../src/course/en-ko/assistant.ts';
import type { Learner } from '../src/core/types.ts';
import { fakeGoogle, hostedEnv, MemoryKV, PEOPLE, type Name } from './standins.ts';

const AT = 'https://korean.test';
let google: Awaited<ReturnType<typeof fakeGoogle>>, vendor: Server, sent: string[] = [], usage = { prompt_tokens: 1_000_000, completion_tokens: 0 };
beforeAll(async () => {
  google = await fakeGoogle();
  vendor = createServer(async (req, res) => {
    const parts: Buffer[] = []; for await (const c of req) parts.push(c as Buffer);
    sent.push(JSON.stringify(req.headers) + Buffer.concat(parts).toString());
    res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ choices: [{ message: { content: '{"verdict":"fine","why":"","better":""}' } }], usage }));
  });
  await new Promise<void>((r) => vendor.listen(0, '127.0.0.1', () => r()));
});
afterAll(() => { google.server.close(); vendor.close(); });
beforeEach(() => { google.twist = {}; google.forge = false; sent = []; });

type Api = ReturnType<typeof createHosted>;
const model = (over: Env = {}): Env => ({ LLM_PROVIDER: 'openai-compatible', LLM_BASE_URL: `http://127.0.0.1:${(vendor.address() as AddressInfo).port}`, LLM_MODEL: 'glm-5.3-flash', LLM_API_KEY: 'vendor-key', LLM_PRICE_IN: '0.6', LLM_PRICE_OUT: '1', MONTHLY_BUDGET_USD: '1', ...over });
const host = (kv = new MemoryKV(), over: Env = {}) => createHosted({ ...hostedEnv(kv), ...over } as Env, google.urls);
const call = (api: Api, path: string, init: RequestInit & { cookie?: string } = {}) => api(new Request(AT + path, { ...init, headers: { ...(init.cookie ? { cookie: init.cookie } : {}), ...(init.body ? { 'content-type': 'application/json' } : {}), ...init.headers as object } }));
const jar = (r: Response) => r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
async function signIn(api: Api, who: Name) {
  const go = await call(api, '/api/auth/google'), page = await fetch(`${go.headers.get('location')}&pick=${who}`, { redirect: 'manual' });
  const back = await call(api, new URL(page.headers.get('location')!).href.slice(AT.length), { cookie: jar(go), headers: { 'sec-fetch-site': 'cross-site' } });
  const cookie = back.headers.getSetCookie().find((c) => c.startsWith(`${SESSION}=`) && !c.includes('Max-Age=0'));
  const id = cookie ? ((await (await call(api, '/api/status', { cookie: cookie.split(';')[0] })).json()) as { user: { id: string } | null }).user?.id ?? '' : '';
  return { to: back.headers.get('location'), cookie: cookie?.split(';')[0] ?? '', full: cookie ?? '', id };
}
const check = JSON.stringify({ ask: 'Order', heard: '', models: ['커피 주세요.'], answer: '커피 줘', spoken: false });
const ask = (api: Api, cookie?: string, body = check) => call(api, '/api/check', { method: 'POST', body, cookie });
const save = (api: Api, u: { cookie: string; id: string }, l: Learner, rev = '') => call(api, '/api/learner', { method: 'PUT', body: JSON.stringify(l), cookie: u.cookie, headers: { 'x-user': u.id, 'x-rev': rev } });
const load = async (api: Api, u: { cookie: string; id: string }) => (await (await call(api, '/api/learner', { cookie: u.cookie, headers: { 'x-user': u.id } })).json()) as { learner: Learner | null; rev: string };

describe('strangers', () => {
  it('get nothing but the public status', async () => {
    const api = host(undefined, model());
    expect(await (await call(api, '/api/status')).json()).toMatchObject({ llm: null, month: null, signIn: true, user: null, disk: false });
    for (const p of ['check', 'converse', 'phrase', 'explain', 'speak', 'listen']) expect((await call(api, `/api/${p}`, { method: 'POST', body: check })).status).toBe(401);
    expect((await call(api, '/api/learner')).status).toBe(401);
    expect((await call(api, '/api/learner', { method: 'PUT', body: '{}' })).status).toBe(401);
    expect(sent).toEqual([]);
  });
  it('can’t get in with an uninvited account, a forged or altered cookie, or an old access code', async () => {
    const api = host(undefined, model({ ACCESS_CODE: 'code' })), eve = await signIn(api, 'eve');
    expect(eve).toMatchObject({ to: `${AT}/#/you/not-invited`, cookie: '' });
    const { cookie } = await signIn(api, 'ana'), [name, value] = [cookie.slice(0, cookie.indexOf('=')), cookie.slice(cookie.indexOf('=') + 1)];
    const swapped = Buffer.from(JSON.stringify({ sub: PEOPLE.ben.sub, email: PEOPLE.ben.email, exp: 9e9 })).toString('base64url');
    const other = await signIn(host(undefined, { SESSION_SECRET: 'another-secret-that-is-also-long-enough' }), 'ana');
    for (const bad of [`${name}=${swapped}.${value.split('.')[1]}`, `${name}=${value}x.y`, `${name}=`, other.cookie]) expect((await ask(api, bad)).status).toBe(401);
    expect((await call(api, '/api/check', { method: 'POST', body: check, headers: { 'x-access-code': 'code' } })).status).toBe(401);
    // The short-lived cookie used on the way to Google isn't a session.
    const trip = jar(await call(api, '/api/auth/google')); expect((await ask(api, `${SESSION}=${trip.slice(trip.indexOf('=') + 1)}`)).status).toBe(401);
  });
  it('fails closed when Google, KV or the session secret isn’t set up', async () => {
    for (const missing of ['KOREAN', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'SESSION_SECRET']) {
      const api = host(new MemoryKV(), model({ [missing]: undefined }));
      expect(await (await call(api, '/api/status')).json()).toMatchObject({ llm: null, signIn: false, user: null });
      expect((await ask(api)).status).toBe(401); expect((await call(api, '/api/learner')).status).toBe(404);
    }
    expect((await signIn(host(undefined, { ALLOWED_EMAILS: undefined }), 'ana')).to).toBe(`${AT}/#/you/not-invited`);
  });
  it('can’t act through another website', async () => {
    const api = host(undefined, model()), { cookie } = await signIn(api, 'ana');
    for (const headers of [{ origin: 'https://evil.example' }, { 'sec-fetch-site': 'cross-site' }] as Record<string, string>[]) expect((await call(api, '/api/check', { method: 'POST', body: check, cookie, headers })).status).toBe(403);
  });
});

describe('signing in with Google', () => {
  it('asks for only what’s needed, and leaves a cookie scripts can’t read', async () => {
    const api = host(), go = await call(api, '/api/auth/google'), q = new URL(go.headers.get('location')!).searchParams;
    expect(Object.fromEntries(q)).toMatchObject({ scope: 'openid email', code_challenge_method: 'S256', response_type: 'code', redirect_uri: `${AT}/api/auth/callback` });
    const { to, full } = await signIn(api, 'ana');
    expect(to).toBe(`${AT}/?in=1`); for (const part of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) expect(full).toContain(part);
  });
  it('refuses a reply that was tampered with, replayed or meant for someone else', async () => {
    const api = host(), refused = `${AT}/#/you/sign-in-trouble`;
    for (const twist of [{ aud: 'other-app' }, { iss: 'https://evil.example' }, { nonce: 'old' }, { exp: 1 }, { email_verified: false }, { sub: 'a:b' }]) { google.twist = twist; expect(await signIn(api, 'ana')).toMatchObject({ to: refused, cookie: '' }); }
    google.twist = {}; google.forge = true; expect((await signIn(api, 'ana')).to).toBe(refused); google.forge = false;
    const go = await call(api, '/api/auth/google'), page = await fetch(`${go.headers.get('location')}&pick=ana`, { redirect: 'manual' }), path = page.headers.get('location')!.slice(AT.length);
    expect((await call(api, path)).headers.get('location')).toBe(refused);
    expect((await call(api, path.replace(/state=[^&]+/, 'state=x'), { cookie: jar(go) })).headers.get('location')).toBe(refused);
  });
  it('the guest list can grow without a deployment, and leaving it ends access at once', async () => {
    const kv = new MemoryKV(), api = host(kv, model());
    expect((await signIn(api, 'eve')).cookie).toBe('');
    kv.data.set('allowed-emails', { value: 'Eve@Example.com\n' }); const eve = await signIn(api, 'eve');
    expect((await ask(api, eve.cookie)).status).toBe(200);
    kv.data.set('allowed-emails', { value: '' }); expect((await ask(api, eve.cookie)).status).toBe(401);
  });
  it('lasts a month, renews with use, and ends on sign-out', async () => {
    let t = Date.now(); const kv = new MemoryKV(), a = new Auth({ clientId: 'client-1', clientSecret: 'shh', secret: hostedEnv().SESSION_SECRET, allowed: async () => new Set([PEOPLE.ana.email]), google: google.urls, now: () => t });
    const { cookie } = await signIn(host(kv), 'ana'), req = (c: string) => new Request(AT, { headers: { cookie: c } });
    expect(await a.renewed(req(cookie))).toBeNull();
    t += 20 * 86_400_000; const again = (await a.renewed(req(cookie)))!.split(';')[0];
    t += 15 * 86_400_000; expect(await a.who(req(cookie))).toBeNull(); expect((await a.who(req(again)))?.sub).toBe(PEOPLE.ana.sub);
    expect((await call(host(kv), '/api/auth/signout', { method: 'POST', cookie })).headers.get('set-cookie')).toMatch(new RegExp(`^${SESSION}=; .*Max-Age=0`));
  });
});

describe('at a path on another site', () => {
  const home = 'https://site.test/korean/', env = { TARGET: AT, PREFIX: '/korean' };
  it('one address, whatever the spelling, and nothing else on the site is touched', async () => {
    const at = async (p: string) => (await router.fetch(new Request(`https://site.test${p}`), env)).headers.get('location');
    for (const p of ['/korean', '/Korean', '/Korean/']) expect(await at(p)).toBe(home);
    expect(await at('/KOREAN?in=1')).toBe(`${home}?in=1`);
    const real = globalThis.fetch, asked: string[] = []; globalThis.fetch = (async (r: Request) => { asked.push(r.url); return new Response('ok'); }) as typeof fetch;
    try { for (const p of ['/koreans', '/', '/korean/api/status?x=1']) await router.fetch(new Request(`https://site.test${p}`), env); } finally { globalThis.fetch = real; }
    expect(asked).toEqual(['https://site.test/koreans', 'https://site.test/', `${AT}/api/status?x=1`]);
  });
  it('sign-in starts and ends at the public address, and only that site may act', async () => {
    const api = host(undefined, model({ APP_URL: home.slice(0, -1) })), via = { 'x-forwarded-host': 'site.test' };
    const go = await call(api, '/api/auth/google', { headers: via }); expect(new URL(go.headers.get('location')!).searchParams.get('redirect_uri')).toBe(`${home}api/auth/callback`);
    expect((await call(api, '/api/auth/google')).headers.get('location')).toBe(`${home}#/you`);
    expect((await call(api, '/api/auth/callback?code=x&state=y')).headers.get('location')).toBe(`${home}#/you/sign-in-trouble`);
    const act = (origin: string) => call(api, '/api/check', { method: 'POST', body: check, headers: { origin } });
    expect((await act('https://site.test')).status).toBe(401); expect((await act(AT)).status).toBe(403);
  });
});

describe('two people', () => {
  it('never see or touch each other’s records', async () => {
    const kv = new MemoryKV(), api = host(kv), ana = await signIn(api, 'ana'), ben = await signIn(api, 'ben');
    const mine = { ...fresh('en-ko', 5), interests: ['food'] };
    const first = await (await save(api, ana, mine)).json() as { rev: string };
    expect((await load(api, ana)).learner).toEqual(mine); expect(await load(api, ben)).toEqual({ learner: null, rev: '' });
    await save(api, ben, { ...fresh('en-ko', 6), interests: ['work'] });
    expect((await load(api, ana)).learner!.interests).toEqual(['food']);
    // A tab left open as Ana, after Ben signs in, carries Ben's cookie and Ana's id.
    const mixed = { cookie: ben.cookie, id: ana.id };
    expect((await save(api, mixed, mine, first.rev)).status).toBe(409); expect((await call(api, '/api/learner', { cookie: ben.cookie, headers: { 'x-user': ana.id } })).status).toBe(409);
    expect([...kv.data.keys()].sort()).toEqual(['learner:en-ko:1001', 'learner:en-ko:1002']);
    expect(JSON.stringify([...kv.data])).not.toContain('@');
  });
  it('one person on two devices: a write from behind is handed the newer copy, never lost', async () => {
    const api = host(), ana = await signIn(api, 'ana'), one = await (await save(api, ana, fresh('en-ko', 5))).json() as { rev: string };
    await save(api, ana, { ...fresh('en-ko', 6), interests: ['food'] }, one.rev);
    const late = await save(api, ana, fresh('en-ko', 7), one.rev);
    expect(late.status).toBe(412); expect(((await late.json()) as { learner: Learner }).learner.interests).toEqual(['food']);
  });
  it('refuses records that are too large or from another course', async () => {
    const api = host(), ana = await signIn(api, 'ana');
    expect((await save(api, ana, { ...fresh('en-ko'), course: 'en-es' })).status).toBe(400);
    expect((await save(api, ana, { ...fresh('en-ko'), interests: ['x'.repeat(5_000_001)] })).status).toBe(413);
  });
});

describe('spending', () => {
  it('is shared by everyone and every running copy, survives restarts, and stops at the limit', async () => {
    const kv = new MemoryKV(), env = model(), a = host(kv, env), b = host(kv, env), ana = await signIn(a, 'ana'), ben = await signIn(b, 'ben');
    expect((await ask(a, ana.cookie)).status).toBe(200); expect((await ask(b, ben.cookie)).status).toBe(200);
    // Each copy only ever writes its own subtotal, so nothing was overwritten.
    expect([...kv.data.keys()].filter((k) => k.startsWith('usage:')).length).toBe(2);
    const c = host(kv, env); expect((await (await call(c, '/api/status', { cookie: ana.cookie })).json())).toMatchObject({ llm: 'glm-5.3-flash', month: { usd: 1.2, limit: 1 } });
    expect((await ask(c, ana.cookie)).status).toBe(402); expect(sent.length).toBe(2);
  });
  it('stops when a total can’t be saved, and carries on once it can', async () => {
    const kv = new MemoryKV(), api = host(kv, model({ MONTHLY_BUDGET_USD: '9' })), ana = await signIn(api, 'ana');
    kv.failing = true; expect((await ask(api, ana.cookie)).status).toBe(200); expect((await ask(api, ana.cookie)).status).toBe(502); expect(sent.length).toBe(1);
    kv.failing = false; expect((await ask(api, ana.cookie)).status).toBe(200);
    expect((await (await call(api, '/api/status', { cookie: ana.cookie })).json())).toMatchObject({ month: { usd: 1.2 } });
  });
  it('with no key, says there’s no model and never calls one', async () => {
    const api = host(undefined, { LLM_PROVIDER: 'openai-compatible', LLM_BASE_URL: 'https://api.isoquant.ai/v1', LLM_MODEL: 'glm-5.3-flash' }), ana = await signIn(api, 'ana');
    expect(await (await call(api, '/api/status', { cookie: ana.cookie })).json()).toMatchObject({ llm: null, user: { email: PEOPLE.ana.email } });
    expect((await ask(api, ana.cookie)).status).toBe(501);
  });
});

describe('who you are stays out of it', () => {
  it('the model never hears an address, an account number or a cookie, even if someone types theirs', async () => {
    const api = host(undefined, model()), ana = await signIn(api, 'ana');
    await ask(api, ana.cookie, JSON.stringify({ ...JSON.parse(check), answer: '제 이메일은 Ana@Example.com 이에요' }));
    expect(sent.length).toBe(1); expect(sent[0]).toContain('이메일은');
    for (const s of ['ana@', PEOPLE.ana.sub, ana.id, SESSION]) expect(sent[0].toLowerCase()).not.toContain(s.toLowerCase());
    expect(sent[0]).toContain('"reasoning_effort":"low"');
  });
  it('the record and the assistant note have nowhere to put it', () => {
    const l = { ...fresh('en-ko'), user: PEOPLE.ana, email: PEOPLE.ana.email } as Learner;
    for (const depth of ['words', 'phrases', 'korean'] as const) expect(assistantText(l, { ...defaultOptions(l), depth, interests: true })).not.toMatch(/@|1001/);
  });
});

describe('two devices that drifted apart', () => {
  const e = (at: number) => ({ hold: 3, at, solo: 1, helped: 0, missed: 0, last: 'solo' as const, cues: [] }), phrase = (id: string, at: number) => ({ id, ko: id, en: id, at, source: 'own' as const });
  const base = (updated: number, over: Partial<Learner>): Learner => ({ ...fresh('en-ko', 1), updated, ...over });
  it('keep what each learned, in either order', () => {
    const a = base(10, { evidence: { x: { hear: e(9) }, y: { say: e(2) } }, scenes: { s: { at: 5, log: [], touched: 9, finished: 4 } }, phrases: [phrase('p', 3)] });
    const b = base(20, { evidence: { x: { type: e(8) }, y: { say: e(7) } }, scenes: { s: { at: 1, log: [], touched: 12 }, t: { at: 2, log: [], touched: 3 } }, phrases: [phrase('q', 4)] });
    for (const m of [merge(a, b), merge(b, a)]) {
      expect(m.evidence).toEqual({ x: { hear: e(9), type: e(8) }, y: { say: e(7) } });
      expect(m.scenes).toEqual({ s: { at: 1, log: [], touched: 12, finished: 4 }, t: { at: 2, log: [], touched: 3 } });
      expect(m.phrases.map((p) => p.id)).toEqual(['q', 'p']);
      expect(merge(m, a)).toEqual(m);
    }
  });
  it('can’t bring back what was erased, taken out, or replaced by a backup', () => {
    const old = base(30, { evidence: { x: { hear: e(9) }, new: { hear: e(60) } }, phrases: [phrase('p', 3)], interests: ['old'] });
    const erased = base(50, { epoch: 50 }), m = merge(old, erased);
    expect(Object.keys(m.evidence)).toEqual(['new']); expect(m.phrases).toEqual([]); expect(m.interests).toEqual([]);
    const restored = base(55, { epoch: 55, evidence: { z: { hear: e(1) } } }); expect(Object.keys(merge(restored, erased).evidence)).toEqual(['z']);
    expect(merge(base(40, { phrases: [phrase('p', 3)] }), base(41, { gone: { p: 41 } })).phrases).toEqual([]);
  });
  it('an untouched browser never blanks a real record', () => { expect(merge(base(10, { interests: ['food'], current: 's' }), base(99, {}))).toMatchObject({ interests: ['food'], current: 's' }); });
});
