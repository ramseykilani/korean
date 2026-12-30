# Korean · Claude handoff

Read [AGENTS.md](AGENTS.md), [README.md](README.md), [sources/](sources/) in order (especially [05-intention.txt](sources/05-intention.txt)), [DESIGN.md](DESIGN.md), [research/one-app.md](research/one-app.md) and [BUILD.md](BUILD.md).

The single-app evaluation is complete and favors building. Implement [BUILD.md](BUILD.md) end to end. Work directly on `main` with coherent commits and normal pushes (no PR, never force-push).

## How to approach this build

Read [PHILOSOPHY.md](PHILOSOPHY.md) and the first-release additions in [BUILD.md](BUILD.md). Verify those outcomes in a desktop browser. Document evidence, gaps and setup needs for Codex or Neon to review independently.

Your North Star is **the owner's intent in `sources/`**: helping an English speaker actually learn, understand and speak Korean for everyday life on desktop web, in one calm, responsive place, without addictive gamification or multi-app juggling.

- **Own the design and product craft.** You have real creative independence over visual design, typography, layout, pedagogy, stack and interaction flow. Make Hangul crisp and inviting to read, audio effortless to replay, Korean typing/IME smooth, and speaking low-pressure. (The specific color palette and social-calendar mechanics in `sources/03-philosophy.txt` belong to a different app—take the *flashlight/calm-utility ethos*, not that app's literal UI.)
- **Don't build compliance bureaucracy.** Earlier working notes contained overly rigid AI-invented rubrics. Prioritize what actually makes learning Korean click: clear explanations at the moment they're needed, distinct ear vs. eye vs. mouth practice, smart spacing without an overwhelming due-card backlog, natural conversational rehearsal, and gentle bridges toward real media and real people.
- **Keep AI small, swappable and honest.** Plan the curriculum structure in code/data; pull in one replaceable LLM for targeted conversation, nuanced answer checking and explanations with compact context, plus speech (TTS/STT) so speaking is first-class. Keep core lessons, lookup and progress usable even before live API keys are plugged in.
- **Be careful with Korean.** Cross-check Korean phrasing, particles, speech levels and honorifics (e.g., never forcing one rigid phrasing when several natural replies work, and catching real traps like using honorific `드시다` for oneself). Note any uncertain items rather than faking certainty.
- **Protect repo hygiene.** This repository is public ([AGENTS.md](AGENTS.md)). Never commit secrets, personal details or live learner databases. End with a clear summary of how to run the app, what was tested live vs. mocked, and any honest limitations for Neon's review.
