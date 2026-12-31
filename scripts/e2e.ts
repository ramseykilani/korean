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
import { clipName } from '../src/core/clip.ts';
import { fresh, storageKey } from '../src/core/store.ts';
import { ITEMS, SCENES } from '../src/course/en-ko/index.ts';
import { LETTER_PARTS } from '../src/course/en-ko/letters.ts';
import { transfers } from '../src/course/en-ko/guides.ts';
import { REHEARSALS } from '../src/course/en-ko/rehearsals.ts';
import { EXCHANGES } from '../src/course/en-ko/exchanges.ts';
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
const quiet = await chromium.launch({ channel: process.env.E2E_CHANNEL || undefined, args: ['--autoplay-policy=no-user-gesture-required'] });
const talking = await chromium.launch({ channel: process.env.E2E_CHANNEL || undefined, args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });

type Ctx = { p: any; c: any; url: string; ok: (cond: unknown, what: string) => void; saved: () => Promise<any>; seed: (l: object) => Promise<void>; type: (t: string) => Promise<void> };
const list: [string, (x: Ctx) => Promise<void>, { url?: string; browser?: any; context?: object }?][] = [];
const test = (name: string, f: (x: Ctx) => Promise<void>, o = {}) => { if (!only || name.includes(only)) list.push([name, f, o]); };
const reader = (over: object = {}) => ({ ...fresh('en-ko', Date.now() - 9 * DAY), ...over, prefs: { ...fresh('en-ko').prefs, reads: 'yes', roman: false, ...((over as any).prefs ?? {}) } });
const solo = (hold: number, ago: number) => ({ hold, at: Date.now() - ago * DAY, solo: 2, helped: 0, missed: 0, last: 'solo', cues: [] });
const skipSpeaking = async (p: any) => {
  await p.waitForSelector('.answer');
  if (await p.locator('.without-mic').isVisible()) await p.getByRole('button', { name: 'Without a mic', exact: true }).click();
  await p.getByRole('button', { name: 'Skip speaking', exact: true }).click();
};
const startTyping = async (p: any) => {
  await p.waitForSelector('.answer');
  if (await p.locator('.hangul-field input').isVisible()) return;
  if (await p.locator('.without-mic').isVisible()) await p.getByRole('button', { name: 'Without a mic', exact: true }).click();
  await p.getByRole('button', { name: 'Type instead', exact: true }).click();
};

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
  await p.waitForSelector('.mic');
  ok(await p.getByRole('button', { name: 'Speak with mic' }).isVisible(), 'speaking is the main action on the greeting itself');
  ok(!await p.locator('.skip-reply, .type-instead, .current .btn, .hangul-field').count(), 'no button can silently pass or submit the example');
  ok(await p.locator('.current .ko-line').count() === 1, 'the greeting and reply share one phrase');
  const layout = await p.evaluate(() => ['.setting', '.situation', '.spoken-line', '.answer'].map((s) => document.querySelector(s)!.getBoundingClientRect().left));
  ok(Math.max(...layout) - Math.min(...layout) < 3, 'the situation, phrase and next action share a reading column');
  ok(!(await p.locator('.choice').count()) && /Hello!/.test(await p.locator('.translation').innerText()), 'a greeting is heard and explained before any quiz');
  ok(!(await p.locator('.top nav a:visible').count()) && !/romanization|I can read Hangul/i.test(await p.locator('main').innerText()), 'no navigation wall or reading decision');
  ok(!(await p.locator('textarea, input:not(#lookup)').count()), 'no prompt, test or form stands in the way');
  let reloaded = false;
  for (let i = 0; i < 60 && !(await p.locator('.finish').count()); i++) {
    if (await p.locator('.current .forward .btn').count()) {
      await p.click('.current .forward .btn');
    } else if (await p.locator('.name-ask').count()) await p.click('.name-ask button:has-text("Maya")');
    else if (await p.locator('.reply .answer').count()) {
      if (!reloaded) {
        await p.click('.mic'); await p.waitForSelector('.trouble');
        ok(/blocked|No microphone/.test(await p.locator('.trouble').innerText()), 'a refused microphone is explained and nothing breaks');
        ok(await p.locator('.skip-reply').isVisible() && await p.locator('.type-instead').isVisible(), 'a blocked mic exposes alternatives without moving forward');
        const before = await p.locator('.spoken-line .ko').innerText();
        await p.reload(); await p.waitForSelector('.mic'); reloaded = true;
        ok((await p.locator('.spoken-line .ko').innerText()) === before, 'reopening mid-scene returns to the same place');
      }
      if (await p.getByText('Show me a way', { exact: true }).isVisible()) await p.click('text=Show me a way');
      await skipSpeaking(p);
    } else if (await p.locator('.current > .ways .btn').count()) await p.click('.current > .ways .btn');
    else await p.waitForTimeout(150);
  }
  ok(await p.locator('.finish').count(), 'the scene finishes');
  ok(!(await p.locator('.margin .note').count()), 'grammar notes stayed closed throughout');
  const s = await saved();
  ok(s.introductions.hello && s.introductions.im && s.introductions.nice, 'encounters are available to revisit');
  ok(Object.keys(s.evidence).length === 0, 'listening, asking for meaning or using a model reports no speaking, reading, hearing or typing ability');
  await p.goto(url); ok(await p.locator('.lead-card').count(), 'returning goes to the desk, not the landing page');
  ok(!/\b(streak|XP|points|level up|overdue|due)\b/i.test(await p.locator('body').innerText()), 'no streaks, points or due counts');
  ok(outside.length === 0, `no request leaves this computer (${outside[0] ?? 'none'})`);
}, { context: { permissions: [] } });

test('an old interrupted lesson stays readable and the menu explains the tools', async ({ p, url, ok, seed, saved }) => {
  await seed(reader({ current: 'hello', scenes: { hello: { at: 7, touched: 1, log: [{ step: 5, ko: '저는 예요.', how: 'say' }] } } }));
  await p.goto(`${url}#/scene/hello`);
  await p.waitForSelector('.current .reply');
  ok(/Nice to meet you/.test(await p.locator('.prompt-line').innerText()), 'only the relevant exchange is shown by default');
  ok(await p.locator('.current .models .roman').count(), 'an old toggle does not remove help before readiness');
  await p.click('.earlier summary');
  const log = await p.locator('.earlier').innerText();
  ok(!log.includes('저는 예요') && log.includes('name was missing'), 'a dropped name is never taught back as valid Korean');
  await p.click('.menu-trigger');
  ok(await p.locator('#destinations a span:visible').count() >= 8, 'each destination gets a plain explanation');
  await p.keyboard.press('Escape');
  ok(!(await p.locator('#destinations').isVisible()), 'Esc closes the menu');
  await p.click('.menu-trigger');
  await p.click('#destinations a[href="#/you"]');
  await p.waitForSelector('.page h1');
  ok(!/I can read Hangul|Hide romanization|Show romanization/i.test(await p.locator('body').innerText()), 'no reading self-assessment in settings');
  await p.click('.mark'); await p.click('.lead-card .btn'); await p.waitForSelector('.reply');
  ok((await saved()).scenes.hello.at === 7, 'opening the menu, settings or home keeps the position');
  await p.click('.earlier summary'); await p.click('text=Start this lesson again');
  await p.waitForSelector('.spoken-line');
  ok((await saved()).scenes.hello.at === 0, 'a fresh walkthrough remains available');
}, { context: { viewport: { width: 1920, height: 1000 }, colorScheme: 'dark' } });

test('after hello, guide one name at a time without an exercise decision', async ({ p, url, ok, saved }) => {
  await p.goto(url); await p.click('.start .btn');
  await skipSpeaking(p);
  const name = await p.locator('.notice').innerText();
  ok(['지우', 'ji-u', 'Jiwoo'].every((w) => name.includes(w)), 'Korean, pronunciation and English spelling are connected');
  ok((await p.locator('.spoken-line .ko mark').innerText()) === '지우' && (await p.locator('.spoken-line .roman mark').innerText()) === 'ji-u', 'the name stands out in both scripts');
  ok(!/another example|stay with|Seoyeon/i.test(await p.locator('.current').innerText()), 'no detour or second unfamiliar name');
  await p.click('.teaching .btn'); await p.waitForSelector('.teaching');
  ok((await p.locator('.translation').innerText()) === 'What’s your name?', 'the main action stays with the conversation');
  await p.click('.teaching .btn'); await p.fill('#yourname', '   ');
  ok(await p.locator('.name-ask .btn').isDisabled(), 'a name made entirely of spaces cannot advance');
  await p.fill('#yourname', 'Ramsey'); await p.click('.name-ask .btn');
  const answer = await p.locator('.reply').innerText();
  ok(['램지', 'raem-ji', 'I’m Ramsey.'].every((w) => answer.includes(w)), 'the name keeps both spellings');
  await startTyping(p); await p.fill('.hangul-field input', '저는 예요.'); await p.keyboard.press('Enter');
  await p.waitForSelector('.verdict.wrong');
  ok((await saved()).scenes.hello.at === 5, 'a dropped name stays on the same turn with a repair');
  await p.click('text=Show me a way'); await p.click('.skip-reply');
  ok((await saved()).evidence.im.type.solo === 0, 'using a supplied example never claims an independent introduction');
});

test('the explanation arrives before the question and both parts of an ending tell the same story', async ({ p, url, ok, seed, saved }) => {
  await seed(reader({ current:'hello', scenes:{hello:{at:9,log:[],touched:1}},
    forms:{ 'hello.4':1 }, evidence:{ 'name-q':{ hear:{ ...solo(30,0), solo:8, cues:['hello.4','name-q.m1'] } } } }));
  await p.goto(url + '#/scene/hello');
  await p.waitForSelector('.current .notice');
  const clue = await p.locator('.current .notice').innerText();
  ok(/라고 합니다/.test(clue) && /예요/.test(clue) && /more formal/.test(clue), 'the new way of introducing yourself is compared to the old one without a click');
  ok((await p.locator('.spoken-line .ko mark').allTextContents()).join(' ') === '라고 합니다'
    && (await p.locator('.spoken-line .roman mark').innerText()) === 'ra-go ham-ni-da', 'the same expression is highlighted across two words in both scripts');
  for (const word of ['민호라고','합니다']) {
    await p.locator('.spoken-line .w').filter({hasText:word}).press('Enter');
    await p.waitForSelector('.margin .connection');
    ok(await p.locator('.word-head h2').innerText() === '라고 합니다' && /저는 지우예요/.test(await p.locator('.compare-line').innerText()), 'the word ' + word + ' explains the whole phrase and offers the earlier recording');
    await p.click('.margin .close');
  }
  ok((await saved()).scenes.hello.at === 9, 'lookup left the lesson in place');
  await p.click('.current > .ways .btn');
  await p.waitForSelector('.teaching .notice');
  ok(/성함이/.test(await p.locator('.notice').innerText()), 'familiarity with the everyday question cannot suppress the new polite form');
}, { context:{viewport:{width:1280,height:720}} });

test('ask about the current line without interrupting the lesson or sending learner history', async ({ p, c, url, ok, seed, saved }) => {
  const requests:any[] = [];
  let release: (() => void) | undefined;
  await c.route('**/api/explain', async (route:any) => {
    const body=route.request().postDataJSON();
    requests.push(body);
    if (body.question === 'Lost my connection?' && requests.filter(x => x.question === body.question).length === 1)
      return route.fulfill({ json:{text:''} });
    if (body.question === 'One more?') await new Promise<void>(r => { release = r; });
    await route.fulfill({ json:{text:'라고 합니다 is more formal.'} }).catch(()=>{});
  });
  await seed(reader({ current:'hello', scenes:{hello:{at:9,log:[],touched:1}},
    drafts:{'other':'a private draft'}, phrases:[{ko:'사과 주세요.',en:'private phrase',source:'own',id:'fruit',at:1}] }));
  await p.goto(url + '#/scene/hello');
  const field = p.locator('main .inline-question input');
  await field.fill('What is raggo hamnida?');
  await p.locator('.spoken-line .w').filter({hasText:'합니다'}).click();
  ok(requests.length === 0 && await p.locator('.ask:visible').count() === 1, 'opening a word and typing do not spend a request or show two inputs');
  await p.fill('.margin .ask input','Why hamnida?'); await p.click('.margin .ask-send');
  await p.waitForSelector('.margin .answered');
  ok(requests[0].selected === '합니다' && requests[0].context.includes('지우예요') && requests[0].line.includes('민호라고'), 'word question includes the clicked word, current sentence and familiar contrast');
  await p.click('.margin .close');
  ok(await field.inputValue() === 'What is raggo hamnida?', 'the inline draft is intact after lookup');
  await field.press('Enter'); await p.waitForSelector('main .answered');
  ok(/ra-go ham-ni-da/.test(await p.locator('main .answered').innerText()), 'the Korean in the answer includes a local pronunciation guide');
  await field.fill('Can I use either?'); await field.press('Enter');
  await p.waitForFunction(()=>document.querySelector('main .last-question')?.textContent?.includes('Can I use either?'));
  ok(requests[2]?.previous?.question === 'What is raggo hamnida?' && !requests[2].selected, 'a follow-up includes the previous exchange about this line');
  ok(!/private draft|private phrase|사과|hello\.8/.test(JSON.stringify(requests)) && !JSON.stringify(await saved()).includes('raggo'), 'no unrelated history went to the model and questions were kept out of progress');
  await field.fill('Lost my connection?'); await field.press('Enter'); await p.waitForSelector('main .ask-send:has-text("Try again")');
  ok(await field.inputValue() === 'Lost my connection?' && (await saved()).scenes.hello.at === 9,'a failed question can be retried on the same line');
  await p.click('main .ask-send'); await p.waitForFunction(()=>document.querySelector('main .last-question')?.textContent?.includes('Lost my connection?'));
  await field.fill('One more?'); await field.press('Enter'); await p.waitForSelector('main .ask .wait');
  await p.locator('main .ask').evaluate((f:HTMLFormElement)=>f.requestSubmit());
  await p.click('.current > .ways .btn'); await p.waitForSelector('.teaching .notice');
  release?.();
  ok(requests.length === 6 && !await p.locator('main .answered').count() && await field.inputValue() === '', 'no duplicate call, no stale answer or draft on the next line');
}, { url:canned.url, context:{viewport:{width:1280,height:720}} });

test('recognition varies one familiar line on its own, including after a pause', async ({ p, c, url, ok, seed, saved }) => {
  await c.addInitScript(() => { HTMLMediaElement.prototype.play = function () { setTimeout(() => this.dispatchEvent(new Event('ended')), 5); return Promise.resolve(); }; });
  for (const s of SCENES) {
    const at = s.steps.findIndex((x) => 'id' in x && transfers[x.id]);
    const step = s.steps[at];
    if (step?.kind !== 'catch' && step?.kind !== 'read') throw Error('Missing listening check in ' + s.id);
    const variant = transfers[step.id];
    await seed(reader({ current: s.id, scenes: { [s.id]: { at, log: [], touched: 1 } }, evidence: { [step.item]: { say: solo(4, 0) } } }));
    await p.goto(`${url}#/scene/${s.id}`);
    ok((await p.locator('.teaching .translation').innerText()) === step.line.en, step.id + ' stays grounded in the original conversation');
    ok(await p.locator('.teaching .forward button:not(.why)').count() === 1, step.id + ' has one prescribed next step');
    await p.getByRole('button', { name: 'Listen for a change' }).click();
    await p.waitForSelector('.choice');
    if (s.id === 'hello') {
      ok((await p.locator('.transcript .ko').innerText()) === '저는 마야예요.', 'only the name changes');
      await p.click('.leave'); await p.click('.lead-card .btn'); await p.waitForSelector('.choice');
      ok((await saved()).scenes.hello.followup === variant.cue, 'the same exchange survives pause and resume');
    }
    await p.getByRole('button', { name: variant.options[0], exact: true }).click();
    await p.waitForSelector('.meaning');
    ok((await p.locator('.translation').innerText()) !== step.line.en, step.id + ' uses a different line for transfer');
    if (s.id === 'hello') {
      await p.click('.guessed');
      ok(!(await saved()).evidence.im.hear, 'a correct guess is still just an encounter');
    } else await p.click('.forward .btn');
  }
});

test('no sound or blocked playback cannot produce listening credit', async ({ p, c, url, ok, seed, saved }) => {
  await c.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.reject(new Error('no output')); });
  await seed(reader({ current: 'hello', scenes: { hello: { at: 3, touched: 1, log: [], followup: 'im.name' } } }));
  await p.goto(`${url}#/scene/hello`); await p.waitForSelector('.meaning');
  ok(!await p.locator('.choice').count() && /Maya/.test(await p.locator('.translation').innerText()), 'a silent exercise gives the meaning instead of a guessing game');
  await p.click('.forward .btn');
  ok(!(await saved()).evidence.im, 'no listening observation is recorded');
});

test('every lesson is usable without guessing, typing or recording', async ({ p, c, url, ok, seed, saved }) => {
  const onScreen = async (selector:string) => {
    const y = await p.locator(selector).first().evaluate((el:Element) => el.getBoundingClientRect().bottom + scrollY);
    if (y > 720) throw Error(`Primary action below the desktop viewport (${y}): ${await p.locator('.current').innerText()}`);
  };
  await c.addInitScript(() => { HTMLMediaElement.prototype.play = function () { setTimeout(() => this.dispatchEvent(new Event('ended')), 5); return Promise.resolve(); }; });
  for (const s of SCENES) {
    await seed({ ...fresh('en-ko'), current: s.id, scenes: { [s.id]: { at: 0, log: [], touched: 1 } } });
    await p.goto(`${url}#/scene/${s.id}`);
    await p.waitForSelector('.current');
    for (const st of s.steps) {
      if (st.kind === 'aside') continue;
      if (st.kind === 'line') { await onScreen('.current > .ways .btn'); await p.click('.current > .ways .btn'); continue; }
      if (st.kind === 'catch' || st.kind === 'read') {
        if (st.id === 'hello.1') continue; // The greeting and reply share the first screen.
        await onScreen('.teaching .forward .btn'); await p.click('.teaching .forward .btn');
        continue;
      }
      await p.waitForSelector('.reply');
      if (await p.locator('.name-ask').count()) {
        await p.click('.sample-names button:has-text("Ben")');
        await p.reload(); await p.waitForSelector('.models');
      }
      if (await p.getByText('Show me a way', { exact: true }).isVisible()) await p.click('text=Show me a way');
      await onScreen('.reply :is(.mic, .type-instead)');
      await skipSpeaking(p);
    }
    await p.waitForSelector('.finish');
    const l = await saved();
    ok(l.scenes[s.id].finished && !Object.keys(l.evidence).length && !l.prefs.name, s.id + ' completes without claiming any proficiency or adopting borrowed names');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), s.title + ' fits the screen');
  }
}, { context: { viewport: { width: 1280, height: 720 } } });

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
  await p.goto(`${url}#/scene/here`); await startTyping(p);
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
  await p.waitForSelector('.earlier .said.mine', { state: 'attached' });
  const e = (await saved()).evidence.stay.type;
  ok(e.missed === 1 && e.helped === 1, 'the repair counts, as something done with help');
});

test('same answer, with and without help, leads to different practice', async ({ p, c, url, ok }) => {
  const run = async (help: boolean) => {
    const q = await c.newPage(); await q.goto(url);
    await q.evaluate(([k, l]: any) => localStorage.setItem(k, l), [KEY, JSON.stringify(reader({ current: 'coffee', evidence: { juseyo: { say: solo(4, 0) } }, scenes: { coffee: { at: 2, log: [], touched: 1 } } }))]);
    await q.reload(); await q.goto(`${url}#/scene/coffee`); await startTyping(q);
    if (help) await q.click('text=Show me a way');
    await q.fill('.hangul-field input', '커피 하나 주세요'); await q.keyboard.press('Enter'); await q.waitForSelector('.earlier .said.mine', { state: 'attached' });
    // One day later.
    await q.evaluate(([k, d]: any) => { const l = JSON.parse(localStorage.getItem(k)!); for (const r of Object.values<any>(l.evidence)) for (const e of Object.values<any>(r)) e.at -= d; localStorage.setItem(k, JSON.stringify(l)); }, [KEY, DAY]);
    await q.reload(); await q.goto(`${url}#/practice`); await q.click('.review-options summary'); await q.click('.chip:has-text("Writing")'); await q.waitForTimeout(200);
    const text = await q.locator('.now').innerText(); await q.close(); return text;
  };
  const alone = await run(false), helped = await run(true);
  ok(/Nothing here needs going over/.test(alone), 'unaided: it’s left alone');
  ok(/had some help/.test(helped), 'with help: it comes back, and says why');
  await p.close();
});

test('Hangul teaches both examples, plays their real clips and restores the same question', async ({ p, c, url, ok, saved }) => {
  await c.addInitScript(() => {
    const original = HTMLMediaElement.prototype.play;
    (window as any).heard = [];
    HTMLMediaElement.prototype.play = function () {
      this.addEventListener('ended', () => (window as any).heard.push(this.currentSrc), {once:true});
      return original.call(this);
    };
  });
  for (const part of LETTER_PARTS) {
    await p.goto(url+'#/letters/'+part.id);
    await p.waitForFunction((h:string) => document.querySelector('h1')?.textContent === h, part.title);
    for (let i=0; i<12 && !(await p.locator('.compare-sounds').count()); i++) {
      if (i === 0) ok(!await p.locator('.choice').count() && await p.locator('main .btn').count() === 1, part.id + ' starts with one next step');
      if ((await p.locator('.sound-next .btn').innerText()).includes('Hear two words')) await p.evaluate(() => { (window as any).heard = []; });
      await p.click('.sound-next .btn');
    }
    await p.waitForFunction(() => (window as any).heard.length >= 2);
    ok(await p.evaluate(() => new Set((window as any).heard).size === 2), part.id + ' both recordings reached the end');
    const pair = await p.locator('.compare-sounds li .en').allTextContents();
    await p.click('.sound-next .btn'); await p.waitForSelector('.choice');
    const words = await p.locator('.choice').allTextContents();
    ok(pair.length === 2 && words.length === 2 && words.every((x:string) => pair.some((meaning:string) => x.includes(meaning))), part.id + ' questions use only words just taught');
    if (part === LETTER_PARTS[0]) {
      const here = (await saved()).letters;
      await p.click('.leave'); await p.waitForSelector('.lead-card'); await p.reload(); await p.click('text=Resume Hangul');
      await p.waitForSelector('.choice');
      ok(here.cue === (await saved()).letters.cue, 'the same recording is offered after a pause');
    }
    if (part === LETTER_PARTS[2]) {
      await p.goto(url+'#/letters'); await p.reload(); await p.waitForSelector('.choice');
      ok((await p.locator('h1').innerText())===part.title,'the menu resumes a later group of sounds');
    }
    await p.click('.explain'); await p.click('.forward .btn'); await p.waitForSelector('.finish');
    ok(!(await saved()).letters && !(await saved()).evidence[part.item], 'a reveal gives no independent credit');
    if (part === LETTER_PARTS[2]) {
      await p.reload(); await p.waitForSelector('.finish');
      ok((await p.locator('h1').innerText())===part.title && (await p.locator('.finish a').innerText()).includes(LETTER_PARTS[3].title),
        'clearing the question preserves the right ending and its next section after a reload');
    }
  }
});

test('a guided conversation keeps the question and draft, then steps back once an order is familiar', async ({ p, url, ok, seed, saved }) => {
  await p.goto(url + '#/talk/cafe');
  await p.waitForSelector('.active-turn .theirs .en');
  ok(await p.locator('.answer > .models .ko-line').count() === 1 && await p.locator('.mic').isVisible(), 'a newcomer gets one reply and a mic');
  const first = await p.locator('.active-turn .theirs .ko').innerText();
  await startTyping(p); await p.fill('.hangul-field input', '아이스');
  await p.click('.setting .leave');
  await p.waitForSelector('.lead-card'); await p.reload();
  await p.click('text=Resume conversation'); await p.waitForSelector('.hangul-field input');
  ok((await p.locator('.active-turn .theirs .ko').innerText()) === first && (await p.inputValue('.hangul-field input')) === '아이스', 'the same question and unfinished answer survive a reload');
  await p.fill('.hangul-field input', '아이스 라떼 하나 주세요'); await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelectorAll('.theirs').length > 1);
  const l = await saved();
  ok(l.evidence.juseyo.type.helped === 1 && !l.evidence.juseyo.type.solo && !JSON.stringify(l.rehearsal).includes('라떼') && !Object.keys(l.drafts).length, 'showing an example counts as support, only the position is saved');
  await p.click('text=Start over'); await p.waitForSelector('text=Show me a way');
  ok(!(await p.locator('.answer > .models').count()), 'room to try without copying');
  await startTyping(p); await p.fill('.hangul-field input', '아이스 라떼 하나 주세요'); await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelectorAll('.theirs').length > 1);
  ok((await saved()).evidence.juseyo.type.solo === 1, 'an unaided order counts');
});

test('a review draft reopens on the very same prompt after a lesson detour', async ({ p, url, ok, seed, saved }) => {
  await seed(reader({ introductions:{ hello:1 }, current:'coffee', scenes:{coffee:{at:2,touched:1,log:[]}} }));
  await p.goto(url+'#/practice');
  await p.click('.review-options summary'); await p.click('.chip:has-text("Writing")');
  await p.waitForSelector('.hangul-field input'); await p.fill('.hangul-field input','안');
  const before = await saved(), prompt = await p.locator('.reply .asked').innerText();
  await p.click('.leave'); await p.waitForSelector('.lead-card'); await p.reload();
  await p.click('text=Resume review'); await p.waitForSelector('.hangul-field input');
  ok((await p.inputValue('.hangul-field input')) === '안' && (await p.locator('.reply .asked').innerText()) === prompt, 'same Korean draft and task');
  ok((await saved()).review.cue === before.review.cue && (await saved()).current === 'coffee', 'the original lesson is still available');
});

test('walkthrough · bring a custom order through a lesson, saved phrases and the conversation', async ({p,url,ok,seed,saved}) => {
  const en = 'Can I get an iced decaf latte with oat milk, please?';
  const ko = '디카페인 아이스 라떼 한 잔 주세요. 우유는 오트 밀크로 바꿔 주세요.';
  const sent:string[] = [];
  p.on('request',(r:any) => { if (r.method()==='POST') sent.push(r.postData() ?? ''); });
  await seed(reader({current:'coffee',scenes:{coffee:{at:2,touched:Date.now(),log:[]}}}));
  await p.goto(url+'#/scene/coffee');
  await p.click('text=Say it my way');
  await p.fill('.my-words input',en);
  await p.click('.my-words form .btn');
  ok(await p.locator('.demonstration .ko-line > .ko').innerText()===ko,'the whole idea replaces the demonstration');
  await p.click('text=Save my phrase');
  ok((await saved()).phrases[0].ko === ko && !sent.some(t=>t.includes('디카페인') || t.includes(en)), 'a known request needs no provider or automatic personal audio');
  await startTyping(p); await p.fill('.hangul-field input',ko); await p.keyboard.press('Enter');
  await p.waitForSelector('.lesson-line');
  const l = await saved();
  ok(l.evidence.juseyo.type.helped===1 && !l.evidence.juseyo.type.solo, 'a new example is support');
  ok((await p.locator('.current').innerText()).includes('더 필요한') && !l.evidence.choose, 'the lesson skips the answered temperature question without inventing credit');
  await p.goto(url+'#/own/say/'+l.phrases[0].id);
  await startTyping(p); await p.fill('.hangul-field input',ko); await p.keyboard.press('Enter');
  await p.click('text=Order it at the café');
  await p.waitForSelector('.talk .asked .meaning');
  ok((await p.locator('.talk .asked .meaning').innerText())===en && !await p.locator('.answer > .models').count(),
    'after practice the conversation invites recall of my meaning before showing the words');
  await p.reload(); await p.click('text=Show my phrase'); await p.waitForSelector('.answer > .models');
  ok((await p.locator('.answer > .models').innerText()).includes(ko),'the matching conversation opens with this exact reply');
  if (await p.locator('.without-mic').isVisible()) await p.click('.without-mic');
  await p.click('.answer > .models .use');
  await p.waitForSelector('.last-reply');
  ok(/oat milk/.test(await p.locator('.active-turn').innerText()) && (await saved()).rehearsal.at==='here','their reply acknowledges the customization and asks a new question');
  await p.click('.active-turn .ack summary');
  ok((await p.locator('.active-turn .ack .what').innerText()).includes('오트 밀크') && await p.isVisible('.active-turn .ack .slower'),'the confirmation itself is available to hear and read');
  ok(!(await saved()).evidence.juseyo.say,'selecting a phrase earns no speech credit');
});

test('walkthrough · asking for slower speech immediately replays the same question', async ({p,c,url,ok,seed,saved}) => {
  await c.addInitScript(()=>{
    (window as any).rates=[];
    HTMLMediaElement.prototype.play=function(){
      (window as any).rates.push([this.src,this.playbackRate]);
      return Promise.resolve();
    };
  });
  await seed(reader()); await p.goto(url+'#/talk/cafe');
  await p.waitForSelector('.active-turn .theirs .play.on');
  await p.click('.active-turn .theirs .slower');
  const rates=await p.evaluate(()=>(window as any).rates);
  ok(rates.length===2 && rates[0][0]===rates[1][0] && rates[0][1]===1 && rates[1][1]<1,'Slower while playing restarts at a lower speed');
  await p.click('.active-turn .theirs .play.on');
  ok(!Object.keys((await saved()).evidence).length,'hearing the question again makes no assessment');
});

test('walkthrough · change what the example means without answering for the learner', async ({p,url,ok,seed,saved}) => {
  await seed(reader({current:'coffee',scenes:{coffee:{at:4,touched:Date.now(),log:[]}}}));
  await p.goto(url+'#/scene/coffee');
  await p.click('button.change-example');
  await p.reload();
  ok((await p.locator('.demonstration').innerText()).includes('아이스') && !(await saved()).evidence.choose,
    'the iced example survives a pause without being sent');
  await startTyping(p);
  ok((await p.locator('.key-guide').innerText()).includes('아'),'the typing guide follows the new meaning');
  await p.fill('.hangul-field input','아이스로 주세요'); await p.keyboard.press('Enter');
  await p.waitForSelector('.lesson-line');
  const l=await saved();
  ok(!l.drafts['example:coffee.4'] && l.evidence.choose.type.helped===1 && !l.evidence.choose.say,
    'only the typed answer counts, with help');
});

test('walkthrough · switch examples in a guided conversation and keep a draft', async ({p,url,ok,seed,saved}) => {
  await seed(reader({rehearsal:{id:'cafe',at:'temp',line:0,vars:{},help:true,touched:Date.now()}}));
  await p.goto(url+'#/talk/cafe'); await startTyping(p);
  await p.fill('.hangul-field input','아');
  await p.click('button.change-example'); await p.reload();
  ok((await p.locator('.answer > .models').innerText()).includes('아이스') && await p.locator('.hangul-field input').inputValue()==='아',
    'a change of example keeps the person’s own draft intact');
  ok((await saved()).rehearsal.at==='temp' && !(await saved()).evidence.choose,'nothing said on the learner’s behalf');
  await p.fill('.hangul-field input','아이스로 주세요'); await p.keyboard.press('Enter');
  await p.waitForSelector('.last-reply');
  const l=await saved();
  ok(!l.drafts['example:talk:cafe:temp'] && l.evidence.choose.type.helped===1 && !l.evidence.choose.say,'changed example was help');
});

test('walkthrough · bring an idea from home, pause, and use the saved reply in context', async ({p,url,ok,seed,saved}) => {
  await p.setViewportSize({width:1280,height:720});
  await seed(reader({introductions:{hello:1}})); await p.goto(url+'#/');
  const phrase='My mom loved the stew.';
  await p.fill('#idea',phrase);
  const top=await p.locator('.lead-card .btn').innerText();
  await p.reload(); await p.waitForSelector('.home .say input');
  ok(await p.inputValue('#idea')===phrase && top===await p.locator('.lead-card .btn').innerText(),'the lesson stays primary and the English is still here');
  ok(await p.locator('.home .say input').evaluate((el:HTMLElement)=>el.getBoundingClientRect().bottom<=innerHeight),'the personal field is visible on a short desktop');
  await p.click('.home .say .btn'); await p.waitForSelector('.result');
  ok(!(await saved()).drafts.homeIdea && await p.inputValue('#own-idea')===phrase,'one copy of the current idea');
  await p.click('text=Save for later'); await p.click('.mark'); await p.click('.say a');
  await p.waitForSelector('.kept li');
  ok((await p.locator('.kept').innerText()).includes(phrase) && !await p.locator('.idea').count(),'no unrelated composer on the saved list');
  await p.click('.kept .remove'); await p.click('.remove-choice :text("Keep it")');
  await p.click('text=Say how it went');
  ok((await p.locator('.answer > .models').innerText()).includes('엄마가 찌개를 정말 좋아하셨어요.') && (await saved()).rehearsal.at==='how','start at the moment where the actual words belong');
});

test('walkthrough · join a greeting, my name and a real ending, with the same voice throughout', async ({p,c,url,ok,seed,saved}) => {
  let calls = 0;
  p.on('request',(r:any)=>{ if (/api\/(phrase|speak)/.test(r.url())) calls++; });
  await c.addInitScript(() => {
    const original = HTMLMediaElement.prototype.play;
    (window as any).heard = [];
    HTMLMediaElement.prototype.play = function () {
      this.addEventListener('ended', () => (window as any).heard.push(this.currentSrc), {once:true});
      return original.call(this);
    };
  });
  await seed(reader({prefs:{voice:'low'}})); await p.goto(url+'#/own');
  for (const [idea,end] of [['Hello, I’m Jordan. I’m glad to meet you.','만나서 반가워요.'],['Hello, I’m Jordan. It’s nice to meet you too.','저도 반가워요.']]) {
    await p.fill('#own-idea',idea); await p.click('.idea .btn');
    const parts=['안녕하세요.','저는 조던이에요.',end];
    ok(await p.locator('.result .big-line .ko-line > .ko').innerText()===parts.join(' '),'all three parts stay together');
    await p.click('.result .phrase-parts summary');
    ok(await p.locator('.result .phrase-parts li .play').count()===3,'each part has audio');
    await p.evaluate(()=>{(window as any).heard=[];});
    await p.click('.result .big-line .play');
    await p.waitForFunction(()=>(window as any).heard.length===3);
    const heard:string[]=await p.evaluate(()=>(window as any).heard);
    ok(parts.every((s,i)=>heard[i]?.endsWith(clipName('you-low',s)+'.mp3')),'all three recordings played to the end in order');
  }
  await p.click('text=Keep this phrase and say it'); await skipSpeaking(p);
  await p.click('text=Introduce yourself'); await p.waitForSelector('.talk .answer > .models');
  ok(!calls && (await p.locator('.talk .answer > .models').innerText()).includes('저도 반가워요.'),'no provider, same ending in conversation');
  ok(!(await saved()).evidence.im,'hearing an introduction is not independent speech');
});

test('walkthrough · a name and interest stay together through the next question', async ({p,url,ok,saved}) => {
  const idea='My name is Ben. I like to cook.', ko='저는 벤이에요. 요리를 좋아해요.';
  await p.goto(url+'#/own'); await p.fill('#own-idea',idea); await p.click('.idea .btn');
  await p.click('text=Keep this phrase and say it'); await skipSpeaking(p);
  await p.click('text=Introduce yourself'); await p.waitForSelector('.talk .answer > .models');
  ok((await p.locator('.talk .answer > .models').innerText()).includes(ko),'both parts are there to use');
  await startTyping(p); await p.fill('.hangul-field input',ko); await p.click('.type-row .btn:has-text("Send reply")');
  await p.waitForSelector('.talk .asked:has-text("Tell her why you like it")'); await p.reload();
  await p.waitForSelector('.talk .asked:has-text("Tell her why you like it")');
  const l=await saved();
  ok(l.rehearsal.at==='more' && l.rehearsal.line===0,'the next question follows the interest, even after a break');
  ok(!l.prefs.name && !l.evidence.like && !l.evidence.from && !l.evidence.job && l.evidence.im.type.helped===1,'one supported introduction, no inferred profile or credit for skipped questions');
});

test('walkthrough · a saved introduction replaces a stock example without setting the learner’s name', async ({p,url,ok,seed,saved}) => {
  const ko='안녕하세요. 저는 조던이에요. 만나서 반가워요.', en='Hello, I’m Jordan. I’m glad to meet you.';
  const phrases=[{id:'demo',ko,en,idea:en,at:1,source:'frame'}];
  const rehearsal={id:'table',at:'hello',vars:{},line:0,touched:1,help:true};
  await seed(reader({phrases,rehearsal})); await p.goto(url+'#/talk/table');
  const demo=await p.locator('.answer > .models').innerText();
  ok(demo.includes(ko) && !demo.includes('Ben') && !((await saved()).prefs.name),'saved example, no inferred identity');
  await seed(reader({prefs:{name:'마야',displayName:'Maya'},phrases,rehearsal})); await p.goto(url+'#/talk/table');
  ok((await p.locator('.answer > .models').innerText()).includes('Maya'),'an explicit preference always wins');
});

test('walkthrough · an order for one can become an order for two by choice', async ({p,url,ok,seed,saved}) => {
  const idea='Could I get one decaf latte with oat milk over ice, please?';
  const ko='디카페인 아이스 라떼 두 잔 주세요. 우유는 오트 밀크로 바꿔 주세요.';
  await seed(reader({current:'coffee',scenes:{coffee:{at:9,touched:Date.now(),log:[]}}}));
  await p.goto(url+'#/scene/coffee'); await p.click('text=Say it my way');
  ok(!await p.isVisible('.demonstration') && !await p.isVisible('.mic'),'no competing task when writing an idea');
  await p.fill('.my-words input',idea); await p.click('.my-words form .btn');
  const offer=await p.locator('.my-words .separate').innerText();
  ok(offer.includes('한 잔') && offer.includes('two cups') && offer.includes('오트 밀크'),'the one-cup order stays intact with an explanation');
  await p.click('text=Practise my order for two'); await p.reload();
  ok((await p.locator('.demonstration .ko-line > .ko').innerText())===ko && !Object.keys((await saved()).evidence).length,'only the quantity changed, nothing sent');
  await startTyping(p); await p.fill('.hangul-field input',ko); await p.keyboard.press('Enter');
  await p.waitForFunction(()=>!document.querySelector('.my-words :is(form,.separate)') && !document.querySelector('.step.reply .demonstration'));
  const l=await saved();
  ok(l.evidence.count?.type?.helped===1 && !l.evidence.count.type.solo && !l.evidence.choose,'help, quantity and temperature are separate');
});

test('walkthrough · take a story to a different conversation without losing either place', async ({p,url,ok,seed,saved}) => {
  const en='I made your kimchi jjigae with my mom, and she loved it.';
  const ko='알려 주신 레시피로 엄마랑 김치찌개를 끓였는데 엄마가 정말 좋아하셨어요.';
  await seed(reader({phrases:[{ko,en,idea:en,source:'frame',id:'soup',at:1}]}));
  await p.goto(url+'#/talk/plans'); await p.click('.saved-replies summary');
  const before=(await saved()).rehearsal;
  await p.click('.carry button.use:has-text("Tell a friend about it")'); await p.waitForURL('**/#/talk/monday');
  await p.waitForSelector('.talk .answer > .models');
  ok((await p.locator('.talk .answer > .models').innerText()).includes(ko),'a saved story reaches the matching question');
  await p.click('.without-mic'); await p.click('.answer > .models .use'); await p.waitForSelector('.active-turn .ack');
  const l=await saved();
  ok(l.rehearsal.at==='again' && (await p.locator('.active-turn .ack').innerText()).includes('glad') && !l.evidence.did,'the response follows what happened, no credit for a click');
  await p.reload(); await p.goto(url+'#/talk/plans'); await p.waitForSelector('.talk .step.reply');
  const back=await saved();
  ok(back.rehearsal.at===before.at && back.rehearsal.line===before.line && back.pausedTalks.some((x:any)=>x.id==='monday' && x.at==='again'),'both exact positions survive');
});

test('walkthrough · an unknown clause stays in the learner’s words until they supply a translation', async ({p,url,ok,seed,saved}) => {
  const en='Hello. My name is Claire. I lost my favourite yellow spoon.';
  const ko='안녕하세요. 저는 클레어예요. 제일 아끼는 노란 숟가락을 잃어버렸어요.';
  await seed(reader()); await p.goto(url+'#/own'); await p.fill('#own-idea',en); await p.click('.idea .btn');
  await p.waitForSelector('.known-parts');
  ok((await p.locator('.known-parts').innerText()).includes('Save and practise just') && !(await saved()).phrases.length,'available parts are labelled and never automatically saved');
  await p.reload(); ok(await p.inputValue('#own-idea')===en,'the original English survived');
  await p.click('.idea .btn'); await p.click('.translation-help summary'); await p.fill('.translation-help input',ko);
  await p.click('text=Save and practise my translation'); await p.waitForSelector('.step.reply .demonstration');
  const phrase=(await saved()).phrases[0];
  ok(phrase.ko===ko && phrase.en===en && phrase.source==='own','a supplied translation is credited to its author');
});

test('walkthrough · pause with my own idea, resume without resending, then finish', async ({p,url,ok,seed,saved}) => {
  let calls=0;
  const idea='I like cooking because it reminds me of my family.';
  const ko='가족이 생각나서 요리를 좋아해요.';
  await p.route('**/api/status',(r:any)=>r.fulfill({json:{llm:'fixture',stt:false,tts:false,disk:false}}));
  await p.route('**/api/phrase',(r:any)=>{
    calls++;
    return r.fulfill({json:{ko,en:idea,note:'',caution:'',pieces:[],variations:[]}});
  });
  await seed(reader({current:'like',scenes:{like:{at:2,touched:Date.now(),log:[]}}}));
  await p.goto(url+'#/scene/like'); await p.click('text=Say it my way');
  await p.fill('.my-words input',idea); await p.reload();
  ok(await p.locator('.my-words input').inputValue()===idea && !calls,'restoring English does not send the draft');
  await p.click('.my-words form .btn');
  await p.waitForSelector('.my-words :text("Save my phrase")');
  await p.reload();
  ok(await p.locator('.demonstration .ko-line > .ko').innerText()===ko && calls===1,'the exact translation survives without a second call');
  await startTyping(p); await p.fill('.hangul-field input',ko); await p.keyboard.press('Enter');
  await p.waitForSelector('.lesson-line');
  const l=await saved();
  ok(!Object.keys(l.drafts).some(k=>k.endsWith('like.2')) && !l.phrases.length && l.evidence.like.type.helped===1,'finishing clears just the draft and records support');
});

test('walkthrough · a missing Shift in a name can be fixed without starting over', async ({p,url,ok,seed,saved}) => {
  await seed(reader({current:'hello',prefs:{name:'클레어',displayName:'Claire'},scenes:{hello:{at:5,touched:Date.now(),log:[]}}}));
  await p.goto(url+'#/scene/hello'); await startTyping(p);
  const field=p.locator('.hangul-field input');
  await field.fill('저는 클레어'); await p.keyboard.press('d');
  ok((await p.locator('.shift-tip').innerText()).includes('press P'),'Shift and the physical key are explicit');
  await p.click('.key-guide button.next');
  ok(await field.inputValue()==='저는 클레어예','a click types exactly the shifted vowel');
  await field.fill('저는 클레어에요'); await p.keyboard.press('Enter');
  await p.click('text=Change it');
  ok(await field.inputValue()==='저는 클레어에요','the whole draft survives comparison');
  await p.click('.fix-shift');
  ok(await field.inputValue()==='저는 클레어예요' && !(await saved()).evidence.im,'one-key repair waits for an explicit send');
  await p.click('text=Send reply'); await p.waitForSelector('.lesson-line');
  ok((await saved()).evidence.im.type.helped===1,'a repaired name counts as supported writing');
});

test('walkthrough · the personal editor catches a missed Shift without policing intentional edits', async ({p,url,ok,seed,saved}) => {
  await seed(reader({prefs:{typing:'app'}})); await p.goto(url+'#/own');
  await p.fill('#own-idea','I’m Claire.'); await p.click('.idea .btn');
  await p.click('text=Change the Korean yourself');
  const input=p.locator('#edit-korean');
  await input.fill(''); await p.keyboard.type('wjsms zmffpdjdpdy');
  ok(await input.inputValue()==='저는 클레어에요' && (await p.innerText('.edit .hint')).includes('Shift + P'),'a precise hint at the point of editing');
  await p.click('text=Use suggested spelling');
  ok((await p.innerText('.big-line')).includes('클레어예요') && !(await saved()).phrases.length,'the fix does not save on its own');
  await p.click('text=Change the Korean yourself'); await input.fill('저는 클레어입니다.');
  await p.keyboard.press('Enter'); await p.click('text=Save for later');
  const phrase=(await saved()).phrases[0];
  ok(phrase.ko==='저는 클레어입니다.' && phrase.source==='own','the editor preserves a deliberate rewrite and its source');
});

test('walkthrough · a brief counter reply works through the English field and the next real turn', async ({p,url,ok,seed,saved}) => {
  await seed(reader({rehearsal:{id:'cafe',at:'here',line:1,vars:{},help:true,touched:Date.now()}}));
  await p.goto(url+'#/talk/cafe'); await p.click('text=Say it my way');
  await p.fill('.my-words input','For here, please'); await p.click('.my-words form .btn');
  ok((await p.innerText('.answer > .models')).includes('먹고 갈게요.'),'a counter reply can be short');
  await startTyping(p); await p.fill('.hangul-field input','먹고 갈게요.'); await p.keyboard.press('Enter');
  await p.waitForSelector('.last-reply');
  const l=await saved();
  ok(l.rehearsal.at==='else' && !l.rehearsal.vars.togo && l.evidence.stay.type.helped===1,'stay advances, takeout was not requested');
});

test('walkthrough · pause between clauses and recover a short microphone transcript', async ({p,c,url,ok,seed,saved}) => {
  await c.addInitScript(() => {
    (window as any).SpeechRecognition = class {
      continuous=false;
      onresult?:(e:unknown)=>void;
      onend?:()=>void;
      start() { (window as any).listening=this; }
      say(...parts:string[]) { this.onresult?.({results:parts.map(transcript=>[{transcript}])}); }
      stop() { this.onend?.(); }
      abort() { this.onend?.(); }
    };
  });
  await seed(reader({current:'change',scenes:{change:{at:5,log:[],touched:Date.now()}}}));
  await p.goto(url+'#/scene/change');
  const start=async()=>{ await p.locator('button.mic').click(); await p.waitForSelector('.mic.on'); };
  await start();
  const first='토요일은 좀 어려워요.',second='일요일은 어때요?';
  ok(await p.evaluate(() => (window as any).listening.continuous),'a pause does not have to end this turn');
  await p.evaluate((phrase:string) => (window as any).listening.say(phrase),first);
  await p.click('.mic.on');
  await p.waitForSelector('.part-heard');
  ok((await p.locator('.part-heard').innerText()).includes(first) && !(await saved()).evidence.reschedule,'only a fragment was heard, with no mistake or progress recorded');
  await start();
  await p.evaluate((a:string) => (window as any).listening.say(a),first);
  ok(await p.locator('.mic.on').isVisible(),'still listening after the first part');
  await p.evaluate((parts:string[]) => (window as any).listening.say(...parts),[first,second]);
  await p.click('.mic.on'); await p.waitForSelector('.heard');
  ok((await p.locator('.heard .ko-line > .ko').innerText())===first+' '+second,'both parts appear once in the transcript');
  await p.click('.heard .btn');
  const record=await saved();
  ok(record.evidence.reschedule?.say?.helped===1 && record.scenes.change.log.at(-1)?.ko===first+' '+second,'only the final complete answer counts');
}, {browser:talking});

test('walkthrough · copied pronunciation, physical keys, alternate answers and quiet recovery', async ({p,url,ok,saved}) => {
  await p.setViewportSize({width:1366,height:768});
  await p.goto(url); await p.click('text=Start learning Korean'); await startTyping(p);
  const field=p.locator('.hangul-field input');
  await p.evaluate(() => document.fonts.ready);
  for (const sel of ['.retry-mic','.type-row .btn','.board .next']) {
    const b=await p.locator(sel).boundingBox();
    ok(b && b.y+b.height<=768,sel+' is in view');
  }
  for (const [key,letter] of [['d','ㅇ'],['k','ㅏ'],['s','ㄴ']]) {
    ok((await p.locator('.board .next b').innerText())===letter, 'next key is '+letter);
    await field.press(key);
  }
  ok(await field.inputValue()==='안','the first three keys compose the intended syllable');
  await field.press('Backspace'); ok(await field.inputValue()==='아','backspace undoes a single letter');
  await field.fill(''); await field.pressSequentially('an-nyeong-ha-se-yo');
  await p.getByRole('button',{name:'Use Hangul',exact:true}).click();
  ok(/^안녕하세요/.test(await field.inputValue()) && !(await saved()).evidence.hello,'the learner sees the conversion before submitting');
  await p.click('text=Send reply'); await p.waitForSelector('.lesson-line');
  const row = (await saved()).evidence.hello;
  ok(row.type.helped===1 && !row.type.solo && !row.say,'the conversion counts only as supported writing');
});

test('walkthrough · even an immediate pause or skip keeps the right review place', async ({p,ok,seed,saved}) => {
  await seed(reader({introductions:{hello:1}}));
  await p.waitForSelector('main.home');
  // Act as soon as the new controls exist, before the next paint. Waiting for
  // a normal Playwright click would mask a deferred bookmark overwriting it.
  const cue = await p.evaluate((key:string) => new Promise<string | undefined>((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(new Error('The first review prompt never appeared')),5000);
    const ready = new MutationObserver(()=>{
      const skip = document.querySelector<HTMLButtonElement>('.practice .now .after .link');
      if (!skip) return;
      ready.disconnect();
      clearTimeout(timeout);
      const showing = JSON.parse(localStorage.getItem(key)!).review?.cue;
      skip.click();
      resolve(showing);
    });
    ready.observe(document,{childList:true,subtree:true});
    location.hash = '#/practice';
  }),KEY);
  await p.waitForSelector('.now.empty');
  const end = await saved();
  ok(!!cue && end.rounds[0].recent[0].cue === cue,'the question was saved before its controls were usable');
  ok(!end.review && !end.evidence.hello,'skipping removes the place without adding evidence');
  await p.reload(); await p.waitForSelector('.now.empty');
  ok(!(await saved()).review,'the skipped question stays skipped after a reload');
});

test('walkthrough · a saved review survives reload, next and another visit without restarting', async ({p,url,ok,seed,saved}) => {
  const errors:string[]=[];
  p.on('pageerror',(e:Error)=>errors.push(e.message));
  const review={item:'hello',cue:'hello.m1',focus:'type',skill:'type',touched:Date.now(),support:'example'};
  await seed(reader({review,introductions:{hello:1,nice:1}})); await p.goto(url+'#/practice'); await p.reload();
  await p.waitForSelector('.demonstration');
  const line = await p.locator('.demonstration .ko-line > .ko').innerText();
  await p.fill('.hangul-field input',line); await p.keyboard.press('Enter');
  await p.waitForSelector('.after .btn');
  ok(!(await saved()).review && (await saved()).rounds[0].recent[0].item==='hello','answered state survives clearing the bookmark');
  await p.click('.after .btn'); await p.waitForSelector('.step.reply');
  ok((await saved()).review.item==='nice','the next phrase is a different ability');
  await p.click('text=Skip this phrase'); await p.waitForSelector('.now.empty');
  ok(!(await saved()).evidence.nice,'skipping a review phrase leaves its skill history alone');
  await p.reload(); await p.waitForSelector('.now.empty');
  ok(/end of this round/.test(await p.locator('.now.empty').innerText()) && !errors.length,'no inferred mastery or restart on reload');
  await p.click('text=Start another round'); await p.waitForSelector('.step.reply');
  ok(!!(await saved()).review,'an explicit new round works');
});

test('walkthrough · the closing reply stays on screen and survives refresh', async ({p,url,seed,ok}) => {
  const s=SCENES.find(s=>s.id==='is-there')!;
  const place={ at:s.steps.length, log:[{step:1,how:'tap',ko:'와이파이 있어요?'}], touched:Date.now(),
    turn:{cue:'is-there.3',when:'closing',channel:'situation'} };
  await seed(reader({current:s.id,scenes:{[s.id]:place}}));
  await p.goto(url+'#/scene/'+s.id);
  await startTyping(p); await p.fill('.hangul-field input','화장실이 어디예요?'); await p.keyboard.press('Enter');
  await p.waitForSelector('.finish');
  for (const stage of ['immediately','reopened']) {
    if (stage==='reopened') await p.reload();
    ok((await p.locator('.finish .takeaway .ko-line > .ko').innerText())==='화장실이 어디예요?' && /Your last reply/.test(await p.locator('.recap-label').innerText()),stage+' the museum question is the learner’s actual line');
  }
});

test('walkthrough · an all-skipped course leads to a concrete supported reply', async ({p,url,ok,seed,saved}) => {
  const scenes=Object.fromEntries(SCENES.map(s=>[s.id,{at:s.steps.length,touched:1,finished:1,log:[]}]));
  await seed(reader({scenes})); await p.goto(url+'#/scene/'+SCENES.at(-1)!.id);
  await p.waitForSelector('.finish');
  ok(/Hear it and say it/.test(await p.locator('.finish').innerText()),'finishing the course alone does not prompt a live encounter');
  await p.click('.finish a[href="#/"]');
  await p.click('.lead-card .next-use .btn');
  await p.waitForSelector('.practice .demonstration');
  ok(await p.locator('.mic').isVisible() && !Object.keys((await saved()).evidence).length,'it opens an actual mic-first example without erasing history or granting evidence');
});

test('walkthrough · unknown details stay local until the learner chooses a live reply', async ({p,url,ok,seed,saved}) => {
  const calls:any[]=[];
  p.on('request',(r:any)=>{if(r.url().endsWith('/api/converse')) calls.push(r.postDataJSON());});
  await seed(reader({phrases:[{ko:'제 비밀이에요.',en:'A private phrase',source:'own',id:'local',at:1}]}));
  await p.goto(url+'#/talk/cafe');
  await startTyping(p);
  const first=await p.locator('.active-turn .theirs .ko-line > .ko').innerText();
  const full='아이스 라떼 한 잔 주세요. 친구가 곧 올 거예요.';
  await p.fill('.hangul-field input',full); await p.keyboard.press('Enter');
  await p.waitForSelector('.unmatched');
  ok(/아이스 라떼/.test(await p.locator('.unmatched').innerText()) && !calls.length && !(await saved()).evidence.juseyo,'the known part is offered without acting or scoring');
  await p.click('text=Continue with AI using');
  await p.waitForFunction(()=>document.querySelector('.active-turn .theirs') && !document.querySelector('.wait'));
  ok(calls.length===1 && calls[0].turns.length===2 && calls[0].turns[0].ko===first && calls[0].turns[1].ko===full && !JSON.stringify(calls).includes('비밀'),'only this question and reply go into the live handoff');
  await p.click('text=Back to guided conversation');
  ok((await p.locator('.active-turn .theirs .ko-line > .ko').innerText())===first,'the guided bookmark survives the detour');
}, {url:canned.url});

test('a whole café conversation with no model, including getting lost', async ({ p, url, ok, seed, saved }) => {
  await seed(reader({ scenes: { hello: { at: 19, log: [], finished: 1, touched: 1 } }, evidence: { juseyo: { say: solo(4, 0) } } }));
  await p.goto(`${url}#/talk/cafe`); await p.waitForSelector('.theirs');
  await startTyping(p);
  const send = async (t: string) => { const n = await p.locator('.theirs').count(); await p.fill('.hangul-field input', t); await p.keyboard.press('Enter'); await p.waitForFunction((m: number) => document.querySelectorAll('.theirs').length > m, n); };
  const first = await p.locator('.theirs .ko').first().innerText();
  await send('다시 한번 말씀해 주세요');
  ok((await p.locator('.active-turn .theirs .ko').innerText()) === first, 'they repeat themselves when asked');
  await send('고양이가 하늘을 날아요');
  ok((await p.locator('.active-turn .theirs .ko').innerText()) === first
    && /guided conversation/.test(await p.locator('.unmatched').innerText()), 'keep the question visible and own a missing response instead of blaming the learner’s hearing');
  await send('아이스 라떼 하나 주세요');
  for (let i = 0; i < 14 && !(await p.locator('.finish').count()); i++) {
    if (await p.getByText('Show me a way', { exact: true }).isVisible()) await p.click('text=Show me a way');
    await p.click('.answer > .models .use >> nth=0'); await p.waitForTimeout(120);
  }
  ok(await p.locator('.finish').count(), 'it reaches a natural end');
  ok((await saved()).evidence.juseyo.type.helped === 1 && !(await saved()).evidence.juseyo.type.solo, 'the example after a misunderstanding counts as support');
});

test('an idea in English becomes a phrase, changes subject, and is used on someone', async ({ p, url, ok, seed, saved }) => {
  await seed(reader()); await p.goto(url + '#/own');
  await p.fill('#own-idea', 'I’m interested in cooking'); await p.click('.idea .btn');
  ok(/요리에 관심이 있어요/.test(await p.locator('.big-line').innerText()), 'cooking');
  await p.fill('#own-idea', 'I’m interested in philosophy'); await p.click('.idea .btn');
  ok(/철학에 관심이 있어요/.test(await p.locator('.big-line').innerText()), 'then philosophy');
  await p.click('.big-line .play'); await p.waitForSelector('.big-line .play.on'); ok(true, 'it can be heard');
  await p.click('text=Keep this phrase'); await p.waitForSelector('.mic');
  ok(/철학/.test(await p.locator('.demonstration').innerText()), 'the phrase itself becomes a speaking turn');
  await startTyping(p); await p.fill('.hangul-field input','철학에 관심이 있어요.'); await p.keyboard.press('Enter');
  await p.click('text=Talk about your interests');
  if (await p.locator('text=Show my phrase').isVisible()) await p.click('text=Show my phrase');
  await p.click('.saved-replies summary'); await p.waitForSelector('.carry');
  ok(/철학/.test(await p.locator('.carry').innerText()), 'it waits beside a different conversation');
  const s = await saved();
  ok(s.phrases.length === 1 && s.interests.length === 0, 'neither subject was made permanent');
  await p.goto(url+'#/scene/like'); await p.click('.teaching .forward .btn');
  const intro = await p.locator('.reply .demonstration').innerText();
  ok(/철학/.test(intro) && !/음악|music/i.test(intro), 'the course uses my example, without a conflicting hint');
  await p.goto(url+'#/');
  await seed({...s, rehearsal:{id:'table',at:'like',line:0,vars:{},help:true,touched:Date.now()}});
  await p.goto(url+'#/talk/table');
  ok(/철학/.test(await p.locator('.answer > .models').innerText()), 'a saved preference appears at the right question');
  await startTyping(p); await p.fill('.hangul-field input','철학에 관심이 있어요.'); await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelectorAll('.theirs').length > 1);
  const next = await saved();
  ok(next.rehearsal.at === 'more' && next.evidence.like.type.helped === 1 && !next.evidence.like.type.solo, 'the answer fits the question and was helped');
  await p.goto(url + '#/own'); await p.fill('#own-idea', 'I want to disagree politely'); await p.click('.idea .btn');
  ok(/won’t guess/.test(await p.locator('.result').innerText()), 'and it says when it can’t');
});

test('a pause preserves help without turning a copied reply into recall', async ({ p, url, ok, seed, saved }) => {
  await seed(reader({current:'hello',scenes:{hello:{at:13,log:[],touched:1,turn:{cue:'hello.7',when:'closing',channel:'hear'}}}}));
  await p.goto(url+'#/scene/hello'); await p.click('.return-turn .reveal');
  await p.reload(); await p.waitForSelector('.return-turn .invitation .translation');
  ok((await saved()).scenes.hello.support.kind === 'prompt', 'a translation stays visible after reload');
  await p.getByRole('button',{name:'Show me a way'}).click();
  await p.waitForSelector('.return-turn .demonstration');
  await p.click('.leave'); await p.goto(url+'#/scene/hello'); await p.reload();
  await p.waitForSelector('.return-turn .demonstration'); await startTyping(p);
  await p.fill('.hangul-field input','저도 반가워요.'); await p.keyboard.press('Enter');
  await p.waitForSelector('.finish');
  const l = await saved();
  ok(l.evidence.nice.type.helped === 1 && !l.evidence.nice.type.solo && !l.evidence.nice.hear && !l.scenes.hello.support, 'no unassisted or listening credit and no hint on the next turn');
});

test('reading can be corrected without changing speaking or deleting prior work', async ({ p, url, ok, seed, saved }) => {
  await seed(reader({introductions:{hello:1},evidence:{hello:{say:{...solo(2,0),last:'helped',helped:1}}}}));
  await p.goto(url+'#/you');
  const card = p.locator('.ability').first();
  ok(/Practised with help/.test(await card.innerText()), 'history distinguishes help from knowing');
  await card.locator('summary').click();
  const reading = card.locator('.skill-history').filter({hasText:'Reading'});
  await reading.getByRole('button',{name:'I know this'}).click();
  const before = (await saved()).evidence.hello;
  ok(before.read.said === 'know' && !before.say.said && before.say.helped === 1 && !before.hear, 'reading only');
  await reading.getByRole('button',{name:'Undo'}).click();
  const after = (await saved()).evidence.hello;
  ok(!after.read?.said && after.say.last === 'helped' && after.say.helped === 1, 'undo left the original attempt intact');
});

test('the note for an assistant: preview, edits respected, copy, blocked clipboard', async ({ p, c, url, ok, seed }) => {
  await seed(reader({ interests: ['food'], drafts: { idea: 'a private thing' }, prefs: { name: '비밀' } }));
  await p.goto(url + '#/elsewhere'); await p.click('text=My usual AI chats'); const box = p.locator('#assistant-text');
  await p.click('.customize summary');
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
  await p.goto(url + '#/practice'); await p.waitForSelector('.now'); ok((await p.locator('.now :is(.step,.teaching)').count()) === 1, 'one thing at a time');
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
  await p.goto(url); await p.click('text=Start learning Korean'); await skipSpeaking(p); await p.waitForTimeout(1100);
  const other = await quiet.newContext(), q = await other.newPage(); await q.goto(url); await q.waitForSelector('.lead-card, .landing');
  ok(await q.locator('.lead-card').count(), 'it picks up where the first left off'); await other.close();
}, { url: disk.url });

test('mic first, cancel, listen, try again and choose when to move on', async ({ p, c, url, ok, saved }) => {
  // Drive the browser recognition callbacks without transmitting any audio.
  await c.addInitScript(() => {
    const input = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    (window as any).micInputs = [];
    navigator.mediaDevices.getUserMedia = async (options) => {
      const stream = await input(options);
      (window as any).micInputs.push(stream);
      return stream;
    };
    (window as any).SpeechRecognition = class {
      onresult?: (e: unknown) => void;
      onend?: () => void;
      start() {
        (window as any).sayHello = (transcript = '안녕하세요') => {
          this.onresult?.({ results: [[{ transcript }]] });
          this.onend?.();
        };
      }
      stop() { this.onend?.(); }
      abort() { this.onend?.(); }
    };
  });
  await p.goto(url); await p.click('.start .btn'); await p.waitForSelector('.mic');
  ok(await p.evaluate(() => (window as any).micInputs.length === 0), 'nothing requests a microphone before the learner acts');
  await p.click('.mic'); await p.waitForSelector('.mic.on');
  ok(!await p.locator('.skip-reply, .without-mic, .type-instead').count(), 'recording cannot be submitted or skipped by a competing button');
  ok(await p.locator('.sound-row .play').first().isDisabled(), 'no model answer can be played into the mic');
  await p.click('text=Cancel'); await p.waitForSelector('.without-mic');
  ok(await p.evaluate(() => (window as any).micInputs.every((s: MediaStream) => !s.active)), 'cancel actually releases the microphone');
  ok((await saved()).scenes.hello.at === 0 && !Object.keys((await saved()).evidence).length, 'cancelling stays on the line and records no attempt');
  await p.click('.mic'); await p.waitForSelector('.mic.on');
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Reflect.deleteProperty(document, 'hidden');
  });
  await p.waitForSelector('.without-mic');
  ok(await p.evaluate(() => (window as any).micInputs.every((s: MediaStream) => !s.active)), 'leaving the tab stops the microphone');
  ok(!Object.keys((await saved()).evidence).length, 'leaving a tab mid-take gives no credit or penalty');
  for (const reply of ['안녕하세요 만나서 반갑습니다', '안녕하세요']) {
    await p.click('.mic'); await p.waitForSelector('.mic.on');
    await p.evaluate((s: string) => (window as any).sayHello(s), reply);
    await p.waitForSelector('.heard');
    ok((await p.locator('.heard .ko-line > .ko').innerText()) === reply && (await saved()).scenes.hello.at === 0, 'the transcript stays in view until the learner moves on');
    if (reply === '안녕하세요') {
      ok((await p.locator('.heard .translation').innerText()) === 'Hello.', 'the spoken reply shows its meaning even if the transcript lacks punctuation');
    } else {
      ok(!await p.locator('.heard .translation').count(), 'a longer valid reply never borrows the shorter example’s meaning');
      await p.click('text=Say it again');
    }
  }
  await p.click('.heard .btn'); await p.waitForSelector('.teaching');
  const record = await saved();
  ok(record.scenes.hello.at === 3 && record.scenes.hello.log[0].how === 'say' && record.scenes.hello.log[0].en === 'Hello.', 'one spoken reply moves directly to Jiwoo and keeps its meaning in the transcript');
  ok(record.evidence.hello.say.helped === 1 && record.evidence.hello.say.solo === 0 && !record.evidence.hello.hear, 'rehearsing from a visible model is one supported speaking attempt');
  const speak = async (text:string) => {
    await p.click('.mic'); await p.waitForSelector('.mic.on');
    await p.evaluate((s:string) => (window as any).sayHello(s), text);
    await p.click('.heard .btn');
  };
  await p.click('.teaching .forward .btn'); await p.click('.teaching .forward .btn');
  await p.click('.sample-names button:has-text("Maya")');
  await speak('저는 마야예요');
  await p.click('.teaching .forward .btn'); await speak('저도 반가워요');
  await p.click('.current > .ways .btn'); await p.click('.teaching .forward .btn');
  ok(!(await p.locator('.demonstration').count()), 'the second introduction makes room for recall');
  await speak('저는 마야예요');
  await p.click('.current > .ways .btn'); await p.waitForSelector('.return-turn .mic');
  const chosen = (await saved()).scenes.hello.turn;
  ok(chosen.cue === 'hello.7' && chosen.when === 'closing', 'a supported response returns in a new context instead of drilling the introduction again');
  await p.click('.leave'); await p.waitForSelector('.lead-card'); await p.reload(); await p.click('text=Resume lesson');
  await p.waitForSelector('.return-turn .mic');
  ok(!await p.locator('.return-turn .demonstration').count() && (await saved()).scenes.hello.turn.cue === chosen.cue, 'the same recall opportunity survives a reload without revealing the answer');
  await p.waitForFunction(() => document.querySelector('.return-turn .sound-row button')?.textContent?.includes('Play again'));
  await speak('저도 반가워요'); await p.waitForSelector('.finish');
  const after = await saved();
  ok(!after.scenes.hello.turn && after.scenes.hello.finished && after.evidence.nice.say.solo === 1 && after.evidence.nice.say.helped === 1, 'voice alone reaches a natural stopping point');
  ok(after.evidence.nice.hear?.solo === 1 && !!after.evidence.nice.hear?.appliedAt && !!after.suggested, 'using a reply after listening is distinct from hearing an example');
}, { browser: talking, url: plain.url });

test('a missed reply in an old saved lesson can be spoken without changing the current exchange', async ({ p, url, ok, seed, saved }) => {
  const hello = { at: 3, log: [{ step: 2, ko: '안녕하세요.', en: 'Hello.', how: 'tap' }], touched: 1, followup: 'hello.3' };
  await seed(reader({ current: 'hello', scenes: { hello }, drafts: { 'hello.5': '저는' }, prefs: { speak: 'record' } }));
  await p.goto(`${url}#/scene/hello`); await p.waitForSelector('.teaching');
  ok(!await p.locator('.choice').count() && /Jiwoo/.test(await p.locator('.translation').innerText()), 'an old detour without independent evidence returns to the introduction');
  await p.click('.earlier summary'); await p.click('.practise');
  await p.click('.rehearse .mic'); await p.waitForSelector('.rehearse .mic.on');
  await p.waitForTimeout(450); await p.click('.rehearse .mic.on');
  await p.click('text=Close enough'); await p.waitForSelector('.teaching');
  const state = await saved();
  ok(state.scenes.hello.at === 3 && state.scenes.hello.followup === 'hello.3' && state.scenes.hello.log[0].how === 'tap', 'the old transcript and saved question stay intact');
  ok(state.drafts['hello.5'] === '저는' && state.evidence.hello.say.helped === 1 && !state.evidence.im, 'the missed line gets supported speaking practice and nothing else changes');
  ok(await p.evaluate(() => window.scrollY === 0 && !document.querySelector('details.earlier[open]')), 'return shows the current question at the top');
  await p.reload(); await p.waitForSelector('.teaching');
  ok(/지우/.test(await p.locator('.spoken-line').innerText()), 'reloading keeps the same introduction');
}, { browser: talking });

test('cancelling a pending permission request cannot start a recording later', async ({ p, c, url, ok, saved }) => {
  await c.addInitScript(() => {
    const get = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = (options) => new Promise((resolve) => {
      (window as any).allowLate = async () => {
        const stream = await get(options);
        (window as any).delayed = stream;
        resolve(stream);
      };
    });
  });
  await p.goto(url); await p.click('.start .btn'); await p.click('.mic');
  await p.click('text=Cancel'); await p.evaluate(() => (window as any).allowLate());
  await p.waitForFunction(() => !(window as any).delayed.active);
  ok(await p.locator('.without-mic').isVisible() && !await p.locator('.mic.on').count(), 'a late grant is released and the mic stays off');
  ok((await saved()).scenes.hello.at === 0 && !Object.keys((await saved()).evidence).length, 'nothing was submitted');
}, { browser: talking });

test('only record keeps audio on the page even when a speech service is available', async ({ p, c, url, ok }) => {
  let uploads = 0;
  await c.addInitScript(() => {
    Object.defineProperty(window, 'SpeechRecognition', { value: undefined });
    Object.defineProperty(window, 'webkitSpeechRecognition', { value: undefined });
  });
  await c.route('**/api/status', (r: any) => r.fulfill({ json: { stt: true } }));
  await c.route('**/api/listen', (r: any) => { uploads++; return r.fulfill({ json: { text: '안녕하세요' } }); });
  await p.goto(url + '#/you');
  await p.getByLabel(/Only record/).check();
  const speak = async () => {
    await p.goto(url + '#/scene/hello');
    await p.click('.mic'); await p.waitForSelector('.mic.on');
    await p.waitForTimeout(450); await p.click('.mic.on');
  };
  await speak(); await p.waitForSelector('.side');
  ok(uploads === 0, 'the local recording can be compared without uploading any audio');
  await p.goto(url + '#/you'); await p.getByLabel('Turn my speech into text').check();
  await speak(); await p.waitForSelector('.heard');
  ok(uploads === 1, 'switching transcription back on sends the next take exactly once to the test service');
}, { browser: talking, url: plain.url });

test('speaking with nothing to transcribe: hear yourself beside the model', async ({ p, url, ok, seed, saved }) => {
  await seed(reader({ current: 'here', scenes: { here: { at: 2, log: [], touched: 1 } }, prefs: { speak: 'record' }, evidence: { stay: { type: solo(4, 0) } } }));
  await p.goto(`${url}#/scene/here`); await p.click('.mic'); await p.waitForSelector('.mic.on'); await p.waitForTimeout(600); await p.click('.mic.on');
  await p.waitForSelector('.side'); ok((await p.locator('.side .play').count()) >= 2, 'your take and the model are side by side');
  await p.click('.side .play >> nth=0'); await p.waitForSelector('.side .play.on'); ok(true, 'your recording plays');
  await p.click('text=Close enough'); await p.waitForSelector('.earlier .said.mine', { state: 'attached' });
  const e = (await saved()).evidence.stay.say; ok(e.solo === 1 && e.hold < 3, 'counted as speech, a little more cautiously');
  await p.goto(`${url}#/talk/cafe`); await p.click('.mic'); await p.waitForSelector('.mic.on'); await p.waitForTimeout(500); await p.click('.mic.on');
  await p.waitForSelector('text=Which was closest'); await p.click('.use >> nth=0'); await p.waitForFunction(() => document.querySelectorAll('.theirs').length > 1); ok(true, 'a conversation can be spoken this way too');
}, { browser: talking });

test('a failed live opener can be retried without sending saved phrases', async ({ p, url, ok, seed, saved }) => {
  await seed(reader({ phrases:[{ ko:'저는 수영을 좋아해요.', en:'I like swimming.', source:'frame', id:'unrelated', at:1 }] }));
  const requests:any[] = [];
  await p.route('**/api/converse', (route:any) => {
    requests.push(route.request().postDataJSON());
    return requests.length === 1 ? route.fulfill({status:503,json:{error:'Please try again.'}}) : route.continue();
  });
  await p.goto(url+'#/talk'); await p.fill('#open-topic','A philosophy meetup'); await p.click('.open-talk .btn');
  await p.click('.trouble .btn'); await p.waitForSelector('.active-turn .theirs');
  ok(requests.length === 2 && requests.every(x => x.carry.length === 0 && !JSON.stringify(x).includes('수영')), 'no unrelated saved text goes to the service');
  await startTyping(p); await p.fill('.hangul-field input','제 생각에는');
  ok(!Object.keys((await saved()).drafts).length && !(await saved()).rehearsal, 'live chat and drafts stay out of saved history');
}, { url: canned.url });

test('with the canned test model: open conversation, checking and phrases', async ({ p, url, ok, seed }) => {
  await seed(reader()); await p.goto(url + '#/talk'); await p.fill('#open-topic', 'A philosophy meetup'); await p.click('.open-talk .btn'); await p.waitForSelector('.theirs');
  await startTyping(p); await p.fill('.hangul-field input', '저는 철학을 좋아해요'); await p.keyboard.press('Enter'); await p.waitForFunction(() => document.querySelectorAll('.theirs').length > 1); ok(true, 'the conversation goes back and forth');
  await p.goto(url + '#/own'); await p.fill('#own-idea', 'I disagree but I’m enjoying this'); await p.click('.idea .btn');
  await p.click('.result .phrase-parts summary');
  ok(await p.locator('.result .phrase-parts li').count() === 3 && (await p.locator('.result .phrase-parts').innerText()).includes('they differ, but'), 'the phrase can be heard and understood one part at a time');
  let sent = 0;
  p.on('request', (r: any) => { if (r.method() === 'POST') sent++; });
  await p.reload(); await p.waitForSelector('.result .phrase-parts');
  ok(!sent && (await p.locator('.result').innerText()).includes('의견은 다르지만'), 'reload restores the translation without sending a new question');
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
      if (st.kind === 'catch' || st.kind === 'read') {
        await p.waitForSelector('.current .spoken-line');
        ok((await p.locator('.spoken-line .translation').innerText()) === st.line.en, st.id + ' has meaning before any choices');
        if (st.id !== 'hello.1') await p.click('.current .forward .btn');
      }
      if (st.kind === 'line') await p.click('.current > .ways .btn');
      if (st.kind === 'reply') {
        await p.waitForFunction((a: string) => document.querySelector('.current .asked')?.textContent === a, st.ask);
        if (st === s.steps.find(x => x.kind === 'reply')) {
          ok(await p.locator('.current .mic').isVisible() && !await p.locator('.current .skip-reply, .current .hangul-field').count(), st.id + ' defaults to speaking even for a reader');
        } else ok(await p.locator('.current .hangul-field').isVisible(), st.id + ' honours the choice to type during this visit');
        await startTyping(p);
        await p.fill('.current .hangul-field input', fillName(st.expect.models[0].ko, '벤'));
        await p.keyboard.press('Enter');
      }
    }
    await p.waitForSelector('.return-turn, .finish');
    if (await p.locator('.return-turn').count()) {
      ok(!await p.locator('.return-turn .models, .return-turn .choice').count(), s.id + ' invites one actual reply from memory');
      await p.click('.return-turn button:has-text("Show me a way")');
      await p.waitForSelector('.return-turn .demonstration');
      const ko = await p.locator('.demonstration .ko-line > .ko').innerText();
      await p.fill('.current .hangul-field input', ko); await p.keyboard.press('Enter');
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
  await p.getByRole('link',{ name:'Things to watch',exact:true }).click();
  await p.locator('.media article h3 a').first().evaluate((a: HTMLAnchorElement) => { a.addEventListener('click', (e) => e.preventDefault(), { once: true }); });
  await p.locator('.media article h3 a').first().click();
  ok((await evidence()) === beforeEv, 'clicking a media suggestion never changes skill evidence');
  await p.goto(url);
  await p.waitForSelector('.return-card');
  await p.click('.return-card a');
  await p.waitForSelector('.page.practice .step, .page.practice .teaching');
  ok(/Around /.test(await p.locator('h1').innerText()), 'optional unfamiliar exchange opens around the suggested media');

  // 3. Dismissing a return suggestion works cleanly without penalty; mid-session topic curiosity reaches across the course without erasing paused scene progress.
  await p.goto(`${url}#/elsewhere/watch`);
  await p.locator('.media article h3 a').first().evaluate((a: HTMLAnchorElement) => { a.addEventListener('click', (e) => e.preventDefault(), { once: true }); });
  await p.locator('.media article h3 a').first().click();
  await p.goto(url);
  await p.waitForSelector('.return-card');
  await p.click('.return-card button:has-text("Not now")');
  ok((await p.locator('.return-card').count()) === 0, 'return suggestion can be dismissed cleanly');
  ok((await evidence()) === beforeEv, 'dismissing a return suggestion never alters skill evidence');
  await p.click('.home .interests summary');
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
  await p.keyboard.press('Enter'); await p.waitForSelector('.mic');
  const press = async (sel: string) => {
    for (let i = 0; i < 24 && !await p.evaluate((s: string) => document.activeElement?.matches(s), sel); i++) await p.keyboard.press('Tab');
    ok(await p.evaluate((s: string) => document.activeElement?.matches(s), sel), 'keyboard reaches ' + sel);
    await p.keyboard.press('Enter');
  };
  await press('.without-mic'); await press('.skip-reply'); await p.waitForSelector('.teaching');
  await press('.forward .btn'); await p.waitForSelector('.teaching');
  await seed(reader({ current:'hello', scenes:{ hello:{ at:3, touched:1, log:[], followup:'im.name' } } }));
  await p.waitForSelector('.choice');
  const n = await p.locator('.choice').evaluateAll((l: Element[]) => l.findIndex((x) => x.textContent!.includes('Maya')) + 1);
  await p.keyboard.press(String(n)); await p.waitForSelector('.meaning'); ok(true, 'a lesson can be started and answered from the keyboard');
  await seed(reader());
  for (const r of ['', 'scenes', 'talk', 'own', 'elsewhere', 'you', 'letters/lt-cons', 'practice', 'practice/from/media/kitchen']) {
    await p.goto(`${url}#/${r}`); await p.waitForTimeout(150);
    const bad = await p.evaluate(() => [...document.querySelectorAll('button, a, input, textarea')].filter((e) => !(e.textContent?.trim() || e.getAttribute('aria-label') || (e as HTMLInputElement).labels?.length)).map((e) => e.outerHTML.slice(0, 90)));
    ok(bad.length === 0, `/${r}: ${bad[0] ?? 'all named'}`); ok((await p.locator('h1').count()) === 1, `/${r}: one main heading`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `/${r}: nothing spills sideways`);
  }
});

// Inspect the entire written course in the built app. Keep these hundreds of
// fresh page loads local. The deployed smoke tests use the journeys above.
if (!remote) {
  type Screen = { id: string; path: string; place: object; kind: 'get' | 'make' | 'talk' | 'exchange' };
  const screens: Screen[] = [];
  for (const item of ITEMS) {
    for (const cue of item.get) screens.push({ id:cue.id, path:'practice', kind:'get',
      place:{ review:{ item:item.id, cue:cue.id, skill:cue.look ? 'read' : 'hear', focus:'mix', touched:1 } } });
    for (const cue of item.make) screens.push({ id:cue.id, path:'practice', kind:'make',
      place:{ review:{ item:item.id, cue:cue.id, skill:'say', focus:'mix', touched:1 } } });
  }
  for (const r of REHEARSALS) for (const [at,m] of Object.entries(r.moments)) {
    if (m.end) continue;
    for (const line of m.say.keys()) screens.push({ id:`${r.id}/${at}/${line}`, path:'talk/'+r.id, kind:'talk',
      place:{ rehearsal:{ id:r.id,at,line,vars:{},help:true,touched:1 } } });
  }
  for (const x of EXCHANGES) {
    const turn = { cue:x.reply.id, when:'closing', channel:x.prompt ? 'hear' : 'situation' };
    screens.push({ id:'return/'+x.reply.id, path:'scene/'+x.scene, kind:'exchange',
      place:{ current:x.scene,scenes:{ [x.scene]:{ at:SCENES.find(s=>s.id===x.scene)!.steps.length,log:[],touched:1,turn } } } });
  }
  for (const part of [0,1,2]) test(`whole course screen check ${part+1} of 3`, async ({p,url,ok}) => {
    await p.setViewportSize({width:1280,height:720});
    await p.emulateMedia({colorScheme:part === 2 ? 'light' : 'dark',reducedMotion:'reduce'});
    await p.goto(url);
    const base = fresh('en-ko'); base.prefs.name = '마야'; base.prefs.displayName = 'Maya';
    const issues: string[] = [];
    for (let j=part; j<screens.length; j+=3) {
      const {id,path,place,kind} = screens[j];
      await p.evaluate(([key,data,route]: string[]) => {
        localStorage.setItem(key,data);
        history.replaceState(null,'','#/'+route);
      }, [KEY, JSON.stringify({...base,...place}), path]);
      await p.reload();
      try {
        await p.waitForSelector(kind === 'get' ? '.teaching .forward .btn' : '.answer .mic');
        if (kind === 'exchange') {
          if (await p.locator('.demonstration').count()) issues.push(id+' already revealed');
          await p.getByRole('button',{name:'Show me a way'}).click();
          await p.waitForSelector('.demonstration');
        }
        const problem = await p.evaluate(async (kind:string) => {
          await document.fonts.ready;
          const m = document.querySelector('main')!;
          const action = m.querySelector('.forward .btn,.answer .mic')!;
          const bottom = Math.round(action.getBoundingClientRect().bottom + scrollY);
          if (bottom > innerHeight-4 || document.documentElement.scrollWidth > innerWidth) return 'overflow '+bottom;
          if (m.querySelector('.choice')) return 'asks before teaching';
          if (!m.querySelector(':is(.teaching,.demonstration,.answer) .roman')) return 'missing pronunciation';
          if ((kind==='make' || kind==='exchange') && !m.querySelector('.reply-guide,.name-bridge')) return 'no clue';
          if (/[가-힣]/.test(m.querySelector('.asked')?.textContent ?? '')) return 'unexplained Korean in instructions';
        },kind);
        if (problem) issues.push(id+' '+problem);
      } catch(e) { throw Error(id+' '+String(e)); }
    }
    ok(!issues.length,issues.join(', ') || 'all examples fit, teach before asking and keep speech in reach');
  });
}

if (remote) list.splice(0, list.length, ...list.filter(([name, , o]) => !o?.url && !name.startsWith('signed in')));
let failed = 0;
const lines: string[] = [];
// Cap simultaneous pages so the suite can run beside other desktop work.
const batch = remote ? 3 : 7;
for (let i = 0; i < list.length; i += batch) await Promise.all(list.slice(i, i + batch).map(async ([name, f, o = {}]) => {
  const notes: string[] = []; let bad = false;
  const c = await (o.browser ?? quiet).newContext({ viewport: { width: 1440, height: 900 }, ...o.context }), p = await c.newPage(); p.setDefaultTimeout(12000);
  p.on('pageerror', (e: Error) => { bad = true; notes.push(`   ✗ page error: ${e.message.slice(0, 200)}`); });
  p.on('console', (m: any) => {
    if (name.startsWith('a failed live opener') && m.location().url === canned.url+'api/converse' && m.text().includes('status of 503')) return;
    if (m.type() === 'error') { bad = true; notes.push(`   ✗ console: ${m.text().slice(0, 200)}`); }
  });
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
