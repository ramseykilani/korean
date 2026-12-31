import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { Line } from '../core/types.ts';
import { hasHangul, pronounce, romanize } from '../lang/ko/index.ts';
import { play, playKey, stop, useCapture, usePlaying } from './audio.ts';
import { needsPronunciation } from '../core/support.ts';
import { useLearner } from './state.ts';
import { showWord } from './margin.tsx';

const PATHS: Record<string, string> = {
  play: 'M8 5.5v13l10.5-6.5z', stop: 'M7 7h10v10H7z', slow: 'M4 12h3m3 0h3m3 0h4M7 8v8m6-6v4m6-5v6',
  mic: 'M12 4a2.6 2.6 0 0 0-2.6 2.6v5a2.6 2.6 0 0 0 5.2 0v-5A2.6 2.6 0 0 0 12 4zM6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3', search: 'M10.5 5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM15 15l4.5 4.5',
  close: 'M6 6l12 12M18 6 6 18', pause: 'M8 6v12M16 6v12', next: 'M5 12h13M13 7l5 5-5 5', keys: 'M4 7h16v10H4zM7.5 10.5h.01M11 10.5h.01M14.5 10.5h.01M8 14h8', undo: 'M8 6 4 10l4 4M4 10h10a5 5 0 0 1 0 10h-2',
};
export const Icon = ({ name, fill }: { name: keyof typeof PATHS & string; fill?: boolean }) => (
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'} stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d={PATHS[name]} /></svg>
);

/** Hear a line. Press again while it plays to stop. */
export function Play({ text, who, rate = 1, label, quietIfNone, onUnavailable, class: cls }: { text: string; who?: string; rate?: number; label?: string; quietIfNone?: boolean; onUnavailable?: () => void; class?: string }) {
  // "Slower" always restarts at the slower speed, including while the
  // initial line is playing. The main control can stop either version.
  const on = usePlaying(playKey(text, who)) && rate === 1, [none, setNone] = useState(false), recording = useCapture();
  if (none && quietIfNone) return null;
  return (
    <button type="button" class={`play ${on ? 'on' : ''} ${label ? 'with-label' : ''} ${cls ?? ''}`} title={none ? 'No Korean voice is available for this on your browser' : undefined}
      aria-label={label ?? (on ? 'Stop' : `Hear: ${text}`)} disabled={none || recording}
      onClick={async (e) => { e.stopPropagation(); if (on) return stop(); if ((await play(text, who, rate)) === 'none') { setNone(true); onUnavailable?.(); } }}>
      <Icon name={on ? 'stop' : rate < 1 ? 'slow' : 'play'} fill={on || rate >= 1} />{label && <span>{none ? 'No voice for this' : label}</span>}
    </button>
  );
}

/** Emphasise only the taught span. Keep the complete word clickable, including
 * when the name or stem is joined to an ending. */
function marked(text: string, start: number, length: number, offset = 0) {
  if (start < 0 || offset >= start + length || offset + text.length <= start) return text;
  const a = Math.max(0, start - offset), b = start + length - offset;
  return <>{text.slice(0, a)}<mark>{text.slice(a, b)}</mark>{text.slice(b)}</>;
}

/** Korean text where every word can be opened. */
export function Ko({ line, help = true, item, cue, guide, focus, class: cls }: { line: Line; help?: boolean; item?: string; cue?:string; guide?: boolean; focus?: string; class?: string }) {
  const l = useLearner(), { prefs } = l;
  const said = pronounce(line.ko), at = focus ? line.ko.indexOf(focus) : -1;
  const mine = !item && l.phrases.find(p => p.ko === line.ko);
  const roman = help && (guide ?? needsPronunciation(l, mine ? `mine:${mine.id}` : item,Date.now(),cue)) ? romanize(line.ko, true) : '';
  // Joined sounds sometimes differ from the word in isolation. Don't mark
  // unrelated letters when the isolated pronunciation isn't in the sentence.
  const sound = focus ? romanize(focus, true) : '';
  const soundAt = sound && roman ? roman.indexOf(sound) : -1;
  const boundary = (c?: string) => !c || /[^a-z]/i.test(c);
  const exact = soundAt >= 0 && roman.lastIndexOf(sound) === soundAt && boundary(roman[soundAt - 1]) && boundary(roman[soundAt + sound.length]);
  const lookup = (word: string, offset: number) => showWord(word.replace(/[^가-힣]/g, ''), line, offset + word.search(/[가-힣]/));
  return (
    <span class={`ko-line ${cls ?? ''}`}>
      <span class="ko" lang="ko">
        {Array.from(line.ko.matchAll(/\S+|\s+/g), ({ 0: w, index: i }) => (hasHangul(w)
          ? <span key={i} role="button" tabIndex={0} class="w" onClick={() => lookup(w, i)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); lookup(w, i); } }}>{marked(w, at, focus?.length ?? 0, i)}</span>
          : w))}
      </span>
      {help && prefs.sounds && said !== line.ko && <span class="as-sounds ko">[{said}]</span>}
      {roman && <span class="roman">{exact ? marked(roman, soundAt, sound.length) : roman}</span>}
    </span>
  );
}

export function Reveal({ label, children }: { label: string; children: ComponentChildren }) {
  const [open, set] = useState(false);
  return open ? <>{children}</> : <button type="button" class="link reveal" onClick={() => set(true)}>{label}</button>;
}

/** Deterministic mixing, so choices don't jump about when a page redraws. */
export function mixed<T>(list: T[], seed: string): T[] {
  let h = 7; for (const c of seed) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0;
  return list.map((x, i) => ({ x, k: (h = (Math.imul(h ^ (i + 11), 2654435761) + 0x9e3779b9) >>> 0) })).sort((a, b) => a.k - b.k).map((o) => o.x);
}
