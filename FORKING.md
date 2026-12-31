# Adapt this project to another language

The first app teaches Korean from English. This guide is for an agent adapting a separate copy. The app runs and ships one course, Korean from English. It has no second course and no language picker, on purpose: a fork replaces the course and keeps the rest.

## Prompt for a friend

> In my fork, adapt this desktop app for a person who speaks [source language] and wants to learn [target language and variety] to [personal goal]. Read PHILOSOPHY.md and FORKING.md first. Preserve the learning experience and replace Korean-specific assumptions with teaching designed for this language pair. Use my fork as the only write destination. Start with one complete everyday conversation, then expand the starter course. Test with fresh data, tell me what works and flag what still needs checking.

## Before making changes

Confirm the repository, write remote and intended language pair. Check reuse permissions for code, text, voices, dictionaries, fonts and media. [GitHub's licensing guide](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository) explains the distinction between a public fork and permission to redistribute adaptations. Do not assume all assets share a license.

Work with a clean profile. Leave credentials, recordings and private data behind. Update agent instructions and project branding for the fork. Keep the original Korean project's history separate from the new learner's goals.

## What to preserve

Reuse interruption-safe drafts, skill-specific evidence, personalized review, conversational practice, privacy controls, optional explanations, media suggestions and the editable assistant instruction. Keep learning independent of any particular AI vendor.

## What to rethink

- Pick regional speech and writing conventions. Choose fonts, text direction, line breaks, keyboard composition, segmentation, accent handling and speech locales accordingly.
- Design a fresh sequence around communicative goals, frequent expressions and difficulties specific to the language pair. Replace script lessons, grammar contrasts, social register, answer variants and cultural assumptions. Translating Korean exercises word for word will carry the wrong difficulties into the new course.
- Check dictionaries, audio, prompts, fallback content and examples in the interface. Validate language-specific scoring against natural alternatives and near misses. Preserve meaningful distinctions in spelling and sound.
- Give the course a unique identifier and version. Scope saved evidence and imports to the pair and course so knowledge cannot silently transfer between unrelated objectives.

Try one unfamiliar conversation, a valid alternative, a real misunderstanding, an interrupted answer and an offline restart. Confirm that lookup, audio, typing, exported assistant instructions and saved work all use the intended language. Document what you tested and any remaining Korean assumptions.

## Where things are

| Path | What it is | In a fork |
|---|---|---|
| `src/core/` | Evidence, spacing, suggestions, conversation runner, saved record | Keep. It knows no Korean |
| `src/lang/ko/` | Text handling, Hangul typing, pronunciation, verb forms, particles, names, answer checking, lookup | Replace the folder with your language's |
| `src/course/en-ko/` | Everything taught | Replace the folder |
| `src/course/en-ko/id.ts` | The course id. Saved evidence, backups and the disk copy are scoped to it | **Change this first**, for example `en-ja` |
| `src/ui/` | Interface | Keep, then see the list below |
| `server/llm.ts` | Four prompts and four reply shapes | Rewrite the prompts. They name Korean speech levels and typical errors |
| `server/speech.ts` | Any OpenAI-style speech service | Change `ko` to your language |
| `public/audio/en-ko/` | Recorded voices | Make your own. See [docs/AUDIO.md](docs/AUDIO.md) and check a voice model's languages and licence |

### What the interface expects from a language

These names are imported from `src/lang/ko/index.ts`. Keep the names and the interface keeps working:

- **Judging** · `judge(answer, expect, { spoken })` returns a verdict and a reason. `landed()` says whether the meaning got across. `withName()` fits a learner's name into a line.
- **Reading** · `analyze(word)` and `search(query)` power the margin. `pronounce()` and `romanize()` can return the text unchanged if they make no sense for your language.
- **Typing** · `Composer`, `LAYOUT` and `LAYOUT_SHIFT` turn keys into Hangul, in `src/ui/input.tsx`. If your learners can already type the language, remove the 한 button and use a plain field.
- **Turning a question back** · `ASK_BACK` matches “and you?”.

### Korean assumptions left in the interface

- `src/ui/steps.tsx`, `answer.tsx` and `margin.tsx` test for Hangul with `/[가-힣]/` to tell the two languages apart, and split words on spaces. Languages written without spaces need a segmenter in `Ko` (`src/ui/parts.tsx`).
- `src/ui/main.tsx` loads the Hangul fonts, and `style.css` names them as `--ko`. Right-to-left scripts also need the script layout mirrored.
- `src/ui/mic.ts` and `audio.ts` ask the browser for `ko-KR`.
- The landing page, page titles, Hangul sound comparisons and patchwork cloth belong to this course. Choose something that belongs to your language.
- Reading support adapts in `src/core/support.ts`. The old `reads` and `roman` settings survive in older profiles. They no longer determine the lesson. Decide what counts as independent reading for the new script and teach its sound contrasts before asking anyone to distinguish them.
- Replace the course’s `guides.ts`, `practice-guides.ts`, `responses.ts`, `personal.ts`, `exchanges.ts` and `bridges.ts`. These connect the actual words to the example, appropriate replies, saved phrases, a later use and a real-world suggestion. Keep the behavior described in the [whole-app review](docs/INTENT-REVIEW.md). Adapt the course ID in the audio coverage check along with the recordings.

### Before you call it done

`npm run content` fails if any word in the course has no explanation, any model answer is rejected by its own checker, or any suggested fix wouldn't be accepted. `npm test` includes a check that a record from another course is refused. Both should pass with your course in place, after you replace the Korean cases in `tests/ko.test.ts`, `answers.test.ts` and `own-words.test.ts`.
