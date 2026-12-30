"""Toy comparison of learner-profile update rules. Research aid, not application code.

Every parameter below is an ASSUMPTION chosen for illustration. The output shows how the
rules behave relative to one another in this model. It is not evidence about people.
Run: python3 research/simulate_adaptation.py   (standard library only, a few seconds)
"""
import random
from statistics import mean

SKILLS = ("reading", "listening", "speaking")
N = 40            # objectives in curriculum order; each needs the one three places earlier
SLIP, GUESS = 0.12, 0.20   # known item missed; unknown item answered correctly
P_LEARN = 0.45    # chance that practising an unknown item (prerequisite known) teaches it
BUDGET = 80       # activities observed after the learner arrives or returns
RUNS = 400


def prereq(i):
    return i - 3 if i >= 3 else None


def truth(case, rng):
    def upto(k, p=0.95):
        return [rng.random() < (p if i < k else 0.02) for i in range(N)]
    if case == "beginner":
        return {s: [False] * N for s in SKILLS}
    if case == "decoder, few words":
        return {"reading": upto(8), "listening": upto(2), "speaking": upto(1)}
    if case == "returned after two months in Korea":
        # Uneven gains made elsewhere: speech ahead of reading, with random holes.
        return {"reading": upto(14, .85), "listening": upto(26, .8), "speaking": upto(22, .75)}
    raise ValueError(case)


def app_belief(case):
    """What the app recorded before the learner's outside experience."""
    if case == "returned after two months in Korea":
        return 10
    return 0


def bayes(p, ok):
    a, b = (1 - SLIP, GUESS) if ok else (SLIP, 1 - GUESS)
    return p * a / (p * a + (1 - p) * b)


def run(rule, case, rng):
    know = truth(case, rng)
    start = app_belief(case)
    p = {s: [0.85 if i < start else 0.15 for i in range(N)] for s in SKILLS}
    seen = {s: [0] * N for s in SKILLS}
    pos, first, repeat, blocked = {s: start for s in SKILLS}, 0, 0, 0
    right = {s: [0] * N for s in SKILLS}
    leap = {s: 1 for s in SKILLS}

    for t in range(BUDGET):
        s = SKILLS[t % 3]
        if rule == "fixed sequence":
            i = min(pos[s], N - 1)
        elif rule == "one overall level":
            # A single number for all skills, moved by any result.
            i = min(round(mean(pos.values())), N - 1)
        else:  # per-skill evidence: probe where the estimate is most uncertain, within reach
            reach = [i for i in range(N) if p[s][i] < .9 and
                     (prereq(i) is None or p[s][prereq(i)] >= .5) and
                     not (rule == "evidence, no re-ask" and right[s][i])]
            i = min(reach or [N - 1], key=lambda j: (abs(p[s][j] - .5) + .15 * seen[s][j], j))
            if rule == "evidence + leaps" and leap[s] > 1:
                # After unaided success, try something further ahead instead of confirming again.
                ahead = [j for j in range(N) if p[s][j] < .5]
                if ahead:
                    i = min(ahead[0] + leap[s], N - 1)
        was_known = know[s][i]
        pre = prereq(i)
        ready = pre is None or know[s][pre]
        ok = rng.random() < (1 - SLIP if was_known else GUESS)
        first += was_known and not right[s][i]
        repeat += was_known and right[s][i] > 0
        right[s][i] += ok
        blocked += (not was_known and not ready)
        if not was_known and ready and rng.random() < P_LEARN:
            know[s][i] = True
        seen[s][i] += 1
        if rule.startswith(("per-skill", "evidence")):
            leap[s] = min(8, leap[s] * 2) if ok else 1
            p[s][i] = bayes(p[s][i], ok)
            if ok:     # success is weak evidence for the prerequisite chain
                j = prereq(i)
                while j is not None:
                    p[s][j] = max(p[s][j], bayes(p[s][j], True)); j = prereq(j)
                for j in range(i + 1, min(i + 4, N)):
                    p[s][j] = p[s][j] + .25 * (.5 - p[s][j]) if p[s][j] < .5 else p[s][j]
            else:      # failure re-opens the prerequisite without declaring it lost
                if pre is not None:
                    p[s][pre] = .7 * p[s][pre] + .3 * .5
        elif rule == "one overall level":
            for k in SKILLS:
                pos[k] = max(0, pos[k] + (1 if ok else -1 if rng.random() < .3 else 0))
        else:
            pos[s] += ok
    if rule.startswith(("per-skill", "evidence")):
        est = {s: [q >= .5 for q in p[s]] for s in SKILLS}
    else:
        est = {s: [i < pos[s] for i in range(N)] for s in SKILLS}
    cells = [(est[s][i], know[s][i]) for s in SKILLS for i in range(N)]
    return (first / BUDGET, repeat / BUDGET, blocked / BUDGET,
            sum(e and not k for e, k in cells) / len(cells),
            sum(k and not e for e, k in cells) / len(cells))


if __name__ == "__main__":
    print(f"{'case':36}{'rule':22}{'first check':>13}{'repeat':>8}{'too hard':>10}{'false known':>13}{'missed':>8}")
    for case in ("beginner", "decoder, few words", "returned after two months in Korea"):
        for rule in ("fixed sequence", "one overall level", "per-skill evidence",
                     "evidence + leaps", "evidence, no re-ask"):
            rng = random.Random(20261230)
            r = [run(rule, case, rng) for _ in range(RUNS)]
            print(f"{case:36}{rule:22}" + "".join(
                f"{mean(x):>{w}.0%}" for x, w in zip(zip(*r), (13, 8, 10, 13, 8))))
