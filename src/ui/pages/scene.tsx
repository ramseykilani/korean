import { useEffect, useRef, useState } from 'preact/hooks';
import type { Line, Scene as S, Step, TurnLog } from '../../core/types.ts';
import { ITEMS, sceneById, SCENES } from '../../course/en-ko/index.ts';
import { mediaById } from '../../course/en-ko/media.ts';
import { nextScene } from '../../core/select.ts';
import { teachFirst } from '../../core/support.ts';
import { change, learner, moveScene, openScene, rememberLesson, restartScene, useLearner } from '../state.ts';
import { clipsReady, play, stop, useCapture } from '../audio.ts';
import { go } from '../route.ts';
import { Cloth } from '../cloth.tsx';
import { Catch, NoteButton, Reply, Said } from '../steps.tsx';
import { Ko, Icon } from '../parts.tsx';
import { missingName } from '../../lang/ko/names.ts';
import { closeMargin, Mixed } from '../margin.tsx';
import { REHEARSALS } from '../../course/en-ko/rehearsals.ts';

export function ScenePage({ id }: { id: string }) {
  const s = sceneById(id);
  if (!s) return <main class="page"><h1>This lesson isn’t available.</h1><p><a href="#/scenes">Choose a lesson</a></p></main>;
  return <Player key={id} s={s} />;
}

/** A greeting that can be answered with exactly the same words needs one
 * screen. Keep the authored indices so earlier saved places still work. */
function echoedLine(before?: Step, reply?: Step) {
  if (before?.kind !== 'catch' || reply?.kind !== 'reply' || before.item !== reply.item) return;
  const words = (text: string) => text.replace(/[.!?]+$/, '');
  if (words(before.line.ko) === words(reply.expect.models[0].ko)) return before;
}

function Player({ s }: { s: S }) {
  const l = useLearner(), place = l.scenes[s.id] ?? { at: 0, log: [], touched: 0 };
  // Keep the original step indices, including in existing saved conversations.
  // Stage directions belong to the exchange ahead, never advance on a timer.
  let at = place.at;
  while (s.steps[at]?.kind === 'aside') at++;
  const pair = echoedLine(s.steps[at], s.steps[at + 1]);
  if (pair && teachFirst(l, pair.item, 'hear', true)) at++;
  const step = s.steps[at], echo = echoedLine(s.steps[at - 1], step);
  const past = s.steps.slice(0, echo ? at - 1 : at);
  const context = past.at(-1);
  const previous = past.findLast((x) => x.kind !== 'reply');
  const after = previous && (previous.kind === 'line' || previous.kind === 'catch') ? previous.line : undefined;
  const repeat = step?.kind === 'reply' && place.log.some((g) => {
    const old = s.steps[g.step];
    return g.step < at && !!g.ko && old?.kind === 'reply' && old.item === step.item && !missingName(g.ko);
  });
  const panel = useRef<HTMLDivElement>(null), moved = useRef(false);
  const [revisit, setRevisit] = useState<number | null>(null), recording = useCapture();
  const review = revisit == null ? null : s.steps[revisit];
  const repeatLine = (i: number | null) => {
    stop(); closeMargin(); setRevisit(i);
  };
  const reviewing = useRef<HTMLElement>(null);
  const history = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (revisit != null) { reviewing.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); }
    else if (history.current?.open) {
      history.current.open = false;
      panel.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [revisit]);
  const next = (log?: Omit<TurnLog, 'step'>) => {
    moved.current = true;
    stop(); closeMargin();
    moveScene(s.id, at + 1, log && { step: at, ...log }, at + 1 >= s.steps.length);
  };
  useEffect(() => {
    if (!learner().scenes[s.id]) openScene(s.id);
    return () => { stop(); closeMargin(); };
  }, []);
  useEffect(() => {
    if (!moved.current) return;
    if (!panel.current?.contains(document.activeElement)) panel.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [at]);
  return (
    <main class="page scene lesson">
      <header class="setting">
        <Cloth name={s.id} w={88} h={64} size={23} bold={0.48} />
        <h1>{s.title}</h1>
        {step && !review && <a href="#/" class="link leave"><Icon name="pause" />Pause here</a>}
      </header>
      <div class="exchange">
        {review?.kind === 'reply' && <section class="rehearse" ref={reviewing} tabIndex={-1} aria-label="Practise an earlier reply">
          <button class="link return" onClick={() => repeatLine(null)}><Icon name="undo" />Back to lesson</button>
          <Reply {...review} only="say" rehearsal sample={place.sample} echo={echoedLine(s.steps[revisit! - 1], review)?.line}
            onDone={() => repeatLine(null)} />
        </section>}
        <div class="current" key={at} ref={panel} tabIndex={-1} hidden={!!review}>
          {step ? <>
            {context?.kind === 'aside' && <p class="situation">{context.text}</p>}
            {step.kind === 'reply' && after && !echo && <div class="prompt-line"><Said line={after} /></div>}
            <Active lesson={s.id} step={step} next={next} after={after} repeat={repeat} echo={echo} />
          </> : <Finish s={s} />}
        </div>
        {past.some((x) => x.kind !== 'aside') && <details ref={history} class="earlier" key={`history-${at}`} hidden={!!review || recording}>
          <summary>{step ? 'Earlier lines' : 'Review the conversation'}</summary>
          {past.map((x, i) => <Past key={i} step={x} log={place.log.find((g) => g.step === i)}
            onPractise={() => repeatLine(i)} />)}
          <button type="button" class="link" onClick={() => { moved.current = true; restartScene(s.id); }}>Start this lesson again</button>
        </details>}
      </div>
    </main>
  );
}

function Past({ step, log, onPractise }: { step: Step; log?: TurnLog; onPractise: () => void }) {
  if (step.kind === 'aside') return <p class="aside">{step.text}</p>;
  if (step.kind === 'line' || step.kind === 'catch') return <><Said line={step.line} />{step.note && <NoteButton note={step.note} />}</>;
  if (step.kind === 'read') return <div class={`look ${step.look} small`}><Ko line={step.line} /><span class="en">{step.line.en}</span></div>;
  const practise = <button type="button" class="link practise" onClick={onPractise}><Icon name="mic" />Practise this reply</button>;
  if (!log?.ko) return <div class="yours"><p class="hint">{step.ask}</p>{practise}</div>;
  if (step.expect.slot && missingName(log.ko)) return <p class="hint">The name was missing here. For example, 저는 지우예요 means “I’m Jiwoo.”</p>;
  const j = log.judgement;
  return <div class="yours"><Said example={log.how === 'tap'} line={{ who: 'you', ko: log.ko, en: log.en ?? '' }} />{j?.better && j.verdict !== 'fine' && <p class="nudge"><Mixed text={`Smoother: ${j.better}`} /></p>}{practise}</div>;
}

function Active({ lesson, step, next, after, repeat, echo }: { lesson: string; step: Step; repeat: boolean; next: (log?: Omit<TurnLog, 'step'>) => void; after?: Line; echo?: ReturnType<typeof echoedLine> }) {
  const went = useRef(false), place = useLearner().scenes[lesson];
  const start = (followup: string) => rememberLesson(lesson, { followup });
  const once = (log?: Omit<TurnLog, 'step'>) => { if (went.current) return; went.current = true; next(log); };
  useEffect(() => {
    if (step.kind !== 'line') return;
    let alive = true;
    void clipsReady.then(() => { if (alive) void play(step.line.ko, step.line.who); });
    return () => { alive = false; stop(); };
  }, []);
  if (step.kind === 'aside') return null;
  if (step.kind === 'line') return <><Said line={step.line} /><NoteButton note={step.note} />
    <div class="ways"><button class="btn" onClick={() => once()}>Next line <Icon name="next" /></button></div></>;
  if (step.kind === 'catch') return <Catch lesson {...step} resume={place?.followup} onTry={start} skill="hear" onDone={once} />;
  if (step.kind === 'read') return <Catch lesson {...step} resume={place?.followup} onTry={start} skill="read" onDone={once} />;
  return <Reply {...step} repeat={repeat} echo={echo?.line} note={echo?.note ?? step.note} sample={place?.sample} onBorrow={(sample) => rememberLesson(lesson, { sample })} after={echo?.line ?? after} focus onDone={once} onSkip={() => once()} />;
}

function Finish({ s }: { s: S }) {
  const l = useLearner(), next = nextScene(l, SCENES, ITEMS), talk = REHEARSALS.find((r) => r.scene === s.id) ?? REHEARSALS.find((r) => r.topics.some((t) => s.topics.includes(t)));
  const outside = useRef(l.prefs.outside && s.outside && !l.shownOutside[s.id] ? s.outside : null), m = s.media?.map(mediaById).find(Boolean);
  useEffect(() => {
    if (outside.current) change((x) => ({ ...x, shownOutside: { ...x.shownOutside, [s.id]: Date.now() }, suggested: { kind: 'outside', id: s.id, at: Date.now() } }));
  }, []);
  return (
    <section class="finish">
      <h2>A good place to stop.</h2>
      <p>You practised how to {s.can[0].toLowerCase() + s.can.slice(1)}.</p>
      {outside.current && <p class="outside">{outside.current}</p>}
      <div class="ways">
        <a class="btn" href="#/">Back home</a>
        {next && <button class="link" onClick={() => { openScene(next.scene.id); go(`scene/${next.scene.id}`); }}>Next lesson</button>}
        {talk && <a class="link" href={`#/talk/${talk.id}`}>Try a conversation</a>}
      </div>
      {m && <p class="media-hint">If you feel like watching something, <a href={m.search} target="_blank" rel="noreferrer" onClick={() => change((x) => ({ ...x, suggested: { kind: 'media', id: m.id, at: Date.now() } }))}>{m.title}</a> <span class="ko">{m.own}</span> suits this. {m.why}</p>}
    </section>
  );
}
