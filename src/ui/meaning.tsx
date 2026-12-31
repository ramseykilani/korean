/** Show the language before asking anyone to recognize it. The same check is
 * used in a lesson, a review and a letter exercise. Only actual attempts can
 * become evidence, and every check has a direct path to the meaning. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Choice, Help, Line, Note, TurnLog } from '../core/types.ts';
import { Stopwatch } from '../core/pace.ts';
import { choiceObservation, metCue, needsPronunciation, teachFirst, varyListening } from '../core/support.ts';
import { CAST, itemById } from '../course/en-ko/index.ts';
import { guides, inBetween, transfers } from '../course/en-ko/guides.ts';
import { romanize } from '../lang/ko/index.ts';
import { clipsReady, play, stop, useCapture, usePlaying, playKey } from './audio.ts';
import { encounter, learner, noteDown } from './state.ts';
import { Ko, Play, mixed, Icon } from './parts.tsx';
import { Ask, Mixed, useMarginOpen } from './margin.tsx';
import { NoteButton } from './note.tsx';

export interface CatchProps {
  id: string; item?: string; skill: 'hear' | 'read'; line: Line; ask: string;
  choices: Choice[]; look?: string; note?: Note; lesson?: boolean; resume?: string; onTry?: (id: string) => void;
  newForm?: boolean;
  onDone: (log: Omit<TurnLog, 'step'>) => void;
}
type Listening = 'playing' | 'ready' | 'blocked' | 'none';
export function useListen(line: Line, read: boolean) {
  const heard = useRef(false);
  const [audio, set] = useState<Listening>(read ? 'ready' : 'playing');
  const watch = useRef(new Stopwatch()), seq = useRef(0);
  const listen = async (rate = 1) => {
    const ticket = ++seq.current;
    set('playing');
    await clipsReady;
    if (seq.current !== ticket) return;
    const r = await play(line.ko, line.who, rate);
    if (seq.current !== ticket) return;
    set(r === 'none' || r === 'blocked' ? r : 'ready');
    if (r === 'ended') { heard.current = true; watch.current.start(document); }
    else watch.current.interrupt();
  };
  useEffect(() => {
    if (read) watch.current.start(document);
    else void listen();
    return () => { seq.current++; watch.current.interrupt(); stop(); };
  }, []);
  return { audio, listen, watch, heard };
}

export function Speaker({ line }: { line: Line }) {
  const c = line.who && CAST[line.who];
  if (!c) return null;
  if (line.who === 'you') return <span class="speaker">Example</span>;
  return <span class="speaker">{c.name}</span>;
}

export function Sound({ line, audio, replay }: { line: Line; audio: Listening; replay: (rate?: number) => void }) {
  const playing = usePlaying(playKey(line.ko, line.who)), recording = useCapture();
  if (audio === 'none') return <p class="hint" role="status">Audio unavailable. You can read along instead.</p>;
  return <div class="sound-row">
    <button type="button" disabled={recording} class={`play with-label ${playing ? 'on' : ''}`} onClick={() => playing ? stop() : replay()}>
      <Icon name={playing ? 'stop' : 'play'} fill />{playing ? 'Stop' : audio === 'blocked' ? 'Listen' : 'Play again'}
    </button>
    <button type="button" disabled={recording} class="play with-label" onClick={() => replay(0.73)}><Icon name="slow" />Slower</button>
  </div>;
}

export function Notice({ id }: { id: string }) {
  const g = guides[id] ?? inBetween[id];
  if (!g) return null;
  return <div class="notice">
    <div class="noticing"><b class="ko" lang="ko">{g[0]}</b> <span>{romanize(g[0], true)}</span></div>
    <p><Mixed text={g[1]} sounds /></p>
  </div>;
}

export function Catch(props: CatchProps) {
  const { id, item, skill, lesson, onDone } = props;
  const variant = transfers[id];
  const cue = variant && itemById(item ?? '')?.get.find((v) => v.id === variant.cue);
  // Older builds saved the step ID when a prominent button sent beginners on a
  // detour. Reassess that choice. New saves identify the actual recording.
  const [mode, setMode] = useState(() => {
    if (lesson && cue && props.resume === cue.id) return 'transfer';
    const firstChange = lesson && guides[id]?.[2] && !metCue(learner(), item, id);
    return props.newForm || firstChange || teachFirst(learner(), item, skill, !!lesson) ? 'learn' : lesson ? 'familiar' : 'check';
  });
  // Always hear the character's actual line in context. Choose a comparison
  // only when there is evidence to build on, with one action in either case.
  const [vary] = useState(() => !!(lesson && cue && item && varyListening(learner(), item, cue.id)));
  if (mode === 'learn' || mode === 'familiar') return <Introduction {...props} familiar={mode === 'familiar'} comparison={vary && cue ? () => {
    props.onTry?.(cue.id); setMode('transfer');
  } : undefined} />;
  if (mode === 'transfer' && cue) return <Check key={cue.id} id={cue.id} item={item} line={cue.line} skill="hear"
    hint={variant.hint} focus={variant.focus} ask={variant.ask} choices={variant.options.map((en, i) => ({ en, right: !i }))} onDone={onDone} />;
  return <Check {...props} />;
}

/** The recording, its spelling and the meaning stay together even when
 * the same words are also the learner's reply. */
export function ListenLine({ item, line, id, read = false, focus }: { item?: string; line: Line; id?: string; read?: boolean; focus?: string }) {
  const { audio, listen } = useListen(line, read);
  const guide = id ? (guides[id] ?? inBetween[id]) : undefined;
  const firstChange = id && guide?.[2] && !metCue(learner(),item,id);
  return <div class="spoken-line">
    <Ko line={line} item={item} cue={id} focus={focus ?? guide?.[0]} guide={!item || id === 'hello.3' || id === 'hello.4' || firstChange ? true : undefined} />
    <p class="translation">{line.en}</p>
    {read ? <Play text={line.ko} who={line.who} label="Hear it" /> : <Sound line={line} audio={audio} replay={listen} />}
  </div>;
}

function Introduction({ id, item, skill, line, note, onDone, comparison, familiar }: CatchProps & { comparison?: () => void; familiar?: boolean }) {
  const [done, setDone] = useState(false);
  const advance = () => {
    if (done) return;
    stop(); encounter(item, id);
    setDone(true);
    if (comparison) comparison(); else onDone({});
  };
  return <section class="lesson-line teaching">
    {id === 'hello.3' ? <p class="speaker">She tells you her name.</p> : <Speaker line={line} />}
    <ListenLine line={line} item={item} id={id} read={skill === 'read'} />
    {!familiar && <Notice id={id} />}
    {!done && <div class="ways forward">
      <button type="button" class="btn" onClick={advance}>{comparison ? 'Listen for a change' : 'Next line'} <Icon name="next" /></button>
      <NoteButton note={note} />
    </div>}
    {!done && <Ask line={line} />}
  </section>;
}

function Check({ id, item, skill, line, ask, choices, look, note, hint, focus, lesson, onDone }: CatchProps & { hint?: string; focus?: string }) {
  const read = skill === 'read', margin = useMarginOpen();
  const panel = useRef<HTMLElement>(null);
  const opts = useMemo(() => mixed(choices, id), [id]);
  const { audio, listen, watch, heard } = useListen(line, read);
  const [help, setHelp] = useState<Help>(hint ? 'hint' : 'none');
  const [answer, setAnswer] = useState<{ choice?: Choice; ms: number | null; heard: boolean; help: Help } | null>(null);
  const [done, setDone] = useState(false);
  const silent = audio === 'none', selected = answer?.choice;
  const guidedText = !!hint && needsPronunciation(learner(), item, Date.now(), id);
  const visible = guidedText || read || silent || help === 'text' || !!answer;
  useEffect(() => {
    if (margin && !answer) {
      watch.current.interrupt();
      if (help === 'none' || help === 'replay') setHelp('text');
    }
  }, [margin]);
  useEffect(() => {
    if (silent && !answer) setAnswer({ heard: false, help: 'text', ms: null });
  }, [silent]);
  const reveal = (choice?: Choice) => {
    if (answer || done) return;
    setAnswer({ choice, ms: watch.current.read(), heard: heard.current, help: guidedText ? 'text' : help });
  };
  const replay = (rate?: number) => {
    if (help === 'none' && audio !== 'blocked') setHelp('replay');
    void listen(rate);
  };
  const advance = (guess = false) => {
    if (done || !answer) return;
    stop();
    const result = choiceObservation({ item, skill, cue: id, correct: selected ? !!selected.right : undefined,
      help: answer.help, heard: answer.heard, guessed: guess });
    if (result) noteDown(result, `${skill}-tap`, answer.ms);
    else encounter(item, id);
    setDone(true);
    onDone({ how: 'tap' });
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (margin || answer || e.isComposing || e.repeat || (e.target as HTMLElement).closest('input,textarea,nav,[contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (panel.current?.closest('[hidden]')) return;
      const n = Number(e.key);
      if (n >= 1 && n <= opts.length) reveal(opts[n - 1]);
      if (e.key === 'r' && !read) replay();
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  });
  return <section class="step catch lesson-line" ref={panel} aria-label={ask}>
    {hint && !answer && <p class="listen-for"><Mixed text={hint} /></p>}
    {visible
      ? <div class={read ? `look ` + (look ?? 'plain') : 'transcript'}>
          <Ko line={line} item={item} focus={focus} help={guidedText || !!answer || silent || help === 'text'} guide={guidedText || !!answer || help === 'text' || silent ? true : undefined} />
          {answer && <p class="translation">{line.en}</p>}
        </div>
      : <div class="ear" aria-label="Listen to the recording"><span class={`veil ` + (audio === 'playing' ? 'on' : '')} aria-hidden="true">
          {[34,59,88,54,38,61,78,46,27].map((height, i) => <i key={i} style={{ height: height + '%', animationDelay: (i * 70) + 'ms' }} />)}
        </span></div>}
    {!read ? <Sound line={line} audio={audio} replay={replay} /> : (answer || help === 'text') && <Play text={line.ko} who={line.who} label="Hear it" />}
    {!answer ? <>
      <p class="asked"><Mixed text={ask} /></p>
      <div class="choices" role="group" aria-label="What did it mean?">
        {opts.map((c, i) => <button type="button" key={c.en} class="choice" onClick={() => reveal(c)}><kbd aria-hidden="true">{i + 1}</kbd><span>{c.en}</span></button>)}
      </div>
      <div class="ways assist">
        <button type="button" class="link explain" onClick={() => reveal()}>I’m not sure. Show me</button>
        {!visible && <button type="button" class="link" onClick={() => setHelp('text')}>Show the words</button>}
        {read && help !== 'text' && <button type="button" class="link" onClick={() => setHelp('text')}>Help me read it</button>}
      </div>
    </> : <>
      <div class="meaning" role="status">
        <p>{selected?.right ? 'Yes. ' : ''}<b>{opts.find((o) => o.right)?.en}</b></p>
        {hint && <p><Mixed text={hint} /></p>}
        <Notice id={id} />
      </div>
      <NoteButton note={note} />
      {!done && <div class="ways forward">
        <button class="btn" onClick={() => advance()}>{lesson || hint ? 'Next line' : 'Finish answer'} <Icon name="next" /></button>
        {selected && <button class="link guessed" onClick={() => advance(true)}>I was guessing</button>}
      </div>}
    </>}
    {visible && !done && <Ask line={line} onFocus={() => watch.current.interrupt()}
      onHelp={() => { if (!answer) setHelp('text'); }} />}
  </section>;
}
