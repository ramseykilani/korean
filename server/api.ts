/** Every /api route, written against web standards so the same code runs under Node and on Cloudflare. */
import { z } from 'zod';
import type { Learner } from '../src/core/types.ts';
import type { Config } from './config.ts';
import type { Auth, User } from './auth.ts';
import type { Budget } from './budget.ts';
import { Model, ModelError } from './llm.ts';
import { Speech, type Clips } from './speech.ts';
import { parseLearner } from '../src/core/store.ts';
import { COURSE_ID } from '../src/course/en-ko/id.ts';

/** Learners' records, one per person. The copy on this computer has only one person, called ''. */
export interface Records {
  read(who: string): Promise<{ learner: Learner; rev: string } | null>;
  write(who: string, l: Learner): Promise<string>;
}
export interface Parts { cfg: Config; budget: Budget; clips?: Clips; records?: Records; auth?: Auth }

const short = (n: number) => z.string().max(n);
const Inputs = {
  converse: z.object({
    scene: short(600), level: short(300), carry: z.array(short(200)).max(6), spoken: z.boolean(),
    turns: z.array(z.object({ who: z.enum(['them', 'learner']), ko: short(500) })).max(16),
  }),
  check: z.object({ ask: short(300), heard: short(300), models: z.array(short(200)).max(6), answer: short(300), spoken: z.boolean() }),
  phrase: z.object({ idea: short(400), style: short(60), level: short(300) }),
  explain: z.object({
    line: short(300), english: short(300), question: short(300).trim().min(1),
    selected: short(100).optional(), context: short(700).optional(),
    previous: z.object({ question: short(300), answer: short(700) }).optional(),
  }),
};
class Refused extends Error { readonly status: number; constructor(status: number, message: string) { super(message); this.status = status; } }

async function body(req: Request, max: number): Promise<Uint8Array> {
  if (!req.body) return new Uint8Array();
  const parts: Uint8Array[] = [], from = req.body.getReader(); let size = 0;
  for (;;) {
    const { done, value } = await from.read();
    if (done) break;
    size += value.length;
    if (size > max) { void from.cancel().catch(() => {}); throw new Refused(413, 'Too large.'); }
    parts.push(value);
  }
  const all = new Uint8Array(size); let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
}
const text = async (req: Request, max: number) => new TextDecoder().decode(await body(req, max));
export const json = (status: number, data: unknown) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
async function same(a: string, b: string) {
  const [x, y] = await Promise.all([a, b].map(async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))));
  return b.length > 0 && x.reduce((d, v, i) => d | (v ^ y[i]), 0) === 0;
}

export function createApi({ cfg, budget, clips, records, auth }: Parts) {
  const model = new Model(cfg.llm, budget), speech = new Speech(cfg.speech, budget, clips);
  /** Stops other websites, and DNS tricks, from using a server that listens on this computer. */
  const sameSite = (req: Request) => {
    const host = new URL(cfg.home || req.url).host, origin = req.headers.get('origin');
    if (cfg.local && !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return false;
    if (origin) { try { if (new URL(origin).host !== host) return false; } catch { return false; } }
    return req.headers.get('sec-fetch-site') !== 'cross-site';
  };
  /** A hosted address spends only for people on the guest list, or for whoever has the code. */
  const mayUse = async (req: Request, user: User | null) => (auth ? !!user : cfg.accessCode ? same(req.headers.get('x-access-code') ?? '', cfg.accessCode) : cfg.local);

  async function route(req: Request): Promise<Response> {
    const path = new URL(req.url).pathname.replace(/^\/api/, ''), method = req.method;
    // Google sends people back here from its own site. State and PKCE protect this one route instead.
    if (auth && path === '/auth/callback' && method === 'GET') return auth.callback(req);
    if (!sameSite(req)) throw new Refused(403, 'Not from here.');
    if (auth && path === '/auth/google' && method === 'GET') return auth.start(req);
    if (auth && path === '/auth/signout' && method === 'POST') return auth.signOut();

    const user = auth ? await auth.who(req) : null;
    if (path === '/status' && method === 'GET') {
      const open = await mayUse(req, user), any = model.on || speech.tts || speech.stt;
      const canSpend = cfg.llm.provider === 'fixture' || budget.canTrack;
      const month = open && canSpend ? await budget.readMonth().catch(() => null) : null;
      const res = json(200, {
        llm: open && canSpend && model.on ? (cfg.llm.provider === 'fixture' ? 'test fixture' : cfg.llm.model) : null,
        tts: open && canSpend && speech.tts,
        stt: open && canSpend && speech.stt,
        disk: !auth && !!records,
        needsCode: !auth && !!cfg.accessCode && !open && any,
        month: month ? { usd: Math.round(month.usd * 100) / 100, limit: budget.limit } : null,
        signIn: !!auth,
        user: user && { id: user.id, email: user.email },
      });
      const again = user && await auth!.renewed(req);
      if (again) res.headers.append('set-cookie', again);
      return res;
    }

    if (path === '/learner' && records && (method === 'GET' || method === 'PUT')) {
      if (auth && !user) throw new Refused(401, 'Sign in first.');
      // A tab left open by one person must never read or write as the next.
      if (user && req.headers.get('x-user') !== user.id) throw new Refused(409, 'Someone else is signed in now.');
      const who = user?.sub ?? '';
      if (method === 'GET') return json(200, await records.read(who) ?? { learner: null, rev: '' });
      if (!(req.headers.get('content-type') ?? '').startsWith('application/json')) throw new Refused(415, 'JSON only.');
      const r = parseLearner(await text(req, 5_000_000), COURSE_ID);
      if (!r.ok) throw new Refused(400, r.why);
      if (user) {
        // Another device got here first: hand back what it saved, so the browser can combine the two.
        const now = await records.read(who);
        if ((now?.rev ?? '') !== (req.headers.get('x-rev') ?? '')) return json(412, now ?? { learner: null, rev: '' });
      }
      return json(200, { saved: true, rev: await records.write(who, r.learner) });
    }

    if (method !== 'POST') throw new Refused(404, 'Nothing here.');
    if (!(await mayUse(req, user))) throw new Refused(401, auth ? 'Sign in to use live features.' : 'Live features need the access code.');
    const type = req.headers.get('content-type') ?? '';
    if (path === '/listen') {
      if (!type.startsWith('audio/')) throw new Refused(415, 'Audio only.');
      const seconds = Math.min(120, Math.max(0, Number(req.headers.get('x-seconds')) || 0));
      return json(200, { text: await speech.listen(await body(req, 6_000_000), type, seconds) });
    }
    if (!type.startsWith('application/json')) throw new Refused(415, 'JSON only.');
    const raw = JSON.parse(await text(req, 64_000) || '{}');
    if (path === '/speak') {
      const audio = await speech.speak(z.object({ text: z.string().min(1).max(300) }).parse(raw).text);
      const wav = String.fromCharCode(...audio.subarray(0, 4)) === 'RIFF';
      return new Response(audio as BodyInit, { headers: { 'content-type': wav ? 'audio/wav' : 'audio/mpeg', 'cache-control': 'private, max-age=86400' } });
    }
    /** No model is ever told who is asking, even if they type their own address. */
    const unnamed = (s: string) => (user ? s.replace(new RegExp(user.email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '…') : s);
    if (path === '/converse') {
      const x = Inputs.converse.parse(raw);
      const input = `Scene and who you are: ${x.scene}\nThe learner: ${x.level}\n${x.carry.length ? `They would like a natural chance to use: ${x.carry.join(' / ')}\n` : ''}Their latest reply was ${x.spoken ? 'spoken' : 'typed'}.\n\nSo far:\n${x.turns.map((t) => `${t.who === 'them' ? 'You' : 'Learner'}: ${t.ko}`).join('\n') || '(nothing yet: open the conversation, verdict "fine")'}`;
      return json(200, await model.ask('converse', unnamed(input)));
    }
    if (path === '/check') {
      const x = Inputs.check.parse(raw);
      return json(200, await model.ask('check', unnamed(`Situation: ${x.ask}\n${x.heard ? `They had just been told or asked: ${x.heard}\n` : ''}Some answers that work: ${x.models.join(' / ')}\nThe learner ${x.spoken ? 'said' : 'typed'}: ${x.answer}`)));
    }
    if (path === '/phrase') {
      const x = Inputs.phrase.parse(raw);
      return json(200, await model.ask('phrase', unnamed(`What they want to say: ${x.idea}\nStyle: ${x.style || 'polite everyday (해요체)'}\nThe learner: ${x.level}`)));
    }
    if (path === '/explain') {
      const x = Inputs.explain.parse(raw);
      return json(200, await model.ask('explain', unnamed(JSON.stringify(x))));
    }
    throw new Refused(404, 'Nothing here.');
  }

  return async (req: Request): Promise<Response> => {
    try { return await route(req); } catch (e) {
      if (e instanceof Refused) return json(e.status, { error: e.message });
      if (e instanceof ModelError) return json(e.kind === 'budget' ? 402 : e.kind === 'off' ? 501 : 502, { error: e.message, kind: e.kind });
      if (e instanceof z.ZodError || e instanceof SyntaxError) return json(400, { error: 'That request wasn’t understood.' });
      console.error((e as Error).message);
      return json(500, { error: 'Something went wrong here.' });
    }
  };
}
