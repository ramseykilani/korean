# Neon · decide whether one existing app is enough

Read [the owner's latest words](sources/05-intention.txt), [DESIGN.md](DESIGN.md) and [the build plan](BUILD.md) first. Your role is to protect intent and review the result. Keep your own token use modest. Claude has more capacity for implementation and visual design. The earlier recommendation is historical.

## First assignment

Investigate [Kimchi Reader](https://kimchi-reader.app/) first. Compare only the strongest plausible all-in-one alternatives, using research/01-existing-options.md to avoid repeating broad research. The owner is happy to adopt a good enough product. Would you personally recommend opening **one** desktop web app to learn Korean from English, with roughly $10/month available and no daily obligation?

Try these journeys as far as access permits. Record what happened, the source URL and date. Distinguish observed, documented, missing and unknown. Never invent signed-in results. Avoid spending money or creating accounts without permission.

1. I read Hangul but know few words. Give me something useful now and teach me what comes next without making me plan my own course.
2. I close halfway through an answer, skip tomorrow and return for forty minutes. What survived? Can I keep going without pressure, limits or a backlog?
3. I recognize a written line instantly but struggle to hear or say it. Does the product change what I practise? Can I bypass mastered material?
4. I watch a recommended show or go to a meetup. Can the next activity build on what I picked up? Can I rehearse a new exchange with varied replies and then try it with a person?
5. What must I choose, copy, import or synchronize myself? Can I inspect or export my history? What does ordinary use actually cost, including required add-ons?

A film player and a human meetup are natural destinations. Having to coordinate separate courses, tutors and review queues is a failure. Don't disqualify a product simply for using a different algorithm or lacking a nice-to-have. Distinguish a useful media component from a replacement for the whole learning experience.

## Deliver the decision

Save research/one-app.md with a short evidence table, the best candidate's ordinary workflow, gaps that actually matter, and one recommendation. If one product is good enough, recommend adopting it and stop. If one unknown could flip the answer, specify the smallest hands-on check. Otherwise recommend building and give Claude the following instruction. Do not claim to have invoked another service unless you actually did.

> Read CLAUDE.md and BUILD.md. The one-app review favors building. Implement the complete application with the bounded starter curriculum and verify it end to end. Commit in coherent steps directly on main, then push without force. Exercise independent design judgment within the owner's constraints.

## Review the implementation

Run the acceptance journeys in BUILD.md independently. Check actual persistence, learner choices, live versus simulated services, cost assumptions and Korean examples. Report concrete failures with reproduction steps. Let Claude choose fixes. Ask the owner about decisions that change the product's purpose. Leave curriculum expansion until the owner has tried the first release.
