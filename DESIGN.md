# Design brief · What should using Korean feel like?

Working interpretation · 30 December 2026

> Software should bring people closer together, remove unnecessary friction, and then get out of the way.

From the [design philosophy](sources/03-philosophy.txt).

## After the first walkthrough · 31 December 2026

**The learner brings the curiosity. The app plans the practice.** If someone follows the main action on every screen, they should get a coherent lesson. Make a change of task explicit. Nobody should need to decide whether to do an extra exercise or discover afterwards that a button passed on their chance to speak.

Assume a person at their desktop can speak. On a reply turn, show what to say and put **Speak with mic** first. Keep the microphone off until they activate it. **Without a mic** reveals quieter ways to answer. Situational context belongs immediately above the exchange, in the same column. See [the first-use guide](docs/FIRST-USE.md) for the design decisions, recordings and checks.

## The core feeling

Think of a well-made desk tool—a flashlight, an instrument, or a clear handbook that happens to listen and respond. You open it on your computer when you feel like learning Korean, whether you have two spare minutes or forty. There is no streak counter, no fake progress bar jumping to 50% on question one, no daily quota, and no guilt when you take days off.

At the same time, it doesn't dump you into an unstructured dictionary and wish you luck. It knows where you are, teaches what comes next clearly, notices what you already grasp versus where you hesitate or miss things by ear, and gets you speaking out loud early so real conversations at a Korean café or language meetup feel within reach.

## Illustrative moment (not a rigid template)

Suppose you're learning how to handle a common café question:

- **Hear it naturally:** `여기서 드시고 가세요?` (*Will you be having it here?*)
- **Understand why it works:** Brief, plain breakdown of what's happening (including why staff use honorific `드시고 가세요` to you, while your own reply uses `먹을게요` or `포장해 주세요`).
- **Respond your way:** Speak or type a reply (`네, 여기서 먹을게요`, `먹고 갈게요`, `포장이요`, `포장해 주세요`), or practise recovery (`다시 한 번 말씀해 주세요` — *Please say that again*) when a fast follow-up catches you off guard.
- **Stop or keep going:** Leave satisfied after one useful exchange, look up a word on the side without being trapped in a quiz, or continue into varied practice and short back-and-forth conversation.

Claude is free to invent a better interaction layout and flow than this sketch—what matters is clarity, legibility of Hangul, comfortable audio/mic ergonomics, and zero manipulative friction.

## Everyday situations to handle gracefully

- **Flexible time & clean interruption:** Opening the app goes straight to something worthwhile without asking for a time commitment. Closing the browser mid-thought preserves progress without counting unfinished input as a mistake.
- **Uneven prior knowledge.** Someone who already reads Hangul can show that in ordinary practice or skip ahead. Keep pronunciation help for unfamiliar words without asking them to choose a reading level. Someone returning after watching Korean shows or spending time in Korea can demonstrate new ability naturally without wading through an overdue review backlog.
- **Reading ≠ hearing ≠ speaking:** Recognizing a written Korean sentence quickly doesn't mean catching it at native spoken speed or producing a reply out loud. Practice should adapt to the skill that actually needs work, using quiet signals like accuracy, hints used and response fluency rather than repetitive busywork.
- **Toward real life, not app dependency:** Suggest approachable Korean media when relevant, and as conversational footing grows, offer low-pressure real-world invitations (like ordering in Korean or visiting a language exchange) equipped with practical recovery phrases—never requiring proof, check-ins or streaks.
