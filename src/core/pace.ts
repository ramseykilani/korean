/**
 * Quiet timing. A pace is only ever compared with the same person doing the same kind of task,
 * measured to the first action rather than the last keystroke, and thrown away if anything interrupted.
 */
const LONGEST = 45_000;
const ENOUGH = 8;

export class Stopwatch {
  private from = 0;
  private broken = false;
  private stop?: () => void;
  private now: () => number;
  constructor(now: () => number = () => performance.now()) { this.now = now; }
  /** Call when the learner could reasonably begin: the audio has ended, or the text is on screen. */
  start(doc?: Document) {
    this.stop?.();
    this.from = this.now(); this.broken = false;
    if (!doc) return;
    const away = () => { this.broken = true; };
    doc.addEventListener('visibilitychange', away);
    doc.defaultView?.addEventListener('blur', away);
    this.stop = () => { doc.removeEventListener('visibilitychange', away); doc.defaultView?.removeEventListener('blur', away); };
  }
  /** Milliseconds to the first action, or null if we can't honestly say. */
  read(): number | null {
    const ms = this.now() - this.from;
    this.stop?.(); this.stop = undefined;
    return !this.from || this.broken || ms > LONGEST || ms < 0 ? null : ms;
  }
  interrupt() { this.broken = true; this.stop?.(); this.stop = undefined; }
}

export function judgePace(history: number[] | undefined, ms: number | null): 'usual' | 'slow' | undefined {
  if (ms === null || !history || history.length < ENOUGH) return undefined;
  const sorted = [...history].sort((a, b) => a - b);
  return ms > sorted[Math.floor(sorted.length / 2)] * 2.2 ? 'slow' : 'usual';
}
export const keepPace = (history: number[] | undefined, ms: number | null) => (ms === null ? history ?? [] : [...(history ?? []), Math.round(ms / 100) * 100].slice(-24));
