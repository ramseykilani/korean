/** A small HTTP server for your own computer or any Node host: static files, and the shared API in front of the data folder. */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import type { Config } from './config.ts';
import { createApi, json } from './api.ts';
import { Budget } from './budget.ts';
import { FileClips, FileLedger, FileRecord } from './disk.ts';

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
class Missing extends Error { readonly status: number; constructor(status: number, message: string) { super(message); this.status = status; } }

export function toRequest(req: IncomingMessage): Request {
  const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '').split(',')[0].trim();
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined && !k.startsWith(':')) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  const sends = req.method !== 'GET' && req.method !== 'HEAD';
  return new Request(new URL(req.url ?? '/', `http://${host}`), { method: req.method, headers, ...(sends ? { body: Readable.toWeb(req) as unknown as BodyInit, duplex: 'half' } : {}) } as RequestInit);
}
export async function send(res: ServerResponse, r: Response) {
  const { 'set-cookie': _, ...head } = Object.fromEntries(r.headers), set = r.headers.getSetCookie();
  res.writeHead(r.status, { ...head, ...(set.length ? { 'set-cookie': set } : {}) });
  res.end(new Uint8Array(await r.arrayBuffer()));
}

type Api = ReturnType<typeof createApi>;
export function localApi(cfg: Config): Api {
  const dir = resolve(cfg.dataDir);
  return createApi({
    cfg, budget: new Budget(cfg.ephemeral ? undefined : new FileLedger(dir), cfg.budget, cfg.providerSpendCapSet),
    clips: new FileClips(dir), records: cfg.disk ? new FileRecord(dir) : undefined,
  });
}

export function createApp(cfg: Config, dist = resolve('dist'), api = localApi(cfg)) {
  function file(req: IncomingMessage, res: ServerResponse, path: string) {
    let f = join(dist, normalize(decodeURIComponent(path)));
    if (f !== dist && !f.startsWith(dist + sep)) throw new Missing(404, 'Nothing here.');
    if (!existsSync(f) || statSync(f).isDirectory()) { if (extname(path) || path.includes('/.')) throw new Missing(404, 'Nothing here.'); f = join(dist, 'index.html'); }
    if (!existsSync(f)) throw new Missing(503, 'The app hasn’t been built yet. Run: npm run build');
    const size = statSync(f).size, type = TYPES[extname(f)] ?? 'application/octet-stream';
    const head: Record<string, string | number> = {
      'content-type': type, 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
      'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : path.startsWith('/audio/') ? 'public, max-age=604800' : 'no-cache',
    };
    // Keep in step with public/_headers, which says the same to Cloudflare.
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

  return createServer(async (req, res) => {
    try {
      const path = new URL(req.url ?? '/', 'http://x').pathname;
      if (path.startsWith('/api/')) await send(res, await api(toRequest(req)));
      else if (req.method === 'GET' || req.method === 'HEAD') file(req, res, path);
      else throw new Missing(405, 'Not that way.');
    } catch (e) {
      if (res.headersSent) return void res.end();
      if (e instanceof Missing) return void send(res, json(e.status, { error: e.message }));
      if (e instanceof URIError || e instanceof TypeError) return void send(res, json(400, { error: 'That request wasn’t understood.' }));
      console.error((e as Error).message);
      void send(res, json(500, { error: 'Something went wrong here.' }));
    }
  });
}
