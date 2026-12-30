# 1 · Existing options

Checked 30 December 2026. Question: can an existing tool, or a small combination, already deliver the experience in [DESIGN.md](../DESIGN.md)?

**Short answer.** The *teaching content* largely exists, much of it free. The *way of being treated* does not. I found no product that combines free stopping, no pressure, sensible pickup after time away, and a push towards real people. That finding is limited: I did not create accounts or complete lessons.

## How to read this page

| Label | Meaning |
|---|---|
| **Seen** | I loaded the public page in desktop Chromium at 1366 × 850, not signed in |
| **Vendor** | The company says so |
| **Third party** | Review or price tracker, often a competitor's blog. Weak evidence |
| **Owner** | Reported first-hand in [sources/](../sources/) |

No signed-in behaviour was tested. Whether each product lets you leave mid-answer and return is therefore **not established** for anything except Duolingo, where the owner has described it.

## Comparison

| Option | What it offers | Desktop | Price (USD) | Against the brief |
|---|---|---|---|---|
| **Duolingo** | Korean expanded in 2026 with new grammar exercises and Hangeul practice ([Vendor](https://blog.duolingo.com/2026-year-in-review/)). A fan tracker lists it at about 1,031 units, labelled B2 ([Third party](https://duolingodata.com/dailynews.html)) | Yes | Free tier. Super about $84–96/yr ([Third party](https://www.dealnews.com/features/duolingo/cost/)) | Fails on pressure. **Owner**: misleading progress bar, streaks, cannot leave a lesson, repeats known items, blocks longer sessions without payment. **Seen**: the landing page itself sells points, levels and reminders |
| **How to Study Korean** | Very large structured text course, 200+ numbered lessons plus Hanja. **Seen**: Lesson 1 opens with no login, with example sentences and linked audio and PDFs | Yes | Lessons free to read. Paid extras exist | Closest to "open it, use it, leave". No adaptation, no speaking, dense for a beginner |
| **Talk To Me In Korean** | Courses, graded stories and an AI speaking product ([Vendor](https://talktomeinkorean.com/pricing/)) | Courses on web. Vendor FAQ directs Stories and Seyo users to an app | $122/yr list, $61 first year on sale until 7 Jan 2027, then $85.40/yr | Strong teaching. A lesson library does not notice what you learned elsewhere. The page carries a countdown sale |
| **Nuri King Sejong Institute** | Government-run textbooks, learning materials and a level test ([site](https://nuri.iksi.or.kr/front/main/main.do)) | Yes | Not verified, appears free | Credible content. **Seen**: a holiday notice covered most of the page on arrival |
| **LingQ** | Reading and listening library with transcripts, import and review ([Vendor](https://www.lingq.com/en/learn-korean-online/)) | Yes | Free: 20 saved words, 5 imports. $14.99/mo or $119.99/yr ([Vendor](https://www.lingq.com/blog/lingq-review/)) | Good for input once past basics. Little speaking or structure |
| **Migaku** | Korean course plus clickable subtitles and flashcards from Netflix, YouTube and Viki ([Vendor](https://migaku.com/learn-korean)) | Yes, browser extension | $10/mo, $96/yr, $240 lifetime on sale (**Seen** on [pricing page](https://migaku.com/pricing)) | Best match for media. Tracks known words, not listening or speech. Countdown sale |
| **Language Reactor** | Subtitle tools for Netflix and YouTube, plus a chatbot (**Seen**, [site](https://www.languagereactor.com/)) | Yes, Chrome extension | Not verified | Useful helper. Not a course |
| **Teuida** | Scripted role-play speaking ([Vendor](https://www.teuida.net/)) | App-store only on its home page | From $59.99/yr ([Third party](https://www.perapera.org/best-apps-for-learning-korean/)) | Closest on courage to speak. Mobile, promotes daily practice |
| **Speak** | AI conversation, supports Korean, 7-day trial ([Vendor](https://www.speak.com/)) | Not verified | About $18/mo ([Third party](https://getslova.com/blog/speak-app-review/)) | Strong practice partner. Designed as the place you keep talking |
| **Anki** | Mature review software with full [export](https://docs.ankiweb.net/exporting.html) | Yes | Free on desktop | Best data ownership. Its due-card queue is what the brief wants to avoid after a break |

## Open-source projects

| Project | What it does | Reuse value |
|---|---|---|
| [Hanbok](https://github.com/jttdev/hanbok) | AI sentence, grammar and image analysis, speech, flashcards. "Structured daily lessons" and live conversation are listed as future work. Needs Redis and MongoDB | Reference only. Heavier than one learner needs |
| [Hanabira](https://github.com/tristcoil/hanabira.org) | Self-hosted, code MIT. Mainly Japanese | Low for Korean today |
| [Lute v3](https://github.com/LuteOrg/lute-v3) | Reading tool with saved words | Good stand-alone reader |
| [asbplayer](https://github.com/killergerbah/asbplayer) | Subtitle player and extension, works with Yomitan and Anki | Good stand-alone media tool |
| [Yomitan](https://github.com/yomidevs/yomitan) | Pop-up dictionary | Useful lookup. Korean dictionary quality not tested |
| [ts-fsrs](https://www.npmjs.com/package/ts-fsrs) | MIT scheduling library for JavaScript | Usable quietly in the background, without a visible queue |

I read these projects' READMEs. I did not install them.

## Walking the scenarios through

| DESIGN.md scenario | Best existing answer | Gap |
|---|---|---|
| Two unplanned minutes | How to Study Korean, a dictionary | No gentle "here is one useful thing" |
| Forty minutes | Migaku or LingQ with a paid plan | Free Duolingo limits it |
| Close the tab mid-answer | **Not tested** | Unknown |
| Already read Hangul | Skip ahead in any text course | No check of what was skipped |
| Recognise it in text, miss it in speech | None found that states this distinction | Real gap |
| Two months in Korea | Retake a placement test | Real gap: usually one overall level |
| Come back after watching TV | Migaku, if you watched *through* Migaku | Real gap when you simply watched TV |
| Ready to speak to someone | Teuida or Speak for rehearsal | Real gap: nothing found that sends you away |
| Gone for a year | How to Study Korean, which has no memory of you | Silence is easy without history. Silence *with* history is the gap |

"Real gap" means I did not find it in public material. It is not proof that no product does it.

## Best small combination today

1. **How to Study Korean** or **Talk To Me In Korean** for explanations.
2. **Migaku** *or* the free pair **Language Reactor + a dictionary** for media.
3. **A general AI assistant** with a saved instruction, for rehearsing a situation.
4. **A person**: a language exchange, class or tutor.

Cost: nothing, up to roughly $220 a year for TTMIK plus Migaku, and any AI assistant subscription on top. This covers teaching, media and rehearsal. It leaves the learner to decide what comes next and to carry their own history between tools. [recommendation.md](recommendation.md) uses it as the baseline any custom build must beat.
