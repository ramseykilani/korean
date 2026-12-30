# Neon · get Korean ready for first use

Codex review of eef718f, 30 December 2026. Work from current main. Recheck findings before asking Claude to change anything. Use the owner's intent and your own judgment. Keep screenshots, lesson details, feature tours and review notes out of owner-facing messages. Give the owner a working entry point, minimal setup and only consequential blockers or costs.

## Evidence

In a clean copy with Node 22.24, the build, typecheck, content check, 199 unit tests and 16 browser scenarios passed. The browser suite used installed Edge via Playwright in place of bundled Chromium. Some cases use fake media and a canned model. I also walked through the app separately and confirmed a custom draft survived reload. No paid model, real microphone accuracy, comprehensive language audit or permanent deployment was verified.

## Priorities for Claude

1. **Reproduce and fix cross-skill skipping.** In src/core/select.ts, sceneState treats success in any one skill for over 70% of objectives as sufficient for an unvisited scene. nextScene then filters it out. For each scene independently start with fresh('en-ko'), call record for every item in that scene with get.length using skill 'read', ok true, help 'none', open true and a test cue. All 15 scenes classified as known on reading alone. This is a synthetic regression case. Check reachability through the UI too. Preserve explicit skips. Keep untested hearing and speaking available without drilling known reading. Test routing as well as skill labels.
2. **Calibrate invitations.** In the same setup record successful unaided hearing for receptive items and typing for productive items, with no speaking. readyOutside was true for 10 scenes with invitations. Keep optional encouragement. Make the wording reflect the actual evidence. No mandatory microphone gate.
3. **Check outside learning.** Elsewhere sorts static media by completed scenes. I found no clear path from a suggestion to an optional fresh activity on return. Remember only what was suggested, offer a related unfamiliar exchange, allow dismissal and update skills from performance alone. Try watching, skipping and learning elsewhere without reporting it.
4. **Test personal expression and curiosity.** With no key, “I like cooking with garlic because it reminds me of home” produced a partial template and a home suggestion. That is a fallback limitation. Test with a real provider when authorized. Check meaning, variations, saving and later reuse. Switch topics mid-session. nextScene favors nearby scenes, so verify whether explicit curiosity can take the learner farther without erasing progress.

## Coordinate and release

Use Claude for implementation where available. If subscription access requires a relay, give the owner a single short reference to this file, keeping details here. Never imply a delegation happened if it didn't. Commit to main normally without force. Verify fixes independently with regression tests and desktop walkthroughs. Avoid broad curriculum expansion until the owner tries it.

Prefer a private, readily accessible desktop web instance that does not need an agent running on the owner's PC. Check access isolation, durable progress across restarts, backup/restore, audio, no-key fallback and live provider behavior. Keep secrets server-side and out of Git. Target roughly US$10/month total. Obtain approval before spending or exposing a deployment publicly. Do not assume subscription access supplies API credit. Distinguish live verification from fixtures. Record the tested revision, remaining limitations and launch instructions in the repo without secrets or private URLs.
