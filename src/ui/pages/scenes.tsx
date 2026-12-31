import { useState } from 'preact/hooks';
import { ITEMS, PARTS, SCENES } from '../../course/en-ko/index.ts';
import { sceneState } from '../../core/select.ts';
import { declare, skillsOf } from '../../core/evidence.ts';
import { change, openScene, useLearner } from '../state.ts';
import { go } from '../route.ts';
import { Cloth } from '../cloth.tsx';

const WORDS = { new: '', open: 'Part way through', visited: 'You’ve been here', known: 'You know this' };
export function Scenes() {
  const l = useLearner(), [adjust, setAdjust] = useState(false);
  const know = (id: string, on: boolean) => change((x) => ITEMS.filter((i) => i.scene === id).reduce((a, i) => declare(a, i.id, skillsOf(i), on ? 'know' : undefined), x));
  return (
    <main class="page scenes">
      <header class="page-head"><h1>Choose a lesson</h1><p>Start anywhere. You can come back to your other lessons.</p>
        <div class="ways"><a class="link" href="#/letters">Explore the sounds of Hangul</a>
          <button class="link" aria-pressed={adjust} onClick={() => setAdjust(!adjust)}>{adjust ? 'Done' : 'Mark familiar lessons'}</button></div>
        {adjust && <p>Mark a lesson to skip it in recommendations across all skills. For individual skills, use <a href="#/you">Practice history</a>.</p>}
      </header>
      {PARTS.map((p) => (
        <section class="part" key={p.id}>
          <header><h2>{p.title}</h2><p class="ko" lang="ko">{p.own}</p><p>{p.blurb}</p></header>
          <div class="swatches">
            {SCENES.filter((s) => s.part === p.id).map((s) => {
              const st = sceneState(l, s, ITEMS);
              return (
                <article class={`swatch ${st}`} key={s.id}>
                  <a href={`#/scene/${s.id}`} onClick={(e) => { e.preventDefault(); openScene(s.id); go(`scene/${s.id}`); }}>
                    <Cloth name={s.id} w={260} h={120} size={40} /><b>{s.title}</b><span class="ko" lang="ko">{s.face}</span><span>{s.can}</span></a>
                  {(adjust || WORDS[st]) && <p class="state">{WORDS[st] && <span>{WORDS[st]}</span>}{adjust && (st === 'known' ? <button class="link" onClick={() => know(s.id, false)}>Undo</button> : <button class="link" onClick={() => know(s.id, true)}>I know this</button>)}</p>}
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </main>
  );
}
