/** A text field that can type Hangul by itself, with a keyboard to look at while the layout is still new. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Composer, LAYOUT, LAYOUT_SHIFT, strokes, typingHint, isSyllable, isJamo } from '../lang/ko/index.ts';
import { setPrefs, useLearner } from './state.ts';
import { Icon } from './parts.tsx';

const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
interface Props { value: string; onChange: (v: string) => void; onEnter: () => void; onFirst?: () => void; label: string; placeholder?: string; autoFocus?: boolean; korean?: boolean; id?: string; model?:string; sound?:boolean; onPaste?:()=>void }

export function HangulField({ value, onChange, onEnter, onFirst, label, placeholder, autoFocus, id, model, sound, onPaste, editing }: Props & { editing?:boolean }) {
  const { prefs } = useLearner(), here = prefs.typing === 'app';
  const field = useRef<HTMLInputElement>(null), comp = useRef(new Composer()), frame = useRef({ before: '', after: '' });
  const caret = useRef<number | null>(null), [shift, setShift] = useState(false), [board, setBoard] = useState(!!model || prefs.reads !== 'yes'), [lit, setLit] = useState('');
  const hint = here && board && model ? typingHint(model,value) : undefined;
  const next = hint?.kind === 'next' ? hint.key : undefined;
  const noteId = id && here && board ? `${id}-keys` : undefined;
  useLayoutEffect(() => { if (caret.current !== null && field.current) { field.current.setSelectionRange(caret.current, caret.current); caret.current = null; } });
  useEffect(() => { if (autoFocus) field.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (!value || value === model) comp.current.reset(); }, [value,model]);

  const put = (text: string) => { const { before, after } = frame.current; caret.current = before.length + text.length; onChange(before + text + after); };
  const begin = () => {
    if (comp.current.active) return;
    const el = field.current!;
    const a = el.selectionStart ?? value.length, b = el.selectionEnd ?? a;
    const last = value[a-1];
    const resume = a === b && a === value.length && last && (isSyllable(last) || isJamo(last));
    frame.current = { before: value.slice(0, resume ? a-1 : a), after: value.slice(b) };
    if (resume) strokes(last).forEach(j => comp.current.push(j));
  };
  const press = (jamo: string) => {
    onFirst?.(); begin();
    put(comp.current.push(jamo));
  };
  const useText = (v:string) => {
    onFirst?.(); onPaste?.(); comp.current.reset(); caret.current=v.length;
    onChange(v); field.current?.focus();
  };
  const insertSpace = () => {
    const el = field.current!;
    onFirst?.(); comp.current.reset();
    frame.current = {before:value.slice(0,el.selectionStart ?? value.length),after:value.slice(el.selectionEnd ?? value.length)};
    put(' '); el.focus();
  };
  const back = () => {
    const el = field.current!;
    begin();
    if (comp.current.active) put(comp.current.back());
    else {
      const a = el.selectionStart ?? value.length, b = el.selectionEnd ?? a;
      frame.current = {before:value.slice(0, a === b ? Math.max(0,a-1) : a),after:value.slice(b)};
      put('');
    }
    el.focus();
  };
  const down = (e: KeyboardEvent) => {
    if (e.key === 'Shift') setShift(true);
    if (e.key === ' ' && e.shiftKey) { e.preventDefault(); comp.current.reset(); setPrefs({ typing: here ? 'system' : 'app' }); return; }
    if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); comp.current.reset(); onEnter(); return; }
    const native = e.isComposing || e.keyCode === 229 || e.ctrlKey || e.metaKey || e.altKey;
    if (!here || native) { if (!['Shift'].includes(e.key)) comp.current.reset(); return; }
    if (hint?.kind==='literal' && hint.text.startsWith(e.key) && field.current?.selectionStart===value.length) {
      comp.current.reset(); return;
    }
    const jamo = (e.shiftKey ? LAYOUT_SHIFT : LAYOUT)[e.code];
    if (jamo) { e.preventDefault(); setLit(e.code); press(jamo); return; }
    if (e.key === 'Backspace') { e.preventDefault(); back(); return; }
    if (e.key !== 'Shift') comp.current.reset();
  };
  return (
    <div class="hangul-field">
      <div class="field-row">
        <input ref={field} id={id} class="ko" lang="ko" value={value} placeholder={placeholder} aria-label={label} autocomplete="off" autocapitalize="off" spellcheck={false}
          aria-describedby={noteId} onPaste={onPaste} onDrop={onPaste}
          onInput={(e) => { onFirst?.(); comp.current.reset(); onChange(e.currentTarget.value); }} onKeyDown={down} onKeyUp={(e) => { if (e.key === 'Shift') setShift(false); setLit(''); }}
          onMouseDown={() => comp.current.reset()} onBlur={() => { comp.current.reset(); setShift(false); }} />
        <button type="button" class={`mode ${here ? 'on' : ''}`} aria-pressed={here} title={here ? 'Your keys type Hangul. Press for your own keyboard (Shift + Space)' : 'Press to type Hangul with any keyboard (Shift + Space)'}
          onMouseDown={(e) => e.preventDefault()} onClick={() => { comp.current.reset(); setPrefs({ typing: here ? 'system' : 'app' }); field.current?.focus(); }}>{here ? '한' : 'A'}</button>
        {here && <button type="button" class={`mode ${board ? 'on' : ''}`} aria-pressed={board} aria-label="Show the Korean keyboard" title="Show the Korean keyboard" onMouseDown={(e) => e.preventDefault()} onClick={() => setBoard(!board)}><Icon name="keys" /></button>}
      </div>
      {sound && <p class="key-guide" role="status">You typed the pronunciation. “Use Hangul” puts the example into your reply so you can check it.</p>}
      {here && board && !sound && <>
        <div class="key-guide" id={noteId} aria-live="polite">
          {hint?.kind === 'next' ? <>
            <span>{value ? 'Next' : 'Type the highlighted keys for'} <b lang="ko">{hint.syllable === ' ' ? 'a space' : hint.syllable}</b></span>
            {hint.keys.map((k,i) => {
              const label = <>{k.shift && 'Shift + '}{k.code === 'Space' ? 'Space' : k.code.slice(3)} <span lang="ko">{k.j}</span></>;
              return i !== hint.index ? <kbd key={i} class={i < hint.index ? 'used' : ''}>{label}</kbd> :
                <button type="button" key={i} class="next" onMouseDown={e => e.preventDefault()} onClick={() => {
                  const el = field.current!; el.focus(); el.setSelectionRange(value.length,value.length);
                  comp.current.reset(); onPaste?.();
                  if (k.code === 'Space') insertSpace(); else press(k.j);
                  setShift(false);
                }}>{label}</button>;
            })}
            {hint.key.shift && <span class="shift-tip">Hold Shift and press {hint.key.code.slice(3)}, or click the highlighted key above.</span>}
          </> : hint?.kind === 'shift' ? <>
            <span>For <b lang="ko">{hint.key.j}</b> hold Shift and press {hint.key.code.slice(3)}.</span>
            <button type="button" class="link fix-shift" onClick={() => useText(hint.text)}>Change {hint.got} to {hint.key.j}</button>
          </> : hint?.kind === 'literal' ?
            <>This part stays as written. <button type="button" class="link" onClick={() => useText(value+hint.text)}>Insert {hint.text}</button></> :
          hint?.kind === 'different' && !editing ?
            <>{hint.prefix ? <><span>Your reply differs from the example.</span>
              <button class="link" type="button" onClick={() => useText(hint.prefix)}>Go back to “{hint.prefix}”</button></> :
              <>The small letters show the sound. <button class="link" type="button" onClick={() => { comp.current.reset(); field.current?.select(); }}>Select all to try again</button></>}</> :
            hint?.kind === 'complete' ? 'That’s the spelling in the example.' : 'Each key types a Korean letter. Use the layout below.'}
        </div>
        <div class="board" aria-hidden="true">
          {ROWS.map(r => <div key={r}>{[...r].map(k => {
            const code = `Key${k}`, j = (shift ? LAYOUT_SHIFT : LAYOUT)[code];
            return <button type="button" tabIndex={-1} key={k}
              class={`${lit === code ? 'lit' : ''} ${j >= 'ㅏ' ? 'vowel' : ''} ${next?.code === code && next.j === j ? 'next' : ''}`}
              onMouseDown={e => e.preventDefault()} onClick={() => { field.current?.focus(); press(j); setShift(false); }}>
              <b class="ko">{j}</b><i>{k.toLowerCase()}</i></button>;
          })}{r === ROWS[2] && <button type="button" tabIndex={-1} class={`shift ${shift ? 'lit' : next?.shift ? 'next' : ''}`} onMouseDown={e => e.preventDefault()} onClick={() => setShift(!shift)}>shift</button>}</div>)}
          <div class="editing">
            <button type="button" tabIndex={-1} class={next?.code === 'Space' ? 'next' : ''} onMouseDown={e => e.preventDefault()} onClick={insertSpace}>Space</button>
            <button type="button" tabIndex={-1} onMouseDown={e => e.preventDefault()} onClick={back}>Backspace</button>
          </div>
        </div>
      </>}
    </div>
  );
}
