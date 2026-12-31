/** Where the learner speaks or types. It knows nothing about right and wrong. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { handlesScript } from '../core/support.ts';
import { learner, setDraft, useLearner } from './state.ts';
import { HangulField } from './input.tsx';
import { Icon } from './parts.tsx';
import { Mic, willRecognize } from './mic.ts';
import { playUrl, stop, usePlaying } from './audio.ts';

export type How = 'type' | 'say';
interface Props {
  id: string;
  busy?: boolean;
  onSend: (text: string, how: How) => void;
  /** Recorded, but nothing here can turn it into text. */
  onVoice: (url: string | null) => void;
  onFirst?: () => void;
  autoFocus?: boolean;
  only?: How;
  children?: ComponentChildren;
}

export function Answer({ id, busy, onSend, onVoice, onFirst, autoFocus, only, children }: Props) {
  const l = useLearner();
  const [text, setText] = useState(() => learner().drafts[id] ?? '');
  const [typing, setTyping] = useState(only === 'type' || (only !== 'say' && (handlesScript(l) || l.prefs.reads !== 'no')) || !!text);
  const [rec, setRec] = useState<'idle' | 'starting' | 'on' | 'working'>('idle'), [trouble, setTrouble] = useState<'' | 'denied' | 'nomic' | 'silent'>('');
  const mic = useRef<Mic | null>(null), meter = useRef<HTMLSpanElement>(null), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; mic.current?.cancel(); }; }, []);
  useEffect(() => { if (rec !== 'on') return; let raf = 0; const t = () => { meter.current?.style.setProperty('--level', String(mic.current?.level ?? 0)); raf = requestAnimationFrame(t); }; t(); return () => cancelAnimationFrame(raf); }, [rec]);

  const send = () => { const t = text.trim(); if (!t || busy) return; setDraft(id, ''); onSend(t, 'type'); };
  const end = async () => {
    const m = mic.current; if (!m) return; mic.current = null; setRec('working');
    const h = await m.stop();
    if (!alive.current) return;
    setRec('idle');
    if (!h.ok) return setTrouble(h.why);
    if (h.text) onSend(h.text, 'say'); else onVoice(h.url);
  };
  const begin = async () => {
    stop(); onFirst?.(); setTrouble(''); setRec('starting');
    const m = new Mic(); mic.current = m; m.onQuiet = end;
    const r = await m.start();
    if (!alive.current) return m.cancel();
    if (!r.ok) { mic.current = null; setRec('idle'); setTrouble(r.why); return; }
    setRec('on');
  };
  return (
    <div class="answer">
      {typing && only !== 'say' && (
        <div class="type-row">
          <HangulField id={`a-${id}`} label="Your answer in Korean" value={text} onChange={(v) => { setText(v); setDraft(id, v); }} onEnter={send} onFirst={onFirst} autoFocus={autoFocus} />
          <button type="button" class="btn" disabled={!text.trim() || busy} onClick={send}>Say this</button>
        </div>
      )}
      <div class="ways">
        {only !== 'type' && (rec === 'on'
          ? <button type="button" class="mic on" onClick={end}><span class="meter" ref={meter} /><Icon name="stop" fill />Done</button>
          : <button type="button" class="mic" disabled={rec !== 'idle' || busy} onClick={begin}><Icon name="mic" />{rec === 'working' ? 'Listening back' : 'Use mic'}</button>)}
        {!typing && only !== 'say' && <button type="button" class="link" onClick={() => setTyping(true)}>Type instead</button>}
        {children}
      </div>
      {trouble && <p class="trouble" role="status">{trouble === 'denied' ? 'The microphone is blocked for this page. That’s fine: say it aloud anyway, or type it.' : trouble === 'nomic' ? 'No microphone was found. Say it aloud anyway, or type it.' : 'Nothing came through.'}</p>}
      {only === 'say' && !willRecognize() && <p class="hint">Nothing here can transcribe you, so you’ll hear yourself back beside the model.</p>}
    </div>
  );
}

export function PlayBack({ url }: { url: string }) {
  const on = usePlaying(url);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return <button type="button" class={`play with-label ${on ? 'on' : ''}`} onClick={() => (on ? stop() : playUrl(url, url))}><Icon name={on ? 'stop' : 'play'} fill /><span>You</span></button>;
}
