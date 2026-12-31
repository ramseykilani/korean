import { useEffect, useRef, useState } from 'preact/hooks';
import type { SavedPhrase } from '../../core/types.ts';
import { rememberTalk } from '../../core/talk.ts';
import { say } from '../../course/en-ko/write.ts';
import { attach, bare, hasHangul, nounFor, particleShape, search, typingHint } from '../../lang/ko/index.ts';
import { alignedPieces, fromIdea, refill, swaps, type Built, type Piece } from '../../course/en-ko/frames.ts';
import { conversationFor } from '../../course/en-ko/personal.ts';
import { Reply } from '../steps.tsx';
import { talkFromPhrase } from './talk.tsx';
import { go } from '../route.ts';
import { stop } from '../audio.ts';
import { change, dropPhrase, keepPhrase, learner, setDraft, useLearner, useStatus } from '../state.ts';
import { lastTrouble, makePhrase, type Phrase } from '../live.ts';
import { HangulField } from '../input.tsx';
import { Ko, Play } from '../parts.tsx';
import { Ask, Mixed } from '../margin.tsx';
import { PhraseParts, TranslationHelp } from '../phrase-help.tsx';

type Result = { idea: string; built?: Built; model?: Phrase; trouble?: string };

function previous() {
  const {idea, translation}=learner().drafts;
  if (!idea || idea.length>400) return null;
  if (translation) try {
    const pair=JSON.parse(translation);
    const m=pair?.model;
    if (pair?.idea===idea && m && typeof m.ko==='string' && typeof m.en==='string' && typeof m.note==='string' &&
      typeof m.caution==='string' && Array.isArray(m.variations) && m.variations.every((p:Piece)=>p && typeof p.ko==='string' && typeof p.en==='string'))
      return {idea,model:m as Phrase};
  } catch { /* an older draft can still use the course */ }
  const built=fromIdea(idea);
  return built && !built.missing ? {idea,built} : null;
}

// A submit on Home means “in Korean” once. Reopening a draft must never
// silently send it to a model or incur a fresh request.
let submitted = false;
export function submitIdea(text: string) {
  if (text.trim()) { setDraft('idea', text.trim()); setDraft('translation',''); submitted = true; }
  go('own');
}

export function Own() {
  const l = useLearner(), st = useStatus();
  const [idea, setIdea] = useState(l.drafts.idea ?? ''), [res, setRes] = useState<Result | null>(previous), [busy, setBusy] = useState(false);
  const pending = useRef(0);
  const work = async (text: string) => {
    const t = text.trim(); if (!t || t.length>400) return;
    const ticket = ++pending.current;
    setBusy(false); stop();
    setDraft('idea', t);
    setDraft('translation','');
    const built = fromIdea(t) ?? undefined;
    setRes({ idea: t, built });
    if ((built && !built.missing) || !st.llm) return;
    setBusy(true); const model = await makePhrase(t);
    if (pending.current !== ticket) return;
    setBusy(false);
    if (model) setDraft('translation',JSON.stringify({idea:t,model}));
    setRes({ idea: t, built, model: model ?? undefined, trouble: model ? undefined : lastTrouble });
  };
  useEffect(() => {
    if (submitted) { submitted = false; void work(idea); }
    return () => { pending.current++; stop(); };
  }, []);
  return (
    <main class="page own">
      <header class="page-head"><h1>Say something in Korean</h1><p>What would you like to be able to say? Write it in English, the way you’d say it.</p></header>
      <form class="idea" onSubmit={(e) => { e.preventDefault(); void work(idea); }}>
        <label class="sr" for="own-idea">Your idea in English</label>
        <input id="own-idea" value={idea} onInput={(e) => { pending.current++; setBusy(false); setRes(null); setIdea(e.currentTarget.value); if (l.drafts.translation) setDraft('translation',''); setDraft('idea', e.currentTarget.value); }} placeholder="I’m interested in philosophy" autocomplete="off" />
        <button class="btn" disabled={busy || !idea.trim() || idea.trim().length>400}>In Korean</button>
      </form>
      {idea.trim().length>400 ? <p role="status">Try one reply of up to 400 characters. Your words are still here.</p>
        : st.llm && !res && <p class="hint">If the course needs help, AI gets your idea when you press In Korean.</p>}
      {busy && <p class="wait">Finding a natural way to say it</p>}
      {res && !busy && <div aria-live="polite">{res.model ? <FromModel key={res.idea} idea={res.idea} p={res.model} /> : <FromCourse key={res.idea} r={res} />}</div>}
      {!res && <Starters onPick={(t) => { setIdea(t); void work(t); }} />}
      <Kept />
    </main>
  );
}

function FromModel({ idea, p }: { idea: string; p: Phrase }) {
  const [now, setNow] = useState({ ko: p.ko, en: p.en });
  return (
    <section class="result">
      <div class="big-line"><Play text={now.ko} who="you" /><Ko line={{ who: 'you', ...now }} /></div>
      <p class="en">{now.en}</p>
      {now.ko === p.ko && p.note && <p><Mixed text={p.note} /></p>}
      {p.caution && <p class="trouble">{p.caution}</p>}
      <PhraseParts line={{...now, pieces:p.pieces}} />
      <Keep ko={now.ko} en={now.en} idea={idea} source={[p,...p.variations].some(x=>x.ko===now.ko) ? 'model' : 'own'} pieces={p.pieces} />
      <Ask line={now} />
      {p.variations.length>0 && <details><summary>Other ways to say it</summary>
      <ul class="models">{[{ ko: p.ko, en: p.en }, ...p.variations].filter((v) => v.ko !== now.ko).map((v) => <li key={v.ko}><Play text={v.ko} who="you" /><div><Ko line={{ who: 'you', ...v }} /><span class="en">{v.en}</span></div><button class="use" onClick={() => setNow(v)}>Use this version</button></li>)}</ul>
      </details>}
      <Edit key={now.ko} ko={now.ko} onChange={(ko) => setNow({ ko, en: now.en })} />
      <p class="hint">Written by a language model. Usually natural, sometimes not. A Korean speaker’s ear beats it.</p>
    </section>
  );
}

function FromCourse({ r }: { r: Result }) {
  const [b, setB] = useState<Built | undefined>(r.built), [word, setWord] = useState(''), l = useLearner();
  const recover = <TranslationHelp save idea={r.idea} use={p=>{
    const saved = keepPhrase(p);
    go(`own/say/${saved.id}`);
  }} />;
  const put = (w: { ko: string; en: string }) => { if (!b) return; const n = refill(b.frame, w); if (n) setB(n); else setB({ ...b, ko: b.ko.replace(/___을\/를/, attach(w.ko, '을/를')).replace(/___/g, w.ko), missing: undefined }); setWord(''); };
  if (b?.missing) {
    const hits = search(b.missing.split(' ').at(-1)!, 3).filter((h) => h.kind === 'noun');
    return (
      <section class="result">
        <div class="big-line"><span class="ko" lang="ko">{b.ko.replace(/___을\/를|___/g, '＿＿')}</span></div>
        <p>The pattern is ready. The course dictionary doesn’t have “{b.missing}”.</p>
        {hits.length > 0 && <div class="chips"><span>Close to it:</span>{hits.map((h) => <button class="chip" key={h.ko} onClick={() => put(h)}><span class="ko">{h.ko}</span> {h.en.split(',')[0]}</button>)}</div>}
        <form onSubmit={(e) => { e.preventDefault(); if (hasHangul(word)) put({ ko: word.trim(), en: b.missing! }); }}><p>If you find the word, put it here:</p><div class="type-row"><HangulField label="The missing Korean word" value={word} onChange={setWord} onEnter={() => hasHangul(word) && put({ ko: word.trim(), en: b.missing! })} /><button class="btn small" disabled={!hasHangul(word)}>Fill it in</button></div></form>
        <p><a href={`https://en.dict.naver.com/#/search?query=${encodeURIComponent(b.missing)}`} target="_blank" rel="noreferrer">Look for “{b.missing}” in Naver Dictionary</a></p>
        {recover}
      </section>
    );
  }
  if (!b) return (
    <section class="result">
      {r.trouble && <p class="trouble">{r.trouble}</p>}
      <p>The course doesn’t cover that whole thought yet. I won’t guess at the rest.</p>
      {recover}
    </section>
  );
  const others = swaps(b, l.interests);
  return (
    <section class="result">
      <div class="big-line"><Play text={b.ko} who="you" /><Ko line={{ who: 'you', ko: b.ko, en: b.en }} /></div>
      <p class="en">{b.en}</p>
      {b.note && <p><Mixed text={b.note} /></p>}
      <PhraseParts line={b} />
      <Keep ko={b.ko} en={b.en} idea={r.idea} source={b.frame==='edited' ? 'own' : 'frame'} pieces={b.pieces} />
      <Ask line={{ko: b.ko, en: b.en}} />
      {others.length > 0 && <details><summary>Change what it’s about</summary><div class="chips">{others.map((w) => <button class="chip" key={w.ko} onClick={() => put(w)}><span class="ko" lang="ko">{w.ko}</span> {w.en.split(',')[0]}</button>)}</div></details>}
      <Edit key={b.ko} ko={b.ko} onChange={ko => setB(ko===b.ko ? b : { frame:'edited', en:b.en, ko })} />
      {r.trouble && <p class="hint">{r.trouble} This was built from the course instead.</p>}
    </section>
  );
}

/** People change phrases until they belong to them. Editing is always possible. */
function Edit({ ko, onChange }: { ko: string; onChange: (ko: string) => void }) {
  const [on, set] = useState(false), [v, setV] = useState(ko);
  if (!on) return <p><button class="link" onClick={() => { setV(ko); set(true); }}>Change the Korean yourself</button></p>;
  // A deliberate rewrite is welcome. Only suggest a repair for a known
  // particle or a missed Shift that exactly restores the displayed example.
  const key = typingHint(ko,v);
  const shape = bare(v) !== bare(ko) && particleShape(v);
  const shift = key?.kind==='shift' && bare(key.text)===bare(ko) ? key : undefined;
  const fixed = shift ? ko : shape ? v.replace(shape.wrong,shape.right) : undefined;
  const save = (text:string) => { if (hasHangul(text)) { onChange(text.trim()); set(false); } };
  return <div class="edit">
    <HangulField label="Edit the Korean" id="edit-korean" value={v} onChange={setV} model={ko} editing autoFocus
      onEnter={()=>{ if (!fixed) save(v); else setV(fixed); }} />
    {fixed && <p class="hint" role="status">
      {shift ? <>One key changed the spelling. Use Shift + {shift.key.code.slice(3)} for <b lang="ko">{shift.key.j}</b>.</> :
        <>Check the ending on <span lang="ko">{shape && shape.wrong}</span>.</>}
      {' '}Suggested spelling <span class="ko" lang="ko">{fixed}</span>
    </p>}
    <div class="ways">
      {fixed && <button class="btn small" onClick={()=>save(fixed)}>Use suggested spelling</button>}
      <button class={fixed ? 'link' : 'btn small'} disabled={!hasHangul(v)} onClick={()=>save(v)}>{fixed ? 'Keep my spelling' : 'Use it'}</button>
      <button class="link" onClick={() => set(false)}>Cancel</button>
    </div>
  </div>;
}

function Keep({ ko, en, idea, source, pieces }: { ko: string; en: string; idea: string; source: 'frame' | 'model' | 'own'; pieces?:Piece[] }) {
  const kept = useLearner().phrases.find(p => p.ko === ko);
  const draft = {ko,en,idea,source,pieces:alignedPieces(ko,pieces)};
  return <div class="ways">
    <button class="btn" onClick={() => {
      const p = kept ?? keepPhrase({ ...draft, topic: nounFor(en.split(' ').at(-1) ?? '')?.topic });
      go(`own/say/${p.id}`);
    }}>{kept ? 'Say this phrase' : 'Keep this phrase and say it'}</button>
    {!kept && <button class="link" onClick={() => keepPhrase(draft)}>Save for later</button>}
  </div>;
}

export function SayMine({ id }: { id: string }) {
  const p = useLearner().phrases.find(x => x.id === id);
  const [done, setDone] = useState<'attempt'|'example'>();
  useEffect(() => () => stop(), []);
  if (!p) return <main class="page"><h1>This phrase is no longer saved.</h1><a href="#/own">My phrases</a></main>;
  const key = `mine:${id}`;
  return <main class="page scene lesson">
    <header class="setting"><h1 style={{ gridColumn:'1/3' }}>My phrase</h1><a class="link leave" href="#/own/saved">Back to my phrases</a></header>
    {!done ? <Reply id={key} item={key} ask="Say it in Korean." expect={say([[p.ko,p.en]])} demonstrate
      onDone={g => setDone(g.how !== 'tap' && g.judgement?.by !== 'self' && bare(g.ko ?? '')===bare(p.ko) ? 'attempt' : 'example')}
      onSkip={() => setDone('example')} /> : <UseMine phrase={p} attempted={done==='attempt'} />}
  </main>;
}

function UseMine({ phrase, attempted }: { phrase: SavedPhrase; attempted:boolean }) {
  const target = conversationFor(phrase), live = useStatus().llm;
  const [copied, setCopied] = useState(false);
  const prompt = `Practise a short Korean conversation with me. Choose a situation where my opening line makes sense, answer it naturally, then wait for me. Keep your Korean simple. Add pronunciation and the English meaning below each reply. My opening line is “${phrase.ko}”`;
  return <section class="finish">
    <h2>{target ? 'Use it in a conversation' : 'Your phrase is saved'}</h2>
    <div class="takeaway"><Play text={phrase.ko} who="you" /><div><Ko line={phrase} item={`mine:${phrase.id}`} /><p>{phrase.en}</p></div></div>
    <p>{target ? attempted ? 'Try answering from memory. You can bring your phrase back at any time.' : 'Your phrase will be there to help you answer.' : live ? 'Start a conversation with this line. Only the Korean phrase and your new replies go to AI.' : 'Take this line into a conversation with your usual AI. The prompt includes just this phrase and asks for help with pronunciation.'}</p>
    <div class="ways">
      {target ? <button class="btn" onClick={() => {
        change(l => rememberTalk(l,target.place.id,{...target.place,help:!attempted}));
        go(`talk/${target.place.id}`);
      }}>{target.label}</button> : live ?
        <button class="btn" onClick={() => talkFromPhrase(phrase.ko)}>Start with this line in AI chat</button> :
        <button class="btn" onClick={async () => {
          try { await navigator.clipboard.writeText(prompt); setCopied(true); }
          catch { window.prompt('Copy this into your usual AI chat',prompt); }
        }}>{copied ? 'Copied' : 'Copy a conversation starter'}</button>}
      <a class="link" href="#/">Back home</a>
    </div>
  </section>;
}

const STARTS: [string, string][] = [['I’m interested in …', 'I’m interested in photography'], ['I want to talk about …', 'I want to talk about history'], ['I want to …', 'I want to learn pottery'], ['I like …', 'I like walking'], ['I can’t eat …', 'I can’t eat shellfish'], ['I think … is …', 'I think cooking is important'], ['Shall we …?', 'Shall we go to an exhibition'], ['Have you ever tried …?', 'Have you ever tried makgeolli']];
const Starters = ({ onPick }: { onPick: (t: string) => void }) => <div class="starters"><p>Or begin with a pattern:</p><div class="chips">{STARTS.map(([label, eg]) => <button key={label} class="chip" onClick={() => onPick(eg)}>{label}</button>)}</div></div>;

export function Saved() {
  const l = useLearner();
  useEffect(() => () => stop(), []);
  return <main class="page own">
    <header class="page-head">
      <h1>My saved phrases</h1>
      <p>{!l.phrases.length && 'No phrases saved yet. '}<a href="#/own">Say something in Korean</a></p>
    </header>
    <Kept full />
  </main>;
}

function Kept({full = false}:{full?:boolean}) {
  const l = useLearner();
  const [removing,setRemoving] = useState('');
  if (!l.phrases.length) return null;
  return (
    <section class="kept">{!full && <h2><a href="#/own/saved">My saved phrases</a></h2>}
      <ul class="models">{l.phrases.map(p => {
        const target=conversationFor(p);
        return <li key={p.id}><Play text={p.ko} who="you" />
          <div><Ko line={{ who:'you',ko:p.ko,en:p.en }} /><span class="en">{p.en}</span>
            <div class="ways">
              <a class="link" href={`#/own/say/${p.id}`}>Say it</a>
              {target && <button class="link" onClick={()=>{
                change(x=>rememberTalk(x,target.place.id,target.place));
                go(`talk/${target.place.id}`);
              }}>{target.label}</button>}
            </div>
          </div>
          {removing !== p.id
            ? <button class="link remove" onClick={()=>setRemoving(p.id)}>Remove</button>
            : <div class="remove-choice">
              <p>Remove this phrase and its practice history?</p>
              <div class="ways">
                <button class="link" onClick={()=>setRemoving('')}>Keep it</button>
                <button class="link danger" onClick={()=>{stop();dropPhrase(p.id);setRemoving('');}}>Remove phrase</button>
              </div>
            </div>}
        </li>;
      })}</ul>
    </section>
  );
}
