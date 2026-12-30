/**
 * Sign in with Google: authorization code flow with PKCE, state and nonce, then a signed HttpOnly cookie.
 * The guest list is read on every request, so taking someone off it ends their access at once.
 */
export interface User { sub: string; email: string; /** Stable and meaningless outside this app. Tells browsers' local copies apart. */ id: string }
export interface AuthOptions {
  clientId: string; clientSecret: string; secret: string;
  allowed: () => Promise<Set<string>>;
  /** The public address, when it isn't the one requests arrive at. */
  home?: string;
  google?: { authorize: string; token: string; keys: string };
  now?: () => number;
}
const GOOGLE = { authorize: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token', keys: 'https://www.googleapis.com/oauth2/v3/certs' };
export const SESSION = '__Host-korean', TRIP = '__Host-korean-signin';
const DAYS = 86_400, LASTS = 30 * DAYS;

const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const random = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const sha = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const cookie = (name: string, value: string, age: number) => `${name}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
const cookies = (req: Request, name: string) => (req.headers.get('cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);
export const localId = async (sub: string) => b64(await sha(`korean:${sub}`)).slice(0, 16);

export class Auth {
  private o: AuthOptions;
  private google: NonNullable<AuthOptions['google']>;
  constructor(o: AuthOptions) {
    if (o.secret.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters.');
    this.o = o; this.google = o.google ?? GOOGLE;
  }
  private now = () => Math.floor((this.o.now?.() ?? Date.now()) / 1000);
  private key = () => crypto.subtle.importKey('raw', enc.encode(this.o.secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
  /** `kind` is part of what's signed, so one sort of cookie can't stand in for the other. */
  private async seal(kind: string, data: object) {
    const body = b64(enc.encode(JSON.stringify(data)));
    return `${body}.${b64(new Uint8Array(await crypto.subtle.sign('HMAC', await this.key(), enc.encode(`${kind}.${body}`))))}`;
  }
  private async unseal<T extends { exp: number }>(kind: string, s: string | undefined): Promise<T | null> {
    const [body, mark, more] = (s ?? '').split('.');
    if (!body || !mark || more !== undefined) return null;
    try {
      if (!(await crypto.subtle.verify('HMAC', await this.key(), unb64(mark), enc.encode(`${kind}.${body}`)))) return null;
      const x = JSON.parse(dec.decode(unb64(body))) as T;
      return x.exp > this.now() ? x : null;
    } catch { return null; }
  }

  private async session(req: Request) { return this.unseal<{ sub: string; email: string; exp: number }>('session', cookies(req, SESSION)); }
  private seat = async (sub: string, email: string) => cookie(SESSION, await this.seal('session', { sub, email, exp: this.now() + LASTS }), LASTS);
  async who(req: Request): Promise<User | null> {
    const s = await this.session(req);
    if (!s || !(await this.o.allowed()).has(s.email)) return null;
    return { sub: s.sub, email: s.email, id: await localId(s.sub) };
  }
  /** Someone who keeps coming back never has to sign in again. */
  async renewed(req: Request): Promise<string | null> {
    const s = await this.session(req);
    return s && s.exp - this.now() < LASTS - DAYS ? this.seat(s.sub, s.email) : null;
  }

  private home = (req: Request) => this.o.home || `${new URL(req.url).origin}/`;
  async start(req: Request): Promise<Response> {
    const { home } = this;
    // The cookie has to be set at the address Google returns to, so anyone arriving at another one starts again there.
    if (this.o.home && req.headers.get('x-forwarded-host') !== new URL(this.o.home).host) return go(`${this.o.home}#/you`, []);
    const trip = { state: random(), nonce: random(), verifier: random(), exp: this.now() + 600 };
    const to = new URL(this.google.authorize);
    to.search = new URLSearchParams({
      client_id: this.o.clientId, redirect_uri: `${home(req)}api/auth/callback`, response_type: 'code', scope: 'openid email',
      state: trip.state, nonce: trip.nonce, code_challenge: b64(await sha(trip.verifier)), code_challenge_method: 'S256', prompt: 'select_account',
    }).toString();
    return go(to.href, [cookie(TRIP, await this.seal('signin', trip), 600)]);
  }

  async callback(req: Request): Promise<Response> {
    const { home } = this, q = new URL(req.url).searchParams, done = cookie(TRIP, '', 0);
    const trip = await this.unseal<{ state: string; nonce: string; verifier: string; exp: number }>('signin', cookies(req, TRIP));
    if (q.get('error')) return go(`${home(req)}#/you`, [done]);
    if (!trip || !q.get('code') || q.get('state') !== trip.state) return go(`${home(req)}#/you/sign-in-trouble`, [done]);
    try {
      const r = await fetch(this.google.token, {
        method: 'POST', signal: AbortSignal.timeout(10_000), headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ code: q.get('code')!, client_id: this.o.clientId, client_secret: this.o.clientSecret, redirect_uri: `${home(req)}api/auth/callback`, grant_type: 'authorization_code', code_verifier: trip.verifier }).toString(),
      });
      if (!r.ok) throw new Error(`Google refused the code (${r.status}).`);
      const who = await this.verify((await r.json() as { id_token: string }).id_token, trip.nonce);
      if (!(await this.o.allowed()).has(who.email)) return go(`${home(req)}#/you/not-invited`, [done, cookie(SESSION, '', 0)]);
      return go(`${home(req)}?in=1`, [done, await this.seat(who.sub, who.email)]);
    } catch (e) {
      console.error('Sign-in failed:', (e as Error).message);
      return go(`${home(req)}#/you/sign-in-trouble`, [done]);
    }
  }
  signOut = () => new Response(null, { status: 204, headers: { 'set-cookie': cookie(SESSION, '', 0), 'cache-control': 'no-store' } });

  /** Checks Google's signature and every claim that matters. */
  private async verify(jwt: string, nonce: string): Promise<{ sub: string; email: string }> {
    const [h, p, s] = jwt.split('.');
    const head = JSON.parse(dec.decode(unb64(h))) as { alg: string; kid: string }, c = JSON.parse(dec.decode(unb64(p)));
    if (head.alg !== 'RS256') throw new Error('unexpected algorithm');
    const { keys } = await (await fetch(this.google.keys, { signal: AbortSignal.timeout(10_000) })).json() as { keys: (JsonWebKey & { kid: string })[] };
    const jwk = keys.find((k) => k.kid === head.kid);
    if (!jwk) throw new Error('unknown signing key');
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64(s), enc.encode(`${h}.${p}`)))) throw new Error('bad signature');
    if (!['https://accounts.google.com', 'accounts.google.com'].includes(c.iss) || c.aud !== this.o.clientId) throw new Error('meant for someone else');
    if (!(c.exp > this.now()) || c.nonce !== nonce) throw new Error('expired or replayed');
    if (c.email_verified !== true || typeof c.email !== 'string' || typeof c.sub !== 'string' || !/^\w{1,255}$/.test(c.sub)) throw new Error('no verified email');
    return { sub: c.sub, email: c.email.toLowerCase() };
  }
}
const go = (to: string, set: string[]) => { const h = new Headers({ location: to, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' }); for (const c of set) h.append('set-cookie', c); return new Response(null, { status: 302, headers: h }); };
