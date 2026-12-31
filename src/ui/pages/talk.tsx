import { useEffect, useRef, useState } from 'preact/hooks';
import type { Expect, Judgement, Line } from '../../core/types.ts';
import { openTalk, takeTurn, type TalkKit, type TalkState } from '../../core/talk.ts';
import { ASK_BACK, hasHangul, judge, landed, withName } from '../../lang/ko/index.ts';
import { ENGLISH, PUZZLED, REHEARSALS, REPAIR, rehearsalById, type Rehearsal } from '../../course/en-ko/rehearsals.ts';
import { encounter, learner, noteDown, setPrefs, useLearner, useStatus } from '../state.ts';
import { play, stop } from '../audio.ts';
import { converse, lastTrouble, type Turn } from '../live.ts';
import { Answer, PlayBack, type How } from '../answer.tsx';
import { Cloth } from '../cloth.tsx';
import { Ko, Play, Reveal } from '../parts.tsx';
import { Said, Ways } from '../steps.tsx';
import { Mixed } from '../margin.tsx';

const kit: TalkKit = { judge, landed, repair: REPAIR, askBack: ASK_BACK, puzzled: PUZZLED, english: ENGLISH };

export function TalkList() {
  const st = useStatus(), l = useLearner();
  return (
    <main class="page talk-list">
      <header class="page-head"><h1>Have a conversation</h1><p>No two of these go quite the same way. Say it however you like. If you get lost, 다시 한번 말씀해 주세요 and 천천히 말씀해 주세요 work here as they do with anyone.</p></header>
      <div class="swatches">
        {REHEARSALS.map((r) => <article class="swatch" key={r.id}><a href={`#/talk/${r.id}`}><Cloth name={r.id} w={260} h={120} size={40} /><b>{r.title}</b><span class="ko" lang="ko">{r.own}</span><span>{r.blurb}</span></a></article>)}
      </div>
      <section class="open-talk">
        <h2>About anything at all</h2>
        {st.llm ? <OpenStart /> : <p>With a language model connected, you can talk about whatever is on your mind, in any setting you describe. {st.signIn && !st.user ? <a href="#/you">Sign in to use it.</a> : st.needsCode ? 'Enter the access code in Progress and settings.' : st.user ? 'It isn’t available just now.' : 'The README shows how to add one.'} The conversations above don’t need it.</p>}
      </section>
      {l.phrases.length > 0 && <p class="hint">You can use your saved phrases during the conversation.</p>}
    </main>
  );
}
function OpenStart() {
  const [v, set] = useState('');
  return <form class="type-row" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { sessionStorage.setItem('open-talk', v.trim()); location.hash = '#/talk/open'; } }}><label class="sr" for="open-topic">Describe the conversation</label><input id="open-topic" value={v} onInput={(e) => set(e.currentTarget.value)} placeholder="Someone at a climbing gym asks how long I’ve been climbing" /><button class="btn">Begin</button></form>;
}

interface Entry { line: Line; j?: Judgement; mine?: boolean; how?: How | 'tap'; hidden?: boolean }

export function Talk({ id }: { id: string }) {
  const st = useStatus(), r = rehearsalById(id);
  const [mode, setMode] = useState<'authored' | 'live'>(r ? 'authored' : 'live');
  if (!r && !st.llm) return <main class="page"><h1>This one needs a language model.</h1><p><a href="#/talk">Other conversations</a></p></main>;
  return <Conversation key={`${id}${mode}`} id={id} r={r} live={mode === 'live'} canLive={!!st.llm && !!r} onMode={() => setMode(mode === 'live' ? 'authored' : 'live')} />;
}

function Conversation({ id, r, live, canLive, onMode }: { id: string; r?: Rehearsal; live: boolean; canLive: boolean; onMode: () => void }) {
  const l = useLearner(), topic = r ? '' : sessionStorage.getItem('open-talk') ?? 'A friendly chat with someone new.';
  const [typed, setTyped] = useState(false);
  const [log, setLog] = useState<Entry[]>([]), [state, setState] = useState<TalkState | null>(null), [over, setOver] = useState(false), [busy, setBusy] = useState(false), [help, setHelp] = useState(false), [voice, setVoice] = useState<string | null | undefined>(undefined), [trouble, setTrouble] = useState('');
  const end = useRef<HTMLDivElement>(null), who = r?.who ?? 'jiwoo', alive = useRef(true), latest = useRef(log); latest.current = log;
  const setting = r ? `${r.title}. ${r.blurb} You are ${r.id === 'cafe' ? 'the barista' : r.id === 'shop' ? 'the shopkeeper' : 'a friend or new acquaintance'}.` : topic;
  const push = (...e: Entry[]) => setLog((x) => [...x, ...e]);
  const saySeries = async (ls: Line[], rate = 1) => { for (const x of ls) { const p = await play(x.ko, x.who, rate); if (p === 'stopped' || !alive.current) return; } };

  const liveTurn = async (turns: Turn[], spoken: boolean) => {
    setBusy(true); setTrouble('');
    const reply = await converse(setting, turns, l.phrases.slice(0, 4).map((p) => p.ko), spoken);
    if (!alive.current) return null;
    setBusy(false);
    if (!reply) { setTrouble(lastTrouble || 'No reply this time.'); return null; }
    const line: Line = { who, ko: reply.reply_ko, en: reply.reply_en };
    push({ line, hidden: l.prefs.earsFirst }); void play(line.ko, who);
    if (reply.finished) setOver(true);
    return reply;
  };
  useEffect(() => {
    alive.current = true;
    if (live) void liveTurn([], false);
    else { const o = openTalk(r!); setState(o.state); setLog([{ line: o.line, hidden: learner().prefs.earsFirst }]); void play(o.line.ko, o.line.who); }
    return () => { alive.current = false; stop(); };
  }, []);
  useEffect(() => { if (log.length > 1) requestAnimationFrame(() => end.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })); }, [log.length, over]);

  const moment = !live && state ? r!.moments[state.at] : undefined;
  const send = async (text: string, how: How | 'tap', helped = help) => {
    if (how !== 'tap') setTyped(how === 'type');
    setVoice(undefined);
    if (live) {
      const turns: Turn[] = [...latest.current.map((e) => ({ who: e.mine ? 'learner' as const : 'them' as const, ko: e.line.ko })), { who: 'learner', ko: text }];
      push({ line: { who: 'you', ko: text, en: '' }, mine: true, how }); setHelp(false);
      const res = await liveTurn(turns, how === 'say');
      if (res && res.verdict !== 'fine' && (res.why || res.better)) setLog((x) => { const i = x.findLastIndex((e) => e.mine); return x.map((e, k) => (k === i ? { ...e, j: { verdict: res.verdict, why: res.why || undefined, better: res.better || undefined, by: 'model' } } : e)); });
      return;
    }
    const t = takeTurn(r!, kit, state!, text, { spoken: how === 'say' });
    const j = t.kind === 'moved' ? t.judgement : t.kind === 'puzzled' ? t.judgement : undefined;
    const item = t.item;
    if (item && how === 'tap') encounter(item);
    else if (item && how !== 'tap' && (t.kind === 'moved' || (t.kind === 'repeat' && item !== 'and-you'))) noteDown({ item, skill: how, cue: `talk:${id}:${state!.at}`, ok: true, help: helped ? 'text' : 'none', open: true, verdict: j?.verdict ?? 'fine', by: 'course' });
    const says = t.says, rate = t.kind === 'repeat' && t.slow ? 0.72 : 1;
    push({ line: { who: 'you', ko: text, en: '' }, mine: true, how, j }, ...says.map((line) => ({ line, hidden: l.prefs.earsFirst && !(t.kind === 'repeat' && t.meaning) })));
    setState(t.state); if (t.kind === 'moved') { setHelp(false); setOver(t.end); }
    if (t.kind === 'puzzled' && t.state.misses > 1) setHelp(true);
    void saySeries(says, rate);
  };
  const models = moment ? moment.on.flatMap((b) => withName(b.expect as Expect, l.prefs.name || '벤', l.prefs.displayName || (l.prefs.name ? undefined : 'Ben')).models.slice(0, 1)).slice(0, 4) : [];
  const noted = log.filter((e) => e.mine && e.j && e.j.verdict !== 'fine' && e.j.better);
  return (
    <main class="page scene talk">
      <div class="strip"><Cloth name={r?.id ?? 'own'} w={120} h={900} size={62} bold={0.42} /><p class="ko vertical" lang="ko" aria-hidden="true">{r?.own ?? '이야기'}</p></div>
      <div class="script">
        <header><h1>{r?.title ?? 'About anything'}</h1>{!r && <p class="aside">{topic}</p>}
          <p class="aid"><button class="link" aria-pressed={l.prefs.earsFirst} onClick={() => setPrefs({ earsFirst: !l.prefs.earsFirst })}>{l.prefs.earsFirst ? 'Show words as they speak' : 'Hide words until I ask'}</button>
            {canLive && <button class="link" onClick={onMode}>{live ? 'Use the scripted version' : 'Let it go anywhere (uses the language model)'}</button>}</p></header>
        <div class="so-far">{log.map((e, i) => <Spoken key={i} e={e} />)}</div>
        <div class="now">
          {busy && <p class="wait">Thinking of a reply</p>}
          {trouble && <p class="trouble" role="status">{trouble} {log.length ? <button class="link" onClick={() => { const turns = latest.current.map((e) => ({ who: e.mine ? 'learner' as const : 'them' as const, ko: e.line.ko })); void liveTurn(turns, false); }}>Try again</button> : null} {r && <button class="link" onClick={onMode}>Use the scripted version</button>}</p>}
          {over ? (
            <section class="finish"><h2>That was a whole conversation.</h2>
              {noted.length > 0 ? <><p>They followed you. If you’re curious, {noted.length === 1 ? 'one thing' : 'a couple of things'} could be smoother:</p><ul class="models">{noted.slice(0, 2).map((e, i) => <li key={i}><Play text={e.j!.better!} who="you" /><div><Ko line={{ who: 'you', ko: e.j!.better!, en: '' }} /><span class="en">You said: <span class="ko">{e.line.ko}</span></span></div></li>)}</ul></> : <p>Next time it may take a different turn.</p>}
              <div class="ways"><a class="btn" href="#/">Done</a><a class="link" href="#/talk">Other conversations</a></div></section>
          ) : (log.length > 0 && (
            <section class="step reply">
              {moment?.ask && <p class="asked"><Mixed text={moment.ask} /></p>}
              {voice !== undefined ? (
                <div class="verdict"><p>I can’t turn speech into text here. Which was closest to what you said?</p>{voice && <PlayBack url={voice} />}
                  {models.length ? <Ways models={models} onUse={(m) => void send(m.ko, 'tap', true)} /> : null}<div class="ways"><button class="link" onClick={() => setVoice(undefined)}>Try again, or type it</button></div></div>
              ) : (
                <Answer id={`talk:${id}`} key={log.length} busy={busy} onSend={(t, h) => void send(t, h)} onVoice={setVoice} autoFocus resumeTyping={typed}
                  examples={(canSelect) => help && models.length > 0 && <Ways models={models} onUse={canSelect ? (m) => void send(m.ko, 'tap', true) : undefined} />}
                  afterActions={(canSelect) => l.phrases.length > 0 && <Carry onUse={canSelect ? (ko) => void send(ko, 'tap', true) : undefined} />}>
                  {moment && !help && <button type="button" class="link" onClick={() => setHelp(true)}>Show me a way</button>}
                  <button type="button" class="link" onClick={() => void send('다시 한번 말씀해 주세요.', 'tap', true)}>Ask them to repeat</button>
                </Answer>
              )}
            </section>
          ))}
        </div>
        <div ref={end} class="end" />
      </div>
    </main>
  );
}
function Carry({ onUse }: { onUse?: (ko: string) => void }) {
  const l = useLearner();
  return <div class="carry"><p>{onUse ? 'Send a saved phrase' : 'Hear a saved phrase'}</p>{l.phrases.slice(0, 4).map((p) =>
    onUse ? <button type="button" class="chip" key={p.id} title={p.en} onClick={() => onUse(p.ko)}><span class="ko" lang="ko">{p.ko}</span></button>
      : <Play key={p.id} text={p.ko} label={p.ko} />
  )}</div>;
}
function Spoken({ e }: { e: Entry }) {
  const [open, setOpen] = useState(!e.hidden);
  if (e.mine) return <div class="yours"><Said example={e.how === 'tap'} line={e.line} plain />{e.j?.why && <p class="nudge"><Mixed text={e.j.why} />{e.j.better && !e.j.why.includes(e.j.better.replace(/[.?!]$/, '')) && <> <span class="ko">{e.j.better}</span></>}{e.j.by === 'model' && ' (from the language model)'}</p>}</div>;
  return <div class="theirs"><Said line={e.line} veil={!open} plain />{open ? (e.line.en && hasHangul(e.line.ko) && <Reveal label="In English"><p class="en in">{e.line.en}</p></Reveal>) : <button class="link reveal" onClick={() => setOpen(true)}>Show the words</button>}</div>;
}
