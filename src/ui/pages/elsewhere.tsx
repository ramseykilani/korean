import { useRef, useState } from 'preact/hooks';
import type { AssistantOptions } from '../../core/types.ts';
import { assistantText, defaultOptions, DEPTHS, shareable } from '../../course/en-ko/assistant.ts';
import { MEDIA } from '../../course/en-ko/media.ts';
import { ITEMS, SCENES, sceneById } from '../../course/en-ko/index.ts';
import { outsideReadiness } from '../../core/select.ts';
import { change, noteSuggested, useLearner } from '../state.ts';
import { Ko, Play } from '../parts.tsx';
import { Mixed } from '../margin.tsx';

const LEVEL = { gentle: 'Gentle', some: 'You’ll catch pieces', stretch: 'A stretch, and worth it' };
export function Elsewhere() {
  const l = useLearner();
  const ready = SCENES.filter((s) => s.outside).map((s) => ({ scene: s, how: outsideReadiness(l, s, ITEMS) })).filter((x) => x.how !== 'none');
  const hasSpoken = ready.some((x) => x.how === 'spoken'), hasTypedOnly = ready.some((x) => x.how === 'typed');
  const readyNote = hasSpoken && !hasTypedOnly
    ? 'From what you’ve heard and said aloud here, you have enough for these. That isn’t a promise about nerves or noisy rooms, only about the words.'
    : !hasSpoken && hasTypedOnly
      ? 'You’ve followed these by ear and typed them out here. Saying them aloud is its own step—still plenty to try with someone if you feel like it, or run a spoken round here first.'
      : 'From what you’ve done here, these are within reach. Where you’ve only typed so far, saying it aloud is its own step—still fine to try whenever you feel like it.';
  const media = [...MEDIA].sort((a, b) => Number(b.after.some((x) => l.scenes[x]?.finished)) - Number(a.after.some((x) => l.scenes[x]?.finished)));
  return (
    <main class="page elsewhere">
      <header class="page-head"><h1>Korean elsewhere</h1><p>Most of the language is out there. Nothing on this page needs reporting back.</p></header>
      <section class="split"><header><h2>With people</h2></header><div>
        {ready.length ? <><p>{readyNote}</p><ul class="invites">{ready.map(({ scene: s, how }) => <li key={s.id}><b>{s.can}</b><p>{s.outside}</p>{how === 'typed' && <p class="hint">Heard and typed here so far, not yet tried aloud.</p>}<p><a class="link" href={`#/practice/from/outside/${s.id}`}>Try an unfamiliar exchange around this</a></p></li>)}</ul></>
          : <p>You don’t need permission to start. 안녕하세요 when you walk in and 감사합니다 when you leave will be noticed anywhere Korean is spoken.</p>}
        <h3>If it goes too fast</h3>
        <ul class="models">{[['네?', 'Sorry?'], ['다시 한번 말씀해 주세요.', 'Please say that again.'], ['천천히 말씀해 주세요.', 'Please speak slowly.'], ['아직 한국어를 잘 못해요.', 'My Korean isn’t good yet.']].map(([ko, en]) => <li key={ko}><Play text={ko} who="you" /><div><Ko line={{ who: 'you', ko, en }} /><span class="en">{en}</span></div></li>)}</ul>
        <p class="hint">To find people: search for “Korean language exchange” and your city, or ask at a Korean cultural center, a university Korean society or a Korean church café. People there expect beginners.</p>
      </div></section>
      <section class="split"><header><h2>Things to watch</h2><p>Chosen for what they’re about. Nobody has checked every line. A few words you recognize is a good evening.</p></header>
        <div class="media">{media.map((m) => <article key={m.id}><p class="over">{LEVEL[m.level]}</p><h3><a href={m.search} target="_blank" rel="noreferrer" onClick={() => noteSuggested('media', m.id)}>{m.title}</a></h3><p class="ko" lang="ko">{m.own}</p><p>{m.what} {m.why}</p><p class="listen"><Play text={m.listen[0]} who="jiwoo" /><span><span class="ko">{m.listen[0]}</span> <span class="en">{m.listen[1]}</span></span></p>{m.after.some((x) => l.scenes[x]?.finished) && <p class="hint">Goes with “{sceneById(m.after.find((x) => l.scenes[x]?.finished)!)!.title}”.</p>}<p><a class="link" href={`#/practice/from/media/${m.id}`}>Try an unfamiliar exchange</a></p></article>)}</div>
      </section>
      <section class="split"><header><h2>In an assistant you already use</h2><p>A short note for Gemini, ChatGPT, Claude or another assistant, so a little Korean turns up while you’re asking about dinner.</p></header><Note /></section>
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
      <fieldset><legend>How much Korean</legend>{DEPTHS.map((d) => <label key={d.id} class="opt"><input type="radio" name="depth" checked={o.depth === d.id} onChange={() => set({ depth: d.id })} /><span><b>{d.label}</b><span>{d.about} <i><Mixed text={d.example} /></i></span></span></label>)}</fieldset>
      <fieldset><legend>What to include</legend>
        <label class="opt"><input type="checkbox" checked={o.reads} onChange={(e) => set({ reads: e.currentTarget.checked })} /><span>I can read Hangul</span></label>
        <label class="opt"><input type="checkbox" checked={o.pronunciation !== false} onChange={(e) => set({ pronunciation: e.currentTarget.checked })} /><span>Show pronunciation beside Hangul</span></label>
        <label class="opt"><input type="checkbox" checked={o.interests} disabled={!l.interests.length} onChange={(e) => set({ interests: e.currentTarget.checked })} /><span>My interests{!l.interests.length && <span class="hint"> (choose some under <a href="#/you">You</a> first)</span>}</span></label>
        {choices.length > 0 && <details><summary>Phrases to mention ({o.phrases.length} chosen)</summary>{choices.map((c) => <label class="opt" key={c.ko}><input type="checkbox" checked={o.phrases.includes(c.ko)} onChange={(e) => set({ phrases: e.currentTarget.checked ? [...o.phrases, c.ko].slice(0, 10) : o.phrases.filter((p) => p !== c.ko) })} /><span><span class="ko" lang="ko">{c.ko}</span> <span class="en">{c.en}</span></span></label>)}</details>}
      </fieldset>
      {asking && <p class="trouble" role="alert">You’ve edited this by hand. Write it again from these choices? <button class="link" onClick={() => { store(asking); setAsking(null); }}>Yes, replace my edits</button><button class="link" onClick={() => setAsking(null)}>Keep my version</button></p>}
      <label class="sr" for="assistant-text">The note, exactly as it will be copied</label>
      <textarea id="assistant-text" ref={box} rows={11} value={text} onInput={(e) => store(o, e.currentTarget.value, true)} />
      <div class="ways"><button class="btn" onClick={copy}>{copied === 'yes' ? 'Copied' : 'Copy the note'}</button>{saved?.edited && <button class="link" onClick={() => store(o)}>Undo my edits</button>}</div>
      <p class="hint" role="status">{copied === 'no' ? 'Copying isn’t allowed here, so the text is selected. Press Ctrl or ⌘ and C.' : 'This is everything that leaves the app, and only when you paste it. No history, conversations or timings are included.'}</p>
      <details><summary>Where to put it</summary><p>In Gemini on a computer: Settings, then Personal Intelligence, then Instructions for Gemini, where your account has it. In ChatGPT and Claude, look for personal or custom instructions in settings. To try it for one subject, paste it into a single chat. Menus move, so the name may differ.</p></details>
    </div>
  );
}
