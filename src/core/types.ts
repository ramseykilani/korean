/** Shapes shared by the engine and any course. Nothing here knows about Korean. */

/** Ear, eye, hand and voice are separate abilities and separate evidence. */
export type Skill = 'hear' | 'read' | 'type' | 'say';
export const SKILLS: Skill[] = ['hear', 'read', 'type', 'say'];

export interface Line {
  ko: string;
  en: string;
  /** Speaker id from the course cast. */
  who?: string;
}

/** What the learner was trying to say, with room for every natural way of saying it. */
export interface Expect {
  /** Ways that work. The first is the one shown if someone asks for a model. */
  models: Line[];
  /** Compare complete answers without spaces or punctuation. A course may
   * check several clauses together when a single pattern would lose meaning. */
  accept?: (RegExp | ((form:string) => boolean))[];
  /** Understood or wrong in an instructive way. Checked before `accept`. */
  traps?: Trap[];
  /** Pieces to build from, offered as a hint. Defaults to the words of the first model. */
  pieces?: string[];
  /** A name the learner fills in. */
  slot?: 'name';
  /** Only for two otherwise identical forms that differ in intonation. */
  question?: boolean;
}
export type Verdict = 'fine' | 'understandable' | 'register' | 'spelling' | 'wrong' | 'offtopic' | 'unsure';
export interface Trap { match: RegExp; verdict: Exclude<Verdict, 'fine' | 'unsure'>; why: string; better?: string }

export interface Judgement {
  verdict: Verdict;
  why?: string;
  better?: string;
  /** Who judged: authored answers and rules, a model, or the learner. */
  by: 'course' | 'model' | 'self';
}

export interface Choice { en: string; right?: boolean }

/** A short note in the margin. Always closed until asked for. */
export interface Note { title: string; body: string[]; examples?: Line[] }

export type Step =
  /** Sets the scene in English. */
  | { kind: 'aside'; text: string }
  /** Someone says something; nothing is asked. */
  | { kind: 'line'; line: Line; note?: Note }
  /** Someone says something; what did they mean? */
  | { kind: 'catch'; id: string; item: string; line: Line; ask: string; choices: Choice[]; note?: Note }
  /** Something to read: a sign, a menu, a message. */
  | { kind: 'read'; id: string; item: string; line: Line; look?: 'sign' | 'message' | 'menu'; ask: string; choices: Choice[]; note?: Note }
  /** Your turn. */
  | { kind: 'reply'; id: string; item: string; ask: string; expect: Expect; note?: Note };

export interface Scene {
  id: string;
  part: string;
  title: string;
  /** Korean line used as the scene's face. */
  face: string;
  can: string;
  topics: string[];
  minutes?: never;
  steps: Step[];
  /** Optional invitation outside the app, shown once at the end. */
  outside?: string;
  /** Media ids that suit this scene. */
  media?: string[];
}

export interface GetCue {
  id: string; line: Line; ask: string; choices: Choice[]; look?: 'sign' | 'message' | 'menu';
  /** Uses the taught pattern with one small change. Prefer it before longer exchanges. */
  starter?: boolean;
}
export interface MakeCue { id: string; ask: string; after?: Line; expect: Expect }

/** One thing worth being able to do. Evidence attaches here, per skill. */
export interface Item {
  id: string;
  scene: string;
  /** Plain English: what it lets you do. */
  can: string;
  form: string;
  topics?: string[];
  get: GetCue[];
  make: MakeCue[];
}

export type Help = 'none' | 'replay' | 'hint' | 'text' | 'answer';

export interface Observation {
  item: string;
  skill: Skill;
  cue: string;
  ok: boolean;
  help: Help;
  /** A tap among options can be luck. An open reply cannot. */
  open: boolean;
  /** A fitting, independent reply to a written or spoken prompt. */
  applied?: boolean;
  verdict?: Verdict;
  by?: Judgement['by'];
  /** Compared with the learner's own usual pace on the same kind of task. */
  pace?: 'usual' | 'slow';
}

export interface Evidence {
  /** How many days this is likely to stay reachable. */
  hold: number;
  at: number;
  /** Unassisted successes, open or tapped. */
  solo: number;
  helped: number;
  missed: number;
  last: 'solo' | 'helped' | 'missed';
  cues: string[];
  /** Successful recognition needs different prompts, not repeated taps on one answer. */
  recognized?: string[];
  /** This ability was used to understand a prompt in an open exchange. */
  appliedAt?: number;
  lastBy?: Judgement['by'];
  /** The learner said so. Always wins until they say otherwise. */
  said?: 'know' | 'more';
}
export type Standing = 'shown' | 'unsure' | 'new';

export interface SavedPhrase {
  id: string;
  ko: string;
  en: string;
  /** The idea in the learner's own words. */
  idea?: string;
  /** Short, ordered pieces of this exact line, when available. */
  pieces?: {ko:string; en:string}[];
  topic?: string;
  at: number;
  source: 'course' | 'frame' | 'model' | 'own';
}

export interface TurnLog { step: number; ko?: string; en?: string; judgement?: Judgement; how?: 'type' | 'say' | 'pieces' | 'tap' }
/** One familiar exchange, stored by its authored reply id so it survives a pause. */
export interface ReturnTurn {
  cue: string;
  when: 'opening' | 'closing';
  channel: 'hear' | 'read' | 'situation';
}
export interface ScenePlace {
  at: number;
  log: TurnLog[];
  finished?: number;
  touched: number;
  /** A listening example in progress, or a name borrowed for this lesson. */
  followup?: string;
  sample?: { ko: string; en: string };
  turn?: ReturnTurn;
  /** Keep the same support after pausing, without storing another answer. */
  support?: { cue: string; kind: 'hint' | 'prompt' | 'example' };
  /** Most recent return to a familiar phrase. Skipping counts for spacing only. */
  revisited?: { cue: string; at: number; closing?: Omit<TurnLog,'step'> };
}

export interface Prefs {
  reads: 'no' | 'some' | 'yes';
  roman: boolean;
  sounds: boolean;
  typing: 'app' | 'system';
  speak: 'recognize' | 'record';
  timing: boolean;
  theme: 'auto' | 'light' | 'dark';
  name?: string;
  displayName?: string;
  outside: boolean;
  voice: 'high' | 'low';
  earsFirst: boolean;
}

export interface OutsideSuggestion {
  kind: 'media' | 'outside';
  id: string;
  at: number;
  dismissed?: boolean;
}

export interface ReviewPlace {
  item: string; cue: string; skill: Skill; focus: Skill | 'mix'; touched: number;
  intent?: 'first'|'transfer';
  support?: 'hint' | 'example';
  from?: { kind: 'media' | 'outside'; id: string };
}
export interface ReviewRound {
  focus: ReviewPlace['focus']; from?: ReviewPlace['from']; touched: number;
  /** This round was explicitly requested after the natural stopping point. */
  extra?: boolean;
  recent: Pick<ReviewPlace,'item'|'cue'|'skill'>[];
}
/** Only a position in an authored script. No recording, user text or live chat. */
export interface RehearsalPlace {
  id: string; at: string; line: number; vars: Record<string, string | boolean | undefined>;
  help: boolean; touched: number;
}
export interface Learner {
  schema: 1;
  course: string;
  created: number;
  updated: number;
  evidence: Record<string, Partial<Record<Skill, Evidence>>>;
  /** Encountered on the way through a lesson, without claiming success in any skill. */
  introductions?: Record<string, number>;
  /** Individual course examples actually shown. An ability can cover very different words. */
  forms?: Record<string, number>;
  scenes: Record<string, ScenePlace>;
  current?: string;
  review?: ReviewPlace;
  rounds?: ReviewRound[];
  rehearsal?: RehearsalPlace;
  /** Bookmarks for other guided conversations. No transcript is stored. */
  pausedTalks?: RehearsalPlace[];
  letters?: { part: string; at: number; cue?: string; touched: number };
  /** Where to offer the next group of sounds, without an unfinished task. */
  lettersEnd?: string;
  drafts: Record<string, string>;
  phrases: SavedPhrase[];
  interests: string[];
  today?: { topic: string; at: number };
  pace: Record<string, number[]>;
  shownOutside: Record<string, number>;
  suggested?: OutsideSuggestion;
  assistant?: { text: string; edited: boolean; options: AssistantOptions };
  prefs: Prefs;
  /** When this record was last erased or restored. Another device's older history can't come back past it. */
  epoch?: number;
  /** Phrases taken out, so another device doesn't put them back. */
  gone?: Record<string, number>;
}
export interface AssistantOptions { depth: 'words' | 'phrases' | 'korean'; interests: boolean; phrases: string[]; reads: boolean; pronunciation?: boolean }
