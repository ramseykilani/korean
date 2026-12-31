import { ITEMS, PARTS, SCENES } from '../../course/en-ko/index.ts';
import { sceneState } from '../../core/select.ts';
import { declare, skillsOf } from '../../core/evidence.ts';
import { change, openScene, useLearner } from '../state.ts';
import { go } from '../route.ts';
import { Cloth } from '../cloth.tsx';

const WORDS = { new: '', open: 'Part way through', visited: 'You’ve been here', known: 'You know this' };
export function Scenes() {
  const l = useLearner();
  const know = (id: string, on: boolean) => change((x) => ITEMS.filter((i) => i.scene === id).reduce((a, i) => declare(a, i.id, skillsOf(i), on ? 'know' : undefined), x));
  return (
    <main class="page scenes">
      <header class="page-head"><h1>Choose a lesson</h1><p>Each one is a small situation you could find yourself in. They build on each other from top to bottom, and you can start anywhere.</p></header>
      <section class="part"><header><h2>The letters</h2><p class="ko" lang="ko">한글</p><p>Reading, and why words don’t always sound the way they’re spelled. Skip it if you already read Hangul.</p></header>
        <div class="swatches"><a class="swatch" href="#/letters"><Cloth name="letters" w={260} h={120} size={40} /><b>Reading Hangul</b><span class="ko" lang="ko">가나다</span><span>Six short pages, in any order</span></a></div></section>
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
                  <p class="state">{WORDS[st] && <span>{WORDS[st]}</span>}{st === 'known' ? <button class="link" onClick={() => know(s.id, false)}>Actually, not yet</button> : <button class="link" onClick={() => know(s.id, true)}>I know this</button>}</p>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </main>
  );
}
