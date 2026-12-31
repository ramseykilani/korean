import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Skill } from '../../core/types.ts';
import { ITEMS, sceneById } from '../../course/en-ko/index.ts';
import { mediaById } from '../../course/en-ko/media.ts';
import { afterOuting } from '../../course/en-ko/bridges.ts';
import { pickOutsideTask, pickTask, type Focus, type Task } from '../../core/select.ts';
import { bookmark, metForm, resumeReview } from '../../core/review.ts';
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
  const [focus, setFocus] = useState<Focus>(saved ? l.review!.focus : 'mix'), [n, setN] = useState(0), [extra, setExtra] = useState(false), [done, setDone] = useState(false);
  const recording = useCapture();
  const recent = useRef<Recent>([]);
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
    () => n === 0 && saved ? saved : (n === 0 && source && from && focus === 'mix' ? afterOuting(learner(), from) : undefined) ?? (source
      ? pickOutsideTask(learner(), source.relatedScenes, source.relatedTopics, ITEMS, { focus, recent: recent.current, extra, prefer: 'say' })
      : pickTask(learner(), ITEMS, { focus, recent: recent.current, topics, extra, prefer: 'say' })),
    [focus, n, extra, source?.title],
  );
  useEffect(() => () => { stop(); closeMargin(); }, []);
  useEffect(() => {
    if (task) change(x => ({ ...x, review: { ...bookmark(task, focus, from), ...(task === saved && x.review?.support ? {support:x.review.support} : {}) } }));
    else if (learner().review) change(x => ({ ...x, review: undefined }));
    window.scrollTo(0, 0);
  }, [task]);
  const hasMaterial = !!(Object.keys(l.evidence).length || Object.keys(l.introductions ?? {}).length || l.phrases.length);
  const on = () => { stop(); if (task) recent.current.unshift({ item: task.kind === 'mine' ? `mine:${task.phrase.id}` : task.item.id, cue: task.kind === 'mine' ? 'mine' : task.cue.id, skill: task.skill }); setDone(false); setN(n + 1); closeMargin(); };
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
            if (f !== focus) { stop(); closeMargin(); setFocus(f); setN(n + 1); setDone(false); }
            e.currentTarget.closest('details')!.open = false;
          }}>{label}</button>)}</div>
        </details>
      </header>
      <div class="exchange">
        {task ? (
          <div class="now" key={`${n}${focus}${source?.title ?? ''}`}>
            <p class="reason">{task.why}</p>
            <TaskView task={task} resumed={task === saved} outside={!!source && n === 0 && focus === 'mix'} onDone={() => {
              change(x => ({ ...x, review: undefined }));
              if (task.kind === 'get') on(); else setDone(true);
            }} />
            {!recording && <div class="ways after">
              {done ? <button class="btn" autoFocus onClick={on}>Next phrase</button> : <button class="link" onClick={on}>Something else</button>}
              {!done && task.kind !== 'mine' && <button class="link" onClick={known}>I know this</button>}
              {done && <a class="link" href="#/">That’s enough</a>}
            </div>}
          </div>
        ) : (
          <div class="now empty">
            <h2>{source ? 'Nothing fresh left around that one.' : hasMaterial ? 'Nothing here needs going over.' : 'Nothing to go over yet.'}</h2>
            <p>{source ? 'You’ve covered what we have on this ground for now.' : hasMaterial ? 'What you’ve met is still fresh. New ground, or a walk, would do more.' : 'Try a lesson first. You’ll see its phrases here in new situations.'}</p>
            <div class="ways"><a class="btn" href="#/">Back</a>{(source || hasMaterial) && !extra && <button class="link" onClick={() => setExtra(true)}>Go over things anyway</button>}</div>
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
