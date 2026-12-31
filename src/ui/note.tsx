import type { Note } from '../core/types.ts';
import { showNote } from './margin.tsx';

export function NoteButton({ note }: { note?: Note }) {
  if (!note) return null;
  return <button type="button" class="link why" onClick={() => showNote(note)}>About this phrase</button>;
}
