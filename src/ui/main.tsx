import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import '@fontsource-variable/hahmlet/index.css';
import '@fontsource/ibm-plex-sans-kr/400.css';
import '@fontsource/ibm-plex-sans-kr/500.css';
import '@fontsource/ibm-plex-sans-kr/600.css';
import './style.css';
import './lesson.css';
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
import { Own, SayMine } from './pages/own.tsx';
import { Elsewhere } from './pages/elsewhere.tsx';
import { You } from './pages/you.tsx';
import { Letters } from './pages/letters.tsx';

const NAV: [string, string, string][] = [
  ['', 'Home', 'Pick up where you left off.'],
  ['scenes', 'Choose a lesson', 'Learn through everyday conversations.'],
  ['practice', 'Review what you’ve learned', 'Try familiar Korean in new situations.'],
  ['letters', 'Learn the alphabet', 'Hear how Hangul letters fit together.'],
  ['talk', 'Have a conversation', 'Practise answering in your own words.'],
  ['own', 'Say something in Korean', 'Start with an idea in English. Save a phrase.'],
  ['elsewhere', 'Use Korean outside the app', 'Find things to watch or set up your usual AI.'],
  ['you', 'Progress and settings', 'See what you know or manage your account.'],
];

function Navigation({ page }: { page?: string }) {
  const [expanded, set] = useState(false), st = useStatus();
  const nav = useRef<HTMLElement>(null), trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!expanded) return;
    const away = (e: Event) => { if (!nav.current?.contains(e.target as Node)) set(false); };
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { set(false); trigger.current?.focus(); }
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('focusin', away);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('focusin', away);
      document.removeEventListener('keydown', close);
    };
  }, [expanded]);
  return <nav aria-label="Main" ref={nav}>
    <button type="button" class="menu-trigger" ref={trigger} aria-expanded={expanded} aria-controls="destinations" onClick={() => { closeMargin(); set(!expanded); }}>
      Menu <svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 6 5 5 5-5" stroke="currentColor" fill="none" stroke-width="1.6" /></svg>
    </button>
    <div id="destinations" hidden={!expanded} onClick={() => set(false)}>
      {NAV.map(([path, title, detail]) => <a key={path} href={`#/${path}`} aria-current={path === (page ?? '') ? 'page' : undefined}><b>{title}</b><span>{detail}</span></a>)}
      {st.signIn && !st.user && <a href="api/auth/google"><b>Sign in</b><span>Keep your progress across devices.</span></a>}
    </div>
  </nav>;
}

function Page({ route: [a, b, c, d] }: { route: string[] }) {
  switch (a) {
    case 'scenes': return <Scenes />;
    case 'scene': return <ScenePage id={b} />;
    case 'letters': return <Letters part={b} />;
    case 'practice': return <Practice key={`${c}/${d}`} from={b === 'from' && (c === 'media' || c === 'outside') && d ? { kind: c, id: d } : undefined} />;
    case 'talk': return b ? <Talk key={b} id={b} /> : <TalkList />;
    case 'own': return b === 'say' && c ? <SayMine key={c} id={c} /> : <Own />;
    case 'elsewhere': return <Elsewhere part={b} />;
    case 'you': return <You note={b} />;
    default: return <Home />;
  }
}

function App() {
  const route = useRoute(), l = useLearner(), open = useMarginOpen(), [a] = route;
  const landing = a === 'welcome' || (!a && isBlank(l));
  useEffect(() => { document.documentElement.dataset.theme = l.prefs.theme; }, [l.prefs.theme]);
  useEffect(() => { closeMargin(); document.title = landing ? 'Be yourself in Korean' : `${{ scene: 'Lesson', letters: 'The letters', practice: 'Review' }[a ?? ''] ?? NAV.find(([k]) => k === a)?.[1] ?? 'Home'} · Korean`; }, [a, landing]);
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
          <a class="mark" href="#/" aria-label="Korean, home"><img src="mark.svg" alt="" width="26" height="26" /><span>Korean</span></a>
          <Navigation page={a} />
          <LookupField />
        </header>
      )}
      {unclaimed() && <section class="offer" aria-label="Earlier progress"><p>This browser has some progress from before you signed in. If it’s yours, bring it along.</p><button class="btn small" onClick={() => claim(true)}>It’s mine</button><button class="link" onClick={() => claim(false)}>Leave it here</button></section>}
      {landing ? <Landing /> : <div class={`body ${!a || ['scene', 'scenes', 'practice', 'talk', 'letters', 'elsewhere', 'you'].includes(a) || (a === 'own' && route[1] === 'say') ? 'wide' : ''}`}><Page route={route} /><Margin /></div>}
    </div>
  );
}

/** A short wait for the two typefaces, so nothing shifts under someone's hand. Slow connections carry on without. */
const faces = Promise.race([
  Promise.all([document.fonts.load('500 40px "Hahmlet Variable"', 'Be 안'), document.fonts.load('500 17px "IBM Plex Sans KR"', 'Start'), document.fonts.load('400 17px "IBM Plex Sans KR"', 'Hear')]).catch(() => {}),
  new Promise((r) => setTimeout(r, 900)),
]);
void Promise.all([boot(), faces]).then(() => { document.documentElement.dataset.theme = learner().prefs.theme; render(<App />, document.getElementById('app')!); });
