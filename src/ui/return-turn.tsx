import { useEffect, useRef, useState } from 'preact/hooks';
import { understood, type Exchange } from '../core/guide.ts';
import type { Observation, ReturnTurn } from '../core/types.ts';
import { stop, useCapture } from './audio.ts';
import { useMarginOpen } from './margin.tsx';
import { Sound, useListen } from './meaning.tsx';
import { Ko, Play } from './parts.tsx';
import { learner, noteDown } from './state.ts';
import { Reply } from './steps.tsx';

/** One useful reply after the original example is out of view. The chosen
 * prompt is fixed for this visit, even if a hint or an answer changes evidence. */
export function ReturnExchange({ exchange: x, turn, done }: { exchange: Exchange; turn: ReturnTurn; done: () => void }) {
  const read = turn.channel === 'read', cue = x.prompt;
  const { audio, listen, heard, watch } = useListen(cue?.line ?? x.reply.expect.models[0], read || !cue);
  const [shown, setShown] = useState(false);
  const [example, setExample] = useState(false);
  const recording = useCapture(), margin = useMarginOpen();
  const helped = useRef(false), beganAlone = useRef(false), finished = useRef(false);
  const visible = shown || audio === 'none';
  useEffect(() => { if (visible || margin) helped.current = true; }, [visible, margin]);
  const finish = (attempt?: Observation) => {
    if (finished.current) return;
    finished.current = true;
    stop();
    const signal = understood(x, turn, attempt, beganAlone.current && !helped.current);
    if (signal) noteDown(signal);
    done();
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
      {!visible && !recording && <button type="button" class="link reveal" onClick={() => setShown(true)}>{read ? 'Help me read it' : 'Show what they said'}</button>}
    </div>}
    <Reply {...x.reply} id={`return:${x.reply.id}`} guideId={x.reply.id} repeat after={cue?.line}
      ask={!cue ? 'Say it in Korean.' : visible ? x.reply.ask : read ? 'Reply to this message in Korean.' : 'Listen, then answer in Korean.'}
      sample={learner().scenes[x.scene]?.sample}
      onStart={() => {
        beganAlone.current = !visible && !margin && (!cue || read || heard.current);
        return beganAlone.current && !helped.current ? watch.current.read() : null;
      }}
      onHelp={() => { helped.current = true; setShown(true); setExample(true); }}
      onDone={(_, attempt) => finish(attempt)} onSkip={() => finish()} />
  </section>;
}
