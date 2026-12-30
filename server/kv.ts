/** What the hosted app keeps in Cloudflare KV: one record per person, monthly totals, and who else is invited. */
import type { Learner } from '../src/core/types.ts';
import { parseLearner } from '../src/core/store.ts';
import { COURSE_ID } from '../src/course/en-ko/id.ts';
import { monthKey, plus, zero, type Ledger, type Month } from './budget.ts';
import type { Records } from './api.ts';

/** The part of Cloudflare's KV binding used here. */
export interface KV {
  get(key: string, opts?: { cacheTtl?: number }): Promise<string | null>;
  put(key: string, value: string, opts?: { metadata?: unknown; expirationTtl?: number }): Promise<void>;
  list(opts: { prefix: string; cursor?: string }): Promise<{ keys: { name: string; metadata?: unknown }[]; list_complete: boolean; cursor?: string }>;
}

/** Records are filed under Google's permanent account number, never an email address, which can change hands. */
export class KvRecords implements Records {
  private kv: KV;
  constructor(kv: KV) { this.kv = kv; }
  private key = (sub: string) => `learner:${COURSE_ID}:${sub}`;
  async read(sub: string) {
    const raw = await this.kv.get(this.key(sub));
    if (!raw) return null;
    const x = JSON.parse(raw) as { rev: string; learner: unknown }, r = parseLearner(x.learner, COURSE_ID);
    if (!r.ok) throw new Error('A stored record could not be read.');
    return { learner: r.learner, rev: x.rev };
  }
  async write(sub: string, learner: Learner) {
    const rev = crypto.randomUUID();
    await this.kv.put(this.key(sub), JSON.stringify({ rev, learner }));
    return rev;
  }
}

const YEAR = 400 * 86_400;
/**
 * KV has no atomic add, so each running copy of the app keeps its own subtotal under its own key and the month is their sum.
 * Two copies can never overwrite each other's spending. A copy learns what others spent within about a minute.
 */
export class KvLedger implements Ledger {
  private kv: KV;
  private id = crypto.randomUUID();
  private mine: Record<string, Month> = {};
  private unsaved = new Set<string>();
  private saving?: Promise<void>;
  private others?: { month: string; at: number; sum: Month };
  private stale: number;
  constructor(kv: KV, staleMs = 20_000) { this.kv = kv; this.stale = staleMs; }

  async read() {
    // If the last total couldn't be saved, nothing more is spent until it can be.
    if (this.unsaved.size) await this.save();
    const month = monthKey();
    if (!this.others || this.others.month !== month || Date.now() - this.others.at > this.stale) {
      let sum = zero(), cursor: string | undefined;
      const prefix = `usage:${month}:`;
      do {
        const page = await this.kv.list({ prefix, cursor });
        for (const k of page.keys) if (k.name !== prefix + this.id) sum = plus(sum, (k.metadata ?? {}) as Partial<Month>);
        cursor = page.list_complete ? undefined : page.cursor;
      } while (cursor);
      this.others = { month, at: Date.now(), sum };
    }
    return plus(this.others.sum, this.mine[month] ?? zero());
  }
  async add(x: Partial<Month>) {
    const month = monthKey();
    this.mine[month] = plus(this.mine[month] ?? zero(), x);
    this.unsaved.add(month);
    await this.save();
  }
  private async save(): Promise<void> {
    while (this.saving) await this.saving.catch(() => {});
    if (!this.unsaved.size) return;
    this.saving = (async () => {
      for (const month of [...this.unsaved]) {
        const put = async () => { const total = this.mine[month]; await this.kv.put(`usage:${month}:${this.id}`, '', { metadata: total, expirationTtl: YEAR }); if (total === this.mine[month]) this.unsaved.delete(month); };
        // KV takes one write a second per key.
        await put().catch(async () => { await new Promise((r) => setTimeout(r, 1100)); await put(); });
      }
    })();
    try { await this.saving; } finally { this.saving = undefined; }
  }
}

export const emails = (s: string | null | undefined) => (s ?? '').toLowerCase().split(/[\s,;]+/).filter((x) => x.includes('@'));
/** ALLOWED_EMAILS, plus anyone listed under the KV key `allowed-emails`, which takes effect without a new deployment. */
export const guestList = (fixed: string | undefined, kv?: KV) => async () => new Set([...emails(fixed), ...emails(await kv?.get('allowed-emails', { cacheTtl: 60 }))]);
