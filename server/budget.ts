/** Counts what live services cost, and stops at the monthly limit. Stores totals only, never content. */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

type Month = { usd: number; calls: number; tokensIn: number; tokensOut: number; speechChars: number; listenSeconds: number };
export class Budget {
  private all: Record<string, Month> = {};
  private file: string;
  private dir: string;
  readonly limit: number;
  private clock: () => Date;
  constructor(dir: string, limit: number, clock: () => Date = () => new Date()) {
    this.dir = dir; this.file = join(dir, 'usage.json'); this.limit = limit; this.clock = clock;
    try { this.all = JSON.parse(readFileSync(this.file, 'utf8')); } catch { /* first run */ }
  }
  private get key() { return this.clock().toISOString().slice(0, 7); }
  get month(): Month { return this.all[this.key] ?? { usd: 0, calls: 0, tokensIn: 0, tokensOut: 0, speechChars: 0, listenSeconds: 0 }; }
  get spent() { return this.month.usd >= this.limit; }
  add(x: Partial<Month>) {
    const m = { ...this.month };
    for (const k of Object.keys(x) as (keyof Month)[]) m[k] += x[k] ?? 0;
    this.all[this.key] = m;
    try {
      mkdirSync(this.dir, { recursive: true });
      writeFileSync(this.file + '.tmp', JSON.stringify(this.all, null, 1));
      renameSync(this.file + '.tmp', this.file);
    } catch (e) { console.error('Could not save usage totals:', (e as Error).message); }
  }
}
