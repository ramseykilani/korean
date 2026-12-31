import { useMemo, useState } from 'preact/hooks';
import { ITEMS, SCENES, sceneById } from '../../course/en-ko/index.ts';
import { mediaById } from '../../course/en-ko/media.ts';
import { nextScene, outsideReadiness, practiceMood } from '../../core/select.ts';
import { DAY } from '../../core/evidence.ts';
import { change, dismissSuggested, openScene, useLearner } from '../state.ts';
import { go } from '../route.ts';
import { Cloth } from '../cloth.tsx';
import { Play } from '../parts.tsx';

export const TOPICS: [id: string, label: string][] = [['people', 'people'], ['food', 'food'], ['travel', 'getting around'], ['interests', 'what I love'], ['work', 'work'], ['home', 'home life'], ['shopping', 'shops'], ['ideas', 'ideas']];

export function Home() {
  const l = useLearner(), now = Date.now();
  const cur = l.current ? sceneById(l.current) : undefined, next = useMemo(() => nextScene(l, SCENES, ITEMS), [l]);
  const lead = cur ?? next?.scene, mood = practiceMood(l, ITEMS), topic = l.today && now - l.today.at < DAY ? l.today.topic : undefined;
  const out = l.prefs.outside ? SCENES.find((s) => s.outside && !l.shownOutside[s.id] && l.scenes[s.id]?.finished && outsideReadiness(l, s, ITEMS) !== 'none') : undefined;
  const outHow = out ? outsideReadiness(l, out, ITEMS) : 'none';
  const sug = l.prefs.outside && l.suggested && !l.suggested.dismissed ? l.suggested : undefined;
  const sugMedia = sug?.kind === 'media' ? mediaById(sug.id) : undefined;
  const sugScene = sug?.kind === 'outside' ? sceneById(sug.id) : undefined;
  // One card at a time. Something they opened themselves comes before a new idea.
  // Give an outside suggestion time to happen. Opening media is itself a choice.
  const showSug = !!sugMedia || !!(sugScene && sug && now - sug.at >= DAY / 12);
  const sugLabel = sugMedia ? sugMedia.title : sugScene ? sugScene.title : '';
  const young = Object.keys(l.scenes).length < 2 && !Object.values(l.scenes).some((s) => s.finished);

  const pickTopic = (id: string) => {
    const off = topic === id;
    change((x) => {
      const keepCur = !off && x.current && sceneById(x.current)?.topics.includes(id);
      return { ...x, today: off ? undefined : { topic: id, at: Date.now() }, ...(!off && x.current && !keepCur ? { current: undefined } : {}) };
    });
  };
  return (
    <main class="page home">
      <h1 class="sr">Home</h1>
      {lead ? (
        <section class="lead-card">
          <Cloth name={lead.id} w={300} h={380} size={70} />
          <div>
            <p class="over">{cur ? 'Pick up where you left off' : next!.why}</p>
            <p class="face"><Play text={lead.face} who="jiwoo" /><span class="ko" lang="ko">{lead.face}</span></p>
            <h2>{lead.title}</h2>
            <p>{lead.can}.</p>
            <div class="ways"><button class="btn" onClick={() => { openScene(lead.id); go(`scene/${lead.id}`); }}>{cur ? 'Continue' : 'Begin'}</button>
              {!young && !cur && !showSug && mood !== 'none' && <a class="link" href="#/practice">Review familiar phrases</a>}
              <a class="link" href="#/scenes">Choose a lesson</a></div>
          </div>
        </section>
      ) : (
        <section class="lead-card"><Cloth name="think" w={300} h={380} size={70} /><div><h2>You’ve explored all the lessons.</h2><p>What’s left is people, and things you’d enjoy anyway. Conversations here still change each time.</p><div class="ways"><a class="btn" href="#/elsewhere">Korean elsewhere</a><a class="link" href="#/scenes">Choose a lesson</a></div></div></section>
      )}

      {out && !showSug && (
        <section class="outside-card">
          <p class="over">{outHow === 'spoken' ? 'Something you could try with someone' : 'Try saying it aloud'}</p>
          <p>{out.outside}</p>
          {outHow === 'typed' && <p class="hint">You’ve typed this here. You can also try a spoken reply before using it in person.</p>}
          <div class="ways">
            <a class="link" href={`#/practice/from/outside/${out.id}`} onClick={() => change((x) => ({ ...x, shownOutside: { ...x.shownOutside, [out.id]: Date.now() } }))}>Try an unfamiliar exchange</a>
            <button class="link" onClick={() => change((x) => ({ ...x, shownOutside: { ...x.shownOutside, [out.id]: Date.now() } }))}>Good to know</button>
          </div>
        </section>
      )}
      {showSug && sug && (
        <section class="outside-card return-card">
          <p class="over">{sugMedia ? `Suggested earlier: ${sugLabel}` : `Outside idea: ${sugLabel}`}</p>
          <p>Picked something up along the way? Try a new exchange on the same topic.</p>
          <div class="ways">
            <a class="btn small" href={`#/practice/from/${sug.kind}/${sug.id}`} onClick={() => dismissSuggested()}>Try an unfamiliar exchange</a>
            <button class="link" onClick={() => dismissSuggested()}>Not now</button>
          </div>
        </section>
      )}
      {!young && <details class="interests">
        <summary>What else are you curious about?</summary>
        <Say />
        <section class="today"><p id="today">In the mood for</p>
          <div role="group" aria-labelledby="today">{TOPICS.map(([id, label]) => <button key={id} class="chip" aria-pressed={topic === id} onClick={() => pickTopic(id)}>{label}</button>)}</div>
          <p class="hint">This changes today’s suggestion. Your place is saved.</p></section>
      </details>}
    </main>
  );
}

function Say() {
  const [v, set] = useState('');
  return (
    <form class="other say" onSubmit={(e) => { e.preventDefault(); if (v.trim()) change((l) => ({ ...l, drafts: { ...l.drafts, idea: v.trim() } })); go('own'); }}>
      <Cloth name="own" w={90} h={90} size={30} />
      <span><label for="idea"><b>Say something of your own</b></label>
        <span class="type-row"><input id="idea" value={v} onInput={(e) => set(e.currentTarget.value)} placeholder="I want to talk about philosophy" autocomplete="off" /><button class="btn small">In Korean</button></span></span>
    </form>
  );
}
