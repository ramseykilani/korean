import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Skill } from '../../core/types.ts';
import { ITEMS, SCENES, sceneById } from '../../course/en-ko/index.ts';
import { mediaById } from '../../course/en-ko/media.ts';
import { pickOutsideTask, pickTask, type Focus, type Task } from '../../core/select.ts';
import { DAY, declare } from '../../core/evidence.ts';
import { change, learner, useLearner } from '../state.ts';
import { play, stop } from '../audio.ts';
import { Catch, Reply, Said } from '../steps.tsx';
import { say } from '../../course/en-ko/write.ts';
import { Cloth } from '../cloth.tsx';
import { closeMargin } from '../margin.tsx';

const FOCUS: [Focus, string][] = [['mix', 'A mix'], ['hear', 'Listening'], ['say', 'Speaking'], ['type', 'Writing'], ['read', 'Reading']];
type Recent = { item: string; cue: string; skill: Skill }[];

export function Practice({ from }: { from?: { kind: 'media' | 'outside'; id: string } }) {
  const l = useLearner(), [focus, setFocus] = useState<Focus>('mix'), [n, setN] = useState(0), [extra, setExtra] = useState(false), [done, setDone] = useState(false);
  const recent = useRef<Recent>([]);
  const topics = l.today && Date.now() - l.today.at < DAY ? [l.today.topic] : l.interests;
  const source = useMemo(() => {
    if (!from) return null;
    if (from.kind === 'media') {
      const m = mediaById(from.id);
      if (!m) return null;
      const relatedTopics = [...new Set(m.after.flatMap((id) => sceneById(id)?.topics ?? []))];
      const relatedScenes = [...new Set([...m.after, ...SCENES.filter((s) => s.topics.some((t) => relatedTopics.includes(t))).map((s) => s.id)])];
      return { title: `Around “${m.title}”`, relatedScenes, relatedTopics };
    }
    const s = sceneById(from.id);
    if (!s) return null;
    const relatedScenes = [...new Set([s.id, ...SCENES.filter((x) => x.topics.some((t) => s.topics.includes(t))).map((x) => x.id)])];
    return { title: `Around “${s.title}”`, relatedScenes, relatedTopics: s.topics };
  }, [from?.kind, from?.id]);
  const task = useMemo(
    () => (source
      ? pickOutsideTask(learner(), source.relatedScenes, source.relatedTopics, ITEMS, { focus, recent: recent.current, extra, prefer: 'say' })
      : pickTask(learner(), ITEMS, { focus, recent: recent.current, topics, extra, prefer: 'say' })),
    [focus, n, extra, source?.title],
  );
  useEffect(() => () => { stop(); closeMargin(); }, []);
  const hasMaterial = !!(Object.keys(l.evidence).length || Object.keys(l.introductions ?? {}).length || l.phrases.length);
  const on = () => { stop(); if (task) recent.current.unshift({ item: task.kind === 'mine' ? `mine:${task.phrase.id}` : task.item.id, cue: task.kind === 'mine' ? 'mine' : task.cue.id, skill: task.skill }); setDone(false); setN(n + 1); closeMargin(); };
  const known = () => { if (task && task.kind !== 'mine') change((x) => declare(x, task.item.id, [task.skill], 'know')); on(); };
  return (
    <main class="page practice">
      <header class="setting">
        <Cloth name="practice" w={320} h={170} size={65} bold={0.5} />
        <h1>{source ? source.title : 'Review'}</h1>
        <p>{source ? 'Try a different exchange on the same topic. Skip anything you like.' : 'Try familiar phrases in a different situation.'}</p>
        <details class="review-options">
          <summary>{focus === 'mix' ? 'Focus on one skill' : FOCUS.find(([f]) => focus === f)?.[1]}</summary>
          <div class="chips" role="group" aria-label="Practice by">{FOCUS.map(([f, label]) => <button key={f} class="chip" aria-pressed={focus === f} onClick={() => {
            if (f !== focus) { stop(); closeMargin(); setFocus(f); setDone(false); }
          }}>{label}</button>)}</div>
        </details>
      </header>
      <div class="exchange">
        {task ? (
          <div class="now" key={`${n}${focus}${source?.title ?? ''}`}>
            <p class="reason">{task.why}</p>
            <TaskView task={task} onDone={() => setDone(true)} />
            <div class="ways after">
              {done ? <button class="btn" autoFocus onClick={on}>Another</button> : <button class="link" onClick={on}>Something else</button>}
              {task.kind !== 'mine' && <button class="link" onClick={known}>I know this</button>}
              {source && <a class="link" href="#/practice">Regular practice</a>}
              <a class="link" href="#/">That’s enough</a>
            </div>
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

function TaskView({ task, onDone }: { task: Task; onDone: () => void }) {
  const [sent, setSent] = useState<{ ko: string; en: string; example: boolean } | null>(null);
  useEffect(() => {
    if (task.kind === 'make' && task.cue.after) void play(task.cue.after.ko, task.cue.after.who);
    return () => stop();
  }, []);
  const finish = (g: { ko?: string; en?: string; how?: string }) => { stop(); if (g.ko) setSent({ ko: g.ko, en: g.en ?? '', example: g.how === 'tap' }); onDone(); };
  if (task.kind === 'get') return <Catch id={task.cue.id} item={task.item.id} skill={task.skill} line={task.cue.line} ask={task.cue.ask} choices={task.cue.choices} look={task.cue.look} onDone={finish} />;
  if (task.kind === 'mine') {
    const p = task.phrase;
    if (sent) return <Said example={sent.example} line={{ who: 'you', ...sent }} />;
    return <Reply id={`mine:${p.id}`} item={`mine:${p.id}`} ask={`You wanted to say: “${p.idea ?? p.en}”`} expect={say([[p.ko, p.en]])} only={task.skill === 'say' ? 'say' : 'type'} focus onDone={finish} />;
  }
  return (
    <>
      {task.cue.after && <div class="prompt-line"><Said line={task.cue.after} /></div>}
      {sent ? <Said example={sent.example} line={{ who: 'you', ...sent }} /> : <Reply id={task.cue.id} item={task.item.id} ask={task.cue.ask} expect={task.cue.expect} after={task.cue.after} only={task.skill} focus onDone={finish} />}
    </>
  );
}
