# Teach before asking

The owner described [guessing at the first question](../sources/06-guessing.txt) and [getting lost in the names, reading controls and navigation](../sources/07-first-use.txt). Those are the original words. This page describes how we interpreted them for the English-to-Korean course.

A useful first minute ends with something the learner can say, understand or notice in the next conversation. Someone who closes the page after the first line should have learned something.

## Who decides what happens next

The learner decides what they came to do. We decide how to teach it. A new learner who follows the most prominent button should end up saying hello, with no detour through a quiz or a choice of teaching methods. The [owner's account of missing the mic](../sources/08-speaking.txt) and [the screen after hello](../sources/09-attention.txt) are examples of what to check.

- **One place to look.** Introduce the situation directly above the exchange when it changes. Lead with one useful phrase and show what it means. When one part changes, draw attention to that part. Keep the explanation of sound changes available for later.
- **One next step.** The app chooses when to introduce a phrase, ask for a reply or vary a familiar example. A new name in the same sentence is one change. Adding a friend, a second sentence and a new ending at the same time is too much. The [learner should never have to schedule the exercise](../sources/10-guidance.txt).
- **Speaking comes first.** [Assume a desktop learner can speak](../sources/11-mic-first.txt). Show **Speak with mic**. Ask for permission only on activation. Make it clear when the mic is listening and how to stop or cancel. Keep typing and passing on a turn behind **Without a mic**. If the device or permission fails, offer those alternatives right away. Preserve drafts and deliberate writing practice.
- **A clear way back.** A skip leaves the learner’s speaking skill unchanged. Let them practise the missed line from the conversation history without replaying the whole lesson. Leave their current question, draft and saved place intact.

The speaking default applies to the lesson, never to permission. Starting a lesson cannot open the mic. Cancel or leave the tab and recording stops without counting an attempt. **Only record** in **Progress and settings** keeps the audio on the page for comparison, even if a speech service is connected.

## What a new phrase needs

- Let the learner hear the line, see it written and understand what it means in this situation. Give one concrete thing to listen for. Keep technical explanations available on request.
- A name needs a sound, a written form and a connection to the spelling in the translation. Explain changes when the next syllable changes what a learner hears. Preserve the spelling someone actually supplied. Use a borrowed name only in that lesson.
- Offer an example reply and let the learner say it. On a later turn, leave space to recall it. Keep the example within reach. Choose variations the learner can distinguish using what they’ve already learned.
- Let the person pause, ask what a line means, review earlier lines or leave without giving an answer. Keep their place and unfinished typing. One destination under Menu should explain each other activity in everyday language.
- Follow curiosity. Let a person jump into any lesson. Seeing an invitation to go outside gives us no evidence that they went or that they know a phrase.

## When the language changes

The owner [asked for help alongside a sentence](../sources/14-questions-in-context.txt) and then [identified the earlier problem](../sources/15-confusing-introductions.txt). We had told a beginner to listen for a familiar greeting while changing the way a speaker gave his name. The highlight picked out the name. The translation erased the difference. Finding a field for questions meant the learner had to work out which word to click.

**Check the lesson with all the help closed first.** Start one exchange before the confusing one. What can the learner explain already? What would they predict comes next? If an ending, relationship or point of view changes, make that the one thing to notice. Explain what the change does and whether the learner needs to produce it yet. Keep the story moving. A learner who asks for a second example should find one without losing their place.

For example, Jiwoo’s name ends in a vowel and she introduces herself with 예요. Minho puts 라고 합니다 after his name. The new ending is more formal. Both speakers are polite. The learner can still introduce themselves as before. A click on either 민호라고 or 합니다 explains the group and brings back the earlier recording. They don’t need to guess where a phrase starts or ends.

### Reviewing a new example

- In [the guides](../src/course/en-ko/guides.ts), choose the exact part to hear, then one short clue. For a change, include `from` with an earlier expression from the same lesson and `why` with the extra explanation for a click. Use `phrase` if the idea spans more words than the highlight. Keep any reference to an earlier reply valid even if the learner skipped it or said something else.
- Listen to the whole line. A word in isolation can sound different when it joins an ending. Include enough of the attached ending for the highlighted pronunciation to agree with the spoken line.
- [The course check](../scripts/check-content.ts) catches missing earlier examples, disconnected highlights and unlinked changes within a repeated skill. It cannot tell if the clue is useful. In particular, inspect dialogue between exercises and different ways of asking about the same thing, even when the course assigns them different skills.
- With live questions enabled, try a rough spelling like “raggo hamnida”, then ask “Can I still use the first one?” Check that the answer addresses the reason in this situation without introducing another unexplained rule. Try both halves of the expression with the model off.

### Questions alongside the lesson

[The question field](../src/ui/margin.tsx) appears when the existing language model is available. Sending is deliberate. The request contains the line and meaning, the selected word if any, the question, and a [small amount of authored context](../src/course/en-ko/line-context.ts). A follow-up sends the preceding question and answer on that line. The app never takes a screenshot. The question text and answer stay out of saved progress. Asking during a recall attempt counts as help. A request failure leaves the draft in place. Advancing cancels a pending answer and clears the exchange.

## What the app can infer

| Observation | What changes |
| --- | --- |
| A demonstration, reveal, admitted guess or supplied reply | The expression can come back in review. No skill score or timing sample. |
| An answer while the transcript is showing or sound failed | No listening credit. |
| Independent recognition | Track which question was answered. Recognizing the same option repeatedly cannot by itself show the ability. |
| A reply after looking at a model | Keep the help attached to the skill attempted. Choosing a model with a button is only an encounter. |
| Repeated evidence of independent reading or typing | Fade pronunciation on familiar material. Keep it for unfamiliar phrases and restore it after difficulty. |
| A completed lesson | Save the place. Base the short description sent to the conversation model on actual performance. |

The current reading heuristic looks for independent evidence on three distinct items. Strong reading or typing counts. A course-verified response to a familiar **written** message can also count for 30 days, even if the learner answers aloud. Seeing the translation, asking for help or checking the answer yourself rules out that inference. A spoken answer to audio alone tells us nothing about reading. Old display switches and time spent in the app have no effect. Support stays on unfamiliar material and comes back after difficulty.

Mixed review and a brief exchange on returning can introduce a familiar written message after three introductions. These thresholds are design choices to revisit after actual use. The [whole-app review](INTENT-REVIEW.md) describes how to check what happens before and after a learner’s first attempt.

The [listening decision](../src/core/support.ts) checks for a recent independent success by ear or aloud before adding a comparison to a taught line. The current threshold is at least half of the estimated recall strength. A recent listening miss, a manual request for more support or a comparison already in the listening evidence keeps that comparison out. This is a teaching heuristic. Speaking success can prompt a listening exercise and never awards listening credit.

For a first introduction the learner hears **저는 지우예요** (“I’m Jiwoo”). A later comparison uses **저는 마야예요** (“I’m Maya”). The [content check](../scripts/check-content.ts) verifies that only the name changes. Old saves pointing at the former exercise return to the original introduction. New saves identify the exact recording in progress.

No app can tell whether every tap was a guess. The learner can reveal a meaning or disavow a choice before continuing. We keep the evidence for recognition separate from what the learner can produce. Older answer records are preserved. A missing name in an old transcript gets an explanation instead of invented words.

## Check the next lesson

1. Check [guides.ts](../src/course/en-ko/guides.ts) against the actual audio and translation. A marker must appear in the line and be meaningful in context. For each follow-up, decide what a complete beginner could use to distinguish the alternatives.
2. Run `npm run content`. It checks guide coverage, literal Korean spans, alternate examples, acceptance of model replies and distinct listening prompts. It cannot certify the Korean or the quality of a clue.
3. Run `npm run typecheck`, `npm test`, `npm run build` and `npm run e2e`. The browser suite uses Playwright. Set `E2E_CHANNEL=msedge` to use an installed Edge browser. It covers all 15 lessons with typed replies and separately with no typing, grading, microphone or compulsory guessing.
4. Inspect the opening and a return midway in both themes. The greeting and the mic action should fit together. Check **Speak with mic**, **Cancel**, a blocked mic and **Without a mic**. After **Skip speaking**, open **Earlier lines → Practise this reply**. Finishing the rehearsal should return to the same question. Check the menu, the dictionary and that closing the app never forces a decision about literacy.
5. Ask a real learner what they could say or recognize in a new setting. A passing test suite can establish behavior. Only use over time can tell us how well these choices teach.
