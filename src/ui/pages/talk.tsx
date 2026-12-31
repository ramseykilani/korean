import { useEffect, useRef, useState } from 'preact/hooks';
import type { Expect, Judgement, Line } from '../../core/types.ts';
import { activeMoment, modelNeeded, openTalk, resumeTalk, saveTalk, takeTurn, type TalkKit, type TalkState } from '../../core/talk.ts';
import { examples, personalExample } from '../../course/en-ko/personal.ts';
import { understoodPart } from '../../course/en-ko/follow.ts';
import { ASK_BACK, hasHangul, judge, landed, withName } from '../../lang/ko/index.ts';
import { ENGLISH, PUZZLED, REHEARSALS, REPAIR, rehearsalById, type Rehearsal } from '../../course/en-ko/rehearsals.ts';
import { change, encounter, learner, noteDown, setDraft, useLearner, useStatus } from '../state.ts';
import { play, stop, useCapture } from '../audio.ts';
import { converse, lastTrouble, type Turn } from '../live.ts';
import { Answer, PlayBack, type How } from '../answer.tsx';
import { MyWords, type PersonalLine } from '../my-words.tsx';
import { Cloth } from '../cloth.tsx';
import { Icon, Ko, Play } from '../parts.tsx';
import { Said, Ways } from '../steps.tsx';
import { Ask, closeMargin, Mixed, useMarginOpen } from '../margin.tsx';

const kit: TalkKit = { judge, landed, repair: REPAIR, askBack: ASK_BACK, puzzled: PUZZLED, english: ENGLISH };

export function TalkList() {
  const st = useStatus(), l = useLearner();
  return (
    <main class="page talk-list">
      <header class="page-head"><h1>Have a conversation</h1><p>Pick a situation. You’ll hear the other person and get help with your reply.</p></header>
      <div class="swatches">
        {REHEARSALS.map((r) => <article class="swatch" key={r.id}><a href={`#/talk/${r.id}`}><Cloth name={r.id} w={260} h={120} size={40} /><b>{resumeTalk(r.id, r, l.rehearsal) && 'Resume · '}{r.title}</b><span>{r.blurb}</span></a></article>)}
      </div>
      <section class="open-talk">
        <h2>About anything at all</h2>
        {st.llm ? <OpenStart /> : <p>With a language model connected, you can talk about whatever is on your mind, in any setting you describe. {st.signIn && !st.user ? <a href="#/you">Sign in to use it.</a> : st.needsCode ? 'Enter the access code in Progress and settings.' : st.user ? 'It isn’t available just now.' : 'The README shows how to add one.'} The conversations above don’t need it.</p>}
      </section>
      {l.phrases.length > 0 && <p class="hint">You can use your saved phrases during the conversation.</p>}
    </main>
  );
}
let nextTopic = '';
let openingLine:Line | undefined;
/** Explicit, one-shot handoff. No learner text in the URL, no automatic
 * upload of the saved list and no resend on refresh. */
export function talkFromPhrase(ko:string) {
  nextTopic = 'Respond to my opening line in a situation where I could use it.';
  openingLine = {who:'you',ko,en:''};
  location.hash = '#/talk/open';
}
function OpenStart() {
  const [v, set] = useState('');
  return <><p class="hint">Your topic and replies go to the language model. The app keeps this chat open until you leave.</p>
    <form class="type-row" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { nextTopic = v.trim(); location.hash = '#/talk/open'; } }}><label class="sr" for="open-topic">Describe the conversation</label><input id="open-topic" value={v} onInput={(e) => set(e.currentTarget.value)} placeholder="Someone at a climbing gym asks how long I’ve been climbing" /><button class="btn">Begin</button></form></>;
}

interface Entry { line: Line; j?: Judgement; mine?: boolean; how?: How | 'tap'; hidden?: boolean }

export function Talk({ id }: { id: string }) {
  const st = useStatus(), r = rehearsalById(id);
  const [mode, setMode] = useState<'authored' | 'live'>(r ? 'authored' : 'live');
  const [handoff, setHandoff] = useState<Entry[]>(() => {
    const first = openingLine; openingLine = undefined;
    return !r && first ? [{line:first,mine:true,how:'tap'}] : [];
  });
  const [topic] = useState(() => { const v = nextTopic; nextTopic = ''; return v; });
  if (!r && !topic) return <main class="page"><h1>This live conversation has ended.</h1><a class="link" href="#/talk">Start a new conversation</a></main>;
  if (!r && !st.llm) return <main class="page"><h1>This one needs a language model.</h1><p><a href="#/talk">Other conversations</a></p></main>;
  return <Conversation key={`${id}${mode}`} id={id} r={r} topic={topic} live={mode === 'live'} canLive={!!st.llm && !!r}
    handoff={handoff} onMode={pair => { setHandoff(pair ?? []); setMode(mode === 'live' ? 'authored' : 'live'); }} />;
}

function Conversation({ id, r, topic, live, canLive, onMode, handoff }: { id: string; r?: Rehearsal; topic: string; live: boolean; canLive: boolean; onMode: (pair?:Entry[]) => void; handoff:Entry[] }) {
  const l = useLearner(), margin = useMarginOpen(), recording = useCapture();
  const [typed, setTyped] = useState(false);
  const [personal, setPersonal] = useState<PersonalLine>();
  const [unmatched, setUnmatched] = useState(false);
  const [log, setLog] = useState<Entry[]>([]), [state, setState] = useState<TalkState | null>(null), [over, setOver] = useState(false), [busy, setBusy] = useState(false), [help, setHelp] = useState(false), [voice, setVoice] = useState<string | null | undefined>(undefined), [trouble, setTrouble] = useState('');
  const pending = useRef(false), assisted = useRef(false), who = r?.who ?? 'jiwoo', alive = useRef(true), latest = useRef(log); latest.current = log;
  const setting = r ? `${r.title}. ${r.blurb} You are ${r.id === 'cafe' ? 'the barista' : r.id === 'shop' ? 'the shopkeeper' : 'a friend or new acquaintance'}.` : topic;
  const push = (...e: Entry[]) => setLog((x) => [...x, ...e]);
  const saySeries = async (ls: Line[], rate = 1) => { for (const x of ls) { const p = await play(x.ko, x.who, rate); if (p === 'stopped' || !alive.current) return; } };

  const liveTurn = async (turns: Turn[], spoken: boolean) => {
    if (pending.current) return null;
    pending.current = true;
    setBusy(true); setTrouble('');
    const reply = await converse(setting, turns, [], spoken);
    pending.current = false;
    if (!alive.current) return null;
    setBusy(false);
    if (!reply) { setTrouble(lastTrouble || 'No reply this time.'); return null; }
    const line: Line = { who, ko: reply.reply_ko, en: reply.reply_en };
    push({ line, hidden: l.prefs.earsFirst }); void play(line.ko, who);
    if (reply.finished) setOver(true);
    return reply;
  };
  const position = (s: TalkState, guide: boolean) => {
    setState(s); setHelp(guide); assisted.current = guide;
    change(x => ({ ...x, rehearsal: saveTalk(id, r!, s, guide) }));
  };
  const start = (resume: boolean) => {
    setPersonal(undefined); setUnmatched(false);
    const saved = resume && resumeTalk(id, r!, learner().rehearsal);
    const s = saved || openTalk(r!).state;
    position(s, !!(saved && learner().rehearsal?.help) || modelNeeded(learner(), activeMoment(r!, s)));
    setVoice(undefined); setOver(false);
    setLog([{ line: s.last!, hidden: learner().prefs.earsFirst }]);
    void play(s.last!.ko, s.last!.who);
  };
  useEffect(() => {
    alive.current = true;
    if (live) {
      setLog(handoff);
      void liveTurn(handoff.map(e => ({who:e.mine ? 'learner' : 'them', ko:e.line.ko})),handoff.at(-1)?.how === 'say');
    }
    else start(true);
    return () => { alive.current = false; stop(); closeMargin(); };
  }, []);
  useEffect(() => { if (log.length > 1) window.scrollTo(0, 0); }, [log.length]);
  useEffect(() => { if (margin) assisted.current = true; }, [margin]);

  const repeatShown = useRef(false);
  const moment = !live && state ? activeMoment(r!, state) : undefined;
  const send = async (text: string, how: How | 'tap', helped = help || assisted.current) => {
    if (busy || pending.current || over) return;
    stop(); closeMargin();
    if (how !== 'tap') setTyped(how === 'type');
    setVoice(undefined);
    if (live) {
      setPersonal(undefined);
      const turns: Turn[] = [...latest.current.map((e) => ({ who: e.mine ? 'learner' as const : 'them' as const, ko: e.line.ko })), { who: 'learner', ko: text }];
      push({ line: { who: 'you', ko: text, en: '' }, mine: true, how }); setHelp(false);
      const res = await liveTurn(turns, how === 'say');
      if (res && res.verdict !== 'fine' && (res.why || res.better)) setLog((x) => { const i = x.findLastIndex((e) => e.mine); return x.map((e, k) => (k === i ? { ...e, j: { verdict: res.verdict, why: res.why || undefined, better: res.better || undefined, by: 'model' } } : e)); });
      return;
    }
    const t = takeTurn(r!, kit, state!, text, { spoken: how === 'say' });
    setUnmatched(t.kind === 'puzzled');
    if (t.kind === 'repeat' && t.item === 'pardon' && repeatShown.current) helped = true;
    if (t.kind === 'moved') repeatShown.current = false;
    const j = t.kind === 'moved' ? t.judgement : t.kind === 'puzzled' ? t.judgement : undefined;
    const item = t.item;
    if (item && how === 'tap') encounter(item);
    else if (item && how !== 'tap' && (t.kind === 'moved' || (t.kind === 'repeat' && item !== 'and-you'))) noteDown({ item, skill: how, cue: `talk:${id}:${state!.at}`, ok: true, help: helped ? 'text' : 'none', open: true, verdict: j?.verdict ?? 'fine', by: 'course' });
    // Missing coverage in a guided chat is our limitation. Keep the real
    // prompt in view, with an explicit way into a live reply if available.
    const says = t.kind === 'puzzled' ? [state!.last!] : t.says, rate = t.kind === 'repeat' && t.slow ? 0.72 : 1;
    push({ line: { who: 'you', ko: text, en: '' }, mine: true, how, j }, ...says.map((line) => ({ line, hidden: l.prefs.earsFirst && !(t.kind === 'repeat' && t.meaning) })));
    if (t.kind === 'moved') {
      setPersonal(undefined);
      if (l.drafts[`talk:${id}:${state!.at}`]) setDraft(`talk:${id}:${state!.at}`, '');
      position(t.state, modelNeeded(learner(), activeMoment(r!, t.state))); setOver(t.end);
    } else if (t.kind === 'puzzled') position(t.state, true);
    else setState(t.state);
    if (t.kind !== 'puzzled') void saySeries(says, rate);
  };
  const branches = moment ? [...moment.on].sort((a,b) => Number(!a.item) - Number(!b.item)) : [];
  const fits = (ko:string) => !!moment?.on.some(b => judge(ko,b.expect).verdict === 'fine');
  const chosen = l.phrases.find(p => p.id === state?.vars.phrase);
  const saved = !live && state ? chosen && fits(chosen.ko) ? {who:'you',ko:chosen.ko,en:chosen.en}
    : personalExample(l.phrases, `talk:${id}:${state.at}`,l.prefs.name) : undefined;
  const models = examples(branches.flatMap(b => withName(b.expect as Expect, l.prefs.name || '벤', l.prefs.displayName || (l.prefs.name ? undefined : 'Ben')).models)
    .filter((m, i, all) => all.findIndex(x => m.ko === x.ko) === i), personal ?? (saved && fits(saved.ko) ? saved : undefined)).slice(0, 5);
  const noted = log.filter(e => e.mine && e.j && e.j.verdict !== 'fine' && e.j.better);
  const active = log.at(-1), earlier = log.slice(0, -1), lastMine = log.findLast(e => e.mine);
  const part = unmatched && moment && lastMine ? understoodPart(moment,lastMine.line.ko) : undefined;
  const [revealed, setRevealed] = useState<Entry>();
  const showHelp = () => { if (state) position(state, true); };
  const use = (m: Line) => void send(m.ko, 'tap', true);
  const title = r?.title ?? 'Open conversation';
  return (
    <main class="page scene lesson talk">
      <header class="setting">
        <Cloth name={r?.id ?? 'own'} w={88} h={64} size={23} bold={0.48} />
        <h1>{title}</h1>
        {!over && <a class="link leave" href="#/"><Icon name="pause" />{live ? 'End chat' : 'Pause here'}</a>}
      </header>
      <div class="exchange">
        {topic && !handoff.length && <p class="situation">{topic}</p>}
        {live && <p class="hint">Live conversation with a language model. This chat ends when you leave.</p>}
        {active && <div class="active-turn" aria-live="polite" key={log.length}>
          {lastMine && lastMine !== active && <p class="last-reply">{lastMine.how === 'tap' ? 'Example' : lastMine.how === 'say' ? 'I heard' : 'You'} · <span lang="ko">{lastMine.line.ko}</span></p>}
          {earlier.at(-1) && !earlier.at(-1)!.mine && <p class="ack">{earlier.at(-1)!.line.en}</p>}
          <Spoken e={active} onOpen={() => setRevealed(active)} />
          {unmatched && lastMine && state?.last && <div class="unmatched">
            {part ? <><p>I understood <span lang="ko">{part}</span> The rest goes beyond this guided conversation.</p>
              <button type="button" class="link" onClick={() => void send(part,'tap',true)}>Continue with just that part</button></>
              : <p>I can’t follow that reply in this guided conversation. Your Korean may be fine.</p>}
            {canLive && <button type="button" class="link" onClick={() => onMode([{line:state.last!}, lastMine])}>Continue with AI using this question and my reply</button>}
          </div>}
          {lastMine?.j?.why && lastMine !== active && !over && <p class="hint"><Mixed text={lastMine.j.why} /></p>}
        </div>}
        {busy && <p class="wait" role="status">Thinking of a reply</p>}
        {trouble && <div class="trouble" role="status"><p>{trouble}</p>
          <div class="ways"><button class="btn" onClick={() => {
            const turns = latest.current.map(e => ({ who: e.mine ? 'learner' as const : 'them' as const, ko: e.line.ko }));
            void liveTurn(turns, lastMine?.how === 'say');
          }}>Try again</button>
          {r ? <button class="link" onClick={() => onMode()}>Back to guided conversation</button> : <a class="link" href="#/talk">Choose another conversation</a>}</div>
        </div>}
        {over ? (
          <section class="finish"><h2>A good place to stop.</h2>
            {noted.length > 0 && <><p>Another way to say it</p><ul class="models">{noted.slice(0, 2).map((e, i) =>
              <li key={i}><Play text={e.j!.better!} who="you" /><div><Ko line={{ who: 'you', ko: e.j!.better!, en: '' }} /><span class="en">You said “<span class="ko">{e.line.ko}</span>”</span></div></li>)}</ul></>}
            <div class="ways"><a class="btn" href="#/">Back home</a><a class="link" href="#/talk">Other conversations</a></div>
          </section>
        ) : active && !busy && !trouble && !active.mine && (
          <section class="step reply">
            <p class="asked"><Mixed text={moment?.ask || 'Answer in Korean.'} /></p>
            {voice !== undefined ? (
              <div class="verdict"><p>I can’t transcribe that here. {models.length ? 'Which was closest to what you said?' : 'You can type your reply.'}</p>
                {voice && <PlayBack url={voice} />}
                {models.length > 0 && <Ways models={models} onUse={use} />}
                <div class="ways"><button class="link" onClick={() => { setTyped(true); setVoice(undefined); }}>Type instead</button>
                  <button class="link" onClick={() => { setTyped(false); setVoice(undefined); }}>Try the mic again</button></div>
              </div>
            ) : (
              <Answer id={`talk:${id}:${state?.at ?? 'open'}`} key={`${log.length}/${state?.at}`} transient={live}
                onSend={(t, h) => void send(t, h)} onVoice={setVoice} autoFocus resumeTyping={typed}
                model={help ? models[0]?.ko : undefined} onPaste={() => { assisted.current = true; }}
                examples={canSelect => help && models.length > 0 && <Ways models={models.slice(0, 1)} onUse={canSelect ? use : undefined} />}
                afterActions={canSelect => <>
                  <MyWords context={moment?.ask || 'Reply in everyday polite Korean'} line={personal} fits={ko => live || canLive || fits(ko)}
                    onHelp={() => { assisted.current = true; }} choose={p => { setPersonal(p); if (live) setHelp(!!p); else showHelp(); }} />
                  {help && models.length > 1 && <details class="other-replies"><summary>Other ways to answer</summary>
                    <Ways models={models.slice(1)} onUse={canSelect ? use : undefined} /></details>}
                  {l.phrases.length > 0 && <Carry onUse={canSelect ? ko => void send(ko, 'tap', true) : undefined} onRead={() => { assisted.current = true; }} />}
                </>}>
                {moment && !help && <button type="button" class="link" onClick={showHelp}>Show me a way</button>}
              </Answer>
            )}
          </section>
        )}
        {active && !active.mine && !busy && (!active.hidden || revealed === active) && <Ask key={log.length}
          line={active.line} onHelp={() => { assisted.current = true; }} />}
        {!recording && !busy && !over && active && !active.mine && <details key={`repeat-${log.length}`} class="other-replies"
          onToggle={e => { if (e.currentTarget.open) repeatShown.current = true; }}>
          <summary>Ask them to repeat</summary>
          <Ways models={[{ ko:'다시 한번 말씀해 주세요.', en:'Could you say that again?', who:'you' }]} />
          <button class="link" onClick={() => void send('다시 한번 말씀해 주세요.', 'tap', true)}>Ask for me</button>
        </details>}
        {earlier.length > 0 && !recording && <details key={`earlier-${log.length}`} class="earlier" onToggle={e => { if (e.currentTarget.open) assisted.current = true; }}>
          <summary>Earlier lines</summary>
          {earlier.map((e, i) => <Spoken key={i} e={e} />)}
        </details>}
        {!recording && !busy && !over && <div class="ways talk-options">
          {!live && log.length > 0 && <button class="link" onClick={() => { stop(); start(false); window.scrollTo(0,0); }}>Start over</button>}
          {canLive && !trouble && !unmatched && <button class="link" onClick={() => onMode()}>{live ? 'Back to guided conversation' : 'Start a live version with AI'}</button>}
        </div>}
      </div>
    </main>
  );
}

function Carry({ onUse, onRead }: { onUse?: (ko: string) => void; onRead: () => void }) {
  const l = useLearner();
  return <details class="other-replies saved-replies" onToggle={e => { if (e.currentTarget.open) onRead(); }}>
    <summary>My saved phrases</summary>
    <div class="carry"><Ways models={l.phrases.map(p => ({ ko: p.ko, en: p.en, who: 'you' }))} onUse={onUse && (line => onUse(line.ko))} /></div>
  </details>;
}
function Spoken({ e, onOpen }: { e: Entry; onOpen?: () => void }) {
  const [open, setOpen] = useState(!e.hidden);
  if (e.mine) return <div class="yours"><Said example={e.how === 'tap'} line={e.line} plain />{e.j?.why && <p class="nudge"><Mixed text={e.j.why} />{e.j.by === 'model' && ' (from the language model)'}</p>}</div>;
  return <div class="theirs"><Said line={e.line} veil={!open} plain={!hasHangul(e.line.ko)} />
    {!open && <button class="link reveal" onClick={() => { setOpen(true); onOpen?.(); }}>Show the words</button>}</div>;
}
