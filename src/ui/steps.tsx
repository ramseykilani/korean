/** The two things a learner does: work out what someone meant, and answer. Shared by scenes and practice. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Choice, Expect, Help, Judgement, Line, Note, Skill, TurnLog } from '../core/types.ts';
import { Stopwatch } from '../core/pace.ts';
import { judge, landed, nameInHangul, hasHangul, withName } from '../lang/ko/index.ts';
import { CAST } from '../course/en-ko/index.ts';
import { learner, noteDown, setPrefs, useLearner, useStatus } from './state.ts';
import { canSay, clipsReady, play, playKey, stop, usePlaying } from './audio.ts';
import { checkAnswer } from './live.ts';
import { Answer, PlayBack, type How } from './answer.tsx';
import { Icon, Ko, mixed, Play } from './parts.tsx';
import { Mixed, showNote } from './margin.tsx';

export function Said({ line, veil, plain, mute }: { line: Line; veil?: boolean; plain?: boolean; mute?: boolean }) {
  const mine = line.who === 'you', c = CAST[line.who ?? 'you'];
  return (
    <div class={`said ${mine ? 'mine' : ''}`}>
      <div class="who">{mine ? 'You' : c?.name}</div>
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
export const NoteButton = ({ note }: { note?: Note }) => (note ? <button type="button" class="link why" onClick={() => showNote(note)}>{/^[가-힣]/.test(note.title) ? <>About <span class="ko">{note.title.split(/ [/…]| \/ /)[0]}</span></> : <Mixed text={note.title} />}</button> : null);

interface CatchProps { id: string; item?: string; skill: 'hear' | 'read'; line: Line; ask: string; choices: Choice[]; look?: string; note?: Note; onDone: (log: Omit<TurnLog, 'step'>) => void; focus?: boolean }
export function Catch({ id, item, skill, line, ask, choices, look, note, onDone }: CatchProps) {
  const opts = useMemo(() => mixed(choices, id), [id]);
  const letters = item?.startsWith('lt-');
  // Someone who can’t read yet still gets the sign, with a sound and Latin letters to lean on.
  const [leaning] = useState(() => skill === 'read' && !letters && learner().prefs.reads === 'no');
  const [help, setHelp] = useState<Help>(leaning ? 'text' : 'none'), [wrong, setWrong] = useState<number[]>([]), [done, setDone] = useState(false), [blocked, setBlocked] = useState(false), [silent, setSilent] = useState(false);
  const watch = useRef(new Stopwatch()), told = useRef(false);
  useEffect(() => {
    let alive = true;
    if (skill === 'read') { watch.current.start(document); return () => { alive = false; }; }
    void (async () => {
      await clipsReady;
      const r = await play(line.ko, line.who);
      if (!alive) return;
      if (r === 'blocked') setBlocked(true);
      // With no Korean voice at all, show the words rather than ask about silence.
      if (r === 'none' && !canSay(line.ko, line.who)) { setSilent(true); setHelp('text'); }
      watch.current.start(document);
    })();
    return () => { alive = false; stop(); };
  }, [id]);
  const choose = (i: number) => {
    if (done || wrong.includes(i)) return;
    const right = !!opts[i].right, ms = watch.current.read();
    if (item && !told.current) { told.current = true; noteDown({ item, skill: silent ? 'read' : skill, cue: id, ok: right, help, open: false }, `${skill}-tap`, ms); }
    if (!right) { setWrong([...wrong, i]); if (skill === 'hear') void play(line.ko, line.who, 0.8); return; }
    setDone(true);
    onDone({ how: 'tap' });
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest('input, textarea') || e.metaKey || e.ctrlKey || e.altKey) return; const n = +e.key; if (n >= 1 && n <= opts.length) choose(n - 1); if (e.key === 'r' && skill === 'hear') replay(); };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  });
  const replay = (rate = 1) => { setBlocked(false); if (help === 'none' && !blocked) setHelp('replay'); void play(line.ko, line.who, rate); };
  const veiled = skill === 'hear' && help !== 'text' && !done;
  return (
    <section class="step catch" aria-label={ask}>
      {skill === 'read' ? <div class={`look ${look ?? 'plain'}`}><Ko line={line} help={leaning} />{leaning && <Play text={line.ko} who={line.who} />}{done && <span class="en">{line.en}</span>}</div> : <Said line={line} veil={veiled} plain={!done} mute={!done} />}
      {skill === 'hear' && !done && (
        <div class="ways">
          <button type="button" class={blocked ? 'btn' : 'play with-label'} onClick={() => replay()}><Icon name="play" fill /><span>{blocked ? 'Listen' : 'Again'}</span></button>
          <button type="button" class="play with-label" onClick={() => replay(0.7)}><Icon name="slow" /><span>Slower</span></button>
          {help !== 'text' && !letters && <button type="button" class="link" onClick={() => setHelp('text')}>Show the words</button>}
        </div>
      )}
      {silent && <p class="hint">Your browser has no Korean voice for this, so here are the words.</p>}
      <p class="asked"><Mixed text={ask} /></p>
      <div class="choices" role="group" aria-label="What did it mean?">
        {opts.map((c, i) => <button type="button" key={c.en} class={`choice ${wrong.includes(i) ? 'no' : ''} ${done && c.right ? 'yes' : ''}`} disabled={done || wrong.includes(i)} onClick={() => choose(i)}><kbd aria-hidden="true">{i + 1}</kbd><span><Mixed text={c.en} /></span></button>)}
      </div>
      {wrong.length > 0 && !done && <p class="hint" role="status">Not that one. {skill === 'hear' ? 'Here it is again, a little slower.' : 'Have another look.'}</p>}
      {(done || wrong.length > 0) && <NoteButton note={note} />}
    </section>
  );
}

const BORROW = [['벤', 'Ben'], ['마야', 'Maya']];
interface ReplyProps { id: string; item?: string; ask: string; expect: Expect; after?: Line; note?: Note; only?: How; focus?: boolean; onDone: (log: Omit<TurnLog, 'step'>) => void; onSkip?: () => void }
type Phase = { at: 'open' } | { at: 'checking'; text: string } | { at: 'retry'; text: string; how: How; j: Judgement } | { at: 'advice'; text: string; how: How; j: Judgement } | { at: 'unsure'; text: string; how: How; j: Judgement } | { at: 'voice'; url: string | null };

export function Reply({ id, item, ask, expect: raw, after, note, only, focus, onDone, onSkip }: ReplyProps) {
  const l = useLearner(), st = useStatus();
  const [name, setName] = useState(l.prefs.name ?? '');
  const expect = useMemo(() => withName(raw, name || undefined), [raw, name]);
  const firstTime = useRef(!!item && !learner().evidence[item]?.type && !learner().evidence[item]?.say);
  const [shown, setShown] = useState(l.prefs.reads === 'no' && firstTime.current), [help, setHelp] = useState<Help>(shown ? 'text' : 'none'), [pieces, setPieces] = useState<string[] | null>(null);
  const [phase, setPhase] = useState<Phase>({ at: 'open' });
  const watch = useRef(new Stopwatch()), ms = useRef<number | null>(null), missed = useRef(false), started = useRef(false);
  const needName = raw.slot === 'name' && !name;
  useEffect(() => { watch.current.start(document); }, [id]);
  const first = () => { if (!started.current) { started.current = true; ms.current = watch.current.read(); } };

  const settle = (text: string, how: How, j: Judgement, h: Help = help) => {
    if (item) noteDown({ item, skill: how as Skill, cue: id, ok: true, help: missed.current && h === 'none' ? 'hint' : h, open: true, verdict: j.verdict, by: j.by }, `make-${how}`, ms.current);
    const en = expect.models.find((m) => m.ko.replace(/[^가-힣]/g, '') === text.replace(/[^가-힣]/g, ''))?.en ?? '';
    onDone({ ko: text, en, judgement: j, how });
  };
  const miss = (how: How) => { if (!missed.current) { missed.current = true; if (item) noteDown({ item, skill: how, cue: id, ok: false, help, open: true }); } };
  const send = async (text: string, how: How) => {
    let j = judge(text, expect, { spoken: how === 'say' });
    if (j.verdict === 'unsure' && hasHangul(text) && st.llm) {
      setPhase({ at: 'checking', text });
      j = (await checkAnswer(ask, after?.ko ?? '', expect.models.map((m) => m.ko), text, how === 'say')) ?? j;
    }
    if (j.verdict === 'fine') return settle(text, how, j);
    if (landed(j)) return setPhase({ at: 'advice', text, how, j });
    if (j.verdict === 'unsure') return setPhase({ at: 'unsure', text, how, j });
    // A transcript can be mistaken, so speech only counts as a miss once the learner agrees that's what they said.
    if (how === 'type') miss(how);
    setPhase({ at: 'retry', text, how, j });
  };
  const reopen = () => { setPhase({ at: 'open' }); };
  const show = () => { setShown(true); setHelp('text'); };
  const mineLine = (text: string): Line => ({ who: 'you', ko: text, en: '' });

  if (needName) return <NameAsk ask={ask} onName={(n, keep) => { if (keep) setPrefs({ name: n }); setName(n); setShown(true); setHelp('text'); }} />;
  return (
    <section class="step reply" aria-label={ask}>
      <p class="asked"><Mixed text={ask} /></p>
      {phase.at === 'open' && (
        <>
          {shown && <Ways models={expect.models} onUse={(m) => { first(); settle(m.ko, l.prefs.reads === 'no' ? 'say' : 'type', { verdict: 'fine', by: 'course' }, 'answer'); }} />}
          {pieces
            ? <Pieces id={id} list={pieces} onSend={(t) => { first(); void send(t, 'type'); }} onBack={() => setPieces(null)} />
            : (
              <Answer id={id} onSend={send} onVoice={(url) => setPhase({ at: 'voice', url })} onFirst={first} autoFocus={focus} only={only}>
                {!shown && <button type="button" class="link" onClick={show}>Show me a way</button>}
                {only !== 'say' && l.prefs.reads !== 'no' && !raw.slot && <button type="button" class="link" onClick={() => { if (help === 'none') setHelp('hint'); setPieces(mixed([...(expect.pieces ?? expect.models[0].ko.replace(/[.?!,]/g, '').split(' '))], id)); }}>Build it from pieces</button>}
                {onSkip && <button type="button" class="link" onClick={onSkip}>Skip</button>}
              </Answer>
            )}
          <NoteButton note={note} />
        </>
      )}
      {phase.at === 'checking' && <><Said line={mineLine(phase.text)} plain /><p class="wait">Reading it</p></>}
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
          {!shown && <button type="button" class="link" onClick={() => { if (phase.how === 'say') miss('say'); show(); reopen(); }}>Show me a way</button>}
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
          </div>
        </div>
      )}
      {phase.at === 'voice' && (
        <div class="verdict">
          <p>Listen to the two of them side by side.</p>
          <div class="side">{phase.url && <PlayBack url={phase.url} />}{expect.models.slice(0, 2).map((m) => <Play key={m.ko} text={m.ko} who="you" label={m.ko} />)}</div>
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

/** Ways to say it. Tapping one is a real answer, just a supported one. */
export function Ways({ models, onUse }: { models: Line[]; onUse?: (m: Line) => void }) {
  return <ul class="models">{models.map((m) => <li key={m.ko}><Play text={m.ko} who="you" /><div><Ko line={m} /><span class="en">{m.en}</span></div>{onUse && <button type="button" class="use" onClick={() => { stop(); void play(m.ko, 'you'); onUse(m); }}>I’ll say this</button>}</li>)}</ul>;
}

function Pieces({ id, list, onSend, onBack }: { id: string; list: string[]; onSend: (t: string) => void; onBack: () => void }) {
  const [used, setUsed] = useState<number[]>([]);
  return (
    <div class="pieces" key={id}>
      <div class="tray ko" lang="ko" aria-label="Your sentence">{used.map((i) => <button type="button" key={i} class="piece" onClick={() => setUsed(used.filter((x) => x !== i))}>{list[i]}</button>)}{!used.length && <span class="empty" />}</div>
      <div class="bank ko" lang="ko">{list.map((p, i) => <button type="button" key={i} class="piece" disabled={used.includes(i)} onClick={() => setUsed([...used, i])}>{p}</button>)}</div>
      <div class="ways"><button type="button" class="btn" disabled={!used.length} onClick={() => onSend(used.map((i) => list[i]).join(' '))}>Say this</button><button type="button" class="link" onClick={onBack}>Type or speak instead</button></div>
    </div>
  );
}

function NameAsk({ ask, onName }: { ask: string; onName: (n: string, keep: boolean) => void }) {
  const [n, setN] = useState(''), h = hasHangul(n) ? n.trim() : nameInHangul(n);
  return (
    <section class="step reply">
      <p class="asked">{ask}</p>
      <form class="name-ask" onSubmit={(e) => { e.preventDefault(); if (n.trim()) onName(h ?? n.trim(), true); }}>
        <label for="yourname">What do people call you?</label>
        <div class="type-row"><input id="yourname" value={n} autocomplete="off" onInput={(e) => setN(e.currentTarget.value)} />{h && n && !hasHangul(n) && <span class="ko name-out" lang="ko">{h}</span>}<button class="btn" disabled={!n.trim()}>Use my name</button></div>
        <p class="hint">Or borrow one for now: {BORROW.map(([ko, en], i) => <span key={ko}>{i > 0 && ' or '}<button type="button" class="link" onClick={() => onName(ko, false)}>{en}</button></span>)}. {n && !h && 'It isn’t in the name list, so it stays as you typed it. You can write it in Hangul under You.'}</p>
      </form>
    </section>
  );
}
