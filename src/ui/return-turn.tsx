import { useEffect, useRef, useState } from 'preact/hooks';
import { understood, type Exchange } from '../core/guide.ts';
import type { Observation, ReturnTurn, TurnLog } from '../core/types.ts';
import { stop, useCapture } from './audio.ts';
import { useMarginOpen } from './margin.tsx';
import { Sound, useListen } from './meaning.tsx';
import { Ko, Play } from './parts.tsx';
import { learner, noteDown, rememberLesson } from './state.ts';
import { Reply } from './steps.tsx';

/** One useful reply after the original example is out of view. The chosen
 * prompt is fixed for this visit, even if a hint or an answer changes evidence. */
export function ReturnExchange({ lesson, exchange: x, turn, done }: { lesson: string; exchange: Exchange; turn: ReturnTurn; done: (log?: Omit<TurnLog,'step'>) => void }) {
  const read = turn.channel === 'read', cue = x.prompt;
  const id = `return:${x.reply.id}`, support = learner().scenes[lesson]?.support;
  const prior = support?.cue === id ? support.kind : undefined;
  const [shown, setShown] = useState(prior === 'prompt' || prior === 'example');
  const [example, setExample] = useState(prior === 'example');
  const { audio, listen, heard, watch } = useListen(cue?.line ?? x.reply.expect.models[0], read || !cue || example);
  const recording = useCapture(), margin = useMarginOpen();
  const helped = useRef(!!prior), beganAlone = useRef(false), finished = useRef(false);
  const reveal = (kind: 'hint' | 'prompt' | 'example') => {
    helped.current = true;
    if (kind !== 'hint') setShown(true);
    if (kind === 'example') setExample(true);
    if (!prior || kind === 'example' || (prior === 'hint' && kind === 'prompt')) rememberLesson(lesson, { support: { cue:id, kind } });
  };
  const visible = shown || audio === 'none';
  useEffect(() => { if (visible || margin) helped.current = true; }, [visible, margin]);
  const finish = (attempt?: Observation, log?: Omit<TurnLog,'step'>) => {
    if (finished.current) return;
    finished.current = true;
    stop();
    const signal = understood(x, turn, attempt, beganAlone.current && !helped.current);
    if (signal) noteDown(signal);
    done(log);
  };
  return <section class="return-turn" aria-label="Answer in a new situation">
    <p class="situation">{x.situation}</p>
    {cue && example && <div class="prompt-line recap">
      <Play text={cue.line.ko} who={cue.line.who} /><span>{cue.line.en}</span>
    </div>}
    {cue && !example && <div class="invitation">
      {(read || visible) && <Ko line={cue.line} item={cue.item} help={visible} guide />}
      {visible && <p class="translation">{cue.line.en}</p>}
      {read ? visible && <Play text={cue.line.ko} who={cue.line.who} label="Hear it" /> :
        <Sound line={cue.line} audio={audio} replay={listen} />}
      {!visible && !recording && <button type="button" class="link reveal" onClick={() => reveal('prompt')}>{read ? 'Help me read it' : 'Show what they said'}</button>}
    </div>}
    <Reply {...x.reply} id={`return:${x.reply.id}`} guideId={x.reply.id} repeat after={cue?.line} promptVisible={read || visible}
      ask={!cue ? 'Say it in Korean.' : visible ? x.reply.ask : read ? 'Reply to this message in Korean.' : 'Listen, then answer in Korean.'}
      sample={learner().scenes[x.scene]?.sample}
      onStart={() => {
        beganAlone.current = !visible && !margin && (!cue || read || heard.current);
        return beganAlone.current && !helped.current ? watch.current.read() : null;
      }}
      onHelp={reveal} exampleSeen={example} consulted={prior === 'hint'}
      onDone={(log, attempt) => finish(attempt, log)} onSkip={() => finish()} />
  </section>;
}
