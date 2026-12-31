/** Where the learner speaks or types. It knows nothing about right and wrong. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { learner, setDraft } from './state.ts';
import { HangulField } from './input.tsx';
import { copiedSound } from '../lang/ko/ime.ts';
import { heardPart, needsRoom } from '../lang/ko/utterance.ts';
import { Icon } from './parts.tsx';
import { Mic, willRecognize } from './mic.ts';
import { play, playUrl, setCapture, stop, usePlaying } from './audio.ts';

export type How = 'type' | 'say';
type Mode = 'speak' | 'quiet' | 'type';
// Respect the decision once for this visit. A new page load starts with
// speech again and does not mistake a quiet room for a loss of ability.
let thisVisit: Mode = 'speak';
interface Props {
  id: string;
  busy?: boolean;
  onSend: (text: string, how: How) => void;
  /** Recorded, but nothing here can turn it into text. */
  onVoice: (url: string | null) => void;
  onFirst?: () => void;
  onInterrupt?: () => void;
  model?: string;
  allowPauses?: boolean;
  onPaste?: () => void;
  autoFocus?: boolean;
  only?: How;
  resumeTyping?: boolean;
  transient?: boolean;
  onPass?: () => void;
  onPieces?: () => void;
  examples?: (canSelect: boolean, idle: boolean) => ComponentChildren;
  afterActions?: (canSelect: boolean) => ComponentChildren;
  children?: ComponentChildren;
}

export function Answer({ id, busy, onSend, onVoice, onFirst, onInterrupt, autoFocus, only, resumeTyping, transient, onPass, onPieces, examples, afterActions, children, model, allowPauses, onPaste }: Props) {
  const [text, setText] = useState(() => transient ? '' : learner().drafts[id] ?? '');
  const [fragment,setFragment] = useState('');
  const multi = allowPauses || needsRoom(model);
  // Being able to read Hangul tells us nothing about wanting to type.
  const [mode, setMode] = useState<Mode>(() => only === 'say' ? 'speak' : only === 'type' || text || resumeTyping ? 'type' : thisVisit);
  const choose = (next: Mode) => { if (!only) thisVisit = next; setMode(next); };
  const [rec, setRec] = useState<'idle' | 'starting' | 'on' | 'working'>('idle'), [trouble, setTrouble] = useState<'' | 'denied' | 'nomic' | 'silent'>('');
  const mic = useRef<Mic | null>(null), meter = useRef<HTMLSpanElement>(null);
  const release = () => { mic.current = null; setCapture(false); };
  const cancel = () => { mic.current?.cancel(); release(); onInterrupt?.(); setRec('idle'); };
  useEffect(() => () => { if (mic.current) { mic.current.cancel(); release(); } }, []);
  useEffect(() => {
    if (rec === 'idle') return;
    const away = () => { if (document.hidden && mic.current) cancel(); };
    document.addEventListener('visibilitychange', away);
    return () => document.removeEventListener('visibilitychange', away);
  }, [rec]);
  useEffect(() => { if (rec !== 'on') return; let raf = 0; const t = () => { meter.current?.style.setProperty('--level', String(mic.current?.level ?? 0)); raf = requestAnimationFrame(t); }; t(); return () => cancelAnimationFrame(raf); }, [rec]);

  const sound = copiedSound(model,text);
  const edit = (v:string) => { setText(v); if (!transient) setDraft(id,v); };
  const send = () => {
    const t = text.trim();
    if (!t || busy || mic.current) return;
    if (sound && model) { onPaste?.(); edit(model); return; }
    // The owner clears a completed turn. Keep the draft through feedback
    // so fixing one vowel never means retyping a whole introduction.
    onSend(t,'type');
  };
  const failed = (why: 'denied' | 'nomic' | 'silent') => { release(); onInterrupt?.(); setRec('idle'); setTrouble(why); if (mode === 'speak' && why !== 'silent') choose('quiet'); };
  const end = async (m: Mic) => {
    if (mic.current !== m || !m.onQuiet) return;
    m.onQuiet = undefined;
    setRec('working');
    const h = await m.stop().catch(() => { m.cancel(); return null; });
    if (mic.current !== m) { if (h?.ok && h.url) URL.revokeObjectURL(h.url); return; }
    if (!h || !h.ok) return failed(h?.why ?? 'nomic');
    if (!h.text && !h.url) return failed('silent');
    release();
    setRec('idle');
    if (h.text && heardPart(model,h.text)) {
      onInterrupt?.(); setFragment(h.text); return;
    }
    if (h.text) onSend(h.text, 'say'); else onVoice(h.url);
  };
  const begin = async () => {
    if (mic.current || busy) return;
    setCapture(true); onFirst?.(); setTrouble(''); setFragment(''); setRec('starting');
    const m = new Mic(); mic.current = m; m.onQuiet = () => void end(m);
    const r = await m.start(multi);
    if (mic.current !== m) return m.cancel();
    if (!r.ok) return failed(r.why);
    choose('speak'); setRec('on');
  };
  const canType = only !== 'say' || trouble === 'denied' || trouble === 'nomic';
  const quiet = mode !== 'speak', typing = mode === 'type';
  if (fragment && rec === 'idle') return <div class="answer part-heard">
    <p role="status">I heard part of the example. <span lang="ko">{fragment}</span></p>
    <p class="hint">You can pause between sentences. Press Done speaking after the whole reply.</p>
    <div class="ways">
      <button type="button" class="mic" onClick={begin}><Icon name="mic" />Say it again</button>
      <button type="button" class="link" onClick={() => { setFragment(''); onSend(fragment,'say'); }}>Send the shorter reply</button>
      <button type="button" class="link" onClick={() => {setFragment(''); choose('quiet');}}>Without a mic</button>
    </div>
  </div>;
  return (
    <div class="answer">
      {examples?.(quiet && rec === 'idle' && !busy, rec === 'idle' && !busy)}
      {trouble && <p class="trouble" role="status">{trouble === 'denied' ? 'The microphone is blocked for this page.' : trouble === 'nomic' ? 'No microphone is available.' : 'Nothing came through. Try again when you’re ready.'}</p>}
      {typing && rec === 'idle' && (
        <div class="type-row">
          <HangulField id={`a-${id}`} label="Your answer in Korean" value={text} model={model} sound={sound} onPaste={onPaste} onChange={edit} onEnter={send} onFirst={onFirst} autoFocus={autoFocus || !trouble} />
          <button type="button" class="btn" disabled={!text.trim() || busy} onClick={send}>{sound ? 'Use Hangul' : 'Send reply'}</button>
        </div>
      )}
      <div class="ways answer-actions" role="group" aria-label="Your reply">
        {mode === 'quiet' && rec === 'idle' && canType && <button type="button" autoFocus class="btn type-instead" onClick={() => choose('type')}><Icon name="keys" />Type instead</button>}
        {quiet && rec === 'idle' && onPass && <button type="button" class="link skip-reply" onClick={onPass}>{typing ? 'Skip writing' : 'Skip speaking'}</button>}
        {only !== 'type' && (rec === 'on'
          ? <button type="button" class="mic on" autoFocus onClick={() => mic.current?.onQuiet?.()}><span class="meter" ref={meter} /><Icon name="stop" fill />Done speaking</button>
          : <button type="button" class={quiet && canType && rec === 'idle' ? 'link retry-mic' : 'mic'} disabled={rec !== 'idle' || busy} onClick={begin}><Icon name="mic" />{rec === 'starting' ? 'Starting mic…' : rec === 'working' ? 'Listening back…' : trouble ? 'Try mic again' : 'Speak with mic'}</button>)}
        {rec === 'idle' ? <>
          {!quiet && (canType || onPass) && <button type="button" class="link without-mic" disabled={busy} onClick={() => choose('quiet')}>Without a mic</button>}
          {typing && onPieces && <button type="button" class="link" onClick={onPieces}>Build it from pieces</button>}
          {children}
        </> : <>
          <span role="status">{rec === 'on' ? multi ? 'Take your time. Press Done speaking at the end.' : 'Listening…' : rec === 'starting' ? 'Waiting for microphone access' : 'Mic off'}</span>
          <button type="button" class="link" onClick={cancel}>Cancel</button>
        </>}
      </div>
      {rec === 'idle' && !busy && afterActions?.(quiet)}
      {only !== 'type' && !quiet && !willRecognize() && rec === 'idle' && <p class="hint">You can listen back to your recording.</p>}
    </div>
  );
}

export function PlayBack({ url, then }: { url: string; then?: string }) {
  const on = usePlaying(url);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; URL.revokeObjectURL(url); };
  }, [url]);
  const listen = async () => {
    if (on) { stop(); return; }
    const heard = await playUrl(url,url);
    if (then && heard === 'ended' && alive.current) await play(then,'you');
  };
  return <button type="button" class={`play with-label ${on ? 'on' : ''}`} onClick={listen}><Icon name={on ? 'stop' : 'play'} fill /><span>{on ? 'Stop' : then ? 'Play both' : 'My recording'}</span></button>;
}
