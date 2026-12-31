import type { Line } from '../../core/types.ts';
import { ITEMS, SCENES } from './index.ts';
import { REHEARSALS } from './rehearsals.ts';

// Reuse the answers we've taught. Lookup is exact, not a similarity
// search. A lost "no", number, relative or ingredient can reverse a reply.
const key = (s:string) => s.toLowerCase().trim().replace(/^sorry\?$/,'pardon?').replace(/[’‘]/g,"'")
  .replace(/\bi'm\b/g,'i am').replace(/\bit's\b/g,'it is').replace(/\bwhat's\b/g,'what is')
  .replace(/\bi'd like\b/g,'i would like').replace(/\bdon't\b/g,'do not').replace(/\bcan't\b/g,'cannot')
  .replace(/[.!?]+$/,'').replace(/,\s+/g,' ').replace(/\s+/g,' ');

function collect() {
  const fixed = new Map<string,Line|null>();
  const add = (line:Line) => {
    if (!line.ko || !line.en || /[{}_]/u.test(line.ko+line.en)) return;
    const en = key(line.en);
    const other = fixed.get(en);
    if (other === undefined) fixed.set(en,line);
    // Ambiguous glosses such as "Yes" need a situation.
    else if (other && key(other.ko) !== key(line.ko)) fixed.set(en,null);
  };
  for (const scene of SCENES) for (const s of scene.steps) if (s.kind==='reply') s.expect.models.forEach(add);
  for (const item of ITEMS) for (const cue of item.make) cue.expect.models.forEach(add);
  for (const r of REHEARSALS) for (const m of Object.values(r.moments)) for (const b of m.on) b.expect.models.forEach(add);
  return fixed;
}

let fixed: ReturnType<typeof collect> | undefined;
export function courseReply(text:string) {
  return (fixed ??= collect()).get(key(text)) ?? undefined;
}
