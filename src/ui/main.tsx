import { render } from 'preact';
import { useEffect } from 'preact/hooks';
import '@fontsource-variable/hahmlet/index.css';
import '@fontsource/ibm-plex-sans-kr/400.css';
import '@fontsource/ibm-plex-sans-kr/500.css';
import '@fontsource/ibm-plex-sans-kr/600.css';
import './style.css';
import { boot, claim, learner, unclaimed, useLearner, useStatus } from './state.ts';
import { isBlank } from '../core/store.ts';
import { useRoute } from './route.ts';
import { closeMargin, LookupField, Margin, openLookup, useMarginOpen } from './margin.tsx';
import { Landing } from './pages/landing.tsx';
import { Home } from './pages/home.tsx';
import { Scenes } from './pages/scenes.tsx';
import { ScenePage } from './pages/scene.tsx';
import { Practice } from './pages/practice.tsx';
import { Talk, TalkList } from './pages/talk.tsx';
import { Own } from './pages/own.tsx';
import { Elsewhere } from './pages/elsewhere.tsx';
import { You } from './pages/you.tsx';
import { Letters } from './pages/letters.tsx';

const NAV: [string, string][] = [['scenes', 'Scenes'], ['talk', 'Talk'], ['own', 'Your own words'], ['elsewhere', 'Elsewhere'], ['you', 'You']];

function Page({ route: [a, b, c, d] }: { route: string[] }) {
  switch (a) {
    case 'scenes': return <Scenes />;
    case 'scene': return <ScenePage id={b} />;
    case 'letters': return <Letters part={b} />;
    case 'practice': return <Practice from={b === 'from' && (c === 'media' || c === 'outside') && d ? { kind: c, id: d } : undefined} />;
    case 'talk': return b ? <Talk key={b} id={b} /> : <TalkList />;
    case 'own': return <Own />;
    case 'elsewhere': return <Elsewhere />;
    case 'you': return <You note={b} />;
    default: return <Home />;
  }
}

function App() {
  const route = useRoute(), l = useLearner(), s = useStatus(), open = useMarginOpen(), [a] = route;
  const landing = a === 'welcome' || (!a && isBlank(l));
  useEffect(() => { document.documentElement.dataset.theme = l.prefs.theme; }, [l.prefs.theme]);
  useEffect(() => { closeMargin(); document.title = landing ? 'Be yourself in Korean' : `${{ scene: 'Scene', letters: 'The letters', practice: 'Go over a few things' }[a ?? ''] ?? NAV.find(([k]) => k === a)?.[1] ?? 'Home'} · Korean`; }, [a, landing]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.key === '/' && !(e.target as HTMLElement).closest('input, textarea')) || (e.key === 'k' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); openLookup(); }
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, []);
  return (
    <div class={`app ${landing ? 'on-landing' : ''} ${open ? 'margin-open' : ''}`}>
      <a class="skip" href="#main" onClick={(e) => { e.preventDefault(); const m = document.querySelector('main'); m?.setAttribute('tabindex', '-1'); m?.focus(); }}>Skip to the page</a>
      {!landing && (
        <header class="top">
          <a class="mark" href="#/" aria-label="Korean, home"><img src="/mark.svg" alt="" width="26" height="26" /><span>Korean</span></a>
          <nav aria-label="Main">{NAV.map(([k, t]) => <a key={k} href={`#/${k}`} aria-current={a === k || (k === 'scenes' && (a === 'scene' || a === 'letters')) ? 'page' : undefined}>{t}</a>)}{s.signIn && !s.user && <a href="/api/auth/google">Sign in</a>}</nav>
          <LookupField />
        </header>
      )}
      {unclaimed() && <section class="offer" aria-label="Earlier progress"><p>This browser has some progress from before you signed in. If it’s yours, bring it along.</p><button class="btn small" onClick={() => claim(true)}>It’s mine</button><button class="link" onClick={() => claim(false)}>Leave it here</button></section>}
      {landing ? <Landing /> : <div class={`body ${!a || ['scenes', 'elsewhere', 'you'].includes(a) || (a === 'talk' && !route[1]) ? 'wide' : ''}`}><Page route={route} /><Margin /></div>}
    </div>
  );
}

/** A short wait for the two typefaces, so nothing shifts under someone's hand. Slow connections carry on without. */
const faces = Promise.race([
  Promise.all([document.fonts.load('500 40px "Hahmlet Variable"', 'Be 안'), document.fonts.load('500 17px "IBM Plex Sans KR"', 'Start'), document.fonts.load('400 17px "IBM Plex Sans KR"', 'Hear')]).catch(() => {}),
  new Promise((r) => setTimeout(r, 900)),
]);
void Promise.all([boot(), faces]).then(() => { document.documentElement.dataset.theme = learner().prefs.theme; render(<App />, document.getElementById('app')!); });
