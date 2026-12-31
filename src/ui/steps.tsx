/** The two things a learner does: work out what someone meant, and answer. Shared by scenes and practice. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Expect, Help, Judgement, Line, Note, Observation, TurnLog } from '../core/types.ts';
import { Stopwatch } from '../core/pace.ts';
import { bare, judge, landed, nameInHangul, hasHangul, withName } from '../lang/ko/index.ts';
import { CAST } from '../course/en-ko/index.ts';
import { responseHints } from '../course/en-ko/guides.ts';
import { examples, personalExample } from '../course/en-ko/personal.ts';
import { showReply } from '../core/support.ts';
import { encounter, noteDown, setPrefs, useLearner, useStatus } from './state.ts';
import { playKey, stop, useCapture, usePlaying } from './audio.ts';
import { checkAnswer } from './live.ts';
import { ChangeExample, clearReply, MyWords, pendingLine, useExample } from './my-words.tsx';
import { PhraseParts } from './phrase-help.tsx';
import { Answer, PlayBack, type How } from './answer.tsx';
import { Ko, mixed, Play } from './parts.tsx';
import { Ask, Mixed, useMarginOpen } from './margin.tsx';
import { NoteButton } from './note.tsx';
import { ListenLine } from './meaning.tsx';
import { lastCoda, romanize } from '../lang/ko/index.ts';
import { missingName, nameLabel, validName } from '../lang/ko/names.ts';
export { NoteButton };
export { Catch } from './meaning.tsx';

export function Said({ line, veil, plain, mute, example, slower }: { line: Line; example?: boolean; veil?: boolean; plain?: boolean; mute?: boolean; slower?:boolean }) {
  const mine = line.who === 'you', c = CAST[line.who ?? 'you'];
  return (
    <div class={`said ${mine ? 'mine' : ''}`}>
      <div class="who">{example ? 'Example' : mine ? 'You' : c?.name}</div>
      <div class="what">
        {veil ? <Veil line={line} /> : <Ko line={line} />}
        {!veil && !plain && line.en && <span class="en">{line.en}</span>}
      </div>
      {!mute && !line.ko.includes('○') && <div class="again">
        <Play text={line.ko} who={line.who} />
        {slower && <Play text={line.ko} who={line.who} rate={.72} label="Slower" class="slower" />}
      </div>}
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
  onDone: (log: Omit<TurnLog, 'step'>, attempt?: Observation) => void; onSkip?: () => void;
  onHelp?: (kind: 'hint' | 'example') => void;
  exampleSeen?: boolean;
  onStart?: () => number | null;
  consulted?: boolean; demonstrate?: boolean;
  guideId?: string;
  promptVisible?: boolean;
}
type Phase = { at: 'open' } | { at: 'checking'; text: string } | { at: 'heard' | 'retry' | 'advice' | 'unsure'; text: string; how: How; j: Judgement } | { at: 'voice'; url: string | null };

export function Reply({ id, item, ask, expect: raw, after, note, only, focus, repeat, echo, rehearsal, sample, onBorrow, onDone, onSkip:skip, onHelp, exampleSeen, onStart, consulted, demonstrate, guideId = id, promptVisible = true }: ReplyProps) {
  const l = useLearner(), st = useStatus(), recording = useCapture();
  const [name, setName] = useState(l.prefs.name || sample?.ko || '');
  const [display, setDisplay] = useState(l.prefs.name ? l.prefs.displayName : sample?.en);
  const [personal, setPersonal] = useState(() => !echo && !rehearsal ? pendingLine(id) : undefined);
  const onSkip = skip && (() => { clearReply(id); skip(); });
  const [saved] = useState(() => {
    const candidate = !echo && personalExample(l.phrases, guideId,l.prefs.name);
    return candidate && judge(candidate.ko,raw).verdict === 'fine' ? candidate : undefined;
  });
  const selected = personal ?? saved;
  const original = useMemo(() => {
    const course = withName(raw, name || undefined, display);
    return selected ? { ...course, models: examples(course.models, selected), pieces: undefined } : course;
  }, [raw, name, display, selected]);
  const canChange = !echo && !personal && !raw.slot && !rehearsal;
  const choice = useExample(id,original.models,canChange);
  const expect = { ...original, models:choice.models };
  const [shown, setShown] = useState(() => choice.restored || !!personal || !!echo || !!rehearsal || !!exampleSeen || ((demonstrate ?? showReply(l, item, only, repeat)) && !l.drafts[id])), [help, setHelp] = useState<Help>(shown || l.drafts[id] ? 'text' : consulted ? 'hint' : 'none'), [pieces, setPieces] = useState<string[] | null>(null);
  const [phase, setPhase] = useState<Phase>({ at: 'open' });
  const [returnToTyping, setReturnToTyping] = useState(false);
  const watch = useRef(new Stopwatch()), ms = useRef<number | null>(null), missed = useRef(false), started = useRef(false);
  const needName = raw.slot === 'name' && (!validName(name) || missingName(expect.models[0].ko));
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  const margin = useMarginOpen();
  const interrupt = () => { watch.current.interrupt(); ms.current = null; };
  const helped = () => {
    interrupt();
    if (help === 'none') { setHelp('hint'); onHelp?.('hint'); }
  };
  useEffect(() => { if (!onStart) watch.current.start(document); return () => watch.current.interrupt(); }, [id]);
  useEffect(() => {
    if ((margin || consulted) && phase.at === 'open') helped();
  }, [margin, consulted]);
  const first = () => { if (!started.current) { started.current = true; ms.current = onStart ? onStart() : watch.current.read(); } };

  // A valid reply can mean something different from the suggested example.
  // Ignore spaces and punctuation, but keep names and numbers when matching.
  const meaningOf = (text: string) => {
    const key = bare(text);
    return expect.models.find(m => bare(m.ko) === key)?.en ?? '';
  };
  const settle = (text: string, how: How, j: Judgement, h: Help = help) => {
    clearReply(id);
    if (shown && !rehearsal) encounter(item, guideId);
    const attempt: Observation | undefined = item ? { item, skill: how, cue: id, ok: true, help: missed.current && h === 'none' ? 'hint' : h, open: true, verdict: j.verdict, by: j.by } : undefined;
    if (attempt) noteDown(attempt, `make-${how}`, ms.current);
    onDone({ ko: text, en: meaningOf(text), judgement: j, how }, attempt);
  };
  const miss = (how: How) => { if (!missed.current) { missed.current = true; if (item) noteDown({ item, skill: how, cue: id, ok: false, help, open: true }); } };
  const send = async (text: string, how: How) => {
    setReturnToTyping(how === 'type');
    // A translation can be useful even when the authored answers don't
    // cover it. Never let the translation validate its own relevance.
    const check = personal ? withName(raw,name || undefined,display) : expect;
    let j = judge(text, check, { spoken: how === 'say' });
    if (j.verdict === 'unsure' && hasHangul(text) && st.llm) {
      setPhase({ at: 'checking', text });
      j = (await checkAnswer(ask, after?.ko ?? '', raw.models.map((m) => m.ko), text, how === 'say')) ?? j;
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
  const show = () => { onHelp?.('example'); setShown(true); setHelp('text'); };
  const pass = () => {
    stop();
    if (!shown) { onSkip?.(); return; }
    const model = expect.models[0];
    clearReply(id);
    encounter(item, guideId);
    onDone({ ko: model.ko, en: model.en, how: 'tap' });
  };
  const mineLine = (text: string): Line => ({ who: 'you', ko: text, en: '' });
  const meaning = phase.at === 'heard' ? meaningOf(phase.text) : '';
  const visibleLine = echo ?? (shown ? expect.models[0] : promptVisible ? after : undefined);

  if (needName) return <NameAsk ask={ask} onName={(n, english, keep) => {
    if (keep) setPrefs({ name: n, displayName: english });
    else onBorrow?.({ ko: n, en: english });
    setName(n); setDisplay(english); setShown(true); setHelp('text');
  }} />;
  return (
    <section class="step reply" aria-label={ask} tabIndex={-1}>
      {echo && phase.at === 'open' && <ListenLine line={echo} item={item} />}
      {phase.at !== 'heard' && <p class="asked"><Mixed text={ask} /></p>}
      {phase.at === 'open' && (
        <>
          {shown && !echo && <Demonstration key={expect.models[0].ko} line={expect.models[0]} item={item} guideId={choice.changed ? '' : guideId} saved={!!saved && !personal && !choice.changed} own={!!personal}
            name={raw.slot && !selected ? name : undefined} display={display} />}
          {shown && !recording && !echo && !choice.changed && (selected || item?.startsWith('mine:')) &&
            <PhraseParts key={expect.models[0].ko} line={personal ?? l.phrases.find(p=>p.ko===expect.models[0].ko) ?? expect.models[0]} />}
          {shown && canChange && !recording && <ChangeExample models={choice.models} pick={choice.pick} />}
          {!shown && repeat && !onStart && <p class="hint recall">Try the reply from earlier. You can always hear it again.</p>}
          {pieces
            ? <Pieces id={id} list={pieces} onSend={(t) => { first(); void send(t, 'type'); }} onBack={() => setPieces(null)} />
            : (
              <Answer id={id} onSend={send} onVoice={(url) => setPhase({ at: 'voice', url })} onFirst={first} autoFocus={focus && !shown}
                onInterrupt={interrupt}
                model={shown ? expect.models[0]?.ko : undefined} onPaste={helped}
                afterActions={() => !echo && !item?.startsWith('mine:') && <MyWords id={rehearsal ? undefined : id} context={ask} line={personal}
                  fits={ko => {
                    const v = judge(ko, raw).verdict;
                    return v === 'fine' || (!!st.llm && v === 'unsure');
                  }} onHelp={helped}
                  choose={p => { setPersonal(p); show(); }} />}
                only={rehearsal || only === 'type' ? only : undefined} resumeTyping={returnToTyping}
                onPass={!rehearsal && (onSkip || shown) ? pass : undefined}
                onPieces={!shown && !raw.slot ? () => { if (help === 'none') { setHelp('hint'); onHelp?.('hint'); } setPieces(mixed([...(expect.pieces ?? expect.models[0].ko.replace(/[.?!,]/g, '').split(' '))], id)); } : undefined}>
                {!shown && <button type="button" class="link" onClick={show}>Show me a way</button>}
              </Answer>
            )}
          {!recording && <div class="after-reply">
            {shown && !canChange && expect.models.length > 1 && <details><summary>Other ways to say it</summary><Ways models={expect.models.slice(1)} item={item} /></details>}
            <NoteButton note={note} />
          </div>}
          {visibleLine && <Ask line={visibleLine} onFocus={interrupt} onHelp={helped} />}
        </>
      )}
      {phase.at === 'checking' && <><Said line={mineLine(phase.text)} plain /><p class="wait">Reading it</p></>}
      {phase.at === 'heard' && (
        <div class="heard">
          <div class="transcription" role="status">
            <p>I heard you say</p>
            <Ko line={{ who: 'you', ko: phase.text, en: meaning }} item={item} />
            {meaning && <p class="translation">{meaning}</p>}
          </div>
          <div class="ways">
            <button type="button" class="btn" autoFocus onClick={() => settle(phase.text, phase.how, phase.j)}>{rehearsal || only ? 'Finish reply' : 'Next line'}</button>
            <button type="button" class="link" onClick={reopen}>Say it again</button>
          </div>
          <Ask line={{ who: 'you', ko: phase.text, en: meaning }} />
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
          <p>{phase.j.why ?? 'I’m not sure I understood.'}{hasHangul(phase.text) && (expect.models.length > 1 ? ' Compare your reply with these examples.' : ' Compare your reply with this example.')}</p>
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
          <p>Compare your recording with the example. There’s no automatic feedback on this take.</p>
          <Ko line={expect.models[0]} item={item} />
          <div class="side">{phase.url && <PlayBack url={phase.url} then={selected || raw.slot || item?.startsWith('mine:') ? undefined : expect.models[0].ko} />}<Play text={expect.models[0].ko} who="you" label="Example" /></div>
          <div class="ways">
            <button type="button" class="btn" onClick={() => settle(expect.models[0].ko, 'say', { verdict: 'fine', by: 'self' })}>Close enough</button>
            <button type="button" class="link" onClick={() => { show(); reopen(); }}>Once more</button>
            {onSkip && <button type="button" class="link" onClick={onSkip}>Skip this reply</button>}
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

function Demonstration({ line, item, guideId, name, display, saved, own }: { line: Line; item?: string; guideId: string; name?: string; display?: string; saved?: boolean; own?: boolean }) {
  const guide = responseHints[guideId];
  const [missing, setMissing] = useState(false);
  // Play an authored example as part of teaching it. A personal sentence
  // (including a name) only goes to a speech service if the learner asks.
  const personal = own || saved || name || item?.startsWith('mine:');
  const sample = name && lastCoda(name) ? ['저는 벤이에요.', 'Ben'] : ['저는 마야예요.', 'Maya'];
  return <div class="demonstration models">
    {personal ? <div class="spoken-line">
      <Ko line={line} item={item} focus={name} guide />
      <p class="translation">{line.en}</p>
      <Play text={line.ko} who="you" label="Hear it" onUnavailable={() => setMissing(true)} />
      {missing && name && <div class="sample-audio" role="status"><p>There’s no recording for your name. Hear the same introduction with {sample[1]}.</p>
        <Play text={sample[0]} who="you" label={sample[0]} /></div>}
    </div> : <ListenLine line={line} item={item} focus={guide?.[0]} />}
    {own ? <p class="reply-guide">Try saying your version.</p> : saved ? <p class="reply-guide">You saved this phrase.</p> : name ? <NameBridge name={name} display={display} /> : guide &&
      <p class="reply-guide"><b lang="ko">{guide[0]}</b> <Mixed text={guide[1]} sounds /></p>}
  </div>;
}

/** A model reply is an example. Choosing one says nothing about speech or typing. */
export function Ways({ models, onUse, item }: { models: Line[]; onUse?: (m: Line) => void; item?: string }) {
  return <ul class="models">{models.map((m) => <li key={m.ko}>
      <Play text={m.ko} who="you" />
      <div><Ko line={m} item={item} /><span class="en">{m.en}</span></div>
      {onUse && <button type="button" class="use" onClick={() => { stop(); onUse(m); }}>Use this reply</button>}
    </li>)}</ul>;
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
    ? <>{label !== h && <>{label} can be written </>}<b lang="ko">{h}</b> ({romanize(h, true)}). {lastCoda(h)
      ? 'The name ends in a consonant, so use 이에요 (i-e-yo) after it for “I’m …”.'
      : 'The name ends in a vowel, so use 예요 (ye-yo) after it for “I’m …”.'}</>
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
