# 5 · Adaptation

Checked 30 December 2026. Question: what should change the next activity, what stays uncertain, and how do we avoid both needless repetition and skipped foundations?

**Short answer.** Record what was *shown*, per skill. Let the learner overrule it at any time. Keep the software's guesses modest. In a small simulation, **no automatic rule was best for everyone**, including the one I expected to win.

## What to remember

One short record per objective and skill:

| Field | Example |
|---|---|
| Objective and skill | *for here or to go* · listening |
| What happened | understood, unfamiliar voice, no text |
| Help used | none / replay / text / answer shown |
| Could it be luck? | yes for a two-option tap, no for a spoken reply |
| When | month is enough |
| Source | shown here / learner said so |

Three states are enough: **shown**, **unsure**, **not seen**. No percentages reach the learner. Old evidence drifts from *shown* to *unsure*, never to *forgotten*.

An abandoned answer, a skipped invitation and time away record nothing.

## Learner cases

### Complete beginner

- **Opens** · Hears 안녕하세요, sees it, sounds out 아 and 이. Or looks something up.
- **Changes the route** · Reading an unseen syllable correctly.
- **Stays uncertain** · Everything else. One right tap means little.
- **Avoids** · Hangul as a wall. Café audio works before reading does.

### Reads Hangul, knows few words

- **Opens** · Says "I can read Hangul". Accepted straight away.
- **Checks quietly** · Ordinary menu words that include 값, 없어요 or 닭. Final consonants are where "I can read" often runs out.
- **If they stumble** · Offer that one pattern. Don't send them back to the alphabet.
- **Stays uncertain** · Listening. Good reading says little about it.

### Back after two months in Korea

- **Opens** · Three equal choices: resume, something new, or *show what's changed*.
- **Looks** · A real task well past the old position, such as changing a plan by phone.
- **Changes the route** · Handling it unaided moves *listening and speaking* on. Reading is left alone.
- **Expects unevenness** · Fluent café talk with shaky particles is normal. Offer the gap when a task needs it.
- **Avoids** · A placement test, a backlog, or demotion for one bad answer.

### Back after an evening, with TV suggested last time

1. The app remembers *it suggested an episode about weekend plans*. It doesn't know if you watched.
2. Beside the ordinary options it offers **Try a line about making plans**.
3. It plays a new line: 내일 뭐 할 거예요?

| What happens | Next | Recorded |
|---|---|---|
| Understands it unaided | Make a plan together | listening · shown |
| Only gets it with text | Hear -(으)ㄹ 거예요 in two new lines | reading · shown, listening · unsure |
| Doesn't get it | Teach the line. It still works as a lesson | listening · not yet |
| Picks something else | That instead | nothing |

Success never records "learned from TV". The cause is unknown and doesn't matter. [TV teaches only a few words per viewing](02-learning-science.md), so expecting nothing is the right default.

### Gone for a year

No message in between. On return, the same three choices. Lost words [come back faster than new ones](https://www.benjamins.com/catalog/sibil.45.08han), so start with a familiar situation in a new voice, before reteaching anything.

## Simulation

> **Review caveat** · When no exercise qualifies, the script picks the final objective. In the beginner no-re-ask case this happened about 24 of 80 times on average. Allowing reachable review at that point changed the too-hard rate from about 68% to 11% while permitting repeats. This changes the policy. The comparison cannot isolate the effect of repetition. The missed column divides by all skill-objective pairs, not just known ones. Use [the current plan](../BUILD.md) for design.

[simulate_adaptation.py](simulate_adaptation.py) compares five rules on three of these cases: 40 objectives, three skills, 80 activities, 400 runs each. **Every parameter is my assumption. This tests the logic of the rules, not people.**

*Repeat* = already known **and** already answered correctly. *Too hard* = a prerequisite was missing. *False known* = the app wrongly believes you know it.

| Case | Rule | Repeat | Too hard | False known | Missed |
|---|---|--:|--:|--:|--:|
| **Beginner** | Fixed sequence | 0% | 29% | 8% | 0% |
| | One overall level | 9% | 49% | 16% | 1% |
| | Per-skill evidence | 31% | **4%** | **0%** | 5% |
| | …plus leaps ahead | 34% | 11% | 1% | 4% |
| | …never re-ask | 0% | 68% | 16% | 5% |
| **Reads, few words** | Fixed sequence | 0% | 20% | 6% | 2% |
| | One overall level | 10% | 54% | 19% | 2% |
| | Per-skill evidence | 32% | **4%** | **0%** | 6% |
| | …plus leaps ahead | 40% | 9% | 1% | 7% |
| | …never re-ask | 0% | 58% | 14% | 7% |
| **Two months in Korea** | Fixed sequence | 0% | 13% | 9% | 2% |
| | One overall level | 9% | 44% | **29%** | 2% |
| | Per-skill evidence | 18% | **2%** | **2%** | 12% |
| | …plus leaps ahead | 53% | 5% | 5% | 14% |
| | …never re-ask | **0%** | 11% | 4% | 13% |

**What I take from it**

1. **One overall level is worst for uneven learners.** It wrongly credited the returning learner with 29% of the course.
2. **Careful tracking causes repetition.** Per-skill evidence was the most accurate, yet up to a third of activities re-asked something already shown. That is the owner's complaint about Duolingo, recreated by a "smarter" system.
3. **"Never re-ask" suits the returner and fails the beginner**, because lucky guesses get counted as knowledge.
4. **My leaping idea made repetition worse.** I dropped it.
5. The three evidence rules all *missed* 12–14% of what the returner knew. Asking the learner is cheaper than inferring it.

The fixed-sequence row looks good partly because it never re-asks anything and advances on lucky guesses. It also spent half the returner's activities on first checks of things they already knew.

## Recommended rule

- **Strong evidence** (open reply, unfamiliar version, no help): treat as shown. Don't re-ask. It may reappear *inside* a harder task.
- **Weak evidence** (a tap, text visible, replayed): check once more later, in a different form.
- **Failure**: look at the likely missing piece. Never roll back a whole level.
- **"I know this"** is always visible, works immediately and can be undone.
- **Every suggestion can say why** in one sentence.

These thresholds are design choices, not findings. The pilot should record how often the learner presses "I know this". Frequent use means the rule is wrong.

## What a language model does here

Ordinary code filters the course to a handful of suitable activities. The model sees those choices, a few evidence lines and the current exchange, about 1,500 tokens. It may choose, vary or explain. It **may not** write to the learner's history directly. It proposes an observation, and code checks it against the rules above.
