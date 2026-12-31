import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { contrasts, LETTER_PARTS, type LetterPart } from '../../course/en-ko/letters.ts';
import { itemById } from '../../course/en-ko/index.ts';
import { freshCue } from '../../core/select.ts';
import { join, pronounce } from '../../lang/ko/index.ts';
import type { GetCue } from '../../core/types.ts';
import { change, learner } from '../state.ts';
import { play, playKey, stop, usePlaying } from '../audio.ts';
import { Catch } from '../steps.tsx';
import { Icon, Ko, Play } from '../parts.tsx';
import { Cloth } from '../cloth.tsx';
import { Mixed } from '../margin.tsx';

export function Letters({ part }: { part?: string }) {
  const l = learner();
  const p = LETTER_PARTS.find(x => x.id === (part || l.letters?.part || l.lettersEnd)) ?? LETTER_PARTS[0];
  return <Sounds key={p.id} p={p} />;
}

function Sounds({ p }: { p: LetterPart }) {
  const next = LETTER_PARTS[LETTER_PARTS.indexOf(p)+1], item = itemById(p.item)!;
  const pair = contrasts[p.item].map(ko => item.get.find(c => c.line.ko === ko)!);
  const size = p.id === 'lt-vowels' ? 2 : 3;
  const count = p.flow?.length ?? Math.ceil((p.letters?.length ?? 0)/size);
  const compare = count + Number(!!p.builder), question = compare+1;
  const prior = learner().letters, saved = prior?.part === p.id ? prior : undefined;
  const [at, setAt] = useState(() => !saved && learner().lettersEnd === p.id ? question+1 : Math.max(0,Math.min(saved?.at ?? 0, question)));
  const [cue] = useState(() => pair.find(c => c.id === saved?.cue) ?? freshCue(pair,learner(),p.item,[],Math.random,true));
  const group = p.letters?.slice(at*size,(at+1)*size), flow = p.flow?.[at];
  useEffect(() => () => stop(), []);
  useEffect(() => {
    if (!group?.length) return;
    let here = true;
    const run = async () => {
      for (const sound of group) {
        if (!here || await play(sound.j, 'letters') !== 'ended') break;
      }
    };
    void run();
    return () => { here = false; };
  },[at]);
  useLayoutEffect(() => {
    window.scrollTo(0,0);
    if (at > question && learner().lettersEnd === p.id && !learner().letters) return;
    change(l => ({ ...l, letters:at <= question ? { part:p.id,at,cue:cue.id,touched:Date.now() } : undefined,
      lettersEnd:at > question ? p.id : undefined }));
  },[at]);
  const step = (i:number) => { stop(); setAt(i); };
  return <main class="page lesson letters">
    <header class="setting"><Cloth name="letters" w={88} h={64} size={23} bold={.48} />
      <h1>{p.title}</h1><a class="link leave" href="#/"><Icon name="pause" />{at <= question ? 'Pause here' : 'Back home'}</a>
    </header>
    <div class="exchange" key={at}>
      {at < count && <><p class="situation">{p.lead} {group && 'Listen to each sound.'}</p>
        {group && <div class="letter-grid">{group.map(x => <div class="letter" key={x.j}>
          <SoundButton text={x.j} />
          <p><b>{x.hear}</b> {x.like}</p>
          {x.word && <p class="eg"><Play text={x.word[0]} who="letters" /><span class="ko" lang="ko">{x.word[0]}</span> {x.word[1]}</p>}
        </div>)}</div>}
        {flow && <section class="flow"><h2><Mixed text={flow.rule} /></h2><ul>{flow.pairs.map(([ko,en]) =>
          <li key={ko}><Play text={ko} who="letters" /><span class="ko" lang="ko">{ko}</span><span class="ko spoken" lang="ko">[{pronounce(ko)}]</span><span class="en">{en}</span></li>)}</ul></section>}
      </>}
      {at === count && p.builder && <><p class="situation">Change one letter. Listen to what happens to the syllable.</p><Builder b={p.builder} /></>}
      {at === compare && <Compare pair={pair} />}
      {at === question && <Catch id={cue.id} item={item.id} line={cue.line} skill={cue.look ? 'read':'hear'} look={cue.look}
        ask={cue.look ? 'Which word is this?' : 'Which word did you hear?'}
        choices={pair.map(c => ({en:cue.look ? c.line.en : `${c.line.ko} · ${c.line.en}`,right:c.id === cue.id}))}
        onDone={() => step(at+1)} />}
      {at < question && <div class="ways sound-next">
        <button class="btn" onClick={() => step(at+1)}>{at === compare ? (cue.look ? 'Read one of them' : 'Listen for one of them')
          : at+1 === compare ? 'Hear two words' : at+1 === count ? 'Build a syllable' : flow ? 'Next sound change' : 'Next sounds'} <Icon name="next" /></button>
        {at > 0 && <button class="link" onClick={() => step(at-1)}>Back</button>}
      </div>}
      {at > question && <section class="finish"><h2>{p.title}</h2>
        <div class="ways">{next ? <a class="btn" href={`#/letters/${next.id}`}>Next · {next.title}</a> : <a class="btn" href="#/">Back to lessons</a>}
          <button class="link" onClick={() => step(0)}>Hear these sounds again</button></div></section>}
      {at !== question && <details class="earlier"><summary>How it works</summary>{p.body.map(b => <p class="prose" key={b}><Mixed text={b} /></p>)}</details>}
      <details class="earlier"><summary>Other sounds</summary>
        <nav class="tabs" aria-label="Pages about Hangul">{LETTER_PARTS.map(x => <a key={x.id} href={`#/letters/${x.id}`} aria-current={x.id===p.id?'page':undefined}>{x.title}</a>)}</nav>
      </details>
    </div>
  </main>;
}

function SoundButton({ text }: { text:string }) {
  const on = usePlaying(playKey(text,'letters'));
  return <button class={`glyph ko${on ? ' on' : ''}`} lang="ko" onClick={() => on ? stop() : void play(text,'letters')} aria-label={`${on ? 'Stop' : 'Hear'} ${text}`}>
    {text}<Icon name={on ? 'stop' : 'play'} fill />
  </button>;
}

function Compare({ pair }: { pair: GetCue[] }) {
  useEffect(() => {
    let here = true;
    void play(pair[0].line.ko,pair[0].line.who).then(status => {
      if (here && status === 'ended') void play(pair[1].line.ko,pair[1].line.who);
    });
    return () => { here=false; stop(); };
  }, []);
  return <section class="compare-sounds"><p class="situation">Listen to these two words. Follow the letters as you hear them.</p>
    <ul class="models">{pair.map(c => <li key={c.id}><Play text={c.line.ko} who={c.line.who} />
      <div><Ko line={c.line} guide /><span class="en">{c.line.en}</span></div>
    </li>)}</ul></section>;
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
