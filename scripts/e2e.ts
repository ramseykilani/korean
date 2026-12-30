/**
 * Browser checks for the outcomes in BUILD.md. Needs a build and Playwright's Chromium:
 *   npm run build && npm i --no-save playwright && npm run e2e
 * No keys are used. One scenario uses the canned test model and says so.
 * E2E_URL=https://… runs the scenarios that need no account against a deployed copy instead.
 */
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { readConfig } from '../server/config.ts';
import { createServer } from 'node:http';
import { createApp, send, toRequest } from '../server/app.ts';
import router from '../router/index.ts';
import { createHosted } from '../functions/api/[[route]].ts';
import { fakeGoogle, hostedEnv, MemoryKV } from '../tests/standins.ts';
import { DAY } from '../src/core/evidence.ts';
import { fresh, storageKey } from '../src/core/store.ts';
import { ITEMS, SCENES } from '../src/course/en-ko/index.ts';
import { fillName } from '../src/lang/ko/index.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
const { chromium } = createRequire(import.meta.url)('playwright') as any;
const KEY = storageKey('en-ko'), only = process.argv[2];
const serve = async (env: Record<string, string> = {}, api?: ReturnType<typeof createHosted>) => {
  const app = createApp(readConfig({ DATA_DIR: mkdtempSync(join(tmpdir(), 'korean-e2e-')), SAVE_TO_DISK: '0', ...env } as NodeJS.ProcessEnv), undefined, api);
  await new Promise<void>((r) => app.listen(0, '127.0.0.1', () => r()));
  return { url: `http://localhost:${(app.address() as AddressInfo).port}/`, close: () => app.close() };
};
const remote = process.env.E2E_URL?.replace(/\/?$/, '/');
const plain = remote ? { url: remote, close: () => {} } : await serve(), canned = await serve({ LLM_PROVIDER: 'fixture' }), disk = await serve({ SAVE_TO_DISK: '1' });
// The Cloudflare function itself, with stand-ins for Google and KV, at a path on another site as it is when deployed.
const front = createServer((q, r) => void router.fetch(toRequest(q), { TARGET: hosted.at, PREFIX: '/korean' }).then((x) => send(r, x)));
await new Promise<void>((r) => front.listen(0, '127.0.0.1', () => r()));
const home = `http://localhost:${(front.address() as AddressInfo).port}/korean/`;
const kv = new MemoryKV(), google = await fakeGoogle(), inner = await serve({}, createHosted({ ...hostedEnv(kv), APP_URL: home, LLM_PROVIDER: 'fixture' }, google.urls)), hosted = { at: inner.url, url: home, close: () => { inner.close(); front.close(); } };
const quiet = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const talking = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });

type Ctx = { p: any; c: any; url: string; ok: (cond: unknown, what: string) => void; saved: () => Promise<any>; seed: (l: object) => Promise<void>; type: (t: string) => Promise<void> };
const list: [string, (x: Ctx) => Promise<void>, { url?: string; browser?: any; context?: object }?][] = [];
const test = (name: string, f: (x: Ctx) => Promise<void>, o = {}) => { if (!only || name.includes(only)) list.push([name, f, o]); };
const reader = (over: object = {}) => ({ ...fresh('en-ko', Date.now() - 9 * DAY), ...over, prefs: { ...fresh('en-ko').prefs, reads: 'yes', roman: false, ...((over as any).prefs ?? {}) } });
const solo = (hold: number, ago: number) => ({ hold, at: Date.now() - ago * DAY, solo: 2, helped: 0, missed: 0, last: 'solo', cues: [] });

test('first visit: start mid-rotation, finish a scene without typing, notes closed, microphone refused', async ({ p, url, ok, saved }) => {
  const outside: string[] = [];
  p.on('request', (r: any) => { if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  await p.goto(url);
  await p.evaluate(() => document.fonts.ready);
  const box = async () => JSON.stringify([await p.locator('.start .btn').boundingBox(), await p.locator('h1 > span').first().boundingBox()]);
  const at0 = await box();
  await p.waitForFunction(() => !/Korean/.test(document.querySelector('.tongue')!.textContent!));
  ok((await box()) === at0, 'nothing moves while the headline turns');
  await p.click('text=Start learning Korean');
  await p.waitForSelector('.choice');
  ok(!(await p.locator('textarea, input:not(#lookup)').count()), 'no prompt, test or form stands in the way');
  let reloaded = false;
  for (let i = 0; i < 60 && !(await p.locator('.finish').count()); i++) {
    if (await p.locator('.choice:not(:disabled)').count()) {
      const right = ({ 'What just happened?': 'She said hello', 'What did she tell you?': 'Her name', 'Now she’s asking you something. What is it?': 'Your name', 'How does she feel about that?': 'Pleased to meet you', 'You may not know every word. What would he want to know?': 'Your name' } as any)[(await p.locator('.now .asked').innerText()).trim()];
      await p.click(`.choice:has-text("${right}")`); await p.waitForTimeout(1200);
    } else if (await p.locator('.name-ask').count()) await p.click('.name-ask button:has-text("Maya")');
    else if (await p.locator('.use').count()) {
      if (!reloaded) {
        await p.click('.mic'); await p.waitForSelector('.trouble');
        ok(/blocked|No microphone/.test(await p.locator('.trouble').innerText()), 'a refused microphone is explained and nothing breaks');
        const before = await p.locator('.so-far').innerText();
        await p.reload(); await p.waitForSelector('.use'); reloaded = true;
        ok((await p.locator('.so-far').innerText()) === before, 'reopening mid-scene returns to the same place');
      }
      await p.click('.use >> nth=0');
    } else await p.waitForTimeout(150);
  }
  ok(await p.locator('.finish').count(), 'the scene finishes');
  ok(!(await p.locator('.margin .note').count()), 'grammar notes stayed closed throughout');
  const s = await saved();
  ok(s.evidence.hello.hear?.solo === 1 && !s.evidence.hello.type, 'hearing was recorded as hearing, not as writing');
  ok(s.evidence.nice.say.last === 'helped', 'using a shown phrase counts as supported, not mastered');
  await p.goto(url); ok(await p.locator('.lead-card').count(), 'returning goes to the desk, not the landing page');
  ok(!/\b(streak|XP|points|level up|overdue|due)\b/i.test(await p.locator('body').innerText()), 'no streaks, points or due counts');
  ok(outside.length === 0, `no request leaves this computer (${outside[0] ?? 'none'})`);
}, { context: { permissions: [] } });

test('reduced motion: the headline is Korean and still', async ({ p, url, ok }) => {
  await p.goto(url); const a = await p.locator('.tongue').innerText(); await p.waitForTimeout(2600);
  ok(a === 'Korean' && (await p.locator('.tongue').innerText()) === 'Korean', 'it says Korean from the start and never changes');
  ok(!(await p.locator('.pause').count()), 'no pause control is needed');
}, { context: { reducedMotion: 'reduce' } });

test('the headline can be paused, and settles on Korean', async ({ p, url, ok }) => {
  await p.goto(url); await p.waitForTimeout(2500); await p.click('.pause');
  const a = await p.locator('.tongue').innerText(); await p.waitForTimeout(1900);
  ok((await p.locator('.tongue').innerText()) === a, `it stays on ${a}`);
  await p.click('.pause'); await p.waitForFunction(() => !document.querySelector('.pause'), null, { timeout: 15000 });
  ok((await p.locator('.tongue').innerText()) === 'Korean', 'it ends on Korean');
});

test('typing Hangul on ordinary keys, lookup, and an abandoned answer', async ({ p, url, ok, seed, saved, type }) => {
  await seed(reader({ current: 'here', scenes: { here: { at: 2, log: [], touched: 1 } } }));
  await p.goto(`${url}#/scene/here`); await p.waitForSelector('.hangul-field input');
  await type('durltj ajr');
  ok((await p.inputValue('.hangul-field input')) === '여기서 먹', 'keys become syllables');
  await p.fill('#lookup', '드시고'); await p.waitForSelector('.found');
  ok(/respectful/.test(await p.locator('.margin').innerText()), 'lookup explains the word in the margin');
  ok((await p.inputValue('.hangul-field input')) === '여기서 먹', 'and the half-written answer is still there');
  await p.reload(); await p.waitForSelector('.hangul-field input');
  ok((await p.inputValue('.hangul-field input')) === '여기서 먹', 'it survives closing the page');
  ok(Object.keys((await saved()).evidence).length === 0, 'and nothing was held against them');
  await p.click('.hangul-field input'); await p.keyboard.press('End');
  await p.fill('.hangul-field input', '드시고 갈게요'); await p.keyboard.press('Enter');
  await p.waitForSelector('.verdict.wrong');
  ok(/먹고 갈게요/.test(await p.locator('.verdict').innerText()), 'honouring yourself gets a reason and a repair');
  await p.click('text=Have another go'); await p.fill('.hangul-field input', '먹고 갈게요'); await p.keyboard.press('Enter');
  await p.waitForSelector('.said.mine');
  const e = (await saved()).evidence.stay.type;
  ok(e.missed === 1 && e.helped === 1, 'the repair counts, as something done with help');
});

test('same answer, with and without help, leads to different practice', async ({ p, c, url, ok }) => {
  const run = async (help: boolean) => {
    const q = await c.newPage(); await q.goto(url);
    await q.evaluate(([k, l]: any) => localStorage.setItem(k, l), [KEY, JSON.stringify(reader({ current: 'coffee', scenes: { coffee: { at: 2, log: [], touched: 1 } } }))]);
    await q.reload(); await q.goto(`${url}#/scene/coffee`); await q.waitForSelector('.hangul-field input');
    if (help) await q.click('text=Show me a way');
    await q.fill('.hangul-field input', '커피 하나 주세요'); await q.keyboard.press('Enter'); await q.waitForSelector('.said.mine');
    // One day later.
    await q.evaluate(([k, d]: any) => { const l = JSON.parse(localStorage.getItem(k)!); for (const r of Object.values<any>(l.evidence)) for (const e of Object.values<any>(r)) e.at -= d; localStorage.setItem(k, JSON.stringify(l)); }, [KEY, DAY]);
    await q.reload(); await q.goto(`${url}#/practice`); await q.click('.chip:has-text("Writing")'); await q.waitForTimeout(200);
    const text = await q.locator('.now').innerText(); await q.close(); return text;
  };
  const alone = await run(false), helped = await run(true);
  ok(/Nothing here needs going over/.test(alone), 'unaided: it’s left alone');
  ok(/had some help/.test(helped), 'with help: it comes back, and says why');
  await p.close();
});

test('a whole café conversation with no model, including getting lost', async ({ p, url, ok, seed, saved }) => {
  await seed(reader({ scenes: { hello: { at: 19, log: [], finished: 1, touched: 1 } } }));
  await p.goto(`${url}#/talk/cafe`); await p.waitForSelector('.theirs');
  const send = async (t: string) => { const n = await p.locator('.theirs').count(); await p.fill('.hangul-field input', t); await p.keyboard.press('Enter'); await p.waitForFunction((m: number) => document.querySelectorAll('.theirs').length > m, n); };
  const first = await p.locator('.theirs .ko').first().innerText();
  await send('다시 한번 말씀해 주세요');
  ok((await p.locator('.theirs .ko').last().innerText()) === first, 'they repeat themselves when asked');
  await send('고양이가 하늘을 날아요');
  ok(/뭐라고|못 들었/.test(await p.locator('.theirs .ko').last().innerText()), 'and say so when they can’t follow');
  await send('아이스 라떼 하나 주세요');
  for (let i = 0; i < 14 && !(await p.locator('.finish').count()); i++) { await p.click('text=Show me a way').catch(() => {}); await p.click('.use >> nth=0'); await p.waitForTimeout(120); }
  ok(await p.locator('.finish').count(), 'it reaches a natural end');
  ok((await saved()).evidence.juseyo.type.solo === 1, 'the unaided order counts');
});

test('an idea in English becomes a phrase, changes subject, and is used on someone', async ({ p, url, ok, seed, saved }) => {
  await seed(reader()); await p.goto(url + '#/own');
  await p.fill('#own-idea', 'I’m interested in cooking'); await p.click('.idea .btn');
  ok(/요리에 관심이 있어요/.test(await p.locator('.big-line').innerText()), 'cooking');
  await p.fill('#own-idea', 'I’m interested in philosophy'); await p.click('.idea .btn');
  ok(/철학에 관심이 있어요/.test(await p.locator('.big-line').innerText()), 'then philosophy');
  await p.click('.big-line .play'); await p.waitForSelector('.big-line .play.on'); ok(true, 'it can be heard');
  await p.click('text=Keep this phrase'); await p.click('text=Use it on someone'); await p.waitForSelector('.carry');
  ok(/철학/.test(await p.locator('.carry').innerText()), 'it waits beside a different conversation');
  const s = await saved();
  ok(s.phrases.length === 1 && s.interests.length === 0, 'neither subject was made permanent');
  await p.goto(url + '#/own'); await p.fill('#own-idea', 'I want to disagree politely'); await p.click('.idea .btn');
  ok(/won’t guess/.test(await p.locator('.result').innerText()), 'and it says when it can’t');
});

test('the note for an assistant: preview, edits respected, copy, blocked clipboard', async ({ p, c, url, ok, seed }) => {
  await seed(reader({ interests: ['food'], drafts: { idea: 'a private thing' }, prefs: { name: '비밀' } }));
  await p.goto(url + '#/elsewhere'); const box = p.locator('#assistant-text');
  await p.click('label:has-text("My interests")'); ok(/food and cooking/.test(await box.inputValue()), 'choices change it');
  await p.click('label:has-text("Korean first")'); ok(/reply in simple conversational Korean/.test(await box.inputValue()), 'so does the amount');
  ok(!/private|비밀/.test(await box.inputValue()), 'private text stays out');
  await box.fill('My own version'); await p.click('label:has-text("A word here and there")');
  ok((await box.inputValue()) === 'My own version' && await p.locator('[role=alert]').count(), 'hand edits aren’t replaced without asking');
  await p.click('text=Keep my version');
  await c.grantPermissions(['clipboard-read', 'clipboard-write']); await p.click('text=Copy the note');
  ok((await p.evaluate(() => navigator.clipboard.readText())) === 'My own version', 'copying gives exactly what was shown');
  await p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('no')); }); await p.locator('.assistant .btn').click(); await p.waitForTimeout(150);
  ok((await p.evaluate(() => { const t = document.querySelector<HTMLTextAreaElement>('#assistant-text')!; return t.selectionEnd! - t.selectionStart!; })) === 14, 'if copying is blocked, the text is selected instead');
});

test('back after a year: no wall, no guilt, and the record can be corrected, saved and restored', async ({ p, url, ok, seed, saved }) => {
  await seed(reader({ scenes: Object.fromEntries(['hello', 'from', 'again', 'coffee'].map((s) => [s, { at: 99, log: [], finished: 1, touched: 1 }])), evidence: Object.fromEntries(ITEMS.slice(0, 30).map((i) => [i.id, { [i.get.length ? 'hear' : 'type']: solo(5, 365) }])) }));
  await p.goto(url); const home = await p.locator('main').innerText();
  ok(!/\d+ (due|items|cards|reviews|days)/.test(home), 'home shows no backlog and no count');
  await p.goto(url + '#/practice'); await p.waitForSelector('.now'); ok((await p.locator('.step').count()) === 1, 'one thing at a time');
  await p.click('text=I know this'); ok(Object.values<any>((await saved()).evidence).some((r) => Object.values<any>(r).some((e) => e.said === 'know')), '“I know this” is believed');
  await p.goto(url + '#/you'); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('text=Download a backup')]);
  const file = await dl.path(), data = JSON.parse(readFileSync(file, 'utf8')); ok(data.course === 'en-ko', 'the backup says which course it belongs to');
  await p.click('text=Erase and start again'); await p.click('text=Erase it'); await p.waitForSelector('.landing');
  await p.goto(url + '#/you');
  await p.setInputFiles('input[type=file]', { name: 'other.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...data, course: 'en-ja' })) });
  await p.waitForSelector('text=different course'); ok(!Object.keys((await saved())?.evidence ?? {}).length, 'another course’s record is refused');
  await p.setInputFiles('input[type=file]', file); await p.waitForSelector('text=Restored'); ok(Object.keys((await saved()).evidence).length === 30, 'this one’s comes back whole');
});

test('the copy on this computer reaches a second browser', async ({ p, url, ok }) => {
  await p.goto(url); await p.click('text=Start learning Korean'); await p.waitForSelector('.choice'); await p.waitForTimeout(1100);
  const other = await quiet.newContext(), q = await other.newPage(); await q.goto(url); await q.waitForSelector('.lead-card, .landing');
  ok(await q.locator('.lead-card').count(), 'it picks up where the first left off'); await other.close();
}, { url: disk.url });

test('speaking with nothing to transcribe: hear yourself beside the model', async ({ p, url, ok, seed, saved }) => {
  await seed(reader({ current: 'here', scenes: { here: { at: 2, log: [], touched: 1 } }, prefs: { speak: 'record' } }));
  await p.goto(`${url}#/scene/here`); await p.click('.mic'); await p.waitForSelector('.mic.on'); await p.waitForTimeout(600); await p.click('.mic.on');
  await p.waitForSelector('.side'); ok((await p.locator('.side .play').count()) >= 2, 'your take and the model are side by side');
  await p.click('.side .play >> nth=0'); await p.waitForSelector('.side .play.on'); ok(true, 'your recording plays');
  await p.click('text=Close enough'); await p.waitForSelector('.said.mine');
  const e = (await saved()).evidence.stay.say; ok(e.solo === 1 && e.hold < 3, 'counted as speech, a little more cautiously');
  await p.goto(`${url}#/talk/cafe`); await p.click('.mic'); await p.waitForSelector('.mic.on'); await p.waitForTimeout(500); await p.click('.mic.on');
  await p.waitForSelector('text=Which was closest'); await p.click('.use >> nth=0'); await p.waitForFunction(() => document.querySelectorAll('.theirs').length > 1); ok(true, 'a conversation can be spoken this way too');
}, { browser: talking });

test('with the canned test model: open conversation, checking and phrases', async ({ p, url, ok, seed }) => {
  await seed(reader()); await p.goto(url + '#/talk'); await p.fill('#open-topic', 'A philosophy meetup'); await p.click('.open-talk .btn'); await p.waitForSelector('.theirs');
  await p.fill('.hangul-field input', '저는 철학을 좋아해요'); await p.keyboard.press('Enter'); await p.waitForFunction(() => document.querySelectorAll('.theirs').length > 1); ok(true, 'the conversation goes back and forth');
  await p.goto(url + '#/own'); await p.fill('#own-idea', 'I disagree but I’m enjoying this'); await p.click('.idea .btn'); await p.waitForSelector('.bits');
  ok(/Written by a language model/.test(await p.locator('.result').innerText()), 'model phrases are labelled as such');
}, { url: canned.url });

const signIn = async (q: any, who: string) => { await q.goto(hosted.url + '#/you'); await q.click('.google'); await q.click(`text=${who}`); await q.waitForURL(hosted.url); await q.waitForSelector('.landing, .lead-card'); };
const someone = async (l: object | null = null) => {
  const c = await quiet.newContext({ viewport: { width: 1440, height: 900 } }), q = await c.newPage(); q.setDefaultTimeout(12000);
  if (l) { await q.goto(hosted.url); await q.evaluate(([k, v]: any) => localStorage.setItem(k, v), [KEY, JSON.stringify(l)]); }
  return { c, q };
};
/** Leaving the page sends anything waiting; then the account has it. */
const settled = async (q: any) => { await q.evaluate(() => dispatchEvent(new Event('pagehide'))); await q.waitForFunction(() => Object.entries(localStorage).some(([k, v]) => k.endsWith(':sync') && !JSON.parse(v as string).dirty)); };
const account = (sub: string) => JSON.parse(kv.data.get(`learner:en-ko:${sub}`)?.value ?? '{}').learner;

test('signed in: progress goes along, follows to a second device, and stays apart from a friend’s', async ({ ok }) => {
  const a = await someone(reader({ interests: ['food'], phrases: [{ id: 'p1', ko: '커피가 좋아요', en: 'I like coffee', at: 5, source: 'own' }], scenes: { hello: { at: 19, log: [], finished: 1, touched: 1 } } }));
  await a.q.goto(hosted.url + '#/talk'); ok(/Sign in to use it/.test(await a.q.locator('.open-talk').innerText()), 'signed out, the course works and live features say why they’re off');
  await signIn(a.q, 'ana'); await a.q.waitForSelector('.offer'); ok(!account('1001')?.phrases?.length, 'earlier progress is offered, not taken');
  await a.q.click('text=It’s mine'); await a.q.waitForSelector('.lead-card'); await settled(a.q);
  ok(account('1001').phrases.length === 1, 'and goes into the account once claimed');
  await a.q.goto(hosted.url + '#/talk'); await a.q.waitForSelector('#open-topic'); ok(true, 'live features are on');
  const two = await someone(); await signIn(two.q, 'ana'); ok(await two.q.locator('.lead-card').count(), 'a second device opens where the first left off');
  await two.q.goto(hosted.url + '#/you'); await two.q.click('.chip:has-text("work")'); await settled(two.q);
  await a.q.reload(); await a.q.goto(hosted.url + '#/you'); await a.q.waitForSelector('.chip[aria-pressed=true]:has-text("work")'); ok(true, 'and the first catches up');
  const b = await someone(); await signIn(b.q, 'ben'); ok(await b.q.locator('.landing').count(), 'a friend starts fresh');
  await b.q.goto(hosted.url + '#/you'); await b.q.waitForSelector('text=ben@example.com'); ok(!/ana@|커피가/.test(await b.q.locator('body').innerText()), 'and sees nothing of the first person’s');
  await a.q.click('text=Sign out'); await a.q.waitForSelector('.landing');
  ok(!(await a.q.evaluate(() => JSON.stringify(localStorage))).includes('커피가'), 'signing out clears the browser');
  await signIn(a.q, 'ben'); ok(await a.q.locator('.landing').count(), 'the next person here gets their own');
  await a.q.goto(hosted.url + '#/you'); await a.q.click('text=Sign out'); await a.q.waitForSelector('.landing'); await signIn(a.q, 'ana'); ok(await a.q.locator('.lead-card').count(), 'and the first person’s comes back whole');
  await a.q.goto(hosted.url + '#/you'); const [dl] = await Promise.all([a.q.waitForEvent('download'), a.q.click('text=Download a backup')]), file = await dl.path();
  await a.q.click('text=Erase and start again'); await a.q.click('text=Erase it'); await a.q.waitForSelector('.landing'); await settled(a.q);
  ok(account('1001').phrases.length === 0, 'erasing empties the account too');
  await two.q.goto(hosted.url + '#/you'); await two.q.reload(); await two.q.waitForSelector('text=Nothing yet'); await two.q.waitForTimeout(300); ok(account('1001').phrases.length === 0, 'and another device doesn’t bring it back');
  await a.q.goto(hosted.url + '#/you'); await a.q.setInputFiles('input[type=file]', file); await a.q.waitForSelector('text=Restored'); await settled(a.q);
  ok(account('1001').phrases.length === 1 && !/@/.test(JSON.stringify(account('1001')) + readFileSync(file, 'utf8')), 'a backup restores it, with no address inside');
  for (const x of [a, two, b]) await x.c.close();
});

test('signed in: an uninvited account, and a lost connection', async ({ p, c, ok }) => {
  await p.goto(hosted.url + '#/you'); await p.click('.google'); await p.click('text=eve'); await p.waitForSelector('text=isn’t on the guest list'); ok(true, 'someone uninvited is told so, plainly');
  await signIn(p, 'dan'); const id = await p.evaluate(() => localStorage.getItem('yourself-in:who')), mine = async () => JSON.parse(await p.evaluate((k: string) => localStorage.getItem(k), `${KEY}:${id}`));
  await c.clearCookies(); await p.goto(hosted.url + '#/you'); await p.reload(); await p.waitForSelector('text=You’ve been signed out'); await p.click('.chip:has-text("ideas")');
  ok((await mine()).interests.includes('ideas'), 'an expired sign-in keeps working in this browser');
  await signIn(p, 'dan'); await settled(p); ok(account('1004').interests.includes('ideas'), 'and catches up afterwards');
});

for (const part of [0, 1, 2, 3, 4]) test(`every scene plays through to the end, typed (${part + 1} of 5)`, async ({ p, c, url, ok, seed }) => {
  // Clips report that they've finished at once; everything else is real.
  await c.addInitScript(() => { HTMLMediaElement.prototype.play = function () { setTimeout(() => this.dispatchEvent(new Event('ended')), 5); return Promise.resolve(); }; });
  for (const s of SCENES.filter((_, i) => i % 5 === part)) {
    await seed(reader({ current: s.id, scenes: { [s.id]: { at: 0, log: [], touched: 1 } }, prefs: { name: '벤' } }));
    await p.goto(`${url}#/scene/${s.id}`); await p.reload();
    for (const st of s.steps) {
      if (st.kind === 'catch' || st.kind === 'read') { await p.click(`.now .choice:not(:disabled):has-text("${st.choices.find((x) => x.right)!.en}") >> nth=0`); await p.waitForTimeout(1120); }
      if (st.kind === 'reply') { await p.waitForFunction((a: string) => document.querySelector('.now .asked')?.textContent === a, st.ask); await p.fill('.now .hangul-field input', fillName(st.expect.models[0].ko, '벤')); await p.keyboard.press('Enter'); }
    }
    await p.waitForSelector('.finish'); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), s.title);
  }
});

test('outside learning return path, calibrated invitations, and mid-session curiosity switch', async ({ p, url, ok, seed, saved }) => {
  // 1. Heard + typed (no speaking) calibrates wording honestly without gating on a mic.
  const coffeeItems = ITEMS.filter((i) => i.scene === 'coffee');
  const typedEvidence = Object.fromEntries(coffeeItems.map((i) => [i.id, { ...(i.get.length ? { hear: solo(5, 0) } : {}), ...(i.make.length ? { type: solo(5, 0) } : {}) }]));
  await seed(reader({ current: 'here', scenes: { hello: { at: 19, log: [], finished: 1, touched: 1 }, coffee: { at: 19, log: [], finished: 2, touched: 2 }, here: { at: 2, log: [], touched: 3 } }, evidence: typedEvidence }));
  await p.goto(`${url}#/elsewhere`);
  const elseText = await p.locator('.elsewhere').innerText();
  ok(/not yet tried aloud/i.test(elseText), 'typed-only readiness wording is calibrated honestly');

  // 2. Clicking a media suggestion remembers only what was suggested, never alters evidence, and offers a dismissible fresh exchange on return.
  // Saving may reorder keys, so compare what's recorded and not how it's spelled.
  const evidence = async () => JSON.stringify((await saved()).evidence, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));
  const beforeEv = await evidence();
  await p.locator('.media article h3 a').first().evaluate((a: HTMLAnchorElement) => { a.addEventListener('click', (e) => e.preventDefault(), { once: true }); });
  await p.locator('.media article h3 a').first().click();
  ok((await evidence()) === beforeEv, 'clicking a media suggestion never changes skill evidence');
  await p.goto(url);
  await p.waitForSelector('.return-card');
  await p.click('.return-card .btn');
  await p.waitForSelector('.page.practice .step');
  ok(/Around /.test(await p.locator('h1').innerText()), 'optional unfamiliar exchange opens around the suggested media');

  // 3. Dismissing a return suggestion works cleanly without penalty; mid-session topic curiosity reaches across the course without erasing paused scene progress.
  await p.goto(`${url}#/elsewhere`);
  await p.locator('.media article h3 a').first().evaluate((a: HTMLAnchorElement) => { a.addEventListener('click', (e) => e.preventDefault(), { once: true }); });
  await p.locator('.media article h3 a').first().click();
  await p.goto(url);
  await p.waitForSelector('.return-card');
  await p.click('.return-card button:has-text("Not now")');
  ok((await p.locator('.return-card').count()) === 0, 'return suggestion can be dismissed cleanly');
  ok((await evidence()) === beforeEv, 'dismissing a return suggestion never alters skill evidence');
  await p.click('.today .chip:has-text("ideas")');
  await p.waitForSelector('.lead-card h2:has-text("I see it a little differently")');
  const after = await saved();
  ok(after.scenes.here?.at === 2, 'switching curiosity mid-session preserves paused scene progress');

  // 4. Multi-clause personal idea offline says it won't guess instead of suggesting a broken template.
  await p.goto(`${url}#/own`);
  await p.fill('#own-idea', 'I like cooking with garlic because it reminds me of home');
  await p.click('.idea .btn');
  ok(/won’t guess/.test(await p.locator('.result').innerText()), 'multi-clause offline idea does not fabricate a single-word template');
});

test('keyboard only, and every control has a name', async ({ p, url, ok, seed }) => {
  await p.goto(url); await p.waitForSelector('.start .btn'); await p.keyboard.press('Tab'); await p.keyboard.press('Tab');
  for (let i = 0; i < 12 && (await p.evaluate(() => document.activeElement?.textContent)) !== 'Start learning Korean'; i++) await p.keyboard.press('Tab');
  await p.keyboard.press('Enter'); await p.waitForSelector('.choice');
  const n = await p.locator('.choice').evaluateAll((l: Element[]) => l.findIndex((x) => x.textContent!.includes('She said hello')) + 1);
  await p.keyboard.press(String(n)); await p.waitForSelector('.reply'); ok(true, 'a scene can be started and answered from the keyboard');
  await seed(reader());
  for (const r of ['', 'scenes', 'talk', 'own', 'elsewhere', 'you', 'letters/lt-cons', 'practice', 'practice/from/media/kitchen']) {
    await p.goto(`${url}#/${r}`); await p.waitForTimeout(150);
    const bad = await p.evaluate(() => [...document.querySelectorAll('button, a, input, textarea')].filter((e) => !(e.textContent?.trim() || e.getAttribute('aria-label') || (e as HTMLInputElement).labels?.length)).map((e) => e.outerHTML.slice(0, 90)));
    ok(bad.length === 0, `/${r}: ${bad[0] ?? 'all named'}`); ok((await p.locator('h1').count()) === 1, `/${r}: one main heading`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `/${r}: nothing spills sideways`);
  }
});

if (remote) list.splice(0, list.length, ...list.filter(([name, , o]) => !o?.url && !name.startsWith('signed in')));
let failed = 0;
const lines: string[] = [];
await Promise.all(list.map(async ([name, f, o = {}]) => {
  const notes: string[] = []; let bad = false;
  const c = await (o.browser ?? quiet).newContext({ viewport: { width: 1440, height: 900 }, ...o.context }), p = await c.newPage(); p.setDefaultTimeout(12000);
  p.on('pageerror', (e: Error) => { bad = true; notes.push(`   ✗ page error: ${e.message.slice(0, 200)}`); });
  p.on('console', (m: any) => { if (m.type() === 'error') { bad = true; notes.push(`   ✗ console: ${m.text().slice(0, 200)}`); } });
  const url = o.url ?? plain.url;
  try {
    await f({
      p, c, url, ok: (x, what) => { notes.push(`   ${x ? '✓' : '✗'} ${what}`); if (!x) bad = true; },
      saved: () => p.evaluate((k: string) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY),
      seed: async (l) => { if (p.url() === 'about:blank') await p.goto(url); await p.evaluate(([k, v]: any) => localStorage.setItem(k, v), [KEY, JSON.stringify(l)]); await p.reload(); },
      type: async (t) => { await p.click('.hangul-field input'); await p.keyboard.type(t, { delay: 12 }); },
    });
  } catch (e) { bad = true; if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, `${name.slice(0, 24).replace(/\W+/g, '-')}.png`) }).catch(() => {}); notes.push(`   ✗ ${(e as Error).message.split('\n').slice(0, 4).join(' ')}`); }
  if (bad) failed++;
  lines.push(`${bad ? 'FAIL' : ' ok '} ${name}\n${notes.join('\n')}`);
  await c.close().catch(() => {});
}));
console.log(lines.join('\n'));
console.log(`\n${list.length - failed} of ${list.length} scenarios passed.`);
await Promise.all([quiet.close(), talking.close()]);
[plain, canned, disk, hosted].forEach((s) => s.close()); google.server.close();
process.exit(failed ? 1 : 0);
