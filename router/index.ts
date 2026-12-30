/**
 * Puts the app at a path on a site that already exists, such as example.com/korean/, without touching that site.
 * A Cloudflare Worker, attached only to that path. TARGET is the app's own address; PREFIX is the path.
 */
export interface Env { TARGET: string; PREFIX: string }

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url), prefix = env.PREFIX, path = url.pathname;
    const inside = path.toLowerCase().startsWith(`${prefix}/`);
    if (!inside && path.toLowerCase() !== prefix) return fetch(req);
    // One spelling, with its slash, so the page's relative addresses and saved progress always line up.
    if (!path.startsWith(`${prefix}/`)) return Response.redirect(`${url.origin}${prefix}/${path.slice(prefix.length + 1)}${url.search}`, 301);
    const to = new Request(new URL(path.slice(prefix.length) + url.search, env.TARGET), new Request(req, { redirect: 'manual' }));
    to.headers.set('x-forwarded-host', url.host);
    const res = await fetch(to), where = res.headers.get('location');
    if (!where?.startsWith('/')) return res;
    const moved = new Response(null, res); moved.headers.set('location', prefix + where);
    return moved;
  },
};
