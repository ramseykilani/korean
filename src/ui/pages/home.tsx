import { useMemo, useState } from 'preact/hooks';
import { ITEMS, SCENES, sceneById } from '../../course/en-ko/index.ts';
import { mediaById } from '../../course/en-ko/media.ts';
import { nextScene, outsideReadiness, sceneState } from '../../core/select.ts';
import { openingTurn } from '../../core/guide.ts';
import { resumeReview } from '../../core/review.ts';
import { resumeTalk } from '../../core/talk.ts';
import { rehearsalById } from '../../course/en-ko/rehearsals.ts';
import { LETTER_PARTS } from '../../course/en-ko/letters.ts';
import { EXCHANGES } from '../../course/en-ko/exchanges.ts';
import { DAY } from '../../core/evidence.ts';
import { change, dismissSuggested, openScene, setDraft, useLearner, useStatus } from '../state.ts';
import { go } from '../route.ts';
import { submitIdea } from './own.tsx';
import { Cloth } from '../cloth.tsx';
import { Ko, Play } from '../parts.tsx';
import { NextUse } from '../next-use.tsx';

export const TOPICS: [id: string, label: string][] = [['people', 'people'], ['food', 'food'], ['travel', 'getting around'], ['interests', 'what I love'], ['work', 'work'], ['home', 'home life'], ['shopping', 'shops'], ['ideas', 'ideas']];

export function Home() {
  const l = useLearner(), now = Date.now();
  const current = l.current ? sceneById(l.current) : undefined, next = useMemo(() => nextScene(l, SCENES, ITEMS), [l]);
  const cur = current && l.scenes[current.id] && (l.scenes[current.id].turn || (l.scenes[current.id].at < current.steps.length && sceneState(l, current, ITEMS) !== 'known')) ? current : undefined;
  const lead = cur ?? next?.scene, topic = l.today && now - l.today.at < DAY ? l.today.topic : undefined;
  const opening = !cur && lead ? openingTurn(l, lead, EXCHANGES, now) : undefined;
  const out = l.prefs.outside ? SCENES.find((s) => s.outside && !l.shownOutside[s.id] && l.scenes[s.id]?.finished && outsideReadiness(l, s, ITEMS) !== 'none') : undefined;
  const outHow = out ? outsideReadiness(l, out, ITEMS) : 'none';
  const sug = l.prefs.outside && l.suggested && !l.suggested.dismissed ? l.suggested : undefined;
  const sugMedia = sug?.kind === 'media' ? mediaById(sug.id) : undefined;
  const sugScene = sug?.kind === 'outside' ? sceneById(sug.id) : undefined;
  // One card at a time. Something they opened themselves comes before a new idea.
  // Give an outside suggestion time to happen. Opening media is itself a choice.
  const showSug = !!sug && (!topic || l.today!.at < sug.at) && (!!sugMedia || !!(sugScene && now - sug.at >= DAY / 12));
  const sugLabel = sugMedia ? sugMedia.title : sugScene ? sugScene.title : '';
  const last = Math.max(0, ...Object.values(l.scenes).map(p => p.touched), topic ? l.today!.at : 0, showSug ? sug!.at : 0);
  const review = l.review && l.review.touched > last && resumeReview(l, ITEMS, l.review.from) ? l.review : undefined;
  const r = l.rehearsal && l.rehearsal.touched > Math.max(last, review?.touched ?? 0) ? rehearsalById(l.rehearsal.id) : undefined;
  const talk = r && resumeTalk(r.id, r, l.rehearsal) ? r : undefined;
  const letters = l.letters && l.letters.touched > Math.max(last, review?.touched ?? 0, l.rehearsal?.touched ?? 0)
    ? LETTER_PARTS.find(p => p.id === l.letters?.part) : undefined;
  const paused = letters || talk || review;
  const returnFirst = showSug && !cur && !paused;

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
      {paused ? (
        <section class="lead-card">
          <Cloth name={letters?.id ?? talk?.id ?? 'practice'} w={300} h={380} size={70} />
          <div>
            <p class="over">Pick up where you left off</p>
            <h2>{letters?.title ?? talk?.title ?? 'Review'}</h2>
            <p>{letters?.lead ?? talk?.blurb ?? 'Come back to the phrase you were working on.'}</p>
            <div class="ways">
              <a class="btn" href={letters ? `#/letters/${letters.id}` : talk ? `#/talk/${talk.id}` : review?.from ? `#/practice/from/${review.from.kind}/${review.from.id}` : '#/practice'}>{letters ? 'Resume Hangul' : talk ? 'Resume conversation' : 'Resume review'}</a>
              {lead && <button class="link" onClick={() => { openScene(lead.id); go(`scene/${lead.id}`); }}>{cur ? 'Resume lesson' : 'Begin lesson'}</button>}
            </div>
          </div>
        </section>
      ) : lead ? (
        <section class="lead-card">
          <Cloth name={lead.id} w={300} h={380} size={70} />
          <div>
            <p class="over">{cur ? 'Pick up where you left off' : opening ? 'First, one familiar exchange' : next!.why}</p>
            <h2>{lead.title}</h2>
            <p>{lead.can}.</p>
            <div class="ways"><button class={returnFirst ? 'link' : 'btn'} onClick={() => { openScene(lead.id, opening); go(`scene/${lead.id}`); }}>{cur ? 'Resume lesson' : opening ? 'Pick up Korean' : 'Begin lesson'}</button>
              <a class="link" href="#/scenes">Choose a different lesson</a></div>
          </div>
        </section>
      ) : (
        <section class="lead-card"><Cloth name="think" w={300} h={380} size={70} /><NextUse home secondary={returnFirst} /></section>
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
          <p class="over">{sugLabel}</p>
          {sugMedia && <div class="takeaway"><Play text={sugMedia.listen[0]} who="jiwoo" /><div><Ko line={{ko:sugMedia.listen[0], en:sugMedia.listen[1]}} guide /><p>{sugMedia.listen[1]}</p></div></div>}
          <p>Picked up some Korean? Here’s a different conversation on the same topic.</p>
          <div class="ways">
            <a class={returnFirst ? 'btn small' : 'link'} href={`#/practice/from/${sug.kind}/${sug.id}`} onClick={() => dismissSuggested()}>Try it in context</a>
            <button class="link" onClick={() => dismissSuggested()}>Not now</button>
          </div>
        </section>
      )}
      <Say />
      <details class="interests">
        <summary>What else are you curious about?</summary>
        <div class="ways outside-links">
          <a class="link" href="#/elsewhere/watch">Find something to watch</a>
          <a class="link" href="#/elsewhere/assistant">Use Korean in my usual AI chats</a>
        </div>
        <section class="today"><p id="today">In the mood for</p>
          <div role="group" aria-labelledby="today">{TOPICS.map(([id, label]) => <button key={id} class="chip" aria-pressed={topic === id} onClick={() => pickTopic(id)}>{label}</button>)}</div>
          <p class="hint">This changes today’s suggestion. Your place is saved.</p></section>
      </details>
    </main>
  );
}

function Say() {
  const l=useLearner(), st=useStatus();
  const [v, set] = useState(l.drafts.homeIdea ?? '');
  const ready = v.trim().length > 0 && v.trim().length <= 400;
  return (
    <form class="say" onSubmit={e => {
      e.preventDefault();
      if (ready) { setDraft('homeIdea',''); submitIdea(v); }
    }}>
      <div class="say-heading">
        <label for="idea">Say something of your own</label>
        {!!l.phrases.length && <a href="#/own/saved">My saved phrases</a>}
      </div>
      <div class="type-row">
        <input id="idea" value={v} onInput={e => { set(e.currentTarget.value); setDraft('homeIdea',e.currentTarget.value); }}
          placeholder="Write your idea in English" autocomplete="off" />
        <button class="btn small" disabled={!ready}>In Korean</button>
      </div>
      {v.trim().length>400 ? <p role="status">Try one reply of up to 400 characters. Your words are still here.</p>
        : st.llm && !!v && <p class="hint">If the course needs help, AI gets your idea when you press In Korean.</p>}
    </form>
  );
}
