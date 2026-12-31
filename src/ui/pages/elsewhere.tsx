import { useRef, useState } from 'preact/hooks';
import type { AssistantOptions } from '../../core/types.ts';
import { assistantText, defaultOptions, DEPTHS, shareable } from '../../course/en-ko/assistant.ts';
import { rankedMedia, usefulReply } from '../../course/en-ko/bridges.ts';
import { ITEMS, SCENES, sceneById } from '../../course/en-ko/index.ts';
import { outsideReadiness } from '../../core/select.ts';
import { change, noteSuggested, useLearner } from '../state.ts';
import { Ko, Play } from '../parts.tsx';
import { Mixed } from '../margin.tsx';

const LEVEL = { gentle: 'Gentle', some: 'You’ll catch pieces', stretch: 'A stretch, and worth it' };
export function Elsewhere({ part }: { part?: string }) {
  const l = useLearner();
  const tab = part === 'watch' || part === 'assistant' ? part : 'people';
  const ready = SCENES.filter(s => s.outside)
    .map(scene => ({ scene, how: outsideReadiness(l, scene, ITEMS) })).filter(x => x.how !== 'none');
  const small = SCENES.map(s => usefulReply(l,s)).find(x => x?.suggestion);
  const media = rankedMedia(l);
  const phrases = [
    ['안녕하세요.', 'Hello.'], ['감사합니다.', 'Thank you.'], ['네?', 'Sorry?'],
    ['다시 한번 말씀해 주세요.', 'Please say that again.'], ['천천히 말씀해 주세요.', 'Please speak slowly.'],
    ['아직 한국어를 잘 못해요.', 'I’m still learning Korean.'],
  ];
  return (
    <main class="page elsewhere">
      <header class="page-head"><h1>Use Korean outside the app</h1></header>
      <nav class="tabs" aria-label="Ways to use Korean">
        <a href="#/elsewhere" aria-current={tab === 'people' ? 'page' : undefined}>With people</a>
        <a href="#/elsewhere/watch" aria-current={tab === 'watch' ? 'page' : undefined}>Things to watch</a>
        <a href="#/elsewhere/assistant" aria-current={tab === 'assistant' ? 'page' : undefined}>My usual AI chats</a>
      </nav>
      {tab === 'people' && <section class="split"><header><h2>With people</h2><p>You can start small. There’s nothing to report back.</p></header><div>
        {ready.length ? <ul class="invites">{ready.map(({ scene:s, how }) => <li key={s.id}>
          <b>{s.can}</b><p><Mixed text={s.outside!} /></p>
          {how === 'typed' && <p class="hint">Heard and typed here so far, not yet tried aloud.</p>}
          <p><a class="link" href={`#/practice/from/outside/${s.id}`}>Try a related exchange</a></p></li>)}</ul>
          : <p>{small?.suggestion ?? 'Next time you walk into a Korean shop, try just saying hello.'}</p>}
        <ul class="models">{phrases.slice(0,2).map(([ko,en]) => <li key={ko}><Play text={ko} who="you" /><div><Ko line={{ who:'you', ko, en }} guide /><span class="en">{en}</span></div></li>)}</ul>
        <details><summary>If it goes too fast</summary>
          <ul class="models">{phrases.slice(2).map(([ko,en]) => <li key={ko}><Play text={ko} who="you" /><div><Ko line={{ who:'you', ko, en }} guide /><span class="en">{en}</span></div></li>)}</ul>
        </details>
        <p>Try searching for “Korean language exchange” and your city. A Korean cultural centre or university language club can also be a good place to meet people.</p>
      </div></section>}
      {tab === 'watch' && <section class="split">
        <header><h2>Things to watch</h2><p>Start with one familiar sound. These are suggestions by topic and difficulty. The phrases give you something to listen for and may vary by episode.</p></header>
        <div class="media">{media.map(m => <article key={m.id}>
          <p class="over">{LEVEL[m.level]}</p>
          <h3><a href={m.search} target="_blank" rel="noreferrer" onClick={() => noteSuggested('media',m.id)}>{m.title}</a></h3>
          <p class="ko" lang="ko">{m.own}</p><p>{m.what} {m.why}</p>
          <div class="listen"><Play text={m.listen[0]} who="jiwoo" /><div><Ko line={{ko:m.listen[0],en:m.listen[1]}} guide /><span class="en">{m.listen[1]}</span></div></div>
          {m.after.some(x => l.scenes[x]?.finished) && <p class="hint">Goes with “{sceneById(m.after.find(x => l.scenes[x]?.finished)!)!.title}”.</p>}
          <p><a class="link" href={`#/practice/from/media/${m.id}`}>Try it in context</a></p>
        </article>)}</div>
      </section>}
      {tab === 'assistant' && <section class="split"><header><h2>My usual AI chats</h2><p>Paste this into Gemini, ChatGPT or another assistant. Keep asking about dinner, work or anything else you like.</p></header><Note /></section>}
    </main>
  );
}

function Note() {
  const l = useLearner(), saved = l.assistant, o = saved?.options ?? defaultOptions(l), text = saved?.edited ? saved.text : assistantText(l, o);
  const [asking, setAsking] = useState<AssistantOptions | null>(null), [copied, setCopied] = useState<'' | 'yes' | 'no'>(''), box = useRef<HTMLTextAreaElement>(null), choices = shareable(l);
  const store = (options: AssistantOptions, t = assistantText(l, options), edited = false) => { setCopied(''); change((x) => ({ ...x, assistant: { options, text: t, edited } })); };
  // Hand edits are never thrown away without asking.
  const set = (p: Partial<AssistantOptions>) => { const n = { ...o, ...p }; if (saved?.edited) setAsking(n); else store(n); };
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied('yes'); } catch { box.current?.focus(); box.current?.select(); setCopied('no'); } };
  return (
    <div class="assistant">
      <details class="customize"><summary>Adjust the note</summary>
      <fieldset><legend>How much Korean</legend>{DEPTHS.map((d) => <label key={d.id} class="opt"><input type="radio" name="depth" checked={o.depth === d.id} onChange={() => set({ depth: d.id })} /><span><b>{d.label}</b><span>{d.about} <i><Mixed text={d.example} /></i></span></span></label>)}</fieldset>
      <fieldset><legend>What to include</legend>
        <label class="opt"><input type="checkbox" checked={o.pronunciation !== false} onChange={(e) => set({ pronunciation: e.currentTarget.checked })} /><span>Show pronunciation beside Hangul</span></label>
        <label class="opt"><input type="checkbox" checked={o.interests} disabled={!l.interests.length} onChange={(e) => set({ interests: e.currentTarget.checked })} /><span>My interests{!l.interests.length && <span class="hint"> (choose some in <a href="#/you">Progress and settings</a> first)</span>}</span></label>
        {choices.length > 0 && <details><summary>Phrases to mention ({o.phrases.length} chosen)</summary>{choices.map((c) => <label class="opt" key={c.ko}><input type="checkbox" checked={o.phrases.includes(c.ko)} onChange={(e) => set({ phrases: e.currentTarget.checked ? [...o.phrases, c.ko].slice(0, 10) : o.phrases.filter((p) => p !== c.ko) })} /><span><span class="ko" lang="ko">{c.ko}</span> <span class="en">{c.en}</span></span></label>)}</details>}
      </fieldset></details>
      {asking && <p class="trouble" role="alert">You’ve edited this by hand. Write it again from these choices? <button class="link" onClick={() => { store(asking); setAsking(null); }}>Yes, replace my edits</button><button class="link" onClick={() => setAsking(null)}>Keep my version</button></p>}
      <label class="sr" for="assistant-text">The note, exactly as it will be copied</label>
      <textarea id="assistant-text" ref={box} rows={11} value={text} onInput={(e) => store(o, e.currentTarget.value, true)} />
      <div class="ways"><button class="btn" onClick={copy}>{copied === 'yes' ? 'Copied' : 'Copy the note'}</button>{saved?.edited && <button class="link" onClick={() => store(o)}>Undo my edits</button>}</div>
      <p class="hint" role="status">{copied === 'no' ? 'Copying isn’t allowed here, so the text is selected. Press Ctrl or ⌘ and C.' : 'This is everything that leaves the app, and only when you paste it. No history, conversations or timings are included.'}</p>
      <details><summary>Where to put it</summary><p>In Gemini on a computer: Settings, then Personal Intelligence, then Instructions for Gemini, where your account has it. In ChatGPT and Claude, look for personal or custom instructions in settings. To try it for one subject, paste it into a single chat. Menus move, so the name may differ.</p></details>
    </div>
  );
}
