# Research index

> **Attribution** · Files 1–6, [recommendation.md](recommendation.md), [korean-check-cases.md](korean-check-cases.md) and [simulate_adaptation.py](simulate_adaptation.py) were researched and written by Claude, Anthropic's AI model, using Claude Code, at the owner's request. [one-app.md](one-app.md) was independently evaluated and written by Neon. No person has independently reviewed this folder yet.

**Historical research** · See [current direction](../NEON.md), [single-app decision](one-app.md) and [implementation plan](../BUILD.md). The earlier companion-only recommendation was declined.

**Start with [one-app.md](one-app.md) for the current build decision** (and [recommendation.md](recommendation.md) for the historical research summary).

| # | File | Answers | Main result |
|--:|---|---|---|
| 1 | [Existing options](01-existing-options.md) | Is it already out there? | Teaching yes, this way of being treated no |
| 2 | [Learning science](02-learning-science.md) | What works, and how sure are we? | Hearing and speaking are separate. TV teaches little per viewing. Some of our assumptions are weak |
| 3 | [Korean curriculum](03-korean-curriculum.md) | What order, how far? | Daily-life independence is about level 3 of 6 |
| 4 | [Worked unit](04-worked-unit.md) | What does one objective look like in full? | "Having it here?", with variants, errors and transfer |
| 5 | [Adaptation](05-adaptation.md) | How should it respond to each learner? | No automatic rule won. Let the learner overrule it |
| 6 | [Feasibility and cost](06-feasibility-and-costs.md) | Can it be done, for how much? | About $0–15 a month. Reviewed content is the real cost |
| 7 | [One-app evaluation](one-app.md) | Is Kimchi Reader or one ~$10/mo web app enough? | No; proceed with [BUILD.md](../BUILD.md) |
| | [Check cases](korean-check-cases.md) | Can we trust AI feedback? | 22 cases, ready to run |
| | [simulate_adaptation.py](simulate_adaptation.py) | Supports file 5 | A toy model, not learner evidence |

## Checks performed

- Opened the cited papers, standards, price pages and terms, some papers as abstracts through the OpenAlex index. Each study is marked *full* or *abstract* in file 2.
- Read the relevant parts of three NIKL curriculum articles in Korean.
- Loaded eight learning sites in desktop Chromium. Six rendered as usable pages, one refused the browser (TTMIK's course page) and one timed out (online King Sejong Institute).
- Ran the Kiwi analyser on 28 Korean sentences and a particle script on 6 words.
- Ran the simulation, and repeated the first four rules with two more random seeds. Results held within about one point.
- Checked all 75 external links. 55 loaded. 20 refused my automated check (GitHub, npm, some publishers and the State Department). I had read those sources by another route: raw files, the npm registry, abstract indexes or an earlier page load. Open them in a browser to confirm the links.
- Compared article metadata with my links, which caught and fixed two swapped citations.

## Not verified

- **No Korean educator or native speaker has reviewed any Korean here.**
- No language model was tested on Korean.
- No signed-in product behaviour was tested, including stop and resume.
- Super Duolingo, Teuida and Speak prices come from third parties.
- The NIKL dictionary licence comes from a third-party mirror. The official page was unreachable.
- The 2020 curriculum edition was not compared with the 2018 description.
- Speech and model providers' data retention terms were not reviewed.
- Several research conclusions rest on abstracts.

## Next step

Single-app evaluation complete ([one-app.md](one-app.md)): no existing single app satisfies the brief. Claude implements [BUILD.md](../BUILD.md); Neon reviews the finished build against the acceptance journeys.
