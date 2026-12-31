/** Course lint: every word explainable, every model accepted by its own checker, every id unique. */
import { ITEMS, SCENES, PARTS, itemById, CAST } from '../src/course/en-ko/index.ts';
import { guides, inBetween, responseHints, transfers } from '../src/course/en-ko/guides.ts';
import { EXCHANGES } from '../src/course/en-ko/exchanges.ts';
import { REHEARSALS } from '../src/course/en-ko/rehearsals.ts';
import { MEDIA } from '../src/course/en-ko/media.ts';
import { mediaReplies } from '../src/course/en-ko/bridges.ts';
import { contrasts, LETTER_PARTS } from '../src/course/en-ko/letters.ts';
import { analyze } from '../src/lang/ko/lookup.ts';
import { judge } from '../src/lang/ko/check.ts';
import { romanize } from '../src/lang/ko/pronounce.ts';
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
  if (!s.steps.some((st) => 'id' in st && transfers[st.id])) bad(`${s.id}: no opportunity to try a different example`);
  const pairs = EXCHANGES.filter(x => x.scene === s.id);
  if (new Set(pairs.map(x => x.reply.item)).size < 2) bad(s.id + ': give the guide at least two distinct replies to choose from');
  for (const x of pairs) {
    if (!x.situation.trim() || (x.prompt && s.steps.indexOf(x.prompt) >= x.step)) bad(x.reply.id + ': a return exchange must reuse an earlier prompt');
  }
  for (const st of s.steps) {
    if ('line' in st && /\d/.test(romanize(st.line.ko, true))) bad(s.id + ': supply a spoken reading for ' + st.line.ko);
    if (st.kind === 'line') {
      const g = inBetween[st.line.ko];
      if (!g?.[0] || !g[1] || !st.line.ko.includes(g[0])) bad(s.id + ': missing a usable clue for ' + st.line.ko);
    }
    if ('id' in st) id(st.id);
    if ('item' in st && !itemById(st.item)) bad(`${st.id}: no item ${st.item}`);
    if ('choices' in st) choices(st.choices, st.id);
    if (st.kind === 'reply') {
      if (/[가-힣]/.test(st.ask)) bad(st.id + ': explain the purpose in English and put Korean with its recording');
      expects(st.expect, st.id);
      const hint = responseHints[st.id];
      if (!st.expect.slot && (!hint?.[0] || !hint[1] || !st.expect.models[0].ko.includes(hint[0]))) bad(`${st.id}: missing or mismatched reply guide`);
    }
    if (st.kind === 'catch' || st.kind === 'read') {
      const g = guides[st.id], other = transfers[st.id];
      if (!g?.[0] || !g[1] || !st.line.ko.includes(g[0])) bad(`${st.id}: the guide must teach part of this line`);
      if (other) {
        const cue = itemById(st.item)?.get.find((c) => c.id === other.cue);
        if (other.focus && (!cue || !cue.line.ko.includes(other.focus) || st.line.ko.replace(g[0], other.focus) !== cue.line.ko)) bad(`${st.id}: the name exercise must only change the target span`);
        if (!cue || cue.look || cue.line.ko === st.line.ko || !cue.line.en || !other.hint || !other.ask || new Set(other.options).size < 2) bad(`${st.id}: invalid follow-up example`);
      }
    }
  }
}
for (const key of [...Object.keys(guides), ...Object.keys(responseHints), ...Object.keys(transfers)]) if (!ids.has(key)) bad(`unused lesson guide ${key}`);
for (const i of ITEMS) {
  id(`item:${i.id}`);
  if (i.scene !== 'letters' && !SCENES.some((s) => s.id === i.scene)) bad(`scene of ${i.id}`);
  if (!i.get.length && !i.make.length) bad(`${i.id} has no cues`);
  if (i.scene !== 'letters' && i.get.length) {
    const distinct = new Set(i.get.filter((c) => !c.look).map((c) => c.line.ko.replace(/[^가-힣]/g, '')));
    if (distinct.size < 2) bad(`${i.id}: needs two different listening examples`);
  }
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
for (const m of MEDIA) {
  const task = itemById(mediaReplies[m.id]);
  if (!task?.make.length || !m.after.includes(task.scene)) bad(`${m.id}: needs a reply from a related lesson`);
}
for (const part of LETTER_PARTS) {
  const pair = contrasts[part.item]?.map(ko => itemById(part.item)?.get.find(c => c.line.ko === ko));
  if (!pair || !pair[0] || !pair[1] || pair[0].line.en === pair[1].line.en || pair[0].look !== pair[1].look) {
    bad(`${part.id}: needs a matched pair of spoken or written examples`);
  }
}
const lines = courseLines();
const missing = new Map<string, string>();
for (const l of lines) { if (l.from === 'builder' || l.who === 'letters') continue; if (!CAST[l.who]) bad(`speaker ${l.who}`); for (const w of l.ko.split(/[^가-힣]+/)) if (w && !analyze(w)) missing.set(w, l.ko); }
for (const [w, l] of missing) bad(`no gloss: ${w}  (${l})`);
console.log(`${SCENES.length} scenes, ${SCENES.reduce((n, s) => n + s.steps.length, 0)} steps, ${ITEMS.length} abilities, ${ITEMS.reduce((n, i) => n + i.get.length + i.make.length, 0)} practice cues, ${REHEARSALS.length} conversations, ${new Set(lines.map((l) => l.ko)).size} distinct Korean lines`);
if (problems.length) { console.log(problems.join('\n')); console.log(`${problems.length} problems`); process.exit(1); }
console.log('Course content is consistent.');
