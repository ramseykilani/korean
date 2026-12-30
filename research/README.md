# Research index

> **Researched and written by Claude**, Anthropic's AI model, using Claude Code, at the owner's request. This covers every file in this folder. No person has independently reviewed it yet.

Updated 30 December 2026 · **First pass complete. Waiting for the owner's decision. No application code.**

**Start with [recommendation.md](recommendation.md).** In one line: reuse existing teaching, and pilot a small companion for what's missing.

| # | File | Answers | Main result |
|--:|---|---|---|
| 1 | [Existing options](01-existing-options.md) | Is it already out there? | Teaching yes, this way of being treated no |
| 2 | [Learning science](02-learning-science.md) | What works, and how sure are we? | Hearing and speaking are separate. TV teaches little per viewing. Some of our assumptions are weak |
| 3 | [Korean curriculum](03-korean-curriculum.md) | What order, how far? | Daily-life independence is about level 3 of 6 |
| 4 | [Worked unit](04-worked-unit.md) | What does one objective look like in full? | "Having it here?", with variants, errors and transfer |
| 5 | [Adaptation](05-adaptation.md) | How should it respond to each learner? | No automatic rule won. Let the learner overrule it |
| 6 | [Feasibility and cost](06-feasibility-and-costs.md) | Can it be done, for how much? | About $0–15 a month. Reviewed content is the real cost |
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

The owner chooses a route in [recommendation.md](recommendation.md#decisions-for-you). If it's the pilot, the first task is an educator's review of the [worked unit](04-worked-unit.md), before any code.
