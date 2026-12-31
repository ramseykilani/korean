# Build plan

The [first-use review](docs/FIRST-USE.md) and [whole-app review](docs/INTENT-REVIEW.md) update this plan after the owner's walkthroughs. Apply them to new and existing lessons, review, the alphabet and conversations. Teach unfamiliar Korean before any recognition question, infer reading support during ordinary use and offer one clear next step. Keep earlier plans as background wherever they differ.

## Guide the learner and lead with speech

The learner chooses what interests them, how long to stay and when to pause. The app chooses the next exercise. Never ask a beginner whether they need extra practice. Put the situation, the phrase and what to do with it in one reading order. Introduce one change at a time.

Check the path someone gets by taking the main action all the way through. After guided use, make room for an unaided reply in another situation. Keep the example available. Save the question and any help the learner asked for when they pause. A completion, a displayed answer or an opened link cannot stand in for using the language. Match the next suggestion to what the person actually tried.

On desktop, assume the learner can speak. **Speak with mic** is the primary action on reply turns. Only a deliberate click or keyboard activation starts the mic. Never present a general “Continue” that accepts an example or skips a speaking turn. Put typing and skipping behind **Without a mic**, and reveal them automatically when recording is unavailable. Respect an unfinished draft and an explicitly chosen writing exercise. A learner who passes on a reply can practise it later without losing their place.

See the original feedback on [speaking](sources/08-speaking.txt), [attention](sources/09-attention.txt), [curriculum decisions](sources/10-guidance.txt) and [the desktop default](sources/11-mic-first.txt). Check the [first-use scenarios](docs/FIRST-USE.md) before changing these controls.

Review each transition with the dictionary closed and AI off. If two people express a familiar idea differently, draw attention to the new part and explain its effect on meaning, tone or what to say next. Someone curious about more can click any word in the expression or ask about the current line. See [where confusion starts](docs/FIRST-USE.md#when-the-language-changes) and the [owner’s explanation](sources/15-confusing-introductions.txt).

## Scope

Build a complete, working desktop web application for an English speaker learning Korean, paired with a bounded starter curriculum so the owner can actually use it end to end before we expand the course.

The goal is simple: **make learning Korean faster, calmer and more effective than juggling existing apps**—a low-friction tool ("the womb that helps you enter into the world") that builds enough comprehension, active phrasing and confidence to enjoy Korean media and talk with real people.

## Core principles (from the owner's words)

### Landing page and first use

Use the [brand direction](PHILOSOPHY.md) on the public landing page. Start with “Be yourself in Korean.” Rotate only the language name through a few examples, then settle on Korean. Keep the action “Start learning Korean” visible and still throughout. Other languages illustrate the idea and must not appear to be available courses. Avoid layout shifts, honor reduced motion with a static Korean headline, and let visitors pause the rotation.

The primary action should open a useful authored interaction immediately, such as hearing a short exchange and trying a reply. No chatbot introduction, free-text prompt, placement test, microphone permission or model credentials required. Conversation is available by choice. Returning learners can go directly to their work.

Verify in a fresh desktop browser with model access disabled and microphone permission denied. Start during the rotation, complete a first activity without typing a prompt, then reopen and resume. Verify the headline stays static with reduced motion enabled.

### Learning experience

1. **Intentional, zero-manipulation UX.** No streaks, streak freezes, XP, leaderboards, countdowns, guilt reminders or front-loaded fake progress bars. Whether the learner shows up for 2 minutes or 40 minutes, stops mid-session, or skips days, the app meets them calmly without punishment or a punishing due-card wall.
2. **Person-agnostic entry, personalized reactivity.** Design a structured English-to-Korean curriculum upfront. Support complete beginners (Hangul & sounds), while letting someone who already reads Hangul and knows a few words—or returns knowing much more after time away—move quickly past mastered basics. Let the learner self-report or jump ahead anytime, and let ordinary performance confirm or adjust.
3. **Useful, calibrated repetition across real skills.** Repetition matters; *mindless* repetition of things already mastered is the enemy. Track reading, listening and active production (typing and speaking) separately so recognizing a line in print doesn't skip needed ear or speaking practice. Quietly factor in accuracy, help used and natural response fluency/hesitation (never display a timer or penalize normal pauses/distractions). Space strong items out and revisit shaky ones in fresh contexts.
4. **Speaking, listening and live conversation from early on.** Don't lock speaking behind six months of passive flashcards. Combine clear, concise explanations, quick word/grammar lookup, natural audio, microphone speaking practice, and realistic conversational rehearsal (with repair phrases like asking someone to repeat or slow down). Accept natural Korean alternatives and keep uncertain corrections humble.
5. **Bridge to life outside the app.** Recommend level-appropriate Korean shows/videos and gently encourage real-world use as capability grows (e.g., ordering at a Korean café, trying an exchange at a meetup) so the learner relies on the app *less* over time—without turning outside suggestions into mandatory checklists or reports.
6. **Pragmatic architecture & ~US$10/month personal operating cost.**
   - Keep durable learner history across sessions (excluded from Git), with a simple way to view/adjust what's marked learned and export/import a JSON backup.
   - Use **one easily swappable LLM** in small, targeted calls (conversation, flexible feedback, ambiguous routing) rather than sending the whole course or history on every turn, plus clean audio/speech integration (TTS + browser/provider speech input).
   - Keep API secrets server-side. Include an honest no-key / offline fallback for authored lessons, audio, lookup and saved progress, plus clear `.env.example` and setup instructions to enable live model/speech providers.

## Starter curriculum scope

Build the full application engine and populate a cohesive first slice of the curriculum so every mode (teaching, lookup, listening, speaking, adaptive review, conversation and real-world/media nudges) genuinely works together:

- Optional Hangul & Korean sound-change foundations (skippable and re-openable anytime)
- Core survival & everyday exchanges: greetings/introductions, café ordering & quantities, asking for repetition/clarification, making & changing simple plans, and talking about yesterday/recent life
- Shared vocabulary, polite everyday register (`해요체`) alongside recognition of common formal service speech (`-(으)세요`, `-습니다`), common English-speaker traps, and varied transfer situations

Use [research/](research/) (including [03-korean-curriculum.md](research/03-korean-curriculum.md), [04-worked-unit.md](research/04-worked-unit.md) and [korean-check-cases.md](research/korean-check-cases.md)) as helpful background material and sanity checks—**not** as rigid UI templates. If you see a cleaner, more intuitive way to structure lessons, practice or visual design so the owner learns Korean better, take it.

## Done means

### Follow curiosity in the first release

- Let someone bring a personal idea in English, get a useful Korean phrase, hear it, change it and optionally reuse it in a different conversation later. Preserve the original purpose of a quick lookup. A learner can pivot from cooking to philosophy without resetting their progress or making either topic permanent.
- Begin with communication. Demonstrate a meaningful exchange that works with grammar notes closed throughout. Make a short explanation accessible in place. Accept understandable imperfect replies while distinguishing successful communication from formal accuracy.
- Use [small signals](ADAPTATION.md) to inform activity selection. Demonstrate that the same correct written response with and without assistance can lead to different later practice. A long interruption must cause no penalty. Explicit choices override recommendations.
- Implement [Use Korean elsewhere](ELSEWHERE.md), including its privacy and no-key checks. External assistants remain independent. Keep MCP and automatic synchronization out of this release.
- Follow [the fork guide](FORKING.md). Identify the actual course files and language-specific modules in that guide before handoff. Verify that another course identifier cannot silently load Korean mastery data.

### End-to-end checks

- Starts cleanly on desktop with clear run/deploy instructions, `.env.example` (no committed secrets or personal learner records) and automated tests covering core routing, persistence, Korean answer handling and fallback behavior.
- A learner can jump in for 2 minutes or 40 minutes, skip Hangul if they already read it, hear and speak Korean aloud, rehearse an unscripted or varied café/everyday exchange, look words up without losing their place, close the tab anytime without losing work, and return days later without a guilt trip or broken state.
- Cost assumptions for ~US$10/month personal usage are documented plainly alongside which integrations were verified live vs. with fixtures.
