# One-app evaluation · Can one existing desktop web app do this?

Checked 30 December 2026 (UTC; 29 December 2026 PST) by Neon, following [NEON.md](../NEON.md), [sources/05-intention.txt](../sources/05-intention.txt), [DESIGN.md](../DESIGN.md) and [research/01-existing-options.md](01-existing-options.md). No accounts were created, no trials were started and no money was spent.

**Direct answer.** **No.** I would not personally recommend opening any **single** existing desktop web app to learn Korean from English under roughly US$10/month with no daily obligation—if the goal is to go from reading Hangul and knowing a few words to understanding spoken Korean and having the courage to speak with real people.

- **[Kimchi Reader](https://kimchi-reader.app/)** is an admirable, low-pressure Korean media tool with clean data export, strong morphological lookup and level-matched discovery. By its creator's own description, however, it is *"a tool, not a course"*: it has no guided beginner sequence, delegates spaced review to a separate desktop Anki setup, tracks knowledge strictly per written lemma rather than listening vs. speaking, and offers no reply or conversation rehearsal. It is a standout media component for an intermediate reader, not a whole learning path.
- **[Migaku](https://migaku.com/learn-korean)** is the strongest single-subscription all-in-one contender ($10/month) because it pairs structured beginner courses (*Korean Fundamentals* and *Korean Academy*) with built-in flashcards and Netflix/YouTube/Viki subtitle lookup. Even so, it explicitly excludes speaking and open reply rehearsal—advising learners to defer speaking until they understand almost everything—and runs on a daily due-card queue that accumulates a backlog when you skip days.

Adopting either product today forces a Hangul-reading beginner back into coordinating separate course, review-queue and speaking tools. No signed-in unknown could flip that conclusion because these boundaries are explicitly documented by the vendors as intentional product scope. **Recommendation: build [BUILD.md](../BUILD.md).**

---

## Evidence labels

| Label | Meaning |
|---|---|
| **Observed** | Tested directly in an unauthenticated desktop browser session on 30 Dec 2026 |
| **Documented** | Stated directly on the vendor's public pages, manual, pricing FAQ or store listing |
| **Missing** | Confirmed absent from the product's scope via observed UI and vendor documentation |
| **Unknown** | Requires a signed-in or paid session and is not specified in public documentation |

---

## Short evidence table

Building on [01-existing-options.md](01-existing-options.md), which already ruled out Duolingo (gamified streak/progress pressure, session gates), How to Study Korean (static textbook, no adaptation or speaking), LingQ ($14.99/mo input reader, weaker Korean parsing than Kimchi Reader, no beginner course or speaking), Teuida/Speak (mobile-first or ~$18/mo speaking-only tools) and standalone Anki (overdue-card backlog, no course).

| Candidate (checked 30 Dec 2026) | Desktop web & actual cost | 1. Hangul known, few words → guided start | 2. Stop mid-answer, skip a day, 40 min, no backlog | 3. Read vs. hear/say separation & bypass | 4. Media / meetup → varied rehearsal → people | 5. Manual chores & history export |
|---|---|---|---|---|---|---|
| **[Kimchi Reader](https://kimchi-reader.app/)** ([features](https://kimchi-reader.app/feature), [pricing](https://kimchi-reader.app/pricing), [manual](https://kimchi-reader.app/manual/getting-started)) | **Observed**: Web app + Chrome/Firefox extension. `12€/mo` (~US$13) monthly, `8.25€/mo` (`99€/yr`, ~US$9) yearly; 7-day no-card trial | **Missing** course sequence (**Documented**: *"tool, not a course"*). **Observed**: `/explore` offers graded readers/podcasts; personalized recs require 100 known words (**Documented**) | **Documented**: No daily caps or streak locks; weekly leaderboard is optional. **Unknown**: mid-page scroll without login. **Documented**: SRS requires Anki, which builds due queues | **Documented**: Batch-import or press `3` (`Known`) to bypass words. **Missing**: tracks one status per lemma across video and text; no listening or speaking drills | **Observed/Documented**: Strong show/book discovery and subtitle lookup; Scratchpad accepts pasted text/photos. **Missing**: no reply rehearsal, AI/authored dialogue or meetup prep | **Documented**: Must pick own media and install extension + desktop Anki + add-on for SRS. Clean CSV word-status export anytime, even after expiry |
| **[Migaku](https://migaku.com/learn-korean)** ([courses FAQ](https://migaku.com/faq/courses), [goals FAQ](https://migaku.com/faq/goals), [pricing](https://migaku.com/pricing), [web](https://study.migaku.com/)) | **Observed**: Web (`study.migaku.com` → login wall) + Chrome extension. `$10/mo` or `$96/yr` (`$8/mo`); no free trial, 10-day refund window | **Documented**: *Korean Fundamentals* (Hangul + sound rules) and *Korean Academy* (~1,300 words, 330+ grammar points) in A:B lesson + native-audio cards | **Documented**: Unlimited 40-min sessions once paid, but built around *"10 items per day"* SRS to-do lists that accumulate a backlog when days are skipped. **Unknown**: mid-card draft survival | **Documented**: Can mark words known; "primed listening" subtitle mode pauses video lines. **Missing**: no speaking capture or speech production; single word-known model | **Documented**: Strong Netflix/YouTube/Viki lookup and keyword-to-card dictionary tool. **Missing**: zero speaking or varied dialogue rehearsal (*"doesn't yet have features to help you speak"*) | **Documented**: Extension setup for video sites; Anki import supported, but **Missing** official one-click export out of *Migaku Memory* back to open formats |
| **[LingoDeer](https://www.lingodeer.com/)** ([Korean I](https://www.lingodeer.com/language/korean/course/beginner-1), [pricing](https://www.lingodeer.com/pricing)) | **Observed**: Full desktop web tree opens; Unit 1 free, Unit 2+ gated. `$14.99/mo` or `$95.99/yr` (`$8/mo`) | **Observed**: Clear 69-unit *Korean I* + *Korean II* sequence with grammar notes and native audio; `TEST OUT` checkpoints let Hangul readers jump ahead | **Observed**: Unsaved progress lost unless signed in; **Unknown**: signed-in mid-question draft persistence. No free-tier energy timer once subscribed; uses SRS review tab | **Observed/Documented**: `TEST OUT` skips whole units; listening/reading/story drills exist, but speaking is scripted repetition / self-graded, not adaptive by modality | **Missing**: Closed lesson tree; watching a drama or going to a meetup cannot steer the next activity, and there is no open varied-reply rehearsal | **Missing**: No documented learner-history export (`privacy` page covers legal requests only). Low setup friction inside its fixed course |
| **[TTMIK Courses](https://courses.talktomeinkorean.com/) + [Seyo](https://seyokorean.app/)** ([pricing](https://courses.talktomeinkorean.com/pricing)) | **Observed**: Courses on web (`$16.99/mo` or `$61/yr` first-year promo, then `$85.40/yr`). **Seyo has no full desktop web app** (1-unit web demo, then mobile QR/store links). Bundle: `$189/yr` promo (`$321.98` list) | **Documented**: 1,700+ structured English-to-Korean lessons plus level test; strong beginner explanations | **Documented**: Self-paced library supports 40-min sessions. **Unknown**: mid-quiz draft survival. Promotional countdown banners on pricing pages (**Observed**) | **Documented**: Can jump between course levels manually; *Seyo* handles role-play speaking separately on mobile, disconnected from web course evidence | **Observed/Documented**: *Seyo* rehearses role-play dialogues, but requires switching to a mobile app and separate subscription tier; no media-return loop | **Missing**: Must manually coordinate *Courses*, *Stories* and mobile *Seyo*; exceeds ~$10/mo when speaking is included; no portable history export |

---

## Kimchi Reader · Journey walkthrough (30 December 2026)

1. **Journey 1 — Read Hangul, know few words, need something useful now without planning a course**
   - **Observed** (`https://kimchi-reader.app/`, `https://kimchi-reader.app/account`, `https://kimchi-reader.app/explore`): Clicking **Open App** routes immediately to `/account` (sign-in wall). Publicly accessible tools without an account include Discover (`/explore`), Dictionary (`/dict`), Grammar Guide (`/grammar`, 327 points with computer-generated example audio), Hanja (`/hanja`) and Frequency lists (`/explore/freq/words`). Filtering `/explore?tagInc=made-for-learner` surfaces 100 learner items (podcasts such as *akapinn 한국어* and 6 graded-reader sets including *두루책방*, whose 123 short illustrated stories show `[ACCOUNT REQUIRED]` for comprehension scores).
   - **Documented / Missing** (`https://kimchi-reader.app/`, `https://kimchi-reader.app/manual/getting-started`): The homepage explicitly warns *"Not yet, if: ... You want a course with lessons in order. Kimchi Reader explains the grammar in whatever you're reading."* Personalized media recommendations do not unlock until you mark **100 known words** (`/manual/recs-system`). A beginner with Hangul and a handful of words must choose their own videos or stories and assemble their own path.
2. **Journey 2 — Close halfway through an answer, skip tomorrow, return for forty minutes**
   - **Missing / Unknown**: Kimchi Reader has no interactive prompts or answers to leave halfway through (`Scratchpad`, `/mining` and `/stats` redirect to `/account` without login, so exact signed-in scroll/input restoration is **Unknown**).
   - **Documented** (`https://kimchi-reader.app/feature`, `https://kimchi-reader.app/manual/anki`): Inside Kimchi Reader itself there are no daily obligations, hearts, streaks or 40-minute session blocks (study time counts quietly while looking words up, and the weekly leaderboard is opt-in). However, spaced review is delegated to **Anki**, where skipping days produces a standard due-card backlog.
3. **Journey 3 — Recognize a written line instantly, struggle to hear or say it; bypass mastered material**
   - **Documented** (`https://kimchi-reader.app/manual/word-statuses`): You can bypass known vocabulary quickly by importing a list or pressing `3` (`Known`) or `4` (`Hidden`).
   - **Missing** (`https://kimchi-reader.app/`, `https://kimchi-reader.app/manual/word-statuses`): Statuses (`Unknown`, `Seen`, `Known`, `Hidden`) are stored **once per lemma** across every medium (*"A word you marked Known in a video isn't underlined in your books"*). Recognizing a line in print marks the words known everywhere; nothing detects that you missed the same line by ear or struggled to say it aloud.
4. **Journey 4 — Watch a recommended show or go to a meetup; build on it and rehearse varied replies**
   - **Observed / Documented** (`https://kimchi-reader.app/explore`, `https://kimchi-reader.app/feature`): Strong for the *watching* half—it recommends YouTube channels, dramas and books by known-word share and `1T` (one-unknown-word) sentence counts, overlays dual blurred subtitles, and lets you paste notes or menu photos into Scratchpad. Searching a full conversational clause like `여기서 드시고 가세요` in `/dict` (**Observed**) does not parse the exchange; full-sentence decomposition runs inside the signed-in reader/popup, while `/scratchpad` requires login.
   - **Missing**: Zero speaking, dialogue rehearsal, repair-phrase practice, varied conversational replies or real-world meetup preparation.
5. **Journey 5 — Manual coordination, inspection/export and real cost**
   - **Documented** (`https://kimchi-reader.app/pricing`, `https://kimchi-reader.app/manual/anki`, `https://kimchi-reader.app/manual/web-extension`): You install a Chrome/Firefox extension for YouTube, Netflix and Viki, and if you want flashcard review you must install desktop Anki, install the Kimchi Reader Anki add-on, map fields and press Sync (one-way). Data ownership is exemplary: word statuses and history export as CSV anytime from `/stats`, even after a subscription expires. Cost is `12€/mo` monthly (~US$13/mo) or `99€/yr` (`8.25€/mo`, ~US$9/mo), plus your own Netflix/Viki subscriptions if used.

---

## Ordinary workflows of the strongest candidates

### If you adopted Kimchi Reader alone
You pay `12€/mo` (or `99€/yr`), install the desktop browser extension, and start at 0 known words. Because you only know Hangul and a few words, native dramas and YouTube vlogs are mostly red underlines, and personalized recommendations wait until 100 known words. Your ordinary session is self-directed input: opening *두루책방* graded readers or beginner YouTube comprehensible-input channels, clicking every unfamiliar word to read its morphological and grammar breakdown, pressing `2` (`Seen`) or `3` (`Known`), and optionally mining sentences and syncing them to desktop Anki. When 40 minutes are up, you close the tab with no guilt. What never happens inside that workflow is guided teaching of what to say next, listening-without-text checks, or rehearsing an exchange before ordering at a Korean café.

### If you adopted Migaku alone (strongest all-in-one comparator)
You pay `$10/mo` upfront (no trial, 10-day refund window), log into `study.migaku.com`, and install the Chrome extension. As a Hangul reader, you skip or skim *Korean Fundamentals* and work through *Korean Academy*: reading a brief grammar/word explanation and drilling ~10 new sentence flashcards a day alongside your due reviews in *Migaku Memory*, plus watching YouTube or Netflix with clickable subtitles. If you skip tomorrow, your due-card to-do list grows. After six months of daily cards, you recognize ~80% of common drama vocabulary—still without having spoken a single open reply, rehearsed an unexpected follow-up question, or exported a clean portable learner record.

---

## Gaps that actually matter

Disqualifying a tool over SRS math or minor UI preferences would be a mistake. The gaps below are structural mismatches with [sources/05-intention.txt](../sources/05-intention.txt) and [DESIGN.md](../DESIGN.md):

1. **Input tools are media components, not beginner-to-person bridges.** Kimchi Reader and Migaku solve *comprehension of existing media*. Neither helps a near-beginner rehearse a café exchange, handle an unexpected reply, practise asking for repetition (`다시 한 번 말씀해 주세요`), or step away toward a real conversation.
2. **Course apps are closed trees, and speaking apps are separate silos.** LingoDeer and TTMIK Courses teach structured beginner Korean on desktop web, but cannot adapt when you pick something up from a show or meetup, and lack open conversational rehearsal (TTMIK's *Seyo* is a separate mobile app and pushes total cost to $189–$322/year).
3. **Reading recognition is conflated with listening and speaking.** Every tested product either tracks one lemma status across text and audio (Kimchi Reader, Migaku, LingQ) or steps through fixed unit drills (LingoDeer). None notices *"reads this line immediately, misses it at natural spoken speed"* and shifts practice accordingly.
4. **Spaced repetition still means a visible backlog or a second app.** Kimchi Reader requires desktop Anki for review; Migaku builds a daily due-card to-do list. Neither quietly spaces practice in the background so a 40-minute Tuesday, a skipped Wednesday and a 2-minute Thursday feel frictionless.

### Could any signed-in unknown flip the decision?
**No.** Signed-in unknowns (such as exact mid-input draft restoration in LingoDeer or Migaku) could only hurt a candidate if broken; even if every signed-in unknown resolved perfectly, none of the candidates bridges structured beginner progression, modality-aware listening/speaking adaptation, pressure-free return without a backlog, outside-life follow-up and portable learner history in **one** ~$10/month desktop web app. No paid hands-on trial check is needed before building.

---

## Decision and handoff to Claude

**Decision:** Decline adoption of a single existing app. Proceed with building the desktop web application defined in [BUILD.md](../BUILD.md) with the bounded starter curriculum. *(Note: Kimchi Reader remains an honest future recommendation once the owner wants a pure Korean book/subtitle reader alongside real-world use, rather than a starter course and rehearsal tool.)*

Neon has not invoked Claude directly from this environment. Hand the repository on `main` to Claude with the following instruction from [NEON.md](../NEON.md):

> Read CLAUDE.md and BUILD.md. The one-app review favors building. Implement the complete application with the bounded starter curriculum and verify it end to end. Commit in coherent steps directly on main, then push without force. Exercise independent design judgment within the owner's constraints.
