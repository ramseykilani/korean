import { useEffect, useRef, useState } from 'preact/hooks';
import { play } from '../audio.ts';
import { openScene, useStatus } from '../state.ts';
import { go } from '../route.ts';
import { Icon } from '../parts.tsx';

/** The other languages only illustrate the thought. The course is Korean. */
const NAMES = ['Korean', 'Spanish', 'Arabic', 'Swahili', 'Japanese', 'Portuguese', 'Korean'];
const EACH = 1500;

/** The page is one large jogakbo. x, y, width, height on a 24 by 14 grid; some scraps can be heard. */
const SCRAPS: [number, number, number, number, string, string?, string?, string?][] = [
  [0, 0, 5, 2, 'r1'], [5, 0, 6, 2, 'r0'], [11, 0, 4, 2, 'jade1'], [15, 0, 3, 3, 'r2'], [18, 0, 4, 3, 'gard2', '안녕하세요!', 'hello', 'jiwoo'], [22, 0, 2, 5, 'r1'],
  [0, 2, 15, 9, 'main'],
  [15, 3, 3, 4, 'ind3', '바다', 'the sea', 'letters'], [18, 3, 4, 2, 'r0'], [18, 5, 2, 4, 'saf1'], [20, 5, 4, 3, 'jade2', '진짜요?', 'really?', 'jiwoo'],
  [15, 7, 3, 2, 'r1'], [20, 8, 4, 3, 'r0'], [15, 9, 5, 3, 'saf3', '같이 갈까요?', 'shall we go together?', 'jiwoo'], [20, 11, 2, 3, 'gard1'], [22, 11, 2, 3, 'ind2'],
  [0, 11, 4, 3, 'jade1'], [4, 11, 3, 3, 'pers2', '커피', 'coffee', 'letters'], [7, 11, 5, 3, 'r2'], [12, 11, 3, 3, 'grom1'], [15, 12, 5, 2, 'r1'],
];

/** Every corner is nudged once, so neighboring scraps still meet, a little crookedly, like cloth cut by eye. */
const corner = (x: number, y: number) => {
  const h = (n: number) => { const t = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453; return t - Math.floor(t) - 0.5; };
  return [x * 100 + (x > 0 && x < 24 ? h(1) * 26 : 0), y * 100 + (y > 0 && y < 14 ? h(2) * 26 : 0)];
};
const TONE: Record<string, string> = { r0: '#f6f8f3', r1: '#e9efe8', r2: '#dbe6e0', main: '#fbfcf9', jade1: '#cfe5dd', jade2: '#a5cfc4', gard1: '#f9ebba', gard2: '#f2d272', saf1: '#f6cdd3', saf3: '#c8405c', ind2: '#5672b4', ind3: '#27408b', pers2: '#e5a56b', grom1: '#dccde3' };
const shape = ([x, y, w, h]: (typeof SCRAPS)[number]) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([a, b]) => corner(a, b).map((n) => n.toFixed(1)).join()).join(' ');

export function Landing() {
  const { signIn, user } = useStatus();
  const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [i, setI] = useState(still ? NAMES.length - 1 : 0), [paused, setPaused] = useState(false), [told, setTold] = useState<number | null>(null);
  const done = i >= NAMES.length - 1, timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { if (paused || done) return; timer.current = setTimeout(() => setI(i + 1), i === 0 ? EACH + 700 : EACH); return () => clearTimeout(timer.current); }, [i, paused, done]);
  const begin = () => { openScene('hello'); go('scene/hello'); };
  return (
    <main class="landing">
      <svg class="cloth quilt" viewBox="0 0 2400 1400" preserveAspectRatio="none" aria-hidden="true">
        <rect width="2400" height="1400" fill="#d5dfda" />
        {[...SCRAPS].sort((a, b) => Number(!!a[5]) - Number(!!b[5]) || Number(b[4] === 'main') - Number(a[4] === 'main')).map((q, k) => <g key={k}><polygon points={shape(q)} fill={TONE[q[4]]} /><g class="seam"><polygon points={shape(q)} /></g><g class="stitch"><polygon points={shape(q)} /></g></g>)}
      </svg>
      {SCRAPS.map(([x, y, w, h, tone, ko, en, who], k) => {
        const style: Record<string, string> = { '--tone': TONE[tone], gridColumn: `${x + 1} / span ${w}`, gridRow: `${y + 1} / span ${h}` };
        if (tone === 'main') return (
          <section key={k} class="scrap main" style={style}>
            <h1 aria-label="Be yourself in Korean">
              <span aria-hidden="true">Be yourself in</span>
              <span aria-hidden="true" class="tongue"><span key={i} class={still ? '' : 'turn'}>{NAMES[i]}</span></span>
            </h1>
            <p class="lead">Hear someone. Answer them. Then work out how to say the things only you would say.</p>
            <div class="start">
              <button class="btn big" onClick={begin}>Start learning Korean</button>
              {!still && !done && <button class="link pause" onClick={() => setPaused(!paused)}><Icon name={paused ? 'play' : 'pause'} fill={paused} />{paused ? 'Resume the headline' : 'Pause the headline'}</button>}
            </div>
          </section>
        );
        return ko
          ? <button key={k} class={`scrap ${tone} voice`} style={style} onClick={() => { setTold(k); void play(ko, who); }} aria-label={`Hear ${en} in Korean`}><span class="ko" lang="ko">{ko}</span><span class={`gloss ${told === k ? 'on' : ''}`}>{told === k ? en : 'hear it'}</span></button>
          : <div key={k} class={`scrap ${tone}`} style={style} aria-hidden="true" />;
      })}
      <p class="landing-foot"><a href="#/scenes">See the whole course</a><a href="#/own">Bring something you want to say</a><a href="#/you">I’ve been here before</a>{signIn && !user && <a href="/api/auth/google">Sign in</a>}</p>
    </main>
  );
}
