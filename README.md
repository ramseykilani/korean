# Korean

**Be yourself in Korean.** A calm desktop web app for English speakers learning Korean. Hear someone, answer them, then work out how to say the things only you would say.

No streaks, points, quotas or due cards. Stop anywhere. Come back whenever.

The app guides you through one exchange at a time. When it’s your turn, **Speak with mic** starts recording. Choose **Without a mic** to type or skip a reply. You can pause at any point.

Missed a turn? Open **Earlier lines → Practise this reply**. At the end of a lesson, look under **Review the conversation**. Your place stays saved.

When a familiar expression changes, the lesson points out what changed. Click a word to explore the whole phrase. With a language model connected, you can also **ask about this line** in your own words, even if all you remember is how it sounded. You can ask a follow-up without leaving the lesson.

When a phrase is familiar, the app may bring it back in a different situation. **Show me a way** gives you an example. The app remembers the help you used. You can correct listening, reading, speaking and writing separately in **Menu → Progress and settings**.

On Home, write a thought in English under **Say something of your own**. In a lesson or a conversation, choose **Say it my way**. Listen to the whole reply or open **How the parts fit** when it has several pieces. **My saved phrases** can take you to the question your phrase answers.

The course can put familiar pieces together without an account. When a thought goes beyond the course, you can bring your own translation or use a connected model. Open **What else are you curious about?** to change topics, find something to watch or take a little Korean into your usual AI chats.

## Run it

You need [Node.js](https://nodejs.org) 22.18 or newer.

```bash
npm install
```

```bash
npm run build
```

```bash
npm start
```

Open <http://localhost:5180>. That's the whole setup: scenes, recorded voices, lookup, practice, letters and five branching conversations work with no keys and no internet.

Your record is saved in the browser and copied to `data/learner.json`, which Git ignores. In **Menu → Progress and settings** you can see and correct what the app believes, download a backup, or erase it.

### Add live features (optional)

```bash
cp .env.example .env
```

Fill in what you want, then restart.

| You add | You get |
|---|---|
| One language model key | Questions about the current line, conversation, feedback on answers the course can’t judge, and Korean for an idea you write in English |
| A voice service, or free local voices | Speech for brand new sentences. Without it, your browser's Korean voice is used if it has one |
| A speech-to-text service | Speaking in any browser. Chrome already has its own. Without either, you record and compare by ear |

The model is one line in `.env`. Claude, any OpenAI-compatible service, or something running on your own computer all work. Costs are estimated as you go and stop at a monthly limit, $10 unless you change it. [What it costs](docs/COSTS.md).

For the same voices as the course, free and on your own computer:

```bash
pip install 'supertonic[serve]' && supertonic serve
```

Then set `SPEECH_BASE_URL`, `TTS_MODEL` and `TTS_VOICE` as shown in `.env.example`.

### Put it online

**For you and a few friends**, use Cloudflare: Google sign-in, a guest list, and each person's record kept apart and synced between their devices. [How to set it up](docs/DEPLOY.md).

**On your own server**, run the same three commands on any Node host behind HTTPS, with `HOST=0.0.0.0`. Browsers only allow the microphone on HTTPS or localhost. On a public address each visitor's record stays in their own browser, and live features stay off until you set `ACCESS_CODE`, so strangers can't spend your money. The built `dist/` folder also works on a static host, without live features.

### Work on it

```bash
npm run dev
```

`npm test` checks the engine, Korean handling and server. `npm run content` checks the course itself. `npm run e2e` drives a real browser (needs `npm i --no-save playwright`). `npm run typecheck` does what it says.

## Find your way around

| Where | What |
|---|---|
| [src/course/en-ko/](src/course/en-ko/) | The course: scenes, practice, conversations, dictionary, letters, phrase patterns |
| [src/lang/ko/](src/lang/ko/) | Korean itself: typing, sound, verb forms, answer checking, lookup |
| [src/core/](src/core/) | What the app believes and what it suggests next. Knows no Korean |
| [src/ui/](src/ui/) | The interface |
| [server/](server/) | The API: one model, speech, the monthly limit, sign-in. Shared by the Node server and Cloudflare |
| [functions/](functions/) | The Cloudflare entry point |
| [router/](router/) | Puts the app at a path on a site you already have |

[For reviewers: what was checked, how, and what wasn't](docs/REVIEW.md) · [Voices](docs/AUDIO.md) · [Costs](docs/COSTS.md) · [Hosting](docs/DEPLOY.md) · [Adapt it to another language](FORKING.md)

## Why it's like this

[Being yourself in another language](PHILOSOPHY.md) explains the thinking. [Learning from small signals](ADAPTATION.md) covers how it adapts, and [Use Korean elsewhere](ELSEWHERE.md) the note you can give another assistant.

### Original words · 30 December 2026

- [Initial idea](sources/01-idea.txt)
- [Design feedback and project request](sources/02-intent.txt)
- [Application design philosophy](sources/03-philosophy.txt)
- [Outside learning, visual direction and cloud preference](sources/04-cloud.txt)
- [Clarifying the intention and division of work](sources/05-intention.txt)

### First-use feedback · 31 December 2026

[How the app should teach](docs/FIRST-USE.md) · [Whole-app review against the original intention](docs/INTENT-REVIEW.md)

- [Listening without context and random guesses](sources/06-guessing.txt)
- [Names, reading support and too many choices](sources/07-first-use.txt)
- [Accidentally skipping the microphone](sources/08-speaking.txt)
- [Where to look after hello](sources/09-attention.txt)
- [Let the app choose the next exercise](sources/10-guidance.txt)
- [Speaking by default on desktop](sources/11-mic-first.txt)
- [Check the whole app against the original intention](sources/12-shift-left.txt)
- [How feedback sounds after speaking](sources/13-spoken-feedback.txt)
- [Ask about what’s on the screen](sources/14-questions-in-context.txt)
- [Where the confusion started](sources/15-confusing-introductions.txt)

The messages are transcriptions of visible user text, including the backslashes. Chat interface labels and attachment metadata are excluded. The essay is a direct copy of the supplied file.

### Working documents

[Build plan](BUILD.md) · [Design brief](DESIGN.md) · [Research and recommendation](research/README.md) · [One-app review](research/one-app.md) · [Research plan](RESEARCH.md) · [Review role](NEON.md) · [Project conventions](AGENTS.md)

The brief interprets the source material and can change independently. Findings in research/ were researched and written by Claude; [research/one-app.md](research/one-app.md) was evaluated and written by Neon.
