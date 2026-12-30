import { useEffect, useRef, useState } from 'preact/hooks';
import { LETTER_PARTS, type LetterPart } from '../../course/en-ko/letters.ts';
import { itemById } from '../../course/en-ko/index.ts';
import { freshCue } from '../../core/select.ts';
import { join, pronounce } from '../../lang/ko/index.ts';
import type { GetCue } from '../../core/types.ts';
import { learner, setPrefs, useLearner } from '../state.ts';
import { play, stop } from '../audio.ts';
import { Catch } from '../steps.tsx';
import { Play } from '../parts.tsx';
import { Cloth } from '../cloth.tsx';
import { Mixed } from '../margin.tsx';

export function Letters({ part }: { part?: string }) {
  const l = useLearner(), p = LETTER_PARTS.find((x) => x.id === part) ?? LETTER_PARTS[0], i = LETTER_PARTS.indexOf(p), next = LETTER_PARTS[i + 1];
  useEffect(() => () => stop(), [p.id]);
  return (
    <main class="page letters">
      <div class="strip"><Cloth name="letters" w={120} h={900} size={62} bold={0.42} /><p class="ko vertical" lang="ko" aria-hidden="true">한글</p></div>
      <div class="script">
        <nav class="tabs" aria-label="Pages about Hangul">{LETTER_PARTS.map((x) => <a key={x.id} href={`#/letters/${x.id}`} aria-current={x.id === p.id ? 'page' : undefined}>{x.title}</a>)}</nav>
        <header><h1>{p.title}</h1><p class="lead">{p.lead}</p></header>
        {p.body.map((b) => <p class="prose" key={b}><Mixed text={b} /></p>)}
        {p.letters && <div class="letter-grid">{p.letters.map((x) => (
          <div class="letter" key={x.j}>
            <button class="glyph ko" lang="ko" onClick={() => void play(x.j, 'letters')} aria-label={`Hear ${x.j}`}>{x.j}</button>
            <p><b>{x.hear}</b> {x.like}</p>
            {x.word && <p class="eg"><Play text={x.word[0]} who="letters" /><span class="ko" lang="ko">{x.word[0]}</span> {x.word[1]}</p>}
          </div>))}</div>}
        {p.builder && <Builder key={p.id} b={p.builder} />}
        {p.flow?.map((f) => <section class="flow" key={f.rule}><h2><Mixed text={f.rule} /></h2><ul>{f.pairs.map(([ko, en]) => <li key={ko}><Play text={ko} who="letters" /><span class="ko" lang="ko">{ko}</span><span class="ko spoken" lang="ko">[{pronounce(ko)}]</span><span class="en">{en}</span></li>)}</ul></section>)}
        <Try key={`try-${p.id}`} item={p.item} />
        <footer class="ways">{next ? <a class="btn" href={`#/letters/${next.id}`}>{next.title}</a> : <a class="btn" href="#/scenes">On to the scenes</a>}
          {l.prefs.reads !== 'yes' && <button class="link" onClick={() => setPrefs({ reads: 'yes', roman: false })}>I can read Hangul now</button>}<a class="link" href="#/">Leave it there</a></footer>
      </div>
    </main>
  );
}

function Builder({ b }: { b: NonNullable<LetterPart['builder']> }) {
  const [on, setOn] = useState(b.on[0]), [v, setV] = useState(b.v[0]), [co, setCo] = useState(''), syl = join({ on, v, co });
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } void play(syl, 'letters'); }, [syl]);
  const Row = ({ list, now, set, label }: { list: string[]; now: string; set: (x: string) => void; label: string }) => <div class="keys" role="group" aria-label={label}>{list.map((x) => <button key={x || 'none'} class="key ko" aria-pressed={now === x} onClick={() => set(x)}>{x || 'none'}</button>)}</div>;
  return (
    <section class="builder"><button class="block ko" lang="ko" onClick={() => void play(syl, 'letters')} aria-label={`Hear ${syl}`}>{syl}</button>
      <div><p>First</p><Row list={b.on} now={on} set={setOn} label="First consonant" /><p>Vowel</p><Row list={b.v} now={v} set={setV} label="Vowel" />{b.co && <><p>Underneath</p><Row list={['', ...b.co]} now={co} set={setCo} label="Final consonant" /></>}</div></section>
  );
}

function Try({ item }: { item: string }) {
  const it = itemById(item)!, [n, setN] = useState(0), [done, setDone] = useState(false), seen = useRef<{ cue: string }[]>([]);
  const cue = useRef<GetCue | null>(null);
  if (!cue.current && n > 0) { cue.current = freshCue(it.get, learner(), item, seen.current, Math.random, true); seen.current.unshift({ cue: cue.current.id }); }
  const more = () => { cue.current = null; setDone(false); setN(n + 1); };
  if (!cue.current) return <section class="try"><button class="btn" onClick={more}>{it.get[0].look ? 'Try reading something' : 'Try your ear'}</button></section>;
  const c = cue.current;
  return <section class="try" key={n}><Catch id={c.id} item={item} skill={c.look ? 'read' : 'hear'} line={c.line} ask={c.ask} choices={c.choices} look={c.look} onDone={() => setDone(true)} />{done && <div class="ways"><Play text={c.line.ko} who={c.line.who} label="Hear it" /><button class="btn" autoFocus onClick={more}>Another</button></div>}</section>;
}
