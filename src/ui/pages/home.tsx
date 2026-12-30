import { useMemo, useState } from 'preact/hooks';
import { ITEMS, SCENES, sceneById } from '../../course/en-ko/index.ts';
import { mediaById } from '../../course/en-ko/media.ts';
import { REHEARSALS } from '../../course/en-ko/rehearsals.ts';
import { nextScene, outsideReadiness, practiceMood } from '../../core/select.ts';
import { DAY } from '../../core/evidence.ts';
import { change, dismissSuggested, openScene, setPrefs, useLearner } from '../state.ts';
import { go } from '../route.ts';
import { Cloth } from '../cloth.tsx';
import { Play } from '../parts.tsx';

export const TOPICS: [id: string, label: string][] = [['people', 'people'], ['food', 'food'], ['travel', 'getting around'], ['interests', 'what I love'], ['work', 'work'], ['home', 'home life'], ['shopping', 'shops'], ['ideas', 'ideas']];

export function Home() {
  const l = useLearner(), now = Date.now();
  const cur = l.current ? sceneById(l.current) : undefined, next = useMemo(() => nextScene(l, SCENES, ITEMS), [l]);
  const lead = cur ?? next?.scene, mood = practiceMood(l, ITEMS), topic = l.today && now - l.today.at < DAY ? l.today.topic : undefined;
  const talk = REHEARSALS.find((r) => topic && r.topics.includes(topic)) ?? [...REHEARSALS].reverse().find((r) => l.scenes[r.scene]?.finished) ?? REHEARSALS[0];
  const out = l.prefs.outside ? SCENES.find((s) => s.outside && !l.shownOutside[s.id] && l.scenes[s.id]?.finished && outsideReadiness(l, s, ITEMS) !== 'none') : undefined;
  const outHow = out ? outsideReadiness(l, out, ITEMS) : 'none';
  const sug = l.prefs.outside && l.suggested && !l.suggested.dismissed ? l.suggested : undefined;
  const sugMedia = sug?.kind === 'media' ? mediaById(sug.id) : undefined;
  const sugScene = sug?.kind === 'outside' ? sceneById(sug.id) : undefined;
  // One card at a time. Something they opened themselves comes before a new idea.
  const showSug = !!(sugMedia || sugScene);
  const sugLabel = sugMedia ? sugMedia.title : sugScene ? sugScene.title : '';
  const young = Object.keys(l.scenes).length < 2 && l.prefs.reads === 'no';
  const log = lead ? l.scenes[lead.id] : undefined;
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
            <p class="over">{cur ? (log?.at ? 'You were here' : 'Just opened') : next!.why}</p>
            <p class="face"><Play text={lead.face} who="jiwoo" /><span class="ko" lang="ko">{lead.face}</span></p>
            <h2>{lead.title}</h2>
            <p>{lead.can}.</p>
            <div class="ways"><button class="btn" onClick={() => { openScene(lead.id); go(`scene/${lead.id}`); }}>{log?.at && !log.finished ? 'Carry on' : 'Begin'}</button>
              {cur && next && next.scene.id !== cur.id && <button class="link" onClick={() => { change((x) => ({ ...x, current: undefined })); }}>Something else</button>}
              <a class="link" href="#/scenes">All scenes</a></div>
          </div>
        </section>
      ) : (
        <section class="lead-card"><Cloth name="think" w={300} h={380} size={70} /><div><h2>You’ve been through every scene.</h2><p>What’s left is people, and things you’d enjoy anyway. Conversations here still change each time.</p><div class="ways"><a class="btn" href="#/elsewhere">Korean elsewhere</a><a class="link" href="#/scenes">All scenes</a></div></div></section>
      )}

      <section class="others" aria-label="Other ways in">
        <Say />
        <a class="other" href="#/talk/" onClick={(e) => { e.preventDefault(); go(`talk/${talk.id}`); }}>
          <Cloth name={talk.id} w={90} h={90} size={30} /><span><b>Have a conversation</b><span>{talk.title}. {talk.blurb}</span></span></a>
        <a class="other" href="#/practice"><Cloth name="practice" w={90} h={90} size={30} /><span><b>Go over a few things</b><span>{mood === 'none' ? (Object.keys(l.evidence).length ? 'Nothing needs it today. You can anyway.' : 'This fills in once you’ve met some Korean.') : mood === 'little' ? 'One or two things would be good to hear again.' : 'Some things you’ve met, in settings you haven’t. Stop whenever you like.'}</span></span></a>
        {l.prefs.reads !== 'yes' && <a class="other" href="#/letters"><Cloth name="letters" w={90} h={90} size={30} /><span><b>The letters</b><span>Hangul was designed to be learned quickly. It’s here when you want it.</span></span></a>}
      </section>

      {young && (
        <section class="ask-bar"><p>Not starting from nothing?</p><button class="link" onClick={() => setPrefs({ reads: 'yes', roman: false })}>I can read Hangul</button><a class="link" href="#/scenes">I know some Korean. Let me choose.</a></section>
      )}
      {out && !showSug && (
        <section class="outside-card">
          <p class="over">{outHow === 'spoken' ? 'You’ve heard and spoken this — ready for real people' : 'You’ve heard and typed this — ready to try aloud'}</p>
          <p>{out.outside}</p>
          {outHow === 'typed' && <p class="hint">You haven’t tried saying this aloud here yet, which is its own step—still fine to try out in the world, or speak a round here first.</p>}
          <div class="ways">
            <a class="link" href={`#/practice/from/outside/${out.id}`} onClick={() => change((x) => ({ ...x, shownOutside: { ...x.shownOutside, [out.id]: Date.now() } }))}>Try an unfamiliar exchange</a>
            <button class="link" onClick={() => change((x) => ({ ...x, shownOutside: { ...x.shownOutside, [out.id]: Date.now() } }))}>Good to know</button>
          </div>
        </section>
      )}
      {showSug && sug && (
        <section class="outside-card return-card">
          <p class="over">{sugMedia ? `Suggested earlier: ${sugLabel}` : `Outside idea: ${sugLabel}`}</p>
          <p>Want to try an unfamiliar exchange around the same ground? Nothing is assumed if you skipped it or did something else.</p>
          <div class="ways">
            <a class="btn small" href={`#/practice/from/${sug.kind}/${sug.id}`} onClick={() => dismissSuggested()}>Try an unfamiliar exchange</a>
            <button class="link" onClick={() => dismissSuggested()}>Not now</button>
          </div>
        </section>
      )}
      {!young && (
        <section class="today"><p id="today">In the mood for</p>
          <div role="group" aria-labelledby="today">{TOPICS.map(([id, label]) => <button key={id} class="chip" aria-pressed={topic === id} onClick={() => pickTopic(id)}>{label}</button>)}</div>
          <p class="hint">Only for today. It steers what’s suggested, nothing else.</p></section>
      )}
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
