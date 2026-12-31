/** The margin: notes, words and lookup, always beside the page and never on top of what you were doing. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Line, Note } from '../core/types.ts';
import { analyze, form, formsOf, pronounce, romanize, search, type Gloss, type Hit, type Verb } from '../lang/ko/index.ts';
import { ITEMS, SCENES } from '../course/en-ko/index.ts';
import { changeFor, teachingContext } from '../course/en-ko/line-context.ts';
import { fromIdea } from '../course/en-ko/frames.ts';
import { Ko, Play, Icon } from './parts.tsx';
import { change, keepPhrase, useLearner, useStatus } from './state.ts';
import { explain, type Explanation } from './live.ts';
import { useCapture } from './audio.ts';
import { go } from './route.ts';
import { Source, useSource } from './watch.ts';

type Shown = { kind: 'note'; note: Note } | { kind: 'word'; token: string; line?: Line; offset?: number } | { kind: 'search' } | null;
let shown: Shown = null, query = '', open = false;
const source = new Source(), tell = source.tell;
export function showNote(note: Note) { shown = { kind: 'note', note }; open = true; tell(); }
export function showWord(token: string, line?: Line, offset?: number) { shown = { kind: 'word', token, line, offset }; open = true; tell(); }
export function closeMargin() { open = false; shown = null; query = ''; tell(); }
export function clearNote() { if (shown?.kind === 'note') { shown = null; open = false; tell(); } }
export function openLookup() { open = true; tell(); setTimeout(() => document.querySelector<HTMLInputElement>('#lookup')?.focus(), 0); }
const useMargin = () => useSource(source);
export const useMarginOpen = () => { useMargin(); return open; };

export function LookupField() {
  useMargin();
  return (
    <form class="lookup" role="search" onSubmit={(e) => e.preventDefault()}>
      <label for="lookup" class="sr">Look up Korean or English</label>
      <Icon name="search" />
      <input id="lookup" type="search" autocomplete="off" spellcheck={false} placeholder="Look up a word" value={query}
        onFocus={() => { if (query) { shown = { kind: 'search' }; open = true; tell(); } }}
        onInput={(e) => { query = e.currentTarget.value; shown = query.trim() ? { kind: 'search' } : null; open = !!query.trim(); tell(); }}
        onKeyDown={(e) => { if (e.key === 'Escape') { closeMargin(); e.currentTarget.blur(); } }} />
      <kbd aria-hidden="true">/</kbd>
    </form>
  );
}

export function Margin() {
  useMargin();
  const panel = useRef<HTMLElement>(null);
  useEffect(() => { if (shown && panel.current) panel.current.scrollTop = 0; }, [shown]);
  return (
    <aside ref={panel} class={`margin ${open ? 'is-open' : ''}`} aria-label="Notes and lookup" aria-live="polite">
      {shown && <button class="quiet close" onClick={closeMargin} aria-label="Close notes"><Icon name="close" /></button>}
      {shown?.kind === 'note' && <NoteView note={shown.note} />}
      {shown?.kind === 'word' && <WordView token={shown.token} line={shown.line} offset={shown.offset} />}
      {shown?.kind === 'search' && <SearchView q={query} />}
    </aside>
  );
}

function NoteView({ note }: { note: Note }) {
  return (
    <div class="note" key={note.title}>
      <h2 class={/[가-힣]/.test(note.title) ? 'ko' : ''}>{note.title}</h2>
      {note.body.map((b) => <p key={b}><Mixed text={b} /></p>)}
      {note.examples?.map((l) => <LineRow key={l.ko} line={l} />)}
    </div>
  );
}
/** English prose with Korean set in the Korean face. */
export function Mixed({ text, sounds }: { text: string; sounds?: boolean }) {
  const seen = new Set<string>();
  return <>{text.split(/([가-힣ㄱ-ㅣ][가-힣ㄱ-ㅣ\s~…]*[가-힣ㄱ-ㅣ]|[가-힣ㄱ-ㅣ])/).map((p, i, all) => {
    if (i % 2 === 0) return p;
    const read = sounds && /[가-힣]/.test(p) && !seen.has(p) && !/^\s*\([a-z]/i.test(all[i + 1] ?? '');
    seen.add(p);
    return <span key={i}><span class="ko" lang="ko">{p}</span>{read && <span class="reading"> ({romanize(p, true)})</span>}</span>;
  })}</>;
}
export function LineRow({ line }: { line: Line }) {
  return <div class="line-row"><Play text={line.ko} who={line.who} /><div><Ko line={line} /><span class="en">{line.en}</span></div></div>;
}

function WordView({ token, line, offset }: { token: string; line?: Line; offset?: number }) {
  const g = analyze(token);
  const word = g?.base ?? token;
  const link = line && changeFor(line, token, offset);
  const dictionary = <>
    <Sounds text={token} roman={true} />
    {g ? <GlossView g={g} /> : <p>This one isn’t in the course dictionary. <Naver q={token} /></p>}
    {g && !g.name && <Uses word={word} not={line?.ko} />}
  </>;
  return (
    <div class="word" key={token + line?.ko}>
      {link ? <>
        <div class="word-head"><h2 class="ko" lang="ko">{link.span}</h2><Play text={line.ko} who={line.who} label="Hear the line" /></div>
        <Sounds text={link.span} roman />
        <p class="connection"><Mixed text={link.why} sounds /></p>
        <div class="compare-line"><h3>Compare</h3><LineRow line={link.earlier} /></div>
      </> : <>
        <div class="word-head"><h2 class="ko" lang="ko">{token}</h2><Play text={word} who="letters" quietIfNone /></div>
        {dictionary}
      </>}
      {line && <Ask line={line} selected={token} />}
      {link && <details class="word-alone"><summary>Look up <span class="ko" lang="ko">{token}</span> on its own</summary>{dictionary}</details>}
      {line && !line.ko.includes('○') && <KeepButton ko={line.ko} en={line.en} />}
    </div>
  );
}
function Sounds({ text, roman }: { text: string; roman: boolean }) {
  const s = pronounce(text);
  return s === text && !roman ? null : <p class="sounds">{s !== text && <span class="ko">[{s}]</span>} {roman && <span>{romanize(text, true)}</span>}</p>;
}
function GlossView({ g }: { g: Gloss }) {
  return (
    <>
      {g.base && g.base !== g.surface && !g.name && <p class="base"><span class="ko" lang="ko">{g.base}</span></p>}
      <p class="meaning">{g.en}</p>
      {g.adds?.filter((a) => a.means).map((a) => <p class="adds" key={a.part}><span class="ko" lang="ko">{a.part === g.surface ? g.surface : `-${a.part}`}</span> {a.means}</p>)}
      {g.verb && <Forms verb={g.verb} />}
    </>
  );
}
function Forms({ verb }: { verb: Verb }) {
  const useful = formsOf(verb).filter((f) => ['polite', 'past', 'future', 'want', 'cant', 'shall', 'seems', 'because', 'formal'].includes(f.id));
  return (
    <details class="forms"><summary>How it changes</summary>
      <dl>{useful.map((f) => <div key={f.id}><dt class="ko" lang="ko">{f.ko}</dt><dd>{f.name}</dd></div>)}</dl>
    </details>
  );
}

const LINES: Line[] = (() => {
  const seen = new Set<string>(), out: Line[] = [];
  const add = (l?: Line) => { if (l && !l.ko.includes('{') && !seen.has(l.ko)) { seen.add(l.ko); out.push(l); } };
  for (const s of SCENES) for (const st of s.steps) { if ('line' in st) add(st.line); if (st.kind === 'reply') st.expect.models.forEach(add); }
  for (const i of ITEMS) if (i.scene !== 'letters') { i.get.forEach((c) => add(c.line)); i.make.forEach((c) => { add(c.after); c.expect.models.forEach(add); }); }
  return out;
})();
export function linesWith(word: string, n = 3, not?: string): Line[] {
  return LINES.filter((l) => l.ko !== not && l.ko.split(/[^가-힣]+/).some((w) => w && (w === word || analyze(w)?.base === word))).sort((a, b) => a.ko.length - b.ko.length).slice(0, n);
}
/** Whole sentences near an English idea, for when nothing builds it exactly. */
export function linesAbout(english: string, n = 5): Line[] {
  const stop = new Set('i a an the to is are am be do you your my me it in on at of and for that this with can could would like want how say what not don t s m ll'.split(' '));
  const key = (s: string) => s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 1 && !stop.has(w)).map((w) => w.replace(/(ing|ed|es|s)$/, ''));
  const q = key(english);
  if (!q.length) return [];
  return LINES.map((l) => { const e = key(l.en); const hit = q.filter((w) => e.includes(w)).length; return { l, s: hit ? hit / q.length + hit / (e.length + 4) : 0 }; }).filter((x) => x.s > 0.4).sort((a, b) => b.s - a.s).slice(0, n).map((x) => x.l);
}
function Uses({ word, not }: { word: string; not?: string }) {
  const ls = linesWith(word, 2, not);
  return ls.length ? <div class="uses"><h3>In use</h3>{ls.map((l) => <LineRow key={l.ko} line={l} />)}</div> : null;
}
const Naver = ({ q }: { q: string }) => <a href={`https://en.dict.naver.com/#/search?query=${encodeURIComponent(q)}`} target="_blank" rel="noreferrer">Look in Naver Dictionary</a>;

function SearchView({ q }: { q: string }) {
  const hits = search(q, 6), built = fromIdea(q), sentence = q.trim().split(/\s+/).length > 2;
  const near = !hits.length || sentence ? linesAbout(q, 3) : [];
  return (
    <div class="found">
      {built && !built.missing && sentence && <div class="built"><h3>Say it</h3><LineRow line={{ ko: built.ko, en: built.en, who: 'you' }} /></div>}
      {hits.map((h) => <HitRow key={h.ko} h={h} />)}
      {near.length > 0 && <div class="uses"><h3>From the course</h3>{near.map((l) => <LineRow key={l.ko} line={l} />)}</div>}
      {!hits.length && !built && !near.length && <p>Nothing in the course dictionary for “{q}”.</p>}
      <p class="foot">
        {sentence && <button class="link" onClick={() => { change((l) => ({ ...l, drafts: { ...l.drafts, idea: q } })); closeMargin(); go('own'); }}>Work on this as a phrase</button>}
        <Naver q={q} />
      </p>
    </div>
  );
}
function HitRow({ h }: { h: Hit }) {
  const say = h.kind === 'verb' ? form(h.verb, 'polite') : h.ko;
  return (
    <div class="hit">
      <div class="line-row"><Play text={say} who="letters" quietIfNone /><div><span class="ko big" lang="ko">{h.ko}</span><span class="en">{h.en}</span></div></div>
      {h.kind === 'verb' && <Forms verb={h.verb} />}
      {linesWith(h.ko, 1).map((l) => <LineRow key={l.ko} line={l} />)}
    </div>
  );
}

/** The question stays beside the line. Only a deliberate submit contacts the
 * model. Changing lines discards the exchange and cancels a pending answer. */
export function Ask({ line, selected, onHelp, onFocus }: {
  line: Line; selected?: string; onHelp?: () => void; onFocus?: () => void;
}) {
  const st = useStatus(), recording = useCapture();
  useMargin();
  if (!st.llm || !line.ko.trim() || line.ko.includes('○')) return null;
  // Keep the inline draft intact while a selected word has its own question.
  const hidden = recording || (!selected && shown?.kind === 'word' && !!shown.line);
  return <Question key={JSON.stringify([line.ko,line.en,selected])} line={line} selected={selected}
    hidden={hidden} onHelp={onHelp} onFocus={onFocus} />;
}
function Question({ line, selected, hidden, onHelp, onFocus }: {
  line: Line; selected?: string; hidden: boolean; onHelp?: () => void; onFocus?: () => void;
}) {
  const [q, setQ] = useState(''), [last, setLast] = useState<Explanation>(), [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const request = useRef<AbortController | undefined>(undefined), input = useRef<HTMLInputElement>(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    const form = input.current?.form;
    if (last && form && !hidden && form.contains(document.activeElement)) form.scrollIntoView({block:'nearest'});
  }, [last]);
  const submit = async () => {
    const question = q.trim();
    if (!question || request.current || hidden) return;
    const cancel = request.current = new AbortController();
    input.current?.focus({preventScroll:true});
    setBusy(true); setError(false); onHelp?.();
    const result = await explain(line.ko, line.en, question, teachingContext(line), selected, last, cancel.signal);
    if (cancel.signal.aborted) return;
    request.current = undefined;
    setBusy(false);
    if (!result?.text.trim()) { setError(true); return; }
    setLast({ question, answer:result.text.trim() });
    setQ('');
  };
  const label = last ? 'Ask a follow-up' : selected ? 'Ask about this word' : 'Ask about this line';
  return <form class={`ask ${selected ? 'word-question' : 'inline-question'}`} aria-label="Ask AI about this line" hidden={hidden}
    onSubmit={e => { e.preventDefault(); void submit(); }}>
    <div class="question-answer" aria-live="polite">
      {last && !busy && <div class="answered">
        <div class="last-question"><span>{last.question}</span>
          <button type="button" aria-label="Close answer" class="quiet" onClick={() => { setLast(undefined); setError(false); input.current?.focus(); }}><Icon name="close" /></button></div>
        <p><Mixed text={last.answer} sounds /></p>
      </div>}
      {busy && <p class="wait">Reading your question…</p>}
      {error && <p>Couldn’t get an answer. Your question is still here.</p>}
    </div>
    <div class="question-row">
      <input ref={input} aria-label={label} placeholder={label + '…'} autoComplete="off" maxLength={300}
        readOnly={busy} onFocus={onFocus} value={q} onInput={e => { setQ(e.currentTarget.value); setError(false); }} />
      <button type="submit" class="ask-send" disabled={busy || !q.trim()}>{error ? 'Try again' : 'Ask AI'}</button>
    </div>
  </form>;
}
export function KeepButton({ ko, en, idea, source = 'course' }: { ko: string; en: string; idea?: string; source?: 'course' | 'frame' | 'model' | 'own' }) {
  const l = useLearner(), kept = l.phrases.some((p) => p.ko === ko);
  return <button class="link" disabled={kept} onClick={() => keepPhrase({ ko, en, idea, source })}>{kept ? 'Phrase saved' : 'Keep this phrase'}</button>;
}
