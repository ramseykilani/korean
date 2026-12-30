# What it costs

**Nothing, unless you add keys.** Recorded voices, lessons, lookup and scripted conversations are free to use forever.

With a model, the figures below are **estimates**. No live key was available during the build, so nothing here has been measured. The app keeps its own running estimate from the token counts each provider returns, shows it under You, and stops live features at `MONTHLY_BUDGET_USD`.

## Assumptions

| | |
|---|---|
| One conversation turn | about 1,700 tokens in and 500 out, including the model's brief thinking |
| Pace | one turn a minute |
| What's sent | a short instruction, the scene, the last 12 lines, and one line about level. Never the course or history |
| Prices | list prices, December 2026, per million tokens in / out: Claude Sonnet 5.6 $2 / $10, Haiku 5.5 $0.10 / $0.50, Opus 5.6 $4 / $20 |

## A month of conversation

| Use of the open conversation | Haiku 5.5 | **Sonnet 5.6 (default)** | Opus 5.6 |
|---|--:|--:|--:|
| 10 minutes, 8 days | $0.03 | **$0.67** | $1.34 |
| 40 minutes, 15 days | $0.25 | **$5.04** | $10.08 |
| 40 minutes, every day | $0.50 | **$10.08** | $20.16 |

**GLM 5.3 Flash on Isoquant** ($0.07 / $0.15, low effort) was measured by Neon at $0.00092 for 27 mixed calls, about $0.00003 each. Forty minutes of conversation every day would stay well under a dollar a month. Speech isn't included.

Most time in the app isn't open conversation, so real use should land well below these.

- **Checking an answer** the course can't judge costs about half a turn. Most answers are judged locally for nothing.
- **A phrase of your own** costs about a turn.
- **Speech to text** at $0.006 a minute adds about $0.60 for 100 minutes of your own speech. Chrome's built-in recognition is free.
- **New voices** at $15 per million characters add a few cents. Each sentence is made once and kept. The local voices are free.

**Why Sonnet by default.** It's the strongest option that fits the project's roughly $10 a month at regular use. To swap, change `LLM_MODEL`. Judging a learner's Korean is the hard part, so if you try a smaller model, run it against [the check cases](../research/korean-check-cases.md) first and watch for false corrections.
