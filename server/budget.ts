/** Counts what live services cost, and stops at the monthly limit. Stores totals only, never content or who asked. */
export type Month = { usd: number; calls: number; tokensIn: number; tokensOut: number; speechChars: number; listenSeconds: number };
export const zero = (): Month => ({ usd: 0, calls: 0, tokensIn: 0, tokensOut: 0, speechChars: 0, listenSeconds: 0 });
export function plus(a: Month, b: Partial<Month>): Month {
  const m = { ...a };
  for (const k of Object.keys(m) as (keyof Month)[]) { const n = Number(b[k] ?? 0); if (Number.isFinite(n)) m[k] += n; }
  return m;
}
export const monthKey = (d = new Date()) => d.toISOString().slice(0, 7);

/** Where the running total lives: a file on this computer, or Cloudflare KV. */
export interface Ledger {
  /** This month so far. Throws when it can't be known, or when earlier spending hasn't been saved yet. */
  read(): Promise<Month>;
  add(x: Partial<Month>): Promise<void>;
}

export class Budget {
  private ledger?: Ledger;
  readonly limit: number;
  private capSet: boolean;
  constructor(ledger: Ledger | undefined, limit: number, capSet = false) { this.ledger = ledger; this.limit = limit; this.capSet = capSet; }

  /** Without a total that outlives this process, live calls need a hard cap at the provider instead. */
  get canTrack() { return !!this.ledger || this.capSet; }
  async readMonth(): Promise<Month> { return this.ledger ? this.ledger.read() : zero(); }
  async isSpent(): Promise<boolean> { return (await this.readMonth()).usd >= this.limit; }
  async record(x: Partial<Month>): Promise<void> { await this.ledger?.add(x); }
}
