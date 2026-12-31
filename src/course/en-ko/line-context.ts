import type { Line } from '../../core/types.ts';
import { CAST, ITEMS, SCENES } from './index.ts';
import { guides, inBetween, responseHints, type Guide } from './guides.ts';

/** Only published examples belong here. A name, a draft or a conversation
 * from the learner’s record must never become background for another line. */
export interface LineContext {
  line: Line;
  scene?: string;
  situation?: string;
  guide?: Guide;
  earlier?: Line;
}

const byLine = new Map<Line, LineContext>();
const byText = new Map<string, LineContext>();
const keyOf = (line: Line) => JSON.stringify([line.ko,line.en]);
function register(context: LineContext) {
  const { line } = context;
  if (line.ko.includes('{')) return;
  byLine.set(line, context);
  // Preserve separate meanings of the same words in different situations.
  // Only a matching pair can recover the guide in a saved transcript.
  if (!byText.has(keyOf(line))) byText.set(keyOf(line), context);
}
for (const scene of SCENES) {
  const seen: Line[] = [];
  let situation: string | undefined;
  for (const step of scene.steps) {
    if (step.kind === 'aside') { situation = step.text; continue; }
    const line = step.kind === 'reply' ? step.expect.models[0] : step.line;
    const guide = step.kind === 'reply' ? responseHints[step.id] : step.kind === 'line' ? inBetween[line.ko] : guides[step.id];
    const link = guide?.[2];
    const earlier = link && seen.findLast(l => l.ko.includes(link.from));
    register({ line, scene: scene.title, situation, guide, earlier });
    if (!line.ko.includes('{')) seen.push(line);
  }
}
for (const item of ITEMS) {
  for (const cue of item.get) register({ line:cue.line, guide:guides[cue.id] });
  for (const cue of item.make) register({ line:cue.expect.models[0], guide:responseHints[cue.id] });
}

export function contextFor(line: Line) {
  const exact = byLine.get(line);
  if (exact) return exact;
  return byText.get(keyOf(line));
}

/** The useful span can start inside a word and finish in the next one.
 * For 민호라고 합니다, either 민호라고 or 합니다 selects 라고 합니다. */
export function changeFor(line: Line, token: string, offset?: number) {
  const context = contextFor(line), guide = context?.guide;
  const link = guide?.[2];
  if (!guide || !link || !context.earlier) return;
  const span = link.phrase ?? guide[0];
  const at = offset ?? line.ko.indexOf(token), start = line.ko.indexOf(span);
  if (!token || at < 0 || start < 0 || at >= start + span.length || at + token.length <= start) return;
  return { span, from:link.from, why:link.why, earlier:context.earlier };
}

/** The question already includes the selected line and its English meaning. */
export function teachingContext(line: Line): string {
  const context = contextFor(line), guide = context?.guide, earlier = context?.earlier;
  return [
    context?.scene, context?.situation,
    line.who && line.who !== 'you' && CAST[line.who]?.name ? 'Speaker: ' + CAST[line.who].name : '',
    guide && 'Focus: ' + guide[0] + ' — ' + guide[1],
    earlier && 'Compare with the earlier example: ' + earlier.ko + ' (' + earlier.en + ')',
    guide?.[2]?.why,
  ].filter(Boolean).join('\n').slice(0, 700);
}
