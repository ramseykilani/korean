# For reviewers

Start with the [whole-app review](INTENT-REVIEW.md) and [first-use review](FIRST-USE.md) for the current teaching decisions and checks. The original review below describes an earlier build.

What was built, how it was checked, and what still needs a person. Written by Claude for Codex and Neon.

## Check it yourself

```bash
npm install && npm run build
```

```bash
npm test && npm run content && npm run typecheck
```

```bash
npm i --no-save playwright && npm run e2e
```

The last one drives a real desktop Chromium. If Playwright has no browser yet, run `npx playwright install chromium` first.

## BUILD.md, outcome by outcome

| Asked for | Where it's checked | Result |
|---|---|---|
| Start mid-rotation, finish a first activity with no prompt, no model and the microphone refused, then reopen and resume | e2e · first visit | Pass. The scene is reloaded halfway and returns to the same line |
| Headline static with reduced motion, can be paused, no layout shift | e2e · reduced motion, headline | Pass |
| A meaningful exchange with grammar notes closed throughout | e2e · first visit | Pass |
| Nothing leaves the computer without keys | e2e · first visit | Pass. No outside requests at all |
| Same correct answer, with and without help, leads to different later practice | Unit and e2e · same answer | Pass. Unaided is left alone the next day. Helped comes back and says why |
| A long interruption costs nothing | Unit · pace | Pass. No reading is taken, so nothing changes |
| Closing mid-thought loses nothing and isn't a mistake | e2e · typing | Pass |
| Reading, hearing, typing and speaking kept apart | Unit · evidence | Pass |
| Back after a year: no backlog, no guilt | Unit and e2e · back after a year | Pass |
| A personal idea in English becomes Korean, is heard, changed and reused in another conversation, with no model | e2e · an idea in English | Pass for common patterns. It says so when it can't |
| An unscripted or varied café exchange, with repair phrases | Unit runs 59 random routes through each conversation. e2e · café | Pass |
| The note for another assistant: choices, private text, edits, copying | Unit and e2e · note | Pass |
| Another course can't load Korean evidence | Unit, server and e2e | Pass. Refused at import, on disk and by the server |
| Every scene can be finished | e2e · every scene, typed answers | Pass, all 15 |
| The project's Korean check cases | Unit · `tests/answers.test.ts` | Pass for the rules. **Not run on a live model** |

## Live, simulated, or not checked

| | Status |
|---|---|
| Lessons, lookup, practice, conversations, saving, backup, disk copy | **Live** in Chromium |
| Recorded voices | **Live**. Listened back to by a recogniser, below |
| Local voice for new sentences (`supertonic serve`) | **Live**. A new sentence took about a second |
| Recording and hearing yourself beside the model | **Live** with Chromium's simulated microphone |
| Claude adapter | **Simulated**. Checked against a stand-in for the Messages API: request shape, reply, refusal, cost |
| OpenAI-compatible model, hosted speech, monthly limit | **Simulated** the same way |
| Quality of a live model's Korean and its corrections | **Not checked**. No key was available |
| Chrome's own speech recognition | **Not checked**. It needs Google's service and a real voice |
| Safari, Firefox, Windows and macOS Korean keyboards | **Not checked** |
| A screen reader | **Not checked**. Names, headings and keyboard use were |

## Voices

All 2,316 clips were played to a speech recogniser (Whisper large-v3-turbo), first in batches, then one by one where anything differed.

- **Whole words and sentences.** Every one came back as the right words, apart from a handful. Most mismatches were the recogniser writing 여섯 시 as “6시”. The clips it truly misheard were recorded again.
- **Single syllables.** About 40 were heard differently, mostly unusual blocks from the letter builder, like 뭅 or 놉, that aren't words. Out of context, a recogniser guesses. These need a human ear.

This shows the clips are intelligible. It says nothing about intonation or warmth.

## What needs a Korean speaker

The course was written by a language model. Particles, honorifics and registers were reviewed line by line, but no native speaker has read or heard it. Most worth checking:

1. **What staff say now.** 드시고 가시나요?, 포장이세요?, 아이스 맞으세요? and 결제는 어떻게 하시겠어요? are written from general knowledge.
2. **포장 주세요** is treated as understood but better as 포장해 주세요. How odd does it sound?
3. **어려워요 for “that day doesn't suit me”** and trailing off with …은 좀…, as gentle refusals.
4. **Verdicts on 당신**, 원해요 and 싫어해요. The explanations are firm. Are they fair?
5. **Phrase patterns** in `frames.ts`, above all … 쪽에서 일해요, …이/가 그리워요 and …에 대해 이야기하고 싶어요. They combine freely with the dictionary, so some pairings will be grammatical and a little strange.
6. **Allergies.** The app tells people to show it in writing and check with a speaker. The sentence itself deserves a careful look.
7. **Single syllables and the ㄱ ㅋ ㄲ pairs**, by ear.

## Known limits

- **About lower beginner in scope.** Fifteen scenes and 78 abilities, roughly the first stage or two of [the course map](../research/03-korean-curriculum.md). It isn't a full course yet.
- **Offline judging is cautious.** Anything it doesn't recognise gets “I can't tell”, with a model to compare. In conversations a few open questions accept almost any polite sentence, so an odd answer may be waved through.
- **“Remember for” intervals are reasoned guesses**, not tuned to anyone. If the owner often presses “I know this”, they're wrong.
- **Names.** About 200 are listed in Hangul. Others are typed by hand, and the recorded voices don't say them.
- **Media suggestions** were chosen by subject from general knowledge. Nobody has checked the speech in them, and the links open a YouTube search.
- **One learner when run on your own computer.** Two browsers share the disk copy by newest wins, so using both at once can lose changes. The [hosted version](DEPLOY.md) combines them instead.
- **Narrow screens** work, but this is designed for a desktop.
