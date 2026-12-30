/** A text field that can type Hangul by itself, with a keyboard to look at while the layout is still new. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Composer, LAYOUT, LAYOUT_SHIFT } from '../lang/ko/index.ts';
import { setPrefs, useLearner } from './state.ts';
import { Icon } from './parts.tsx';

const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
interface Props { value: string; onChange: (v: string) => void; onEnter: () => void; onFirst?: () => void; label: string; placeholder?: string; autoFocus?: boolean; korean?: boolean; id?: string }

export function HangulField({ value, onChange, onEnter, onFirst, label, placeholder, autoFocus, id }: Props) {
  const { prefs } = useLearner(), here = prefs.typing === 'app';
  const field = useRef<HTMLInputElement>(null), comp = useRef(new Composer()), frame = useRef({ before: '', after: '' });
  const caret = useRef<number | null>(null), [shift, setShift] = useState(false), [board, setBoard] = useState(prefs.reads !== 'yes'), [lit, setLit] = useState('');
  useLayoutEffect(() => { if (caret.current !== null && field.current) { field.current.setSelectionRange(caret.current, caret.current); caret.current = null; } });
  useEffect(() => { if (autoFocus) field.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (!value) comp.current.reset(); }, [value]);

  const put = (text: string) => { const { before, after } = frame.current; caret.current = before.length + text.length; onChange(before + text + after); };
  const press = (jamo: string) => {
    const el = field.current!; onFirst?.();
    if (!comp.current.active) { const a = el.selectionStart ?? value.length, b = el.selectionEnd ?? a; frame.current = { before: value.slice(0, a), after: value.slice(b) }; }
    put(comp.current.push(jamo));
  };
  const down = (e: KeyboardEvent) => {
    if (e.key === 'Shift') setShift(true);
    if (e.key === ' ' && e.shiftKey) { e.preventDefault(); comp.current.reset(); setPrefs({ typing: here ? 'system' : 'app' }); return; }
    if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); comp.current.reset(); onEnter(); return; }
    const native = e.isComposing || e.keyCode === 229 || e.ctrlKey || e.metaKey || e.altKey;
    if (!here || native) { if (!['Shift'].includes(e.key)) comp.current.reset(); return; }
    const jamo = (e.shiftKey ? LAYOUT_SHIFT : LAYOUT)[e.code];
    if (jamo) { e.preventDefault(); setLit(e.code); press(jamo); return; }
    if (e.key === 'Backspace' && comp.current.active) { e.preventDefault(); const t = comp.current.back(); put(t); return; }
    if (e.key !== 'Shift') comp.current.reset();
  };
  return (
    <div class="hangul-field">
      <div class="field-row">
        <input ref={field} id={id} class="ko" lang="ko" value={value} placeholder={placeholder} aria-label={label} autocomplete="off" autocapitalize="off" spellcheck={false}
          onInput={(e) => { onFirst?.(); comp.current.reset(); onChange(e.currentTarget.value); }} onKeyDown={down} onKeyUp={(e) => { if (e.key === 'Shift') setShift(false); setLit(''); }}
          onMouseDown={() => comp.current.reset()} onBlur={() => { comp.current.reset(); setShift(false); }} />
        <button type="button" class={`mode ${here ? 'on' : ''}`} aria-pressed={here} title={here ? 'Your keys type Hangul. Press for your own keyboard (Shift + Space)' : 'Press to type Hangul with any keyboard (Shift + Space)'}
          onMouseDown={(e) => e.preventDefault()} onClick={() => { comp.current.reset(); setPrefs({ typing: here ? 'system' : 'app' }); field.current?.focus(); }}>{here ? '한' : 'A'}</button>
        {here && <button type="button" class={`mode ${board ? 'on' : ''}`} aria-pressed={board} aria-label="Show the Korean keyboard" title="Show the Korean keyboard" onMouseDown={(e) => e.preventDefault()} onClick={() => setBoard(!board)}><Icon name="keys" /></button>}
      </div>
      {here && board && (
        <div class="board" aria-hidden="true">
          {ROWS.map((r) => <div key={r}>{[...r].map((k) => { const code = `Key${k}`; return <button type="button" tabIndex={-1} key={k} class={`${lit === code ? 'lit' : ''} ${LAYOUT[code] >= 'ㅏ' ? 'vowel' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => { field.current?.focus(); press((shift ? LAYOUT_SHIFT : LAYOUT)[code]); }}><b class="ko">{(shift ? LAYOUT_SHIFT : LAYOUT)[code]}</b><i>{k.toLowerCase()}</i></button>; })}{r === ROWS[2] && <button type="button" tabIndex={-1} class={`shift ${shift ? 'lit' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => setShift(!shift)}>shift</button>}</div>)}
        </div>
      )}
    </div>
  );
}
