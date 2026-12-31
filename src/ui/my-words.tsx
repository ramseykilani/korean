import { useEffect, useRef, useState } from 'preact/hooks';
import type { Line, SavedPhrase } from '../core/types.ts';
import { fromIdea } from '../course/en-ko/frames.ts';
import { keepPhrase, useLearner, useStatus } from './state.ts';
import { makePhrase, lastTrouble } from './live.ts';
import { Ko, Play } from './parts.tsx';
import { stop } from './audio.ts';
import { go } from './route.ts';

export type PersonalLine = Line & Pick<SavedPhrase, 'idea' | 'source'> & { caution?:string };

/** A reply starts with the learner's intention. A compatible line takes
 * the place of the demonstration. Other ideas remain available separately,
 * with no score on the unrelated course prompt. */
export function MyWords({ context, line, fits, choose, onHelp }: {
  context: string; line?: PersonalLine; fits: (ko:string) => boolean;
  choose: (value?:PersonalLine) => void; onHelp: () => void;
}) {
  const st = useStatus(), l = useLearner();
  const [open, setOpen] = useState(false), [idea, setIdea] = useState(line?.idea ?? '');
  const [other, setOther] = useState<PersonalLine>(), [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  const cancel = () => { pending.current?.abort(); setBusy(false); setProblem(''); setOther(undefined); };
  const offer = (p:PersonalLine) => {
    if (!fits(p.ko)) { setOther(p); return; }
    choose(p); setOpen(false);
  };
  const find = async () => {
    const text = idea.trim();
    if (!text || busy) return;
    cancel(); stop(); onHelp();
    const local = fromIdea(text);
    if (local && !local.missing) return offer({ who:'you', ko:local.ko, en:local.en, idea:text, source:'frame' });
    if (st.llm) {
      setBusy(true);
      const ticket = pending.current = new AbortController();
      const phrase = await makePhrase(text,context,ticket.signal);
      if (ticket.signal.aborted) return;
      setBusy(false);
      if (phrase?.ko) return offer({ who:'you', ko:phrase.ko, en:phrase.en, idea:text, source:'model', caution:phrase.caution });
      setProblem(lastTrouble || 'I couldn’t get a translation. Your idea is still here.');
    } else {
      setProblem(local?.missing ? `I don’t know how to say “${local.missing}” yet. Try a different word.` :
        'I can’t put that whole idea into Korean here yet. Try one part of it at a time.');
    }
  };
  const keep = ({ko,en,idea,source}: PersonalLine) => keepPhrase({ko,en,idea,source});
  const kept = line && l.phrases.some(p => p.ko === line.ko);
  return <div class="my-words">
    <div class="ways">
      <button type="button" class="link" aria-expanded={open} onClick={() => {
        cancel(); setOpen(!open); if (!open) { stop(); onHelp(); }
      }}>{open ? 'Close' : line ? 'Change my words' : 'Say it my way'}</button>
      {line && !open && <>{kept ? <span class="hint">Saved</span> :
        <button type="button" class="link" onClick={() => keep(line)}>Save my phrase</button>}
        <button type="button" class="link" onClick={() => choose(undefined)}>Back to the example</button></>}
    </div>
    {line?.caution && <p class="hint">{line.caution}</p>}
    {open && <form onSubmit={e => { e.preventDefault(); void find(); }}>
      <label>What would you like to say?
        <input ref={input} lang="en" placeholder="Write your reply in English" maxLength={400} value={idea}
          onInput={e => { cancel(); setIdea(e.currentTarget.value); }} />
      </label>
      <button class="btn" disabled={!idea.trim() || busy}>{busy ? 'Finding the words…' : 'Show in Korean'}</button>
      {st.llm && <p class="hint">If the course needs help, AI gets your idea and this prompt. It can also check your reply when you send it.</p>}
      {problem && <p role="status">{problem}</p>}
      {other && <div class="separate" role="status">
        <p>This is how to say it. I can’t match it to this particular question.</p>
        <Ko line={other} guide /><p>{other.en}</p>{other.caution && <p>{other.caution}</p>}
        <div class="ways"><Play text={other.ko} who="you" label="Hear it" />
          <button type="button" class="link" onClick={() => go(`own/say/${keep(other).id}`)}>Save and practise this separately</button></div>
      </div>}
    </form>}
  </div>;
}
