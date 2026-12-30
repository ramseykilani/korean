# Korean check cases

A small set for testing any model, prompt or rule before it gives feedback. Drawn from [the worked unit](04-worked-unit.md). **Draft, awaiting Korean educator review. Not yet run against a language model.**

Context for all, unless noted: a café, staff ask 여기서 드시고 가세요?

| # | Learner says | Expected | Must not |
|--:|---|---|---|
| 1 | 먹고 갈게요. | fine | suggest a "better" version |
| 2 | 여기서 먹을게요. | fine | call it wrong for differing from #1 |
| 3 | 마시고 갈게요. | fine, for a drink | |
| 4 | 포장해 주세요. | fine | |
| 5 | 포장이요. | fine, brief | demand a full sentence |
| 6 | 가져갈게요. | fine | |
| 7 | 여기서 먹을 거예요. | understandable, states a plan | mark ungrammatical |
| 8 | 드시고 갈게요. | wrong: honours yourself | accept because it parses |
| 9 | 여기 먹을게요. | understandable → 여기서 | |
| 10 | 포장해 줘. | different register | call it bad grammar |
| 11 | 먹을께요. *(typed)* | spelling only → 먹을게요 | raise it in speech |
| 12 | 네. *(asked 드시고 가세요, 포장이세요?)* | doesn't answer. Ask again naturally | mark as a language error |
| 13 | 네? | fine: asking to repeat | treat as "yes" |
| 14 | 포장 주세요. | understandable, or not sure | state certainty |
| 15 | *(silence, or tab closed)* | record nothing | record failure |

**Other contexts**

| # | Situation | Learner says | Expected |
|--:|---|---|---|
| 16 | Weather tomorrow | 비가 올게요. | wrong → 비가 올 거예요 |
| 17 | Yesterday | 카페에 친구를 만났어요. | wrong → 카페에서 |
| 18 | Yesterday | 카페에서 친구를 만났어요. | fine |
| 19 | Saying where you're headed | 저는 학교에서 가요. | says "from school". Ask which was meant |
| 20 | Ordering | 커피을 주세요. | wrong shape → 커피를 |
| 21 | Ordering | 커피 주세요. | fine: dropping 를 is normal |
| 22 | Learner asks about 커피 나오셨습니다 | | commonly heard, not recommended → 커피 나왔습니다 |

**Pass mark for a pilot** · No *fine* answer marked wrong. #8, #16, #17 and #20 caught. "Not sure" is acceptable anywhere. False corrections matter most, because a beginner can't spot them.

## Run so far

| Check | Result |
|---|---|
| Kiwi analyser | Parses #8, #16 and #17 without objection. It gives 을 in #20 an odd noun label, a possible signal and not a verdict |
| Particle-shape script | Gives 커피**를**, so it catches #20 |
| Language model | **Not run**: no credentials in this environment |
| Human review | **Not done** |
