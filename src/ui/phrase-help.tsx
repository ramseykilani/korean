import { useState } from 'preact/hooks';
import { alignedPieces, fromIdea, knownParts, type Piece } from '../course/en-ko/frames.ts';
import { hasHangul } from '../lang/ko/hangul.ts';
import { Ko, Play } from './parts.tsx';
import { useStatus } from './state.ts';

export function PhraseParts({line}:{line: {ko:string; en:string; idea?:string; pieces?:Piece[]}}) {
  const pieces = alignedPieces(line.ko,line.pieces) ?? alignedPieces(line.ko,fromIdea(line.idea || line.en || '')?.pieces);
  if (!pieces) return null;
  return <details class="phrase-parts">
    <summary>How the parts fit</summary>
    <ol>{pieces.map((piece,i)=><li key={i}>
      <Play text={piece.ko} who="you" />
      <div><Ko line={piece} guide /><span>{piece.en}</span></div>
    </li>)}</ol>
  </details>;
}

interface HelpProps {
  idea:string;
  save?:boolean;
  use:(phrase:Piece & {source:'own'|'frame'; idea:string; pieces?:Piece[]})=>void;
}

/** If we can't supply the complete Korean, keep the learner's English.
 * A known piece is labelled as a piece. Sharing a question is opt-in. */
export function TranslationHelp({idea,use,save}:HelpProps) {
  const st=useStatus();
  const [korean, setKorean]=useState(''), [copied,setCopied]=useState(false);
  const parts=knownParts(idea);
  const covered=parts.filter(p=>p.line);
  const copy=async () => {
    const question=`How would I say the following in everyday polite Korean? Keep all the details and the same meaning. Give the Korean alone on the first line, followed by pronunciation and a plain English explanation.\n\n${idea}`;
    try { await navigator.clipboard.writeText(question); setCopied(true); }
    catch { window.prompt('Copy this question',question); }
  };
  return <div class="translation-help">
    {covered.length>0 && <div class="known-parts">
      <p>I can translate these parts separately. The full thought is still above.</p>
      {covered.map(({line,text},i)=>line && <div class="ways" key={i}>
        <Play text={line.ko} who="you" />
        <button type="button" class="link" onClick={()=>use({ko:line.ko,en:line.en,pieces:line.pieces,source:'frame',idea:text})}>{save ? 'Save and practise' : 'Use'} just “{text}”</button>
      </div>)}
    </div>}
    {!st.llm && st.signIn && !st.user && <p><a href="#/you">Sign in for help from AI</a> with the full reply.</p>}
    <details>
      <summary>Use a translation of your own</summary>
      <p>Bring back the Korean from a friend or your usual AI. You can hear it and practise it here.</p>
      <button class="link" type="button" onClick={copy}>{copied ? 'Question copied' : 'Copy my question'}</button>
      <label>Korean for your full reply
        <input lang="ko" value={korean} onInput={e=>setKorean(e.currentTarget.value)} autocomplete="off" />
      </label>
      <button class="btn small" type="button" disabled={!hasHangul(korean) || korean.length>400}
        onClick={()=>use({ko:korean.trim(),en:idea,idea,source:'own'})}>{save ? 'Save and practise my translation' : 'Use my translation'}</button>
    </details>
  </div>;
}
