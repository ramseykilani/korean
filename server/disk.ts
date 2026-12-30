/** What the Node server keeps in its data folder: one learner's record, monthly totals, and voices it has already paid for. */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Learner } from '../src/core/types.ts';
import { parseLearner } from '../src/core/store.ts';
import { COURSE_ID } from '../src/course/en-ko/id.ts';
import { monthKey, plus, zero, type Ledger, type Month } from './budget.ts';
import type { Records } from './api.ts';
import type { Clips } from './speech.ts';

function replace(dir: string, name: string, text: string) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${name}.tmp`), text);
  renameSync(join(dir, `${name}.tmp`), join(dir, name));
}

export class FileLedger implements Ledger {
  private all: Record<string, Month> = {};
  private dir: string;
  constructor(dir: string) { this.dir = dir; try { this.all = JSON.parse(readFileSync(join(dir, 'usage.json'), 'utf8')); } catch { /* first run */ } }
  async read() { return this.all[monthKey()] ?? zero(); }
  async add(x: Partial<Month>) {
    this.all[monthKey()] = plus(await this.read(), x);
    try { replace(this.dir, 'usage.json', JSON.stringify(this.all, null, 1)); } catch (e) { console.error('Could not save usage totals:', (e as Error).message); }
  }
}

export class FileRecord implements Records {
  private dir: string;
  constructor(dir: string) { this.dir = dir; }
  async read() {
    const f = join(this.dir, 'learner.json');
    if (!existsSync(f)) return null;
    const r = parseLearner(readFileSync(f, 'utf8'), COURSE_ID);
    return r.ok ? { learner: r.learner, rev: '' } : null;
  }
  async write(_: string, l: Learner) { replace(this.dir, 'learner.json', JSON.stringify(l, null, 1)); return ''; }
}

export class FileClips implements Clips {
  private dir: string;
  constructor(dir: string) { this.dir = join(dir, 'speech'); }
  async get(name: string) { return readFile(join(this.dir, `${name}.audio`)).then((b) => new Uint8Array(b), () => null); }
  async put(name: string, audio: Uint8Array) { mkdirSync(this.dir, { recursive: true }); await writeFile(join(this.dir, `${name}.audio`), audio); }
}
