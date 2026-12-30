/** Jogakbo: patchwork sewn from leftover ramie. Each scene gets its own piece, grown from its name. */
type P = [number, number];
export const DYES = {
  ramie: ['#f8faf5', '#ecf1ea', '#e0e9e3'], jade: ['#cfe5dd', '#a5cfc4', '#7fb8ab'], indigo: ['#c3d2ea', '#5672b4', '#27408b'],
  gardenia: ['#f9ebba', '#f2d272', '#e7b93f'], safflower: ['#f6cdd3', '#ea8fa0', '#d94f6c'], persimmon: ['#f4d6ba', '#e5a56b', '#cf7a3a'], gromwell: ['#dccde3', '#a583b4', '#6f4a80'],
} as const;
export type Dye = keyof typeof DYES;

export const PIECES: Record<string, Dye[]> = {
  hello: ['gardenia', 'jade', 'safflower'], from: ['indigo', 'gardenia', 'jade'], again: ['gromwell', 'jade', 'gardenia'],
  coffee: ['persimmon', 'gardenia', 'indigo'], here: ['jade', 'persimmon', 'safflower'], pay: ['indigo', 'jade', 'safflower'], 'is-there': ['jade', 'gromwell', 'indigo'],
  like: ['safflower', 'gardenia', 'gromwell'], now: ['indigo', 'gromwell', 'jade'], when: ['gardenia', 'indigo', 'persimmon'], shall: ['safflower', 'jade', 'gardenia'], change: ['gromwell', 'safflower', 'indigo'],
  yesterday: ['persimmon', 'gromwell', 'gardenia'], 'how-was': ['indigo', 'jade', 'gardenia'], think: ['gromwell', 'indigo', 'safflower'],
  letters: ['jade', 'indigo', 'gardenia'], cafe: ['persimmon', 'gardenia', 'jade'], table: ['safflower', 'indigo', 'gardenia'], plans: ['indigo', 'gardenia', 'safflower'], shop: ['jade', 'gardenia', 'gromwell'], monday: ['gromwell', 'persimmon', 'jade'], own: ['safflower', 'gromwell', 'jade'],
};

export function seeded(name: string) {
  let h = 2166136261;
  for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x6d2b79f5 | 0; let t = h ^ (h >>> 13); t = Math.imul(t, 1597334677); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
}

/** Cut a quilt into pieces with slightly crooked straight cuts, the way scraps are. */
function cut(poly: P[], rnd: () => number, size: number, out: P[][], depth = 0) {
  const [a, b, c, d] = poly;
  const w = (Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - d[0], c[1] - d[1])) / 2, h = (Math.hypot(d[0] - a[0], d[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) / 2;
  if ((w < size * 1.5 && h < size * 1.5) || depth > 8 || (depth > 3 && rnd() < 0.16)) { out.push(poly); return; }
  const t = 0.3 + rnd() * 0.4, lean = (rnd() - 0.5) * 0.07, mix = (p: P, q: P, k: number): P => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  if (w * (0.8 + rnd() * 0.4) > h) { const m = mix(a, b, t + lean), n = mix(d, c, t - lean); cut([a, m, n, d], rnd, size, out, depth + 1); cut([m, b, c, n], rnd, size, out, depth + 1); }
  else { const m = mix(a, d, t + lean), n = mix(b, c, t - lean); cut([a, b, n, m], rnd, size, out, depth + 1); cut([m, n, c, d], rnd, size, out, depth + 1); }
}

export function Cloth({ name, w = 240, h = 160, size = 44, bold = 0.3, class: cls }: { name: string; w?: number; h?: number; size?: number; bold?: number; class?: string }) {
  const rnd = seeded(name), patches: P[][] = [], dyes = PIECES[name] ?? ['jade', 'gardenia', 'indigo'];
  cut([[0, 0], [w, 0], [w, h], [0, h]], rnd, size, patches);
  const pick = () => { const r = rnd(); if (r > bold + 0.42) return DYES.ramie[Math.floor(rnd() * 3)]; const d = DYES[dyes[Math.floor(rnd() ** 1.4 * dyes.length)]]; return r < bold * 0.5 ? d[2] : r < bold ? d[1] : d[0]; };
  return (
    <svg class={`cloth ${cls ?? ''}`} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {patches.map((p, i) => <polygon key={i} points={p.map((q) => q.map((n) => n.toFixed(1)).join()).join(' ')} fill={pick()} />)}
      <g class="seam">{patches.map((p, i) => <polygon key={i} points={p.map((q) => q.map((n) => n.toFixed(1)).join()).join(' ')} />)}</g>
      <g class="stitch">{patches.map((p, i) => <polygon key={i} points={p.map((q) => q.map((n) => n.toFixed(1)).join()).join(' ')} />)}</g>
    </svg>
  );
}
