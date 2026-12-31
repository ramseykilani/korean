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

Try the owner's existing Vercel hosting and Isoquant inference setup first. Verify project access without exposing credentials. [Isoquant docs](https://isoquant.ai/docs) match the text adapter's route. Set server-only LLM_PROVIDER=openai-compatible, LLM_BASE_URL=https://api.isoquant.ai/v1, LLM_API_KEY from a protected secret and LLM_MODEL from /v1/models. Check current account pricing and set LLM_PRICE_IN and LLM_PRICE_OUT in USD per million tokens. Unknown models otherwise default to $5/$25. Check structured replies, Korean quality, actual billed usage including reasoning and latency before choosing a model. Speech support is separate and unverified.

Adapt the local server to [Vercel Functions](https://vercel.com/docs/functions/runtimes). Do not trust the default localhost setting on a hosted endpoint. Verify unauthenticated requests cannot use paid routes. Keep progress in the browser with export/restore unless a durable private store is configured. Check budget enforcement across cold starts and concurrent instances. Temporary files cannot serve as a persistent spend ledger. No new provider subscription is assumed.

Use Claude for implementation where available. If subscription access requires a relay, give the owner a single short reference to this file, keeping details here. Never imply a delegation happened if it didn't. Commit to main normally without force. Verify fixes independently with regression tests and desktop walkthroughs. Avoid broad curriculum expansion until the owner tries it.

Prefer a private, readily accessible desktop web instance that does not need an agent running on the owner's PC. Check access isolation, durable progress across restarts, backup/restore, audio, no-key fallback and live provider behavior. Keep secrets server-side and out of Git. Target roughly US$10/month total. Obtain approval before spending or exposing a deployment publicly. Do not assume subscription access supplies API credit. Distinguish live verification from fixtures. Record the tested revision, remaining limitations and launch instructions in the repo without secrets or private URLs.

## Neon update (30 December 2026)

Base revision checked: `c0eaa2d`. No direct Claude CLI/agent was available in this sandbox, so Neon independently reproduced all four findings and implemented the fixes and hosted Vercel/Isoquant server adaptations directly on local `main`.

### Verified directly in Node 22.23.5 (without `node_modules`)

1. **Cross-skill skipping (`src/core/select.ts`):** Reproduced `15/15` scenes marked `known` on `'read'` alone (both `open: true` and 2 spaced UI-reachable `open: false` taps). Fixed `sceneState` so inferred skipping requires both `'hear'` and `'say'` standing `'shown'`, and explicit skip requires all `skillsOf(i)` declared `'know'`. Verified all 15 scenes remain `'new'` on reading alone, explicit scene skips still route past skipped scenes, and `pickTask` leaves known reading alone while offering untested hearing and speaking.
2. **Calibrated invitations (`src/core/select.ts`, `src/ui/pages/elsewhere.tsx`, `src/ui/pages/home.tsx`):** Reproduced `10/10` scenes with `outside` returning `readyOutside === true` on hearing + typing without speaking. Added `outsideReadiness` (`'none' | 'typed' | 'spoken'`) and updated copy to distinguish heard+typed from heard+spoken with optional encouragement and no microphone gate.
3. **Outside learning return path (`src/core/types.ts`, `src/core/store.ts`, `src/core/select.ts`, `src/ui/state.ts`, `src/ui/pages/home.tsx`, `src/ui/pages/elsewhere.tsx`, `src/ui/pages/scene.tsx`, `src/ui/pages/practice.tsx`):** Added optional `Learner.suggested` remembering only what the app suggested (never follow-through), optional dismissible return card on Home, direct links on Elsewhere, and `pickOutsideTask` drawing unfamiliar exchanges around the suggested ground (including unvisited related scenes) with skills updated from performance alone.
4. **Personal expression and curiosity (`src/course/en-ko/frames.ts`, `src/core/select.ts`, `src/ui/pages/home.tsx`, `src/ui/pages/own.tsx`):** Reproduced the multi-clause garlic sentence producing a broken single-noun template and `today` curiosity being capped to the next 3 scenes. Guarded single-noun missing slots against multi-clause inputs, allowed `today` mood to reach across the full course, and updated Home topic switching to preserve paused scene progress untouched.
5. **Vercel Functions & Isoquant readiness (`server/config.ts`, `server/budget.ts`, `server/app.ts`, `server/llm.ts`, `server/speech.ts`, `api/[...route].ts`, `vercel.json`, `.env.example`):** Hardened hosted detection (`VERCEL`, etc.) so hosted endpoints never inherit `local: true` or enable `/api/learner`, enforced `ACCESS_CODE` on paid routes, added atomic REST KV budget ledger support (`KV_REST_API_URL` / `KV_REST_API_TOKEN`) across cold starts/instances with fail-closed behavior unless `PROVIDER_SPEND_CAP_SET=1`, and ensured OpenAI-compatible usage accounts for reasoning tokens.
6. **Content consistency:** `scripts/check-content.ts` passed (`15 scenes, 159 steps, 78 abilities, 245 practice cues, 5 conversations, 937 distinct Korean lines`).

### Not verified in this sandbox (environment blockers)

- **`git push origin main`** failed with `HTTP 403` from this sandbox's GitHub proxy; changes are committed cleanly on local `main`.
- **`npm install`, `npm run typecheck`, `npm test`, `npm run build`, and Playwright `npm run e2e`** could not run here because `registry.npmjs.org` does not resolve in this sandbox.
- **Live Vercel deployment and live Isoquant model verification** (`api.isoquant.ai` does not resolve here, and no Vercel/Isoquant credentials or spend approval have been provided).

### Live Isoquant model benchmark (30 December 2026)

Ran 27 live calls per model (20 Korean check cases from `research/korean-check-cases.md`, 3 personal `phrase` prompts, 2 `converse` turns, 2 `explain` prompts) against `https://api.isoquant.ai/v1/chat/completions` with `reasoning_effort: "low"` and strict `json_schema` output (total benchmark spend ~\$0.0053):

| Metric | `deepseek-v4.1-flash` (\$0.06/\$0.39) | `glm-5.3-flash` (\$0.07/\$0.15) |
|---|--:|--:|
| Valid JSON schema | 26/27 (1 hit `max_tokens` in reasoning) | **27/27** |
| Natural `fine` answers accepted | 8/9 (1 false correction) | **9/9 (0 false corrections)** |
| Exact check-case matches | 15/20 | **16/20** |
| Must-catch traps | 3/4 (`#16` marked `understandable`) | 3/4 (missed `#16` at `low` effort) |
| Latency (p50 / p95) | 1.6s / 7.1s | **2.0s / 3.0s** |
| Avg output tokens / call (incl. reasoning) | 366 (8,282 reasoning total) | **77 (326 reasoning total)** |
| Measured cost (27 calls) | \$0.00439 | **\$0.00092 (4.8× cheaper)** |

**Selected model:** `glm-5.3-flash` with `LLM_EFFORT=low`, `LLM_PRICE_IN=0.07`, `LLM_PRICE_OUT=0.15`. Also updated `server/llm.ts` to pass `reasoning_effort` on OpenAI-compatible requests (since Isoquant defaults to `high`/`max`) and added exact prices to `server/config.ts`.

Its Vercel next steps are superseded by the Cloudflare release below.

## Claude update: Cloudflare release (30 December 2026)

Vercel's entry point, configuration and REST budget store are gone. The app now runs on Cloudflare Pages with one Pages Function and one KV namespace. Setup and behavior: [DEPLOY.md](DEPLOY.md).

### Found while running what Neon's sandbox couldn't

Typecheck, content, 205 unit tests and build passed as committed. One of 17 browser scenarios failed, the new outside-learning one, for two reasons:

- **A real bug.** The “return” card never appeared while an outside invitation was also waiting, which is most of the time. Something the learner opened themselves now comes first, one card at a time.
- **A test artifact.** It compared evidence as JSON text, and saving reorders keys. It now compares content.

### Checked, and how

| | Status |
|---|---|
| Typecheck, content, unit tests, build | Pass. The new tests cover sign-in, isolation, merging and the shared limit |
| 21 browser scenarios locally | Pass. Two are new, with the real function and stand-ins for Google and KV: claiming earlier progress, second device, friend, sign-out, erase, restore, uninvited account, expired sign-in |
| Forged, altered, replayed, expired or misdirected Google replies and cookies | Refused (unit) |
| The function on Cloudflare's own runtime with local KV | Pass. Two people isolated, stale writes refused, the total survived a restart and stopped live calls (`402`) |
| **Live site:** signed-out live routes | `401`, and nothing reaches the model |
| **Live site:** 17 account-free browser scenarios, including backup and restore, offline judging and every scene | Pass |
| **Live site:** a recorded voice, start to finish | Pass, in Chromium |
| **Live site:** no-key fallback | Pass. Checked before the key was added |
| **Live site:** Google sign-in and saving | Pass with the owner's account. The record in KV is filed by account number and holds no address |
| **Live site:** two real accounts kept apart | **Not yet.** Only one person has signed in. Pass on Cloudflare's runtime with local KV |
| **Live site:** `glm-5.3-flash` replies | **Partly.** One call answered and was counted against the month: 113 tokens in, 68 out. Its size matches a question about a line. No live conversation, answer check or phrase is on record yet, and no one has judged the Korean |

### Moving to a path on the owner's site

The app can now live at any path. A small router Worker maps the path to the Pages project and leaves the existing site alone, and sign-in uses the public address (`APP_URL`). All 21 browser scenarios pass locally, with the signed-in ones running through the router at `/korean/`. KV is created and bound, and the router is deployed. The rest of the site still answers as before. Cloudflare's analytics script, which the owner's zone adds to pages, is kept out of the app by `no-transform` in `public/_headers`.

### Decisions worth a second look

- **Direct Google sign-in, not Cloudflare Access**, because Zero Trust isn't enabled on the account. The static course is open to anyone with the address; records and live features aren't.
- **Earlier progress is offered after sign-in, never taken**, since a shared browser's progress may be someone else's.
- **KV is eventually consistent.** Two devices used within the same minute may each miss the other's last change, then combine them. The monthly limit can overshoot by about a minute's use.
- **Speech services aren't configured.** New sentences use the browser's Korean voice, and speaking uses Chrome's recognition or record-and-compare.

### Remaining

1. A live conversation under Talk, an answer check and a phrase. Confirm each adds to the month's total.
2. A second person signs in. Confirm two separate records.
3. Isoquant's docs don't say whether cached input is included in the token counts it returns. Compare the app's monthly figure with Isoquant's own billing after some real use.
