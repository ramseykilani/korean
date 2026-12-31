import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Skill } from '../../core/types.ts';
import { ITEMS, sceneById } from '../../course/en-ko/index.ts';
import { mediaById } from '../../course/en-ko/media.ts';
import { afterOuting } from '../../course/en-ko/bridges.ts';
import { pickOutsideTask, pickTask, type Focus, type Task } from '../../core/select.ts';
import { bookmark, metForm, rememberRound, resumeReview, reviewRound } from '../../core/review.ts';
import { DAY, declare } from '../../core/evidence.ts';
import { change, learner, useLearner } from '../state.ts';
import { stop, useCapture } from '../audio.ts';
import { Catch, Reply, Said } from '../steps.tsx';
import { say } from '../../course/en-ko/write.ts';
import { Cloth } from '../cloth.tsx';
import { Icon, Play } from '../parts.tsx';
import { closeMargin } from '../margin.tsx';

const FOCUS: [Focus, string][] = [['mix', 'A mix'], ['hear', 'Listening'], ['say', 'Speaking'], ['type', 'Writing'], ['read', 'Reading']];
type Recent = { item: string; cue: string; skill: Skill }[];

export function Practice({ from }: { from?: { kind: 'media' | 'outside'; id: string } }) {
  const l = useLearner(), [saved] = useState(() => resumeReview(l, ITEMS, from));
  // Read the resume bookmark exactly once. Completing a reply clears it
  // before this screen has finished showing the learner what they said.
  const [focus, setFocus] = useState<Focus>(() => (saved && l.review?.focus) || reviewRound(l,from)?.focus || 'mix');
  const [n, setN] = useState(0), [done, setDone] = useState(false);
  const [extra, setExtra] = useState(() => !!reviewRound(l,from,focus)?.extra);
  const recording = useCapture();
  const [recent, setRecent] = useState<Recent>(() => reviewRound(l,from,focus)?.recent ?? []);
  const round = useRef(recent);
  const topics = l.today && Date.now() - l.today.at < DAY ? [l.today.topic] : l.interests;
  const source = useMemo(() => {
    if (!from) return null;
    if (from.kind === 'media') {
      const m = mediaById(from.id);
      if (!m) return null;
      const relatedTopics = [...new Set(m.after.flatMap((id) => sceneById(id)?.topics ?? []))];
      return { title: `Around “${m.title}”`, relatedScenes: m.after, relatedTopics };
    }
    const s = sceneById(from.id);
    if (!s) return null;
    return { title: `Around “${s.title}”`, relatedScenes: [s.id], relatedTopics: s.topics };
  }, [from?.kind, from?.id]);
  const task = useMemo(
    () => n === 0 && saved ? saved : (n === 0 && !recent.length && !extra && source && from && focus === 'mix' ? afterOuting(learner(), from) : undefined) ?? (source
      ? pickOutsideTask(learner(), source.relatedScenes, source.relatedTopics, ITEMS, { focus, recent, extra, prefer: 'say' })
      : pickTask(learner(), ITEMS, { focus, recent, topics, extra, prefer: 'say' })),
    [focus, n, extra, source?.title],
  );
  useEffect(() => () => { stop(); closeMargin(); }, []);
  // Save before the question can be acted on. A deferred write can otherwise
  // put the old cue back just after a fast answer has cleared it.
  useLayoutEffect(() => {
    if (task) change(x => ({ ...x, review: { ...bookmark(task, focus, from), ...(task === saved && x.review ? {support:x.review.support, intent:x.review.intent} : {}) } }));
    else if (learner().review) change(x => ({ ...x, review: undefined }));
    window.scrollTo(0, 0);
  }, [task]);
  const hasMaterial = !!(Object.keys(l.evidence).length || Object.keys(l.introductions ?? {}).length || l.phrases.length);
  const mark = () => {
    if (!task) return;
    const { item, cue, skill } = bookmark(task,focus);
    round.current = [{item,cue,skill}, ...recent.filter(x => x.item !== item)];
    change(x => rememberRound(x,{ focus, from, extra, recent:round.current, touched:Date.now() }));
  };
  const on = () => {
    stop(); if (!done) mark();
    setRecent(round.current); setDone(false); setN(n + 1); closeMargin();
  };
  const known = () => { if (task && task.kind !== 'mine') change((x) => declare(x, task.item.id, [task.skill], 'know')); on(); };
  return (
    <main class="page practice">
      <header class="setting">
        <Cloth name="practice" w={320} h={170} size={65} bold={0.5} />
        <h1>{source ? source.title : 'Review'}</h1>
        <a class="link leave" href="#/"><Icon name="pause" />{done ? 'Back home' : 'Pause here'}</a>
        <details class="review-options">
          <summary>{focus === 'mix' ? 'Focus on one skill' : FOCUS.find(([f]) => focus === f)?.[1]}</summary>
          <div class="chips" role="group" aria-label="Practice by">{FOCUS.map(([f, label]) => <button key={f} class="chip" aria-pressed={focus === f} onClick={e => {
            if (f !== focus) {
              stop(); closeMargin(); setFocus(f); setN(n + 1); setDone(false);
              const back = reviewRound(l,from,f);
              setExtra(!!back?.extra); round.current = back?.recent ?? []; setRecent(round.current);
            }
            e.currentTarget.closest('details')!.open = false;
          }}>{label}</button>)}</div>
        </details>
      </header>
      <div class="exchange">
        {task ? (
          <div class="now" key={`${n}${focus}${source?.title ?? ''}`}>
            <p class="reason">{task.why}</p>
            <TaskView task={task} resumed={task === saved} outside={!!source && n === 0 && focus === 'mix'} onDone={() => {
              if (task.kind === 'get') on();
              else { mark(); setDone(true); }
            }} />
            {!recording && <div class="ways after">
              {done ? <button class="btn" autoFocus onClick={on}>Next phrase</button> : <button class="link" onClick={on}>Skip this phrase</button>}
              {!done && task.kind !== 'mine' && <button class="link" onClick={known}>I know this</button>}
              {done && <a class="link" href="#/">That’s enough</a>}
            </div>}
            {!recording && !done && <p class="hint review-pause">One phrase is enough. Pause anywhere in this round and come back to the same line.</p>}
          </div>
        ) : (
          <div class="now empty">
            <h2>{recent.length ? 'That’s a good place to stop.' : source ? 'No more prompts for this topic.' : hasMaterial ? 'Nothing here needs going over.' : 'Nothing to go over yet.'}</h2>
            <p>{recent.length ? 'You’ve reached the end of this round. You can leave it here.' : source || hasMaterial ? 'There’s nothing lined up for this review right now.' : 'Try a lesson first. You’ll see its phrases here in new situations.'}</p>
            <div class="ways"><a class="btn" href="#/">Back home</a>{(source || hasMaterial) && (!extra || recent.length > 0) && <button class="link" onClick={() => {
              round.current = []; setRecent([]); setN(n + 1); setExtra(true);
              change(x => rememberRound(x,{focus,from,extra:true,recent:[],touched:Date.now()}));
            }}>{recent.length ? 'Start another round' : 'Go over things anyway'}</button>}</div>
          </div>
        )}
      </div>
    </main>
  );
}

function TaskView({ task, resumed, outside, onDone }: { task: Task; resumed: boolean; outside: boolean; onDone: () => void }) {
  const [sent, setSent] = useState<{ ko: string; en: string; example: boolean } | null>(null);
  const [known] = useState(() => metForm(learner(), task, task.kind === 'mine' ? undefined : sceneById(task.item.scene)));
  const [prior] = useState(() => resumed && learner().review?.support);
  const hints = {
    exampleSeen: prior === 'example', consulted: prior === 'hint',
    onHelp: (support: 'hint' | 'example') => change(x => x.review?.cue === bookmark(task,'mix').cue
      ? { ...x, review:{...x.review, support, touched:Date.now()} } : x),
  };
  useEffect(() => () => stop(), []);
  const finish = (g: { ko?: string; en?: string; how?: string }) => { stop(); if (g.ko) setSent({ ko: g.ko, en: g.en ?? '', example: g.how === 'tap' }); onDone(); };
  if (task.kind === 'get') return <Catch {...task.cue} item={task.item.id} skill={task.skill} newForm={!known} onDone={finish} />;
  if (task.kind === 'mine') {
    const p = task.phrase;
    if (sent) return <Said example={sent.example} line={{ who: 'you', ...sent }} />;
    return <Reply {...hints} id={`mine:${p.id}`} item={`mine:${p.id}`} ask={`Say “${p.en || p.idea}”`} expect={say([[p.ko, p.en]])} only={task.skill} demonstrate={known ? undefined : true} focus onDone={finish} />;
  }
  return (
    <>
      {task.cue.after && <div class="prompt-line recap"><Play text={task.cue.after.ko} who={task.cue.after.who} /><span>{task.cue.after.en}</span></div>}
      {sent ? <Said example={sent.example} line={{ who: 'you', ...sent }} /> : <Reply {...hints} {...task.cue} item={task.item.id} only={task.skill}
        demonstrate={outside ? false : known ? undefined : true} focus onDone={finish} />}
    </>
  );
}
