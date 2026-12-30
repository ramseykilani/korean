import { useRef, useState } from 'preact/hooks';
import type { Skill } from '../../core/types.ts';
import { COURSE, ITEMS, SCENES } from '../../course/en-ko/index.ts';
import { DAY, declare, met, skillsOf, standing } from '../../core/evidence.ts';
import { fresh, parseLearner } from '../../core/store.ts';
import { hasHangul, nameInHangul } from '../../lang/ko/index.ts';
import { accessCode, change, replaceLearner, setAccessCode, setPrefs, storageTrouble, useLearner, useStatus } from '../state.ts';
import { browserListens } from '../mic.ts';
import { go } from '../route.ts';
import { TOPICS } from './home.tsx';
import { Play } from '../parts.tsx';

const SK: Record<Skill, [word: string, done: string]> = { hear: ['Ear', 'by ear'], read: ['Eye', 'in writing'], say: ['Voice', 'aloud'], type: ['Hand', 'typing'] };
const STAND = { shown: 'shown', unsure: 'not sure yet', new: 'not seen' };

export function You() {
  const l = useLearner(), [all, setAll] = useState(false);
  const groups = [...SCENES.map((s) => ({ id: s.id, title: s.title })), { id: 'letters', title: 'The letters' }].map((g) => ({ ...g, items: ITEMS.filter((i) => i.scene === g.id && (all || met(l, i.id))) })).filter((g) => g.items.length);
  return (
    <main class="page you">
      <header class="page-head"><h1>You</h1><p>What the app thinks you can do, and how it behaves. Change anything that’s wrong.</p></header>
      <section class="split"><header><h2>What you know</h2><p>Four small patches for each thing: by ear, by eye, aloud, and typed. Filled means you’ve shown it. Half means it isn’t sure.</p>
        <p><button class="link" onClick={() => setAll(!all)}>{all ? 'Only what I’ve met' : 'Show the whole course'}</button></p></header>
        <div>
          {!groups.length && <p>Nothing yet. If you already know some Korean, <a href="#/scenes">mark the scenes you don’t need</a>, or just begin and let it work it out.</p>}
          {groups.map((g) => <details key={g.id} open={!all && groups.length < 4}><summary>{g.title}</summary><table class="known"><tbody>{g.items.map((i) => <Row key={i.id} id={i.id} />)}</tbody></table></details>)}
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
  const claimed = skills.every((s) => row[s]?.said === 'know'), more = skills.some((s) => row[s]?.said === 'more');
  const say = (v: 'know' | 'more' | undefined) => change((x) => declare(x, id, skills, v));
  const label = skills.map((s) => `${SK[s][1]}: ${STAND[standing(row[s], now)]}`).join(', ');
  const last = Math.max(0, ...Object.values(row).map((e) => e!.at));
  return (
    <tr><td><span class="four" role="img" aria-label={label} title={label}>{(['hear', 'read', 'say', 'type'] as Skill[]).map((s) => <i key={s} class={skills.includes(s) ? standing(row[s], now) : 'none'} />)}</span></td>
      <td><b>{i.can}</b><span class="ko" lang="ko">{i.form}</span></td>
      <td class="hint">{claimed ? 'You said so' : more ? 'You asked for more' : last ? `Last met ${ago(last, now)}` : ''}</td>
      <td class="acts">{claimed || more ? <button class="link" onClick={() => say(undefined)}>Undo</button> : <><button class="link" onClick={() => say('know')}>I know this</button><button class="link" onClick={() => say('more')}>More of this</button></>}</td></tr>
  );
}
const ago = (t: number, now: number) => { const d = Math.floor((now - t) / DAY); return d < 1 ? 'today' : d < 2 ? 'yesterday' : d < 14 ? `${d} days ago` : d < 60 ? `${Math.round(d / 7)} weeks ago` : `${Math.round(d / 30)} months ago`; };

function Settings() {
  const l = useLearner(), p = l.prefs, [name, setName] = useState(p.name ?? '');
  const suggested = !hasHangul(name) ? nameInHangul(name) : null;
  const Toggle = ({ k, label, about }: { k: 'roman' | 'sounds' | 'timing' | 'earsFirst' | 'outside'; label: string; about: string }) => <label class="opt"><input type="checkbox" checked={p[k]} onChange={(e) => setPrefs({ [k]: e.currentTarget.checked })} /><span><b>{label}</b><span>{about}</span></span></label>;
  const Pick = <K extends 'theme' | 'typing' | 'voice' | 'reads' | 'speak'>({ k, label, opts }: { k: K; label: string; opts: [typeof p[K], string][] }) => <fieldset class="pick"><legend>{label}</legend>{opts.map(([v, t]) => <label key={v}><input type="radio" name={k} checked={p[k] === v} onChange={() => setPrefs(k === 'reads' && v === 'yes' ? { reads: 'yes', roman: false } : { [k]: v })} /><span>{t}</span></label>)}</fieldset>;
  return (
    <section class="split"><header><h2>How it behaves</h2></header><div>
      <div class="field"><label for="name">Your name in Korean</label><div class="type-row"><input id="name" value={name} onInput={(e) => { setName(e.currentTarget.value); setPrefs({ name: e.currentTarget.value.trim() || undefined }); }} />{suggested && <button class="chip" onClick={() => { setName(suggested); setPrefs({ name: suggested }); }}>Use <span class="ko">{suggested}</span></button>}</div></div>
      <fieldset><legend>Interests</legend><div class="chips">{TOPICS.map(([id, t]) => <button key={id} class="chip" aria-pressed={l.interests.includes(id)} onClick={() => change((x) => ({ ...x, interests: x.interests.includes(id) ? x.interests.filter((i) => i !== id) : [...x.interests, id] }))}>{t}</button>)}</div><p class="hint">These steer what’s suggested. They never count as knowing something.</p></fieldset>
      <Pick k="reads" label="Hangul" opts={[['no', 'I can’t read it yet'], ['some', 'I’m getting there'], ['yes', 'I can read it']]} />
      <Pick k="typing" label="Typing Korean" opts={[['app', 'My normal keys, turned into Hangul here'], ['system', 'My computer’s own Korean keyboard']]} />
      <Pick k="voice" label="Voice for your own lines" opts={[['high', 'Higher'], ['low', 'Lower']]} />
      <p class="line-row"><Play text="반갑습니다." who="you" label="Hear it" /></p>
      {browserListens && <Pick k="speak" label="When you speak" opts={[['recognize', 'Let the browser turn it into text'], ['record', 'Only record, so I can compare by ear']]} />}
      {browserListens && <p class="hint">Browser speech recognition may send your voice to the browser’s maker (Google, for Chrome). Recording for comparison stays on this page and is dropped when you move on.</p>}
      <Toggle k="roman" label="Romanization" about="Latin letters under the Korean. Useful for a week or two." />
      <Toggle k="sounds" label="As it sounds" about="Shows the spoken version in brackets when it differs from the spelling." />
      <Toggle k="earsFirst" label="Listen first in conversations" about="Hides what people say until you ask to see it." />
      <Toggle k="timing" label="Notice hesitation" about="Compares how quickly you begin with your own usual pace, to tell “got it” from “worked it out”. Interruptions are ignored, and nothing is ever shown as a time." />
      <Toggle k="outside" label="Suggest things outside the app" about="Now and then, something to try with people." />
      <Pick k="theme" label="Light" opts={[['auto', 'Like my computer'], ['light', 'Day'], ['dark', 'Night']]} />
    </div></section>
  );
}

function Live() {
  const s = useStatus(), [code, setCode] = useState(accessCode());
  return (
    <section class="split"><header><h2>Live services</h2><p>Optional. Lessons, voices, lookup, practice and five conversations work without any of them.</p></header><div>
      <dl class="status"><div><dt>Language model</dt><dd>{s.llm ?? 'Not connected'}</dd></div><div><dt>Voice for new sentences</dt><dd>{s.tts ? 'Connected' : 'Your browser’s Korean voice, if it has one'}</dd></div><div><dt>Speech to text</dt><dd>{s.stt ? 'Connected' : browserListens && s.stt === false ? 'Your browser’s' : 'None. You can still record and compare.'}</dd></div>
        {s.month && (s.llm || s.tts || s.stt) && <div><dt>Estimated cost this month</dt><dd>${s.month.usd.toFixed(2)} of a ${s.month.limit} limit</dd></div>}</dl>
      {(s.needsCode || code) && <form class="type-row" onSubmit={(e) => { e.preventDefault(); void setAccessCode(code.trim()); }}><label for="code">Access code</label><input id="code" type="password" value={code} onInput={(e) => setCode(e.currentTarget.value)} /><button class="btn small">Save</button></form>}
      <p class="hint">What gets sent: the current exchange or idea, and one line about your level. Your history and settings stay here. If you say your name in a conversation, it goes along with that line.</p>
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
    <section class="split"><header><h2>Your record</h2><p>{s.disk ? 'Saved in this browser, with a copy in the app’s data folder on this computer.' : 'Saved in this browser only. Keep a backup if it matters to you.'}</p></header><div>
      {storageTrouble && <p class="trouble">This browser isn’t letting the app save. Download a backup before you close the page.</p>}
      <div class="ways"><button class="btn" onClick={out}>Download a backup</button><button class="link" onClick={() => file.current?.click()}>Restore from a backup</button><input ref={file} type="file" accept="application/json,.json" class="sr" tabIndex={-1} aria-label="Backup file" onChange={(e) => load(e.currentTarget.files?.[0])} /></div>
      {msg && <p role="status">{msg}</p>}
      <p>{sure ? <>This removes everything the app knows about you{s.disk ? ', including the copy on this computer' : ''}. <button class="link danger" onClick={() => { replaceLearner({ ...fresh(COURSE.id), interests: [] }); setSure(false); go(''); }}>Erase it</button><button class="link" onClick={() => setSure(false)}>Keep it</button></> : <button class="link" onClick={() => setSure(true)}>Erase and start again</button>}</p>
    </div></section>
  );
}
