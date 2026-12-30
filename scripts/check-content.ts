/** Course lint: every word explainable, every model accepted by its own checker, every id unique. */
import { ITEMS, SCENES, PARTS, itemById, CAST } from '../src/course/en-ko/index.ts';
import { REHEARSALS } from '../src/course/en-ko/rehearsals.ts';
import { MEDIA } from '../src/course/en-ko/media.ts';
import { analyze } from '../src/lang/ko/lookup.ts';
import { judge } from '../src/lang/ko/check.ts';
import { courseLines } from './lines.ts';
import type { Choice, Expect } from '../src/core/types.ts';

const problems: string[] = [];
const bad = (m: string) => problems.push(m);
const ids = new Set<string>();
const id = (x: string) => { if (ids.has(x)) bad(`duplicate id ${x}`); ids.add(x); };
const choices = (c: Choice[], at: string) => { if (c.filter((x) => x.right).length !== 1 || c.length < 2) bad(`choices ${at}`); };
const expects = (e: Expect, at: string) => {
  if (e.slot) return;
  for (const m of e.models) { const j = judge(m.ko, e); if (j.verdict !== 'fine') bad(`${at}: model not accepted: ${m.ko} → ${j.verdict} ${j.why ?? ''}`); }
  for (const t of e.traps ?? []) if (t.better) { const j = judge(t.better, e); if (j.verdict !== 'fine') bad(`${at}: suggested fix not accepted: ${t.better} → ${j.verdict}`); }
};
for (const s of SCENES) {
  id(`scene:${s.id}`);
  if (!PARTS.some((p) => p.id === s.part)) bad(`part of ${s.id}`);
  for (const m of s.media ?? []) if (!MEDIA.some((x) => x.id === m)) bad(`media ${m}`);
  for (const st of s.steps) {
    if ('id' in st) id(st.id);
    if ('item' in st && !itemById(st.item)) bad(`${st.id}: no item ${st.item}`);
    if ('choices' in st) choices(st.choices, st.id);
    if (st.kind === 'reply') expects(st.expect, st.id);
  }
}
for (const i of ITEMS) {
  id(`item:${i.id}`);
  if (i.scene !== 'letters' && !SCENES.some((s) => s.id === i.scene)) bad(`scene of ${i.id}`);
  if (!i.get.length && !i.make.length) bad(`${i.id} has no cues`);
  i.get.forEach((c) => { id(c.id); choices(c.choices, c.id); });
  i.make.forEach((c) => { id(c.id); expects(c.expect, c.id); });
}
for (const r of REHEARSALS) {
  if (!r.moments[r.start]) bad(`${r.id} start`);
  for (const [k, m] of Object.entries(r.moments)) {
    if (!m.end && !m.on.length) bad(`${r.id}.${k} is a dead end`);
    for (const b of m.on) {
      if (b.item && !itemById(b.item)) bad(`${r.id}.${k} item ${b.item}`);
      expects(b.expect, `${r.id}.${k}`);
      const targets = typeof b.go === 'string' ? [b.go] : [b.go({}, () => true), b.go({}, () => false)];
      for (const t of targets) if (!r.moments[t]) bad(`${r.id}.${k} → ${t}`);
    }
  }
}
const lines = courseLines();
const missing = new Map<string, string>();
for (const l of lines) { if (l.from === 'builder' || l.who === 'letters') continue; if (!CAST[l.who]) bad(`speaker ${l.who}`); for (const w of l.ko.split(/[^가-힣]+/)) if (w && !analyze(w)) missing.set(w, l.ko); }
for (const [w, l] of missing) bad(`no gloss: ${w}  (${l})`);
console.log(`${SCENES.length} scenes, ${SCENES.reduce((n, s) => n + s.steps.length, 0)} steps, ${ITEMS.length} abilities, ${ITEMS.reduce((n, i) => n + i.get.length + i.make.length, 0)} practice cues, ${REHEARSALS.length} conversations, ${new Set(lines.map((l) => l.ko)).size} distinct Korean lines`);
if (problems.length) { console.log(problems.join('\n')); console.log(`${problems.length} problems`); process.exit(1); }
console.log('Course content is consistent.');
