import { useRef, useState } from 'preact/hooks';
import type { Evidence, Skill } from '../../core/types.ts';
import { COURSE, ITEMS, SCENES } from '../../course/en-ko/index.ts';
import { DAY, declare, met, skillsOf } from '../../core/evidence.ts';
import { fresh, parseLearner } from '../../core/store.ts';
import { hasHangul, nameInHangul } from '../../lang/ko/index.ts';
import { accessCode, change, lapsed, replaceLearner, setAccessCode, setPrefs, signOut, storageTrouble, syncTrouble, useLearner, useStatus } from '../state.ts';
import { browserListens } from '../mic.ts';
import { go } from '../route.ts';
import { TOPICS } from './home.tsx';
import { Play } from '../parts.tsx';

const SK: Record<Skill, string> = { hear:'Listening', read:'Reading', say:'Speaking', type:'Writing' };
function report(e?: Evidence) {
  if (e?.said === 'know') return 'You marked this as familiar';
  if (e?.said === 'more') return 'You asked for practice';
  if (!e) return 'No attempt yet';
  if (e.last === 'missed') return 'Needs another look';
  if (e.last === 'helped') return 'Practised with help';
  if (e.lastBy === 'self') return 'You checked your own reply';
  if (e.lastBy === 'model') return 'Accepted by AI';
  if (e.recognized?.length && e.appliedAt !== e.at) return 'Recognized in a choice';
  return 'Answered without a hint';
}

export function You({ note }: { note?: string }) {
  const l = useLearner(), [all, setAll] = useState(false);
  const groups = [...SCENES.map((s) => ({ id: s.id, title: s.title })), { id: 'letters', title: 'The letters' }].map((g) => ({ ...g, items: ITEMS.filter((i) => i.scene === g.id && (all || met(l, i.id))) })).filter((g) => g.items.length);
  return (
    <main class="page you">
      <header class="page-head"><h1>Progress and settings</h1>
        <nav class="ways settings-links" aria-label="On this page">
          {[['progress','Practice history'],['settings','Preferences'],['services','Voice and AI'],['record','Backups and reset']].map(([key,label]) =>
            <button class="link" key={key} onClick={() => document.getElementById(key)?.focus()}>{label}</button>)}
        </nav>
      </header>
      <Account note={note} />
      <section class="split"><header><h2 id="progress" tabIndex={-1}>Practice history</h2><p>This shows your last attempt at each skill. If the example was on screen or you pasted an answer, you’ll see “Practised with help”. Skipping leaves the skill alone.</p>
        <p>You can correct any skill, including things you learned elsewhere.</p>
        <p><button class="link" onClick={() => setAll(!all)}>{all ? 'Only what I’ve met' : 'Show the whole course'}</button></p></header>
        <div>
          {!groups.length && <p>Nothing yet. If you already know some Korean, <a href="#/scenes">choose a lesson you’re curious about</a>, or just begin and let it work it out.</p>}
          {groups.map((g) => <details key={g.id} open={!all && groups.length < 4}><summary>{g.title}</summary>
            {g.items.map(i => <Row key={i.id} id={i.id} />)}</details>)}
        </div>
      </section>
      <Settings />
      <Live />
      <Record />
      <section class="split"><header><h2>About</h2></header><div>
        <p>Every voice in the course is synthetic, made with Supertonic 3 and checked with speech recognition. They’re good, and they aren’t people. The course was written by a language model and hasn’t yet been reviewed by a Korean teacher. When a Korean speaker tells you something different, believe them.</p>
        <p class="hint">Course {COURSE.id}, version {COURSE.version}.</p></div></section>
    </main>
  );
}

function Row({ id }: { id: string }) {
  const l = useLearner(), i = ITEMS.find((x) => x.id === id)!, now = Date.now(), skills = skillsOf(i), row = l.evidence[id] ?? {};
  const latest = skills.filter(s => row[s]).sort((a,b) => row[b]!.at - row[a]!.at)[0];
  const when = latest && row[latest]!.at;
  const caption = latest ? `${SK[latest]} · ${report(row[latest])}` : l.introductions?.[id] ? 'Seen in an example' : 'No attempt yet';
  return <details class="ability">
    <summary><span>{i.can} <span class="ko" lang="ko">{i.form}</span></span>
      <span class="hint">{caption}{when && !row[latest]?.said ? ` · ${ago(when,now)}` : ''}</span>
    </summary>
    {skills.map(skill => {
      const e = row[skill];
      const mark = (v?: 'know'|'more') => change(x => declare(x,id,[skill],v));
      return <div class="skill-history" key={skill}>
        <span><b>{SK[skill]}</b> {report(e)}</span>
        <div class="ways">{e?.said ? <button class="link" onClick={() => mark()}>Undo</button> : <>
          <button class="link" onClick={() => mark('know')}>I know this</button>
          <button class="link" onClick={() => mark('more')}>Practise more</button>
        </>}</div>
      </div>;
    })}
  </details>;
}
const ago = (t: number, now: number) => { const d = Math.floor((now - t) / DAY); return d < 1 ? 'today' : d < 2 ? 'yesterday' : d < 14 ? `${d} days ago` : d < 60 ? `${Math.round(d / 7)} weeks ago` : `${Math.round(d / 30)} months ago`; };

function Settings() {
  const l = useLearner(), p = l.prefs, [name, setName] = useState(p.name ?? '');
  const { stt } = useStatus();
  const suggested = !hasHangul(name) ? nameInHangul(name) : null;
  const Toggle = ({ k, label, about }: { k: 'sounds' | 'timing' | 'earsFirst' | 'outside'; label: string; about: string }) => <label class="opt"><input type="checkbox" checked={p[k]} onChange={(e) => setPrefs({ [k]: e.currentTarget.checked })} /><span><b>{label}</b><span>{about}</span></span></label>;
  const Pick = <K extends 'theme' | 'typing' | 'voice' | 'speak'>({ k, label, opts }: { k: K; label: string; opts: [typeof p[K], string][] }) => <fieldset class="pick"><legend>{label}</legend>{opts.map(([v, t]) => <label key={v}><input type="radio" name={k} checked={p[k] === v} onChange={() => setPrefs({ [k]: v })} /><span>{t}</span></label>)}</fieldset>;
  return (
    <section class="split"><header><h2 id="settings" tabIndex={-1}>Preferences</h2></header><div>
      <div class="field"><label for="name">Your name in Korean</label><div class="type-row"><input id="name" value={name} onInput={(e) => { setName(e.currentTarget.value); setPrefs({ name: e.currentTarget.value.trim() || undefined, displayName: undefined }); }} />{suggested && <button class="chip" onClick={() => { setName(suggested); setPrefs({ name: suggested, displayName: name.trim() }); }}>Use <span class="ko">{suggested}</span></button>}</div></div>
      <fieldset><legend>Interests</legend><div class="chips">{TOPICS.map(([id, t]) => <button key={id} class="chip" aria-pressed={l.interests.includes(id)} onClick={() => change((x) => ({ ...x, interests: x.interests.includes(id) ? x.interests.filter((i) => i !== id) : [...x.interests, id] }))}>{t}</button>)}</div><p class="hint">These steer what’s suggested. They never count as knowing something.</p></fieldset>
      <Pick k="typing" label="Typing Korean" opts={[['app', 'My normal keys, turned into Hangul here'], ['system', 'My computer’s own Korean keyboard']]} />
      <Pick k="voice" label="Voice for your own lines" opts={[['high', 'Higher'], ['low', 'Lower']]} />
      <p class="line-row"><Play text="반갑습니다." who="you" label="Hear it" /></p>
      {(browserListens || stt) && <>
        <Pick k="speak" label="When you speak" opts={[['recognize', 'Turn my speech into text'], ['record', 'Only record, so I can compare by ear']]} />
        <p class="hint">{stt ? 'Transcription sends audio to the app’s speech service.' : 'Browser transcription may send your voice to the browser’s maker.'} Recording for comparison stays on this page and is dropped when you move on.</p>
      </>}
      <Toggle k="sounds" label="As it sounds" about="Shows the spoken version in brackets when it differs from the spelling." />
      <Toggle k="earsFirst" label="Listen first in conversations" about="Hides what people say until you ask to see it." />
      <Toggle k="timing" label="Notice hesitation" about="Compares how quickly you begin with your own usual pace, to tell “got it” from “worked it out”. Interruptions are ignored, and nothing is ever shown as a time." />
      <Toggle k="outside" label="Suggest things outside the app" about="Now and then, something to try with people." />
      <Pick k="theme" label="Light" opts={[['auto', 'Like my computer'], ['light', 'Day'], ['dark', 'Night']]} />
    </div></section>
  );
}

const NOTES: Record<string, string> = {
  'not-invited': 'That Google account isn’t on the guest list for this app. Ask the person who shared it to add your address, or try another account. Everything except live features works without signing in.',
  'sign-in-trouble': 'Signing in didn’t finish. Nothing was lost. Try once more.',
};
function Account({ note }: { note?: string }) {
  const s = useStatus(), [stuck, setStuck] = useState(false);
  if (!s.signIn) return null;
  return (
    <section class="split account"><header><h2>Your account</h2></header><div>
      {note && NOTES[note] && !s.user && <p class="trouble" role="alert">{NOTES[note]}</p>}
      {s.user ? <>
        <p>Signed in as <b>{s.user.email}</b>. Your record follows you to any computer where you sign in.</p>
        {syncTrouble && <p class="trouble">The latest changes are saved in this browser and haven’t reached your account yet. They’ll be sent when it can be reached.</p>}
        {stuck && <p class="trouble" role="alert">That didn’t work. Check your connection and try again.</p>}
        <p><button class="link" onClick={async () => setStuck(!(await signOut()))}>Sign out</button></p>
        <p class="hint">Signing out also clears your copy from this browser once it’s safe in your account.</p>
      </> : <>
        <p>{lapsed() ? 'You’ve been signed out. Everything you’ve done is still here, and will catch up when you sign in again.' : 'Sign in to keep your record with you on any computer and to use live features. Lessons, voices and practice work either way.'}</p>
        <p><a class="google" href="api/auth/google"><svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>Sign in with Google</a></p>
        <p class="hint">Google tells this app your address and an account number, nothing more. Neither is ever sent to a language model.</p>
      </>}
    </div></section>
  );
}

function Live() {
  const s = useStatus(), [code, setCode] = useState(accessCode());
  return (
    <section class="split"><header><h2 id="services" tabIndex={-1}>Live services</h2><p>Optional. Lessons, voices, lookup, practice and five conversations work without any of them.</p></header><div>
      <dl class="status"><div><dt>Language model</dt><dd>{s.llm ?? 'Not connected'}</dd></div><div><dt>Voice for new sentences</dt><dd>{s.tts ? 'Connected' : 'Your browser’s Korean voice, if it has one'}</dd></div><div><dt>Speech to text</dt><dd>{s.stt ? 'Connected' : browserListens && s.stt === false ? 'Your browser’s' : 'None. You can still record and compare.'}</dd></div>
        {s.month && (s.llm || s.tts || s.stt) && <div><dt>Estimated cost this month</dt><dd>${s.month.usd.toFixed(2)} of a ${s.month.limit} limit</dd></div>}</dl>
      {(s.needsCode || code) && <form class="type-row" onSubmit={(e) => { e.preventDefault(); void setAccessCode(code.trim()); }}><label for="code">Access code</label><input id="code" type="password" value={code} onInput={(e) => setCode(e.currentTarget.value)} /><button class="btn small">Save</button></form>}
      <p class="hint">Conversation and writing use the current exchange or idea and a brief description of your level. Asking about a line sends your question, that line and its meaning, the selected word and relevant course examples. A follow-up includes the last question and answer. Names you include in a line go with it.</p>
    </div></section>
  );
}

function Record() {
  const l = useLearner(), s = useStatus(), file = useRef<HTMLInputElement>(null), [msg, setMsg] = useState(''), [sure, setSure] = useState(false);
  const out = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(l, null, 1)], { type: 'application/json' })), a = document.createElement('a');
    a.href = url; a.download = `korean-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  const load = async (f?: File) => { if (!f) return; const r = parseLearner(await f.text(), COURSE.id); if (r.ok) { replaceLearner({ ...r.learner, updated: Date.now() }); setMsg('Restored.'); } else setMsg(r.why); if (file.current) file.current.value = ''; };
  return (
    <section class="split"><header><h2 id="record" tabIndex={-1}>Your record</h2><p>{s.disk ? 'Saved in this browser, with a copy in the app’s data folder on this computer.' : s.user ? 'Saved in this browser and in your account. Nobody else who signs in can see it.' : 'Saved in this browser only. Keep a backup if it matters to you.'}</p></header><div>
      {storageTrouble && <p class="trouble">This browser isn’t letting the app save. Download a backup before you close the page.</p>}
      <div class="ways"><button class="btn" onClick={out}>Download a backup</button><button class="link" onClick={() => file.current?.click()}>Restore from a backup</button><input ref={file} type="file" accept="application/json,.json" class="sr" tabIndex={-1} aria-label="Backup file" onChange={(e) => load(e.currentTarget.files?.[0])} /></div>
      {msg && <p role="status">{msg}</p>}
      <p>{sure ? <>This removes everything the app knows about you{s.disk ? ', including the copy on this computer' : s.user ? ', including the copy in your account' : ''}. <button class="link danger" onClick={() => { replaceLearner({ ...fresh(COURSE.id), interests: [] }); setSure(false); go(''); }}>Erase it</button><button class="link" onClick={() => setSure(false)}>Keep it</button></> : <button class="link" onClick={() => setSure(true)}>Erase and start again</button>}</p>
    </div></section>
  );
}
