/** The two things a learner does: work out what someone meant, and answer. Shared by scenes and practice. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Expect, Help, Judgement, Line, Note, Skill, TurnLog } from '../core/types.ts';
import { Stopwatch } from '../core/pace.ts';
import { judge, landed, nameInHangul, hasHangul, withName } from '../lang/ko/index.ts';
import { CAST } from '../course/en-ko/index.ts';
import { responseHints } from '../course/en-ko/guides.ts';
import { showReply } from '../core/support.ts';
import { encounter, noteDown, setPrefs, useLearner, useStatus } from './state.ts';
import { playKey, stop, usePlaying } from './audio.ts';
import { checkAnswer } from './live.ts';
import { Answer, PlayBack, type How } from './answer.tsx';
import { Ko, mixed, Play } from './parts.tsx';
import { Mixed } from './margin.tsx';
import { NoteButton } from './note.tsx';
import { ListenLine } from './meaning.tsx';
import { lastCoda, romanize } from '../lang/ko/index.ts';
import { missingName, nameLabel, validName } from '../lang/ko/names.ts';
export { NoteButton };
export { Catch } from './meaning.tsx';

export function Said({ line, veil, plain, mute, example }: { line: Line; example?: boolean; veil?: boolean; plain?: boolean; mute?: boolean }) {
  const mine = line.who === 'you', c = CAST[line.who ?? 'you'];
  return (
    <div class={`said ${mine ? 'mine' : ''}`}>
      <div class="who">{example ? 'Example' : mine ? 'You' : c?.name}</div>
      <div class="what">
        {veil ? <Veil line={line} /> : <Ko line={line} />}
        {!veil && !plain && line.en && <span class="en">{line.en}</span>}
      </div>
      {!mute && !line.ko.includes('○') && <div class="again"><Play text={line.ko} who={line.who} /></div>}
    </div>
  );
}
/** A line you can only hear. */
function Veil({ line }: { line: Line }) {
  const on = usePlaying(playKey(line.ko, line.who));
  const bars = useMemo(() => [...line.ko].map((c, i) => (c === ' ' ? 0 : 30 + ((c.charCodeAt(0) * 7 + i * 13) % 65))), [line.ko]);
  return <span class={`veil ${on ? 'on' : ''}`} aria-label="Spoken line, text hidden">{bars.map((h, i) => <i key={i} style={{ height: `${h}%`, animationDelay: `${(i % 7) * 70}ms` }} />)}</span>;
}
const BORROW = [['벤', 'Ben'], ['마야', 'Maya']];
interface ReplyProps {
  id: string; item?: string; ask: string; expect: Expect; after?: Line; note?: Note; only?: How;
  sample?: { ko: string; en: string }; onBorrow?: (sample: { ko: string; en: string }) => void;
  repeat?: boolean; focus?: boolean; echo?: Line; rehearsal?: boolean;
  onDone: (log: Omit<TurnLog, 'step'>) => void; onSkip?: () => void;
}
type Phase = { at: 'open' } | { at: 'checking'; text: string } | { at: 'heard' | 'retry' | 'advice' | 'unsure'; text: string; how: How; j: Judgement } | { at: 'voice'; url: string | null };

export function Reply({ id, item, ask, expect: raw, after, note, only, focus, repeat, echo, rehearsal, sample, onBorrow, onDone, onSkip }: ReplyProps) {
  const l = useLearner(), st = useStatus();
  const [name, setName] = useState(l.prefs.name || sample?.ko || '');
  const [display, setDisplay] = useState(l.prefs.name ? l.prefs.displayName : sample?.en);
  const expect = useMemo(() => withName(raw, name || undefined, display), [raw, name, display]);
  const [shown, setShown] = useState(() => !!echo || !!rehearsal || (showReply(l, item, only, repeat) && !l.drafts[id])), [help, setHelp] = useState<Help>(shown || l.drafts[id] ? 'text' : 'none'), [pieces, setPieces] = useState<string[] | null>(null);
  const [phase, setPhase] = useState<Phase>({ at: 'open' });
  const [returnToTyping, setReturnToTyping] = useState(false);
  const watch = useRef(new Stopwatch()), ms = useRef<number | null>(null), missed = useRef(false), started = useRef(false);
  const needName = raw.slot === 'name' && (!validName(name) || missingName(expect.models[0].ko));
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  useEffect(() => { watch.current.start(document); return () => watch.current.interrupt(); }, [id]);
  const first = () => { if (!started.current) { started.current = true; ms.current = watch.current.read(); } };

  const settle = (text: string, how: How, j: Judgement, h: Help = help) => {
    if (echo && !rehearsal) encounter(item);
    if (item) noteDown({ item, skill: how as Skill, cue: id, ok: true, help: missed.current && h === 'none' ? 'hint' : h, open: true, verdict: j.verdict, by: j.by }, `make-${how}`, ms.current);
    const en = expect.models.find((m) => m.ko.replace(/[^가-힣]/g, '') === text.replace(/[^가-힣]/g, ''))?.en ?? '';
    onDone({ ko: text, en, judgement: j, how });
  };
  const miss = (how: How) => { if (!missed.current) { missed.current = true; if (item) noteDown({ item, skill: how, cue: id, ok: false, help, open: true }); } };
  const send = async (text: string, how: How) => {
    setReturnToTyping(how === 'type');
    let j = judge(text, expect, { spoken: how === 'say' });
    if (j.verdict === 'unsure' && hasHangul(text) && st.llm) {
      setPhase({ at: 'checking', text });
      j = (await checkAnswer(ask, after?.ko ?? '', expect.models.map((m) => m.ko), text, how === 'say')) ?? j;
    }
    if (!mounted.current) return;
    if (j.verdict === 'fine') {
      if (how === 'say') return setPhase({ at: 'heard', text, how, j });
      return settle(text, how, j);
    }
    if (landed(j)) return setPhase({ at: 'advice', text, how, j });
    if (j.verdict === 'unsure') return setPhase({ at: 'unsure', text, how, j });
    // A transcript can be mistaken, so speech only counts as a miss once the learner agrees that's what they said.
    if (how === 'type') miss(how);
    setPhase({ at: 'retry', text, how, j });
  };
  const reopen = () => { stop(); setPhase({ at: 'open' }); };
  const show = () => { setShown(true); setHelp('text'); };
  const pass = () => {
    stop();
    if (!shown) { onSkip?.(); return; }
    const model = expect.models[0];
    encounter(item);
    onDone({ ko: model.ko, en: model.en, how: 'tap' });
  };
  const mineLine = (text: string): Line => ({ who: 'you', ko: text, en: '' });

  if (needName) return <NameAsk ask={ask} onName={(n, english, keep) => {
    if (keep) setPrefs({ name: n, displayName: english });
    else onBorrow?.({ ko: n, en: english });
    setName(n); setDisplay(english); setShown(true); setHelp('text');
  }} />;
  return (
    <section class="step reply" aria-label={ask}>
      {echo && phase.at === 'open' && <ListenLine line={echo} item={item} />}
      {phase.at !== 'heard' && <p class="asked"><Mixed text={ask} /></p>}
      {phase.at === 'open' && (
        <>
          {shown && !echo && <>
            {raw.slot ? <NameBridge name={name} display={display} /> : <ReplyGuide id={id} />}
            <Ways short models={expect.models} item={item} name={raw.slot ? name : undefined} />
          </>}
          {!shown && repeat && <p class="hint recall">Try the reply from earlier. You can always hear it again.</p>}
          {pieces
            ? <Pieces id={id} list={pieces} onSend={(t) => { first(); void send(t, 'type'); }} onBack={() => setPieces(null)} />
            : (
              <Answer id={id} onSend={send} onVoice={(url) => setPhase({ at: 'voice', url })} onFirst={first} autoFocus={focus && !shown}
                onInterrupt={() => { watch.current.interrupt(); ms.current = null; }}
                only={rehearsal || only === 'type' ? only : undefined} resumeTyping={returnToTyping}
                onPass={!rehearsal && (onSkip || shown) ? pass : undefined}
                onPieces={!shown && !raw.slot ? () => { if (help === 'none') setHelp('hint'); setPieces(mixed([...(expect.pieces ?? expect.models[0].ko.replace(/[.?!,]/g, '').split(' '))], id)); } : undefined}>
                {!shown && <button type="button" class="link" onClick={show}>Show me a way</button>}
              </Answer>
            )}
          <NoteButton note={note} />
        </>
      )}
      {phase.at === 'checking' && <><Said line={mineLine(phase.text)} plain /><p class="wait">Reading it</p></>}
      {phase.at === 'heard' && (
        <div class="heard" role="status">
          <p>I heard</p>
          <Ko line={mineLine(phase.text)} item={item} />
          <p class="translation">That works here.</p>
          <div class="ways">
            <button type="button" class="btn" autoFocus onClick={() => settle(phase.text, phase.how, phase.j)}>{rehearsal || only ? 'Finish reply' : 'Next line'}</button>
            <button type="button" class="link" onClick={reopen}>Say it again</button>
          </div>
        </div>
      )}
      {phase.at === 'advice' && (
        <Verdict line={mineLine(phase.text)} j={phase.j}>
          <button type="button" class="btn" autoFocus onClick={() => settle(phase.text, phase.how, phase.j)}>Carry on</button>
          <button type="button" class="link" onClick={() => { missed.current = true; reopen(); }}>Try it again</button>
        </Verdict>
      )}
      {phase.at === 'retry' && (
        <Verdict line={mineLine(phase.text)} j={phase.j} heard={phase.how === 'say'}>
          <button type="button" class="btn" autoFocus onClick={() => { if (phase.how === 'say') miss('say'); reopen(); }}>Have another go</button>
          {phase.how === 'say' && <button type="button" class="link" onClick={reopen}>That’s not what I said</button>}
          <button type="button" class="link" onClick={() => { show(); reopen(); }}>Show me a way</button>
          {onSkip && <button type="button" class="link" onClick={onSkip}>Skip</button>}
        </Verdict>
      )}
      {phase.at === 'unsure' && (
        <div class="verdict">
          <Said line={mineLine(phase.text)} plain />
          <p>{phase.j.why ?? (phase.how === 'say' ? 'That’s what I heard. I can’t tell whether it works here.' : 'I can’t tell whether that works. It may well be fine.')}{hasHangul(phase.text) && ' Compare it with this:'}</p>
          {hasHangul(phase.text) && <Ways models={expect.models.slice(0, 2)} />}
          <div class="ways">
            {hasHangul(phase.text) && <button type="button" class="btn" onClick={() => settle(phase.text, phase.how, { verdict: 'fine', by: 'self' })}>Mine means the same</button>}
            <button type="button" class={hasHangul(phase.text) ? 'link' : 'btn'} onClick={() => { if (hasHangul(phase.text) && help === 'none') setHelp('text'); reopen(); }}>{phase.how === 'say' ? 'Try again' : 'Change it'}</button>
            <button class="link" onClick={() => { show(); reopen(); }}>Show me a way</button>
            {onSkip && <button class="link" onClick={onSkip}>Skip</button>}
          </div>
        </div>
      )}
      {phase.at === 'voice' && (
        <div class="verdict">
          <p>Listen to your recording and compare it with the example.</p>
          <Ko line={expect.models[0]} item={item} />
          <div class="side">{phase.url && <PlayBack url={phase.url} />}<Play text={expect.models[0].ko} who="you" label="Example" /></div>
          <div class="ways">
            <button type="button" class="btn" onClick={() => settle(expect.models[0].ko, 'say', { verdict: 'fine', by: 'self' })}>Close enough</button>
            <button type="button" class="link" onClick={reopen}>Once more</button>
          </div>
        </div>
      )}
    </section>
  );
}

function Verdict({ line, j, heard, children }: { line: Line; j: Judgement; heard?: boolean; children: preact.ComponentChildren }) {
  return (
    <div class={`verdict ${j.verdict}`} role="status">
      <Said line={line} plain />
      {heard && <p class="hint">That’s what I heard.</p>}
      {j.why && <p><Mixed text={j.why} /></p>}
      {j.better && j.verdict !== 'offtopic' && <div class="better"><Play text={j.better} who="you" /><Ko line={{ ko: j.better, en: '', who: 'you' }} /></div>}
      {j.by === 'model' && <p class="hint">From the language model. It can be wrong.</p>}
      <div class="ways">{children}</div>
    </div>
  );
}

function ReplyGuide({ id }: { id: string }) {
  const hint = responseHints[id];
  if (!hint) return null;
  const [ko, why] = hint;
  return <p class="reply-guide"><b lang="ko">{ko}</b> ({romanize(ko, true)}) {why}</p>;
}

/** A model reply is an example. Choosing one says nothing about speech or typing. */
export function Ways({ models, onUse, short, item, name }: { models: Line[]; name?: string; onUse?: (m: Line) => void; short?: boolean; item?: string }) {
  const [more, setMore] = useState(false), [missing, setMissing] = useState(false);
  const sample = name && lastCoda(name) ? ['저는 벤이에요.', 'Ben'] : ['저는 마야예요.', 'Maya'];
  const list = short && !more ? models.slice(0, 1) : models;
  return <>
    <ul class="models">{list.map((m) => <li key={m.ko}>
      <Play text={m.ko} who="you" onUnavailable={() => setMissing(true)} />
      <div><Ko line={m} item={item} /><span class="en">{m.en}</span></div>
      {onUse && <button type="button" class="use" onClick={() => { stop(); onUse(m); }}>Use this reply</button>}
    </li>)}</ul>
    {missing && name && <div class="sample-audio" role="status"><p>There’s no audio for your name here. Listen to the same introduction with {sample[1]}.</p>
      <Play text={sample[0]} who="you" label={sample[0]} /></div>}
    {short && models.length > 1 && <button class="link alternate" onClick={() => setMore(!more)} aria-expanded={more}>{more ? 'Fewer examples' : 'Another way to say it'}</button>}
  </>;
}

function Pieces({ id, list, onSend, onBack }: { id: string; list: string[]; onSend: (t: string) => void; onBack: () => void }) {
  const [used, setUsed] = useState<number[]>([]);
  return (
    <div class="pieces" key={id}>
      <div class="tray ko" lang="ko" aria-label="Your sentence">{used.map((i) => <button type="button" key={i} class="piece" onClick={() => setUsed(used.filter((x) => x !== i))}>{list[i]}</button>)}{!used.length && <span class="empty" />}</div>
      <div class="bank ko" lang="ko">{list.map((p, i) => <button type="button" key={i} class="piece" disabled={used.includes(i)} onClick={() => setUsed([...used, i])}>{p}</button>)}</div>
      <div class="ways"><button type="button" class="btn" disabled={!used.length} onClick={() => onSend(used.map((i) => list[i]).join(' '))}>Send reply</button><button type="button" class="link" onClick={onBack}>Back to reply</button></div>
    </div>
  );
}

function NameBridge({ name, display }: { name: string; display?: string }) {
  const h = nameInHangul(name) || name;
  const label = display || nameLabel(name);
  return <p class="name-bridge">{hasHangul(h)
    ? <>{label !== h && <>{label} can be written </>}<b lang="ko">{h}</b> ({romanize(h, true)}). Put it after 저는 (jeo-neun).{lastCoda(h) ? ' Its last sound can join the next syllable when you say it.' : ''}</>
    : <>Say {name} as you usually do. We’ll use 입니다 (im-ni-da) after it.</>}</p>;
}

function NameAsk({ ask, onName }: { ask: string; onName: (n: string, english: string, keep: boolean) => void }) {
  const [n, setN] = useState(''), raw = n.trim().normalize('NFC'), h = nameInHangul(raw);
  const valid = validName(raw);
  return (
    <section class="step reply">
      <p class="asked">{ask}</p>
      <form class="name-ask" onSubmit={(e) => { e.preventDefault(); if (valid) onName(h || raw, nameLabel(raw), true); }}>
        <label for="yourname">Your first name in English or Korean</label>
        <div class="type-row"><input id="yourname" value={n} maxLength={48} autocomplete="off" onInput={(e) => setN(e.currentTarget.value)} /><button class="btn" disabled={!valid}>Use my name</button></div>
        <div aria-live="polite">{valid ? <NameBridge name={h || raw} display={nameLabel(raw)} /> : raw && <p class="hint">Just your name is enough, like Ben or 마야.</p>}</div>
        <p>Or try an example name</p><div class="sample-names">{BORROW.map(([ko, en]) =>
          <button key={ko} type="button" class="chip" onClick={() => onName(ko, en, false)}>{en} · <span lang="ko">{ko}</span> ({romanize(ko, true)})</button>)}</div>
      </form>
    </section>
  );
}
