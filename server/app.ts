/** A small HTTP server: static files, a few narrow endpoints, and the optional on-disk copy of the learner's record. */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { Config } from './config.ts';
import { Budget } from './budget.ts';
import { Model, ModelError } from './llm.ts';
import { Speech } from './speech.ts';
import { parseLearner } from '../src/core/store.ts';
import { COURSE_ID } from '../src/course/en-ko/id.ts';

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
const short = (n: number) => z.string().max(n);
const Inputs = {
  converse: z.object({
    scene: short(600), level: short(300), carry: z.array(short(200)).max(6), spoken: z.boolean(),
    turns: z.array(z.object({ who: z.enum(['them', 'learner']), ko: short(500) })).max(16),
  }),
  check: z.object({ ask: short(300), heard: short(300), models: z.array(short(200)).max(6), answer: short(300), spoken: z.boolean() }),
  phrase: z.object({ idea: short(400), style: short(60), level: short(300) }),
  explain: z.object({ line: short(300), english: short(300), question: short(300) }),
};
class Refused extends Error { readonly status: number; constructor(status: number, message: string) { super(message); this.status = status; } }

async function body(req: IncomingMessage, max: number): Promise<Buffer> {
  const parts: Buffer[] = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > max) throw new Refused(413, 'Too large.'); parts.push(c as Buffer); }
  return Buffer.concat(parts);
}
const json = (res: ServerResponse, status: number, data: unknown) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); };

export function createHandler(cfg: Config, dist = resolve('dist')) {
  const budget = new Budget(cfg.dataDir, cfg.budget, { hosted: cfg.hosted, store: cfg.budgetStore, providerSpendCapSet: cfg.providerSpendCapSet });
  const model = new Model(cfg.llm, budget), speech = new Speech(cfg.speech, budget, cfg.dataDir);
  const learnerFile = join(cfg.dataDir, 'learner.json');
  // A public or hosted address with a paid key behind it must have a code, or live features stay off.
  const liveAllowed = cfg.local || !!cfg.accessCode;
  const codeOk = (req: IncomingMessage) => {
    if (cfg.local && !cfg.accessCode) return true;
    const got = Buffer.from(String(req.headers['x-access-code'] ?? '')), want = Buffer.from(cfg.accessCode);
    return want.length > 0 && got.length === want.length && timingSafeEqual(got, want);
  };
  /** Stops other websites, and DNS tricks, from using a server that listens on this computer. */
  const sameSite = (req: IncomingMessage) => {
    const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '').split(',')[0].trim();
    if (cfg.local && !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return false;
    const origin = req.headers.origin;
    if (origin) { try { if (new URL(origin).host !== host) return false; } catch { return false; } }
    return req.headers['sec-fetch-site'] !== 'cross-site';
  };

  async function api(req: IncomingMessage, res: ServerResponse, path: string) {
    if (!sameSite(req)) throw new Refused(403, 'Not from here.');
    if (path === '/api/status' && req.method === 'GET') {
      const open = liveAllowed && codeOk(req);
      const canSpend = cfg.llm.provider === 'fixture' || budget.canTrack;
      const month = open && canSpend ? await budget.readMonth().catch(() => budget.month) : null;
      return json(res, 200, {
        llm: open && canSpend && model.on ? (cfg.llm.provider === 'fixture' ? 'test fixture' : cfg.llm.model) : null,
        tts: open && canSpend && speech.tts,
        stt: open && canSpend && speech.stt,
        disk: cfg.disk,
        needsCode: liveAllowed && !open && (model.on || speech.tts || speech.stt),
        month: month ? { usd: Math.round(month.usd * 100) / 100, limit: budget.limit } : null,
      });
    }
    if (path === '/api/learner' && cfg.disk) {
      if (req.method === 'GET') {
        if (!existsSync(learnerFile)) return json(res, 200, { learner: null });
        const r = parseLearner(readFileSync(learnerFile, 'utf8'), COURSE_ID);
        return json(res, 200, { learner: r.ok ? r.learner : null });
      }
      if (req.method === 'PUT') {
        if (!String(req.headers['content-type']).startsWith('application/json')) throw new Refused(415, 'JSON only.');
        const r = parseLearner((await body(req, 5_000_000)).toString('utf8'), COURSE_ID);
        if (!r.ok) throw new Refused(400, r.why);
        mkdirSync(cfg.dataDir, { recursive: true });
        writeFileSync(learnerFile + '.tmp', JSON.stringify(r.learner, null, 1));
        renameSync(learnerFile + '.tmp', learnerFile);
        return json(res, 200, { saved: true });
      }
    }
    if (req.method !== 'POST') throw new Refused(404, 'Nothing here.');
    if (!liveAllowed || !codeOk(req)) throw new Refused(401, 'Live features need the access code.');
    const type = String(req.headers['content-type'] ?? '');
    if (path === '/api/listen') {
      if (!type.startsWith('audio/')) throw new Refused(415, 'Audio only.');
      const seconds = Math.min(120, Math.max(0, Number(req.headers['x-seconds']) || 0));
      return json(res, 200, { text: await speech.listen(await body(req, 6_000_000), type, seconds) });
    }
    if (!type.startsWith('application/json')) throw new Refused(415, 'JSON only.');
    const raw = JSON.parse((await body(req, 64_000)).toString('utf8') || '{}');
    if (path === '/api/speak') {
      const { text } = z.object({ text: z.string().min(1).max(300) }).parse(raw);
      const audio = await speech.speak(text);
      res.writeHead(200, { 'content-type': audio.subarray(0, 4).toString('latin1') === 'RIFF' ? 'audio/wav' : 'audio/mpeg', 'cache-control': 'private, max-age=86400' });
      return void res.end(audio);
    }
    if (path === '/api/converse') {
      const x = Inputs.converse.parse(raw);
      const input = `Scene and who you are: ${x.scene}\nThe learner: ${x.level}\n${x.carry.length ? `They would like a natural chance to use: ${x.carry.join(' / ')}\n` : ''}Their latest reply was ${x.spoken ? 'spoken' : 'typed'}.\n\nSo far:\n${x.turns.map((t) => `${t.who === 'them' ? 'You' : 'Learner'}: ${t.ko}`).join('\n') || '(nothing yet: open the conversation, verdict "fine")'}`;
      return json(res, 200, await model.ask('converse', input));
    }
    if (path === '/api/check') {
      const x = Inputs.check.parse(raw);
      return json(res, 200, await model.ask('check', `Situation: ${x.ask}\n${x.heard ? `They had just been told or asked: ${x.heard}\n` : ''}Some answers that work: ${x.models.join(' / ')}\nThe learner ${x.spoken ? 'said' : 'typed'}: ${x.answer}`));
    }
    if (path === '/api/phrase') {
      const x = Inputs.phrase.parse(raw);
      return json(res, 200, await model.ask('phrase', `What they want to say: ${x.idea}\nStyle: ${x.style || 'polite everyday (해요체)'}\nThe learner: ${x.level}`));
    }
    if (path === '/api/explain') {
      const x = Inputs.explain.parse(raw);
      return json(res, 200, await model.ask('explain', `Line: ${x.line}\nMeaning: ${x.english}\nQuestion: ${x.question}`));
    }
    throw new Refused(404, 'Nothing here.');
  }

  function file(req: IncomingMessage, res: ServerResponse, path: string) {
    let f = join(dist, normalize(decodeURIComponent(path)));
    if (f !== dist && !f.startsWith(dist + sep)) throw new Refused(404, 'Nothing here.');
    if (!existsSync(f) || statSync(f).isDirectory()) { if (extname(path) || path.includes('/.')) throw new Refused(404, 'Nothing here.'); f = join(dist, 'index.html'); }
    if (!existsSync(f)) throw new Refused(503, 'The app hasn’t been built yet. Run: npm run build');
    const size = statSync(f).size, type = TYPES[extname(f)] ?? 'application/octet-stream';
    const head: Record<string, string | number> = {
      'content-type': type, 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
      'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : path.startsWith('/audio/') ? 'public, max-age=604800' : 'no-cache',
    };
    if (type.startsWith('text/html')) head['content-security-policy'] = "default-src 'self'; font-src 'self' data:; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
    if (range && (range[1] || range[2])) {
      const start = range[1] ? +range[1] : Math.max(0, size - +range[2]), end = range[1] && range[2] ? Math.min(+range[2], size - 1) : size - 1;
      if (start > end || start >= size) { res.writeHead(416, { 'content-range': `bytes */${size}` }); return void res.end(); }
      res.writeHead(206, { ...head, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1 });
      if (req.method === 'HEAD') return void res.end();
      return void createReadStream(f, { start, end }).pipe(res);
    }
    res.writeHead(200, { ...head, 'content-length': size });
    if (req.method === 'HEAD') return void res.end();
    createReadStream(f).pipe(res);
  }

  return async (req: IncomingMessage, res: ServerResponse) => {
    try {
      const path = new URL(req.url ?? '/', 'http://x').pathname;
      if (path.startsWith('/api/')) await api(req, res, path);
      else if (req.method === 'GET' || req.method === 'HEAD') file(req, res, path);
      else throw new Refused(405, 'Not that way.');
    } catch (e) {
      if (res.headersSent) return void res.end();
      if (e instanceof Refused) return json(res, e.status, { error: e.message });
      if (e instanceof ModelError) return json(res, e.kind === 'budget' ? 402 : e.kind === 'off' ? 501 : 502, { error: e.message, kind: e.kind });
      if (e instanceof z.ZodError || e instanceof SyntaxError || e instanceof URIError) return json(res, 400, { error: 'That request wasn’t understood.' });
      console.error((e as Error).message);
      json(res, 500, { error: 'Something went wrong here.' });
    }
  };
}

export function createApp(cfg: Config, dist = resolve('dist')) {
  return createServer(createHandler(cfg, dist));
}
