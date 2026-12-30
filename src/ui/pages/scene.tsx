import { useEffect, useRef, useState } from 'preact/hooks';
import type { Line, Scene as S, Step, TurnLog } from '../../core/types.ts';
import { ITEMS, sceneById, SCENES } from '../../course/en-ko/index.ts';
import { mediaById } from '../../course/en-ko/media.ts';
import { nextScene } from '../../core/select.ts';
import { change, learner, moveScene, openScene, restartScene, setPrefs, useLearner } from '../state.ts';
import { clipsReady, play, stop } from '../audio.ts';
import { go } from '../route.ts';
import { Cloth } from '../cloth.tsx';
import { Catch, NoteButton, Reply, Said } from '../steps.tsx';
import { Ko } from '../parts.tsx';
import { clearNote, Mixed } from '../margin.tsx';
import { REHEARSALS } from '../../course/en-ko/rehearsals.ts';

export function ScenePage({ id }: { id: string }) {
  const s = sceneById(id);
  if (!s) return <main class="page"><h1>That scene doesn’t exist.</h1><p><a href="#/scenes">All scenes</a></p></main>;
  return <Player key={id} s={s} />;
}

function Player({ s }: { s: S }) {
  const l = useLearner(), place = l.scenes[s.id] ?? { at: 0, log: [], touched: 0 }, at = place.at, step = s.steps[at];
  const end = useRef<HTMLDivElement>(null), moved = useRef(false), came = useRef(at);
  useEffect(() => { if (!learner().scenes[s.id]) openScene(s.id); return () => { stop(); clearNote(); }; }, []);
  const next = (log?: Omit<TurnLog, 'step'>) => { moved.current = true; moveScene(s.id, at + 1, log && { step: at, ...log }, at + 1 >= s.steps.length); };
  // Follow the conversation down the page, unless the reader has scrolled up to look at something.
  useEffect(() => { if (!moved.current) { if (at > 2) end.current?.scrollIntoView({ block: 'end' }); return; } const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; requestAnimationFrame(() => end.current?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' })); }, [at]);
  const lastSaid = (upto: number): Line | undefined => { for (let i = upto - 1; i >= 0; i--) { const x = s.steps[i]; if (x.kind === 'line' || x.kind === 'catch') return x.line; if (x.kind === 'aside') return; } };
  return (
    <main class="page scene">
      <div class="strip"><Cloth name={s.id} w={120} h={900} size={62} bold={0.42} /><p class="ko vertical" lang="ko" aria-hidden="true">{s.face}</p></div>
      <div class="script">
        <header><h1>{s.title}</h1>
          {l.prefs.reads === 'no'
            ? <p class="aid"><button class="link" onClick={() => setPrefs({ reads: 'yes', roman: false })}>I can read Hangul</button><button class="link" onClick={() => setPrefs({ roman: !l.prefs.roman })}>{l.prefs.roman ? 'Hide' : 'Show'} romanization</button></p>
            : <p class="aid"><button class="link" aria-pressed={l.prefs.sounds} onClick={() => setPrefs({ sounds: !l.prefs.sounds })}>{l.prefs.sounds ? 'Hide' : 'Show'} how it sounds</button><button class="link" aria-pressed={l.prefs.roman} onClick={() => setPrefs({ roman: !l.prefs.roman })}>{l.prefs.roman ? 'Hide' : 'Show'} romanization</button></p>}
        </header>
        <div class="so-far">{s.steps.slice(0, at).map((x, i) => <Past key={i} step={x} log={place.log.find((g) => g.step === i)} />)}</div>
        <div class="now" key={at}>{step ? <Active step={step} next={next} after={lastSaid(at)} fresh={at === came.current && !moved.current} /> : <Finish s={s} />}</div>
        <div ref={end} class="end" />
      </div>
    </main>
  );
}

function Past({ step, log }: { step: Step; log?: TurnLog }) {
  if (step.kind === 'aside') return <p class="aside">{step.text}</p>;
  if (step.kind === 'line' || step.kind === 'catch') return <><Said line={step.line} />{step.note && <NoteButton note={step.note} />}</>;
  if (step.kind === 'read') return <div class={`look ${step.look} small`}><Ko line={step.line} /><span class="en">{step.line.en}</span></div>;
  if (!log?.ko) return null;
  const j = log.judgement;
  return <div class="yours"><Said line={{ who: 'you', ko: log.ko, en: log.en ?? '' }} />{j?.better && j.verdict !== 'fine' && <p class="nudge"><Mixed text={`Smoother: ${j.better}`} /></p>}</div>;
}

function Active({ step, next, after, fresh }: { step: Step; next: (log?: Omit<TurnLog, 'step'>) => void; after?: Line; fresh: boolean }) {
  const [waiting, setWaiting] = useState(false), went = useRef(false);
  const once = (log?: Omit<TurnLog, 'step'>) => { if (went.current) return; went.current = true; next(log); };
  useEffect(() => {
    let alive = true, t: ReturnType<typeof setTimeout>;
    if (step.kind === 'aside') t = setTimeout(() => alive && once(), fresh ? 900 : 700);
    if (step.kind === 'line') void (async () => {
      await clipsReady;
      const r = await play(step.line.ko, step.line.who);
      if (!alive || r === 'stopped') return void (alive && setWaiting(true));
      if (r === 'ended') t = setTimeout(() => alive && once(), 650); else setWaiting(true);
    })();
    return () => { alive = false; clearTimeout(t); if (step.kind === 'line') stop(); };
  }, []);
  if (step.kind === 'aside') return <p class="aside">{step.text}</p>;
  if (step.kind === 'line') return <><Said line={step.line} />{waiting && <div class="ways"><button class="btn" autoFocus onClick={() => once()}>Carry on</button></div>}</>;
  const slow = (log: Omit<TurnLog, 'step'>) => setTimeout(() => once(log), 1100);
  if (step.kind === 'catch') return <Catch {...step} skill="hear" onDone={slow} />;
  if (step.kind === 'read') return <Catch {...step} skill="read" onDone={slow} />;
  return <Reply {...step} after={after} focus onDone={once} onSkip={() => once()} />;
}

function Finish({ s }: { s: S }) {
  const l = useLearner(), next = nextScene(l, SCENES, ITEMS), talk = REHEARSALS.find((r) => r.scene === s.id) ?? REHEARSALS.find((r) => r.topics.some((t) => s.topics.includes(t)));
  const outside = useRef(l.prefs.outside && s.outside && !l.shownOutside[s.id] ? s.outside : null), m = s.media?.map(mediaById).find(Boolean);
  useEffect(() => {
    if (outside.current) change((x) => ({ ...x, shownOutside: { ...x.shownOutside, [s.id]: Date.now() }, suggested: { kind: 'outside', id: s.id, at: Date.now() } }));
  }, []);
  return (
    <section class="finish">
      <h2>That’s the end of this one.</h2>
      <p>It was here so you can {s.can[0].toLowerCase() + s.can.slice(1)}. A good place to stop. Whatever needed help will turn up again in another setting.</p>
      {outside.current && <p class="outside">{outside.current}</p>}
      <div class="ways">
        {next && <button class="btn" onClick={() => { openScene(next.scene.id); go(`scene/${next.scene.id}`); }}>Next: {next.scene.title}</button>}
        {talk && <a class="link" href={`#/talk/${talk.id}`}>Try it unscripted: {talk.title.toLowerCase()}</a>}
        <button class="link" onClick={() => { restartScene(s.id); go(`scene/${s.id}`); }}>Play it again</button>
      </div>
      {m && <p class="media-hint">If you feel like watching something, <a href={m.search} target="_blank" rel="noreferrer" onClick={() => change((x) => ({ ...x, suggested: { kind: 'media', id: m.id, at: Date.now() } }))}>{m.title}</a> <span class="ko">{m.own}</span> suits this. {m.why}</p>}
    </section>
  );
}
