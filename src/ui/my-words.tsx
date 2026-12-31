import { useEffect, useRef, useState } from 'preact/hooks';
import type { Line, SavedPhrase } from '../core/types.ts';
import { rememberTalk } from '../core/talk.ts';
import { alignedPieces, fromIdea } from '../course/en-ko/frames.ts';
import { forTwo } from '../course/en-ko/details.ts';
import { conversationFor } from '../course/en-ko/personal.ts';
import { change, keepPhrase, learner, setDraft, useLearner, useStatus } from './state.ts';
import { makePhrase, lastTrouble } from './live.ts';
import { Ko, Play } from './parts.tsx';
import { stop } from './audio.ts';
import { go } from './route.ts';
import { TranslationHelp } from './phrase-help.tsx';

export type PersonalLine = Line & Pick<SavedPhrase, 'idea' | 'source' | 'pieces'> & { caution?:string };

// Drafts belong to one turn, just like an unfinished Hangul answer. A
// draft is never an invitation to resend the idea, save it or score it.
const composing = (id:string) => `idea:${id}`;
const translated = (id:string) => `wording:${id}`;
export function pendingLine(id:string):PersonalLine | undefined {
  const raw = learner().drafts[translated(id)];
  if (!raw) return;
  try {
    const p = JSON.parse(raw);
    if (!p || typeof p.ko !== 'string' || typeof p.en !== 'string' || typeof p.idea !== 'string' ||
        !['model','frame','own','course'].includes(p.source)) return;
    return {who:'you', ko:p.ko, en:p.en, idea:p.idea, source:p.source,
      pieces:alignedPieces(p.ko,p.pieces),
      caution:typeof p.caution === 'string' ? p.caution : undefined};
  } catch { return; }
}
export function clearReply(id:string) {
  const keys = [id,composing(id),translated(id),exampleKey(id)];
  if (!keys.some(k => learner().drafts[k])) return;
  change(l => {
    const drafts={...l.drafts};
    for (const k of keys) delete drafts[k];
    return {...l,drafts};
  });
}

const exampleKey = (id:string) => `example:${id}`;

// A different meaning is a change of example, never a submitted answer.
// Only a line still offered on this turn can be restored from a draft.
export function useExample(id:string, options:Line[], enabled:boolean) {
  const selected = useLearner().drafts[exampleKey(id)];
  const chosen = enabled && selected ? options.find(x => x.ko === selected) : undefined;
  const models = chosen ? [chosen,...options.filter(x => x !== chosen)] : options;
  const pick = (line:Line) => { stop(); setDraft(exampleKey(id),line.ko); };
  const changed = !!chosen && chosen !== options[0];
  return { models, pick, changed, restored:!!chosen };
}

export function ChangeExample({ models, pick }: { models: Line[]; pick:(m:Line) => void }) {
  const others = models.slice(1);
  if (!others.length) return null;
  if (others.length === 1 && others[0].en && others[0].en !== models[0].en && others[0].en.length < 26)
    return <button class="link change-example" type="button" onClick={() => pick(others[0])}>Practise “{others[0].en}” instead</button>;
  return <details class="change-example" key={models[0].ko}>
    <summary>Change the example</summary>
    {others.map(m => <button class="link" type="button" key={m.ko} onClick={() => pick(m)}>
      {m.en}{(!m.en || models.filter(x=>x.en === m.en).length > 1) && <span lang="ko"> {m.ko}</span>}
    </button>)}
  </details>;
}

/** A reply starts with the learner's intention. A compatible line takes
 * the place of the demonstration. Other ideas remain available separately,
 * with no score on the unrelated course prompt. */
export function MyWords({ id, talk, here, context, line, fits, choose, onHelp }: {
  id?:string;
  talk?:string; here?:(ko:string)=>boolean;
  context: string; line?: PersonalLine; fits: (ko:string) => boolean;
  choose: (value?:PersonalLine) => void; onHelp: () => void;
}) {
  const st = useStatus(), l = useLearner();
  const draft = id ? l.drafts[composing(id)] : undefined;
  const [open, setOpen] = useState(!!draft), [idea, setIdea] = useState(draft || line?.idea || '');
  const [other, setOther] = useState<PersonalLine>(), [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [browse,setBrowse] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  // Keep the actual question in sight when switching from a reply at the
  // bottom of a short screen. Leave the learner in control of the mic.
  const returnToReply = () => requestAnimationFrame(() => {
    const section = editor.current?.closest<HTMLElement>('.step.reply');
    if (!section) return;
    const firstLine = section.getBoundingClientRect().top;
    if (firstLine < 90 || firstLine > innerHeight * .6) section.scrollIntoView({block:'start'});
    section.focus({preventScroll:true});
  });
  const cancel = () => { pending.current?.abort(); setBusy(false); setProblem(''); setOther(undefined); };
  const select = (value?:PersonalLine) => {
    if (id) {
      setDraft(exampleKey(id),'');
      setDraft(composing(id),'');
      setDraft(translated(id),value ? JSON.stringify(value) : '');
    }
    choose(value); setOpen(false); setBrowse(false);
    if (value?.idea) setIdea(value.idea);
    returnToReply();
  };
  const offer = (p:PersonalLine) => {
    if (!fits(p.ko)) { setOther(p); return; }
    select(p);
  };
  const find = async () => {
    const text = idea.trim();
    if (!text || busy || text.length>400) return;
    cancel(); stop(); onHelp();
    const local = fromIdea(text);
    if (local && !local.missing) return offer({ who:'you', ko:local.ko, en:local.en, idea:text, source:'frame',pieces:local.pieces });
    if (st.llm) {
      setBusy(true);
      const ticket = pending.current = new AbortController();
      const phrase = await makePhrase(text,context,ticket.signal);
      if (ticket.signal.aborted) return;
      setBusy(false);
      if (phrase?.ko) return offer({ who:'you', ko:phrase.ko, en:phrase.en, idea:text, source:'model', caution:phrase.caution, pieces:alignedPieces(phrase.ko,phrase.pieces) });
      setProblem(lastTrouble || 'I couldn’t get a translation. Your idea is still here.');
    } else {
      setProblem(local?.missing ? `I’m missing the Korean for “${local.missing}”.` :
        'I can’t translate the whole reply from the course yet.');
    }
  };
  const keep = ({ko,en,idea,source,pieces}: PersonalLine) => keepPhrase({ko,en,idea,source,pieces:alignedPieces(ko,pieces)});
  const kept = line && l.phrases.some(p => p.ko === line.ko);
  const adapted = other?.source === 'frame' && other.idea && forTwo(other.idea,other.ko);
  const two = adapted && fits(adapted.ko) ? adapted : undefined;
  return <div ref={editor} class={`my-words${open || browse ? ' composing' : ''}`}>
    <div class="ways">
      <button type="button" class="link" aria-expanded={open} onClick={() => {
        cancel(); setOpen(!open); if (!open) { stop(); setBrowse(false); onHelp(); }
        else { if (id) setDraft(composing(id),''); setBrowse(false); returnToReply(); }
      }}>{open ? 'Back to my reply' : line ? 'Change my words' : 'Say it my way'}</button>
      {line && !open && <>{kept ? <span class="hint">Saved</span> :
        <button type="button" class="link" onClick={() => keep(line)}>Save my phrase</button>}
        <button type="button" class="link" onClick={() => select()}>Back to the example</button></>}
    </div>
    {line?.caution && !open && !browse && <p class="hint">{line.caution}</p>}
    {open && <form onSubmit={e => { e.preventDefault(); void find(); }}>
      <label>What would you like to say?
        <input ref={input} lang="en" placeholder="Write your reply in English" value={idea}
          onInput={e => { cancel(); setIdea(e.currentTarget.value); if (id) setDraft(composing(id),e.currentTarget.value); }} />
      </label>
      <button class="btn" disabled={!idea.trim() || busy || idea.trim().length>400}>{busy ? 'Finding the words…' : 'Show in Korean'}</button>
      {idea.trim().length>400 && <p role="status">Try one reply of up to 400 characters. Your words are still here.</p>}
      {st.llm && <p class="hint">If the course needs help, AI gets your idea and this prompt. It can also check your reply when you send it.</p>}
      {problem && <p role="status">{problem}</p>}
      {other && <div class="separate" role="status">
        <p>{two ? 'Your order is for one drink. This time you’re ordering for a friend too. Change 한 잔 (han jan, one cup) to 두 잔 (du jan, two cups).' :
          'Here’s your phrase. I can’t match it to this particular question.'}</p>
        <Ko line={other} guide /><p>{other.en}</p>{other.caution && <p>{other.caution}</p>}
        <div class="ways">
          {two && <button type="button" class="btn" onClick={() => select({...two,who:'you',idea:two.en,source:'frame'})}>Practise my order for two</button>}
          <Play text={other.ko} who="you" label="Hear it" />
          <button type="button" class="link" onClick={() => go(`own/say/${keep(other).id}`)}>Save and practise this separately</button></div>
      </div>}
    </form>}
    {open && problem && !other && <TranslationHelp key={idea} idea={idea.trim()} use={p=>{setProblem('');offer({...p,who:'you'});}} />}
    {(talk || open) && l.phrases.length>0 && <details class="other-replies saved-replies" open={browse}
      onToggle={e=>{setBrowse(e.currentTarget.open);if(e.currentTarget.open) { stop(); onHelp(); }}}>
      <summary>My saved phrases</summary>
      {browse && <div class="carry"><ul class="models">{l.phrases.map(p=>{
        const usable=(here ?? fits)(p.ko);
        const adjust=!usable && p.idea && forTwo(p.idea,p.ko);
        const canAdjust=adjust && fits(adjust.ko);
        const target=!usable && !canAdjust && conversationFor(p);
        return <li key={p.id}>
          <Play text={p.ko} who="you" />
          <div><Ko line={p} /><span class="en">{p.en}</span></div>
          {usable || canAdjust ? <button type="button" class="use" onClick={()=>{
            cancel(); stop(); onHelp(); setBrowse(false);
            const wording = p.idea || p.en || '';
            setIdea(wording);
            if (canAdjust) setOpen(true);
            offer({ko:p.ko,en:p.en,idea:wording,pieces:p.pieces,source:p.source,who:'you'});
          }}>{usable ? 'Practise this reply' : 'Adapt for two'}</button> : target && target.place.id!==talk ?
            <button type="button" class="use" onClick={()=>{
              stop(); change(x=>rememberTalk(x,target.place.id,target.place)); go(`talk/${target.place.id}`);
            }}>{target.label}</button> :
            <a class="use" href={`#/own/say/${p.id}`}>Practise separately</a>}
        </li>;
      })}</ul></div>}
    </details>}
  </div>;
}
