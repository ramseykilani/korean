/** A short, stable file name for a spoken line. Used by the audio build and by the player. */
export function clipName(voice: string, text: string): string {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (const ch of `${voice}|${text.normalize('NFC')}`) {
    const c = ch.codePointAt(0)!;
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).padStart(11, '0');
}
