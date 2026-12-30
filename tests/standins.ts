/** Stand-ins for Google's sign-in and Cloudflare KV, so the hosted app can be tested whole. */
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { KV } from '../server/kv.ts';

export class MemoryKV implements KV {
  data = new Map<string, { value: string; metadata?: unknown }>();
  failing = false;
  async get(k: string) { return this.data.get(k)?.value ?? null; }
  async put(k: string, value: string, o: { metadata?: unknown } = {}) { if (this.failing) throw new Error('KV is down'); this.data.set(k, { value, metadata: structuredClone(o.metadata) }); }
  async list({ prefix }: { prefix: string }) { return { keys: [...this.data].filter(([k]) => k.startsWith(prefix)).map(([name, v]) => ({ name, metadata: v.metadata })), list_complete: true }; }
}

export const PEOPLE = { ana: { sub: '1001', email: 'ana@example.com' }, ben: { sub: '1002', email: 'ben@example.com' }, eve: { sub: '1003', email: 'eve@example.com' }, dan: { sub: '1004', email: 'dan@example.com' } };
export type Name = keyof typeof PEOPLE;
const b64 = (x: object | Buffer) => Buffer.from(x instanceof Buffer ? x : JSON.stringify(x)).toString('base64url');

/** Its sign-in page is a list of accounts. `twist` lets a test tamper with what Google would say. */
export async function fakeGoogle(clientId = 'client-1') {
  const pair = () => crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const real = await pair(), forged = await pair(), codes = new Map<string, { who: Name; nonce: string; challenge: string; back: string }>();
  const g = { twist: {} as Record<string, unknown>, forge: false, url: '', server: undefined as unknown as Server, urls: { authorize: '', token: '', keys: '' } };
  g.server = createServer(async (req, res) => {
    const u = new URL(req.url!, g.url), q = u.searchParams;
    if (u.pathname === '/authorize') {
      const pick = q.get('pick') as Name | null;
      if (!pick) { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(`<link rel="icon" href="data:,">${Object.keys(PEOPLE).map((p) => `<a href="${u.href.replace(/&/g, '&amp;')}&amp;pick=${p}">${p}</a>`).join(' ')}`); }
      const code = crypto.randomUUID(); codes.set(code, { who: pick, nonce: q.get('nonce')!, challenge: q.get('code_challenge')!, back: q.get('redirect_uri')! });
      res.writeHead(302, { location: `${q.get('redirect_uri')}?${new URLSearchParams({ code, state: q.get('state')! })}` }); return res.end();
    }
    if (u.pathname === '/token') {
      const parts: Buffer[] = []; for await (const c of req) parts.push(c as Buffer);
      const f = new URLSearchParams(Buffer.concat(parts).toString()), c = codes.get(f.get('code')!); codes.delete(f.get('code')!);
      const proof = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(f.get('code_verifier') ?? ''))).toString('base64url');
      if (!c || proof !== c.challenge || f.get('client_secret') !== 'shh' || f.get('redirect_uri') !== c.back) { res.writeHead(400); return res.end('{}'); }
      const body = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64({ iss: 'https://accounts.google.com', aud: clientId, exp: Date.now() / 1000 + 600, nonce: c.nonce, email_verified: true, ...PEOPLE[c.who], ...g.twist })}`;
      const sig = Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', (g.forge ? forged : real).privateKey, new TextEncoder().encode(body)));
      res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ id_token: `${body}.${b64(sig)}` }));
    }
    res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ keys: [{ ...await crypto.subtle.exportKey('jwk', real.publicKey), kid: 'k1' }] }));
  });
  await new Promise<void>((r) => g.server.listen(0, '127.0.0.1', () => r()));
  g.url = `http://127.0.0.1:${(g.server.address() as AddressInfo).port}`;
  g.urls = { authorize: `${g.url}/authorize`, token: `${g.url}/token`, keys: `${g.url}/keys` };
  return g;
}
export const hostedEnv = (KOREAN?: KV) => ({ KOREAN, GOOGLE_CLIENT_ID: 'client-1', GOOGLE_CLIENT_SECRET: 'shh', SESSION_SECRET: 'a-test-secret-that-is-long-enough-to-use', ALLOWED_EMAILS: 'Ana@example.com, ben@example.com dan@example.com' });
