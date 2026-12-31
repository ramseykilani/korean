import { nextUse } from '../course/en-ko/next-use.ts';
import { rememberTalk } from '../core/talk.ts';
import { conversationFor } from '../course/en-ko/personal.ts';
import { change, useLearner } from './state.ts';
import { go } from './route.ts';

/** Same recommendation on the last screen and when coming back home. */
export function NextUse({ home=false, secondary=false }: { home?:boolean; secondary?:boolean }) {
  const next = nextUse(useLearner());
  const start = () => {
    if (next.kind === 'review') {
      change(l => ({...l,review:{...next.review,touched:Date.now()}}));
      go('practice');
    } else if (next.kind === 'phrase') {
      const target = conversationFor(next.phrase);
      if (target) {
        change(l => rememberTalk(l,target.place.id,target.place));
        go(`talk/${target.place.id}`);
      } else go(`own/say/${next.phrase.id}`);
    } else if (next.kind === 'conversation') go(`talk/${next.id}`);
    else go(next.kind === 'outside' ? 'elsewhere' : 'own');
  };
  return <div class="next-use">
    {home && <h2>{next.title}</h2>}
    {next.kind !== 'own' && <p>{next.why}</p>}
    <div class="ways">
      <button class={secondary ? 'link' : 'btn'} onClick={start}>{next.label}</button>
      {home ? <a class="link" href="#/scenes">Revisit a lesson</a> : <a class="link" href="#/">Back home</a>}
    </div>
  </div>;
}
