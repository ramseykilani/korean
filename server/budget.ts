/** Counts what live services cost, and stops at the monthly limit. Stores totals only, never content. */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export type Month = { usd: number; calls: number; tokensIn: number; tokensOut: number; speechChars: number; listenSeconds: number };
export interface BudgetOptions {
  hosted?: boolean;
  store?: { url: string; token: string };
  providerSpendCapSet?: boolean;
  clock?: () => Date;
}
const ZERO: Month = { usd: 0, calls: 0, tokensIn: 0, tokensOut: 0, speechChars: 0, listenSeconds: 0 };

export class Budget {
  private all: Record<string, Month> = {};
  private file: string;
  private dir: string;
  readonly limit: number;
  readonly hosted: boolean;
  readonly providerSpendCapSet: boolean;
  private store?: { url: string; token: string };
  private clock: () => Date;

  constructor(dir: string, limit: number, opts: BudgetOptions | (() => Date) = {}) {
    const o: BudgetOptions = typeof opts === 'function' ? { clock: opts } : opts;
    this.dir = dir; this.file = join(dir, 'usage.json'); this.limit = limit;
    this.hosted = !!o.hosted;
    this.providerSpendCapSet = !!o.providerSpendCapSet;
    this.store = o.store?.url && o.store?.token ? o.store : undefined;
    this.clock = o.clock ?? (() => new Date());
    if (!this.hosted && !this.store) {
      try { this.all = JSON.parse(readFileSync(this.file, 'utf8')); } catch { /* first run */ }
    }
  }

  /** True when spend totals persist across restarts and concurrent instances. */
  get durable() { return !this.hosted || !!this.store; }
  /** Hosted endpoints without a persistent ledger require an explicit provider-side spend cap. */
  get canTrack() { return this.durable || this.providerSpendCapSet; }
  private get key() { return this.clock().toISOString().slice(0, 7); }
  private get remoteKey() { return `korean:usage:${this.key}`; }
  get month(): Month { return this.all[this.key] ?? { ...ZERO }; }
  get spent() { return this.month.usd >= this.limit; }

  private async kv(cmd: (string | number)[]): Promise<unknown> {
    const res = await fetch(this.store!.url, {
      method: 'POST', signal: AbortSignal.timeout(5_000),
      headers: { authorization: `Bearer ${this.store!.token}`, 'content-type': 'application/json' },
      body: JSON.stringify(cmd),
    });
    if (!res.ok) throw new Error(`Budget store returned ${res.status}`);
    const j = await res.json() as { result?: unknown; error?: string };
    if (j.error) throw new Error(j.error);
    return j.result;
  }

  async readMonth(): Promise<Month> {
    if (!this.store) return this.month;
    const raw = await this.kv(['HGETALL', this.remoteKey]);
    const m: Month = { ...ZERO };
    if (Array.isArray(raw)) {
      for (let i = 0; i + 1 < raw.length; i += 2) {
        const k = String(raw[i]) as keyof Month, v = Number(raw[i + 1]);
        if (k in m && Number.isFinite(v)) m[k] = v;
      }
    } else if (raw && typeof raw === 'object') {
      for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
        const n = Number(v);
        if (k in m && Number.isFinite(n)) m[k as keyof Month] = n;
      }
    }
    this.all[this.key] = m;
    return m;
  }

  async isSpent(): Promise<boolean> {
    return (await this.readMonth()).usd >= this.limit;
  }

  add(x: Partial<Month>) {
    const m = { ...this.month };
    for (const k of Object.keys(x) as (keyof Month)[]) m[k] += x[k] ?? 0;
    this.all[this.key] = m;
    if (this.hosted || this.store) return;
    try {
      mkdirSync(this.dir, { recursive: true });
      writeFileSync(this.file + '.tmp', JSON.stringify(this.all, null, 1));
      renameSync(this.file + '.tmp', this.file);
    } catch (e) { console.error('Could not save usage totals:', (e as Error).message); }
  }

  async record(x: Partial<Month>): Promise<void> {
    if (!this.store) { this.add(x); return; }
    const entries = (Object.entries(x) as [keyof Month, number | undefined][]).filter(([, v]) => typeof v === 'number' && v !== 0);
    await Promise.all(entries.map(([k, v]) => this.kv(['HINCRBYFLOAT', this.remoteKey, k, String(v)])));
    await this.readMonth();
  }
}
