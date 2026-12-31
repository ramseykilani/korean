/** Show the language before asking anyone to recognize it. The same check is
 * used in a lesson, a review and a letter exercise. Only actual attempts can
 * become evidence, and every check has a direct path to the meaning. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Choice, Help, Line, Note, TurnLog } from '../core/types.ts';
import { Stopwatch } from '../core/pace.ts';
import { choiceObservation, needsPronunciation, teachFirst } from '../core/support.ts';
import { CAST, itemById } from '../course/en-ko/index.ts';
import { guides, transfers } from '../course/en-ko/guides.ts';
import { romanize } from '../lang/ko/index.ts';
import { clipsReady, play, stop, usePlaying, playKey } from './audio.ts';
import { encounter, learner, noteDown } from './state.ts';
import { Ko, Play, mixed, Icon } from './parts.tsx';
import { Mixed, useMarginOpen } from './margin.tsx';
import { NoteButton } from './note.tsx';

export interface CatchProps {
  id: string; item?: string; skill: 'hear' | 'read'; line: Line; ask: string;
  choices: Choice[]; look?: string; note?: Note; lesson?: boolean; resume?: boolean; onTry?: (id: string) => void;
  onDone: (log: Omit<TurnLog, 'step'>) => void;
}
type Listening = 'playing' | 'ready' | 'blocked' | 'none';
function useListen(line: Line, read: boolean) {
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
  return <span class="speaker">{c.name}{c.role && c.own && <> <span lang="ko">{c.own}</span></>}</span>;
}

function Sound({ line, audio, replay }: { line: Line; audio: Listening; replay: (rate?: number) => void }) {
  const playing = usePlaying(playKey(line.ko, line.who));
  if (audio === 'none') return <p class="hint" role="status">Audio unavailable. You can read along instead.</p>;
  return <div class="sound-row">
    <button type="button" class={`play with-label ${playing ? 'on' : ''}`} onClick={() => playing ? stop() : replay()}>
      <Icon name={playing ? 'stop' : 'play'} fill />{playing ? 'Stop' : audio === 'blocked' ? 'Listen' : 'Play again'}
    </button>
    <button type="button" class="play with-label" onClick={() => replay(0.73)}><Icon name="slow" />Slower</button>
  </div>;
}

export function Notice({ id }: { id: string }) {
  const g = guides[id];
  if (!g) return null;
  return <div class="notice">
    <div class="noticing"><b class="ko" lang="ko">{g[0]}</b> <span>{romanize(g[0], true)}</span></div>
    <p><Mixed text={g[1]} /></p>
  </div>;
}

export function Catch(props: CatchProps) {
  const { id, item, skill, lesson, onDone } = props;
  const [mode, setMode] = useState(() => props.resume && transfers[id] ? 'transfer' : teachFirst(learner(), item, skill, !!lesson) ? 'learn' : 'check');
  const variant = transfers[id];
  const cue = variant && itemById(item ?? '')?.get.find((v) => v.id === variant.cue);
  if (mode === 'learn') return <Introduction {...props} another={cue ? () => { props.onTry?.(id); setMode('transfer'); } : undefined} />;
  if (mode === 'transfer' && cue) return <Check key={cue.id} id={cue.id} item={item} line={cue.line} skill="hear"
    hint={variant.hint} ask={variant.ask} choices={variant.options.map((en, i) => ({ en, right: !i }))} onDone={onDone} />;
  return <Check {...props} />;
}

function Introduction({ id, item, skill, line, note, another, onDone }: CatchProps & { another?: () => void }) {
  const read = skill === 'read';
  const { audio, listen } = useListen(line, read);
  const [done, setDone] = useState(false);
  const advance = (challenge: boolean) => {
    stop(); encounter(item);
    if (challenge && another) another();
    else { setDone(true); onDone({}); }
  };
  return <section class="lesson-line teaching">
    <Speaker line={line} />
    <Ko line={line} item={item} guide={id === 'hello.3' || id === 'hello.4' ? true : undefined} />
    <p class="translation">{line.en}</p>
    {read ? <Play text={line.ko} who={line.who} label="Hear it" /> : <Sound line={line} audio={audio} replay={listen} />}
    <Notice id={id} />
    {!guides[id] && <p class="hint">Try saying it once while looking at the words.</p>}
    <NoteButton note={note} />
    {!done && <div class="ways forward">
      <button type="button" class="btn" onClick={() => advance(true)}>{another ? 'Try another example' : 'Continue'} <Icon name="next" /></button>
      {another && <button class="link" onClick={() => advance(false)}>Stay with the conversation</button>}
    </div>}
  </section>;
}

function Check({ id, item, skill, line, ask, choices, look, note, hint, onDone }: CatchProps & { hint?: string }) {
  const read = skill === 'read', margin = useMarginOpen();
  const opts = useMemo(() => mixed(choices, id), [id]);
  const { audio, listen, watch, heard } = useListen(line, read);
  const [help, setHelp] = useState<Help>(hint ? 'hint' : 'none');
  const [answer, setAnswer] = useState<{ choice?: Choice; ms: number | null; heard: boolean; help: Help } | null>(null);
  const [done, setDone] = useState(false);
  const silent = audio === 'none', selected = answer?.choice;
  const guidedText = !!hint && needsPronunciation(learner(), item);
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
    else encounter(item);
    setDone(true);
    onDone({ how: 'tap' });
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (margin || answer || e.isComposing || e.repeat || (e.target as HTMLElement).closest('input,textarea,nav,[contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= opts.length) reveal(opts[n - 1]);
      if (e.key === 'r' && !read) replay();
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  });
  return <section class="step catch lesson-line" aria-label={ask}>
    {hint && !answer && <p class="listen-for"><Mixed text={hint} /></p>}
    {visible
      ? <div class={read ? `look ` + (look ?? 'plain') : 'transcript'}>
          <Ko line={line} item={item} help={guidedText || !!answer || silent || help === 'text'} guide={guidedText || !!answer || help === 'text' || silent ? true : undefined} />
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
        {id === 'im.g1' ? <p>서연 (seo-yeon) comes after 저는. In 서연이에요, the n joins the next sound. Listen for seo-yeo-ni-e-yo.</p>
          : hint && <p><Mixed text={hint} /></p>}
        <Notice id={id} />
      </div>
      <NoteButton note={note} />
      {!done && <div class="ways forward">
        <button class="btn" onClick={() => advance()}>Continue <Icon name="next" /></button>
        {selected && <button class="link guessed" onClick={() => advance(true)}>I was guessing</button>}
      </div>}
    </>}
  </section>;
}
