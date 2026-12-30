/** The Korean module: text, input, sound and answer checking. A fork replaces this folder. */
export * from './hangul.ts';
export * from './ime.ts';
export { pronounce, romanize } from './pronounce.ts';
export { attach, pick, PARTICLE_GLOSS } from './particles.ts';
export { form, formsOf, FORMS, type Verb } from './conjugate.ts';
export { judge, landed, particleShape, rx } from './check.ts';
export { analyze, firstGloss, search, nounFor, verbFor, type Gloss, type Hit } from './lookup.ts';
export { nameInHangul } from './names.ts';

import type { Expect } from '../../core/types.ts';
import { attach } from './particles.ts';
import { hasHangul } from './hangul.ts';

/** 저는 {name}{이에요/예요}. → 저는 벤이에요. */
export function fillName(text: string, name?: string): string {
  const n = name?.trim() || '○○';
  return text.replace(/\{name\}\{([^}]+)\}/g, (_, p) => (hasHangul(n) ? attach(n, p) : n + p.split('/')[1])).replace(/\{name\}/g, n);
}
export const withName = (e: Expect, name?: string): Expect =>
  e.slot ? { ...e, models: e.models.map((m) => ({ ...m, ko: fillName(m.ko, name), en: m.en.replace('{name}', name ?? '…') })), pieces: e.pieces?.map((p) => fillName(p, name)) } : e;
/** Turning a question back: 지우 씨는요? */
export const ASK_BACK = /(씨|님|이)?\s*(은|는)요\s*\??\s*$/;
