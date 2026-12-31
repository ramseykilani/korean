/** Offline dictionary: words, verb forms and particles, from Korean or from English. */
import { CHUNKS, NAMES, NOUNS, VERBS, type Word } from '../../course/en-ko/lexicon.ts';
import { FORMS, form, formsOf, type Verb } from './conjugate.ts';
import { bare, hasHangul } from './hangul.ts';
import { PAIRS, PARTICLE_GLOSS, pick } from './particles.ts';
import { nameLabel } from './names.ts';

export interface Gloss {
  /** The word as it stood in the sentence. */
  surface: string;
  base?: string;
  en: string;
  /** What the ending or particle adds. */
  adds?: { part: string; means: string }[];
  verb?: Verb;
  name?: boolean;
}

const nouns = new Map(NOUNS.map((n) => [n.ko, n]));
const names = new Set(NAMES);
export const isNoun = (w: string) => nouns.has(w) || names.has(w);

/** Every generated form of every verb, for reading conjugated words backwards. */
const forms = new Map<string, { verb: Verb; form: string }>();
for (const verb of VERBS) {
  for (const f of FORMS) {
    if (f.only && f.only !== verb.kind) continue;
    const ko = form(verb, f.id);
    for (const w of [ko, ko.split(' ')[0]]) if (!forms.has(w)) forms.set(w, { verb, form: f.name });
  }
  forms.set(verb.dict, { verb, form: 'dictionary form' });
}

const ENDINGS = ['이에요', '예요', '입니다', '이세요', '세요', '이요', '요'];
const COPULA: Record<string, string> = { 이에요: 'is, am, are', 예요: 'is, am, are', 입니다: 'is, am, are (formal)', 이세요: 'are, is (respectful)', 세요: 'are, is (respectful)' };
const PARTICLES = Object.keys(PARTICLE_GLOSS).sort((a, b) => b.length - a.length);
export const firstGloss = (en: string) => en.split(/[,;]/)[0].trim();

export function analyze(token: string): Gloss | null {
  const surface = token.normalize('NFC').replace(/[^가-힣]/g, '');
  if (!surface) return null;
  const noun = nouns.get(surface);
  if (CHUNKS[surface]) return { surface, en: CHUNKS[surface] };
  if (noun) return { surface, base: noun.ko, en: noun.en };
  if (names.has(surface)) return { surface, base: surface, en: 'a name', name: true };
  for (const part of PAIRS['이라고/라고']) {
    if (!surface.endsWith(part)) continue;
    const name = surface.slice(0,-part.length);
    if (names.has(name) && part === pick(name, '이라고/라고')) return { surface, base:name, en:nameLabel(name), name:true,
      adds:[{ part, means:'marks the name someone goes by in an introduction' }] };
  }
  const f = forms.get(surface);
  if (f) return { surface, base: f.verb.dict, en: f.verb.en, adds: [{ part: surface, means: f.form }], verb: f.verb };
  const base = (w: string) => nouns.get(w) ?? (names.has(w) ? { ko: w, en: 'a name' } as Word : undefined);
  for (const e of ENDINGS) {
    if (!surface.endsWith(e)) continue;
    const n = base(surface.slice(0, -e.length));
    if (n) return { surface, base: n.ko, en: n.en, name: names.has(n.ko), adds: [{ part: e, means: COPULA[e] ?? PARTICLE_GLOSS[e] }] };
  }
  const strip = (w: string, depth: number): Gloss | null => {
    for (const p of PARTICLES) {
      if (!w.endsWith(p) || w.length <= p.length) continue;
      const head = w.slice(0, -p.length);
      const n = base(head);
      if (n) return { surface, base: n.ko, en: n.en, name: names.has(n.ko), adds: [{ part: p, means: PARTICLE_GLOSS[p] }] };
      if (depth < 2) {
        const inner = strip(head, depth + 1);
        if (inner) return { ...inner, adds: [...(inner.adds ?? []), { part: p, means: PARTICLE_GLOSS[p] }] };
      }
    }
    return null;
  };
  const stripped = strip(surface, 0);
  if (stripped) return stripped;
  // 했어요 inside a noun + 하다 compound: 구경할게요
  const ha = VERBS.find((v) => v.dict === '하다')!;
  for (const fm of formsOf(ha)) {
    if (!surface.endsWith(fm.ko)) continue;
    const n = nouns.get(surface.slice(0, -fm.ko.length));
    if (n) return { surface, base: `${n.ko}하다`, en: `to do: ${n.en}`, adds: [{ part: fm.ko, means: fm.name }] };
  }
  return null;
}

export type Hit = { kind: 'noun'; ko: string; en: string; topic?: string } | { kind: 'verb'; ko: string; en: string; verb: Verb } | { kind: 'chunk'; ko: string; en: string };

const senses = (en: string) => en.toLowerCase().replace(/\([^)]*\)/g, '').split(/[,;:?!“”]/).map((x) => x.replace(/^(to|the|a|an) /, '').trim()).filter(Boolean);
/** Singular/plural and spelling-tolerant comparison key. */
const key = (w: string) => w.replace(/(?<=\w(?:s|x|ch|sh|o))es$|(?<=\w{2}[^s])s$/, '').replace(/(ie|y)$/, 'i').replace(/our\b/g, 'or');

function score(q: string, en: string): number {
  const list = senses(en);
  let best = 0;
  list.forEach((s, i) => {
    const first = i === 0 ? 0.5 : 0;
    if (s === q) best = Math.max(best, 10 + first);
    else if (key(s) === key(q)) best = Math.max(best, 9 + first);
    else if (s.split(' ').some((w) => key(w) === key(q))) best = Math.max(best, 5 + first);
    else if (q.length >= 3 && s.startsWith(q)) best = Math.max(best, 4 + first);
  });
  return best;
}

/** Search in either direction. Korean may be a dictionary form or anything met in the wild. */
export function search(query: string, limit = 8): Hit[] {
  const q = query.trim();
  if (!q) return [];
  if (hasHangul(q)) {
    const w = bare(q), out: Hit[] = [];
    const push = (h: Hit) => { if (!out.some((o) => o.ko === h.ko)) out.push(h); };
    const g = analyze(w);
    if (g?.verb) push({ kind: 'verb', ko: g.verb.dict, en: g.verb.en, verb: g.verb });
    else if (g?.base && nouns.has(g.base)) push({ kind: 'noun', ...nouns.get(g.base)! });
    else if (g && !g.name) push({ kind: 'chunk', ko: g.base ?? g.surface, en: g.en });
    for (const n of NOUNS) if (bare(n.ko).startsWith(w)) push({ kind: 'noun', ...n });
    for (const v of VERBS) if (v.dict.startsWith(w)) push({ kind: 'verb', ko: v.dict, en: v.en, verb: v });
    for (const n of NOUNS) if (w.length > 1 && bare(n.ko).includes(w)) push({ kind: 'noun', ...n });
    return out.slice(0, limit);
  }
  const e = q.toLowerCase().replace(/[?.!]+$/, '').replace(/^(to|the|a|an|some|my) /, '');
  const hits: { h: Hit; s: number }[] = [];
  for (const n of NOUNS) { const s = score(e, n.en); if (s) hits.push({ h: { kind: 'noun', ...n }, s }); }
  for (const v of VERBS) { const s = Math.max(score(e, v.en), v.past ? score(e, v.past) - 1 : 0); if (s) hits.push({ h: { kind: 'verb', ko: v.dict, en: v.en, verb: v }, s }); }
  for (const [ko, en] of Object.entries(CHUNKS)) { const s = score(e, en) - 1; if (s > 3) hits.push({ h: { kind: 'chunk', ko, en }, s }); }
  hits.sort((a, b) => b.s - a.s);
  const seen = new Set<string>();
  return hits.map((x) => x.h).filter((h) => !seen.has(h.ko) && seen.add(h.ko)).slice(0, limit);
}

/** Exact-sense lookups used when building phrases from English. */
export function nounFor(en: string): Word | null {
  const q = en.toLowerCase().trim().replace(/^(the|a|an|some|my|any|your|our) /, '').replace(/[?.!,]+$/, '');
  let best: Word | null = null, top = 0;
  for (const n of NOUNS) { const s = score(q, n.en); if (s >= 9 && s > top) { best = n; top = s; } }
  return best;
}
export function verbFor(en: string, kind?: 'v' | 'a'): Verb | null {
  const q = en.toLowerCase().trim();
  let best: Verb | null = null, top = 0;
  for (const v of VERBS) {
    if (kind && v.kind !== kind) continue;
    const s = Math.max(score(q, v.en), v.past && senses(v.past).includes(q) ? 9 : 0);
    if (s >= 9 && s > top) { best = v; top = s; }
  }
  return best;
}
export const wordsIn = (topic: string) => NOUNS.filter((n) => n.topic === topic);
