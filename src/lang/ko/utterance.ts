import { bare } from './hangul.ts';

/** A pause between meaningful parts of an answer is normal. A brief “네,”
 * before one answer doesn't call for a separate speaking turn. */
function parts(line:string) {
  return line.trim().split(/(?<=[.!?,。！？])\s+/u).filter(s => bare(s).length > 0);
}
export function needsRoom(line?:string) {
  if (!line) return false;
  // A single Korean sentence can join two clauses without punctuation.
  // Leave room for breath even when there isn't a safe place to split it.
  return bare(line).length >= 15 || parts(line).filter(p => bare(p).length >= 3).length > 1;
}

/** Only flag an exact group of clauses of the example in view. No fuzzy
 * editing of a transcript and no claim about what the speaker intended. */
export function heardPart(line:string | undefined, text:string) {
  if (!line || !needsRoom(line)) return;
  const wanted=bare(text);
  if (!wanted || wanted === bare(line)) return;
  const pieces=parts(line);
  for (let start=0;start<pieces.length;start++) {
    let match='';
    for (let end=start;end<pieces.length;end++) {
      match+=bare(pieces[end]);
      if (match===wanted) return {start,end,parts:pieces};
      if (!wanted.startsWith(match)) break;
    }
  }
}
