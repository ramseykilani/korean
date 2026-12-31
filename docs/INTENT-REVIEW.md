# Does this help someone use Korean?

31 December 2026 · English to Korean starter course

The [original idea](../sources/01-idea.txt), [design philosophy](../sources/03-philosophy.txt), [clarification](../sources/05-intention.txt) and [request to check the whole app](../sources/12-shift-left.txt) point to one test. **Can I leave now and do something I cared about in Korean?** There is no reward for staying. A useful visit can last one exchange.

## What the first fix missed

The [first walkthrough](FIRST-USE.md) made the opening simpler and put speaking first. Following the main button could still take a learner through the course copying examples. Review could assume that knowing one greeting made another greeting familiar. Conversations could accept almost any polite Korean sentence, and the app could suggest using a skill in public after the learner passed on every reply.

Those behaviors made the app sound confident about things it had never observed. We changed how it chooses a prompt, how much help it gives and what it remembers.

## Follow one person through the app

| What the person does | What the app should do |
| --- | --- |
| Opens it with two minutes to spare | Give them something useful to hear and say immediately. Leave the menu, reading level and session length out of the decision. |
| Follows the prominent action | Keep the situation, a phrase, its pronunciation and meaning together. Give one thing to notice. On a reply, lead with **Speak with mic**. Wait for activation before recording. |
| Can’t speak here | **Without a mic** exposes typing and passing. Remember the choice for the visit. A blocked mic offers alternatives. A fresh visit starts with speech unless there’s a draft or a writing task. |
| Copies an example, uses a clue or passes | Distinguish guided practice, exposure and independent use. Leave room to try a familiar line later with the answer out of sight. Keep **Show me a way** available. |
| Pauses mid-thought | Reopen the lesson, review question, Hangul group or guided conversation at the saved point. Keep the draft and the help requested on a reply. Live AI chats end when the person leaves. |
| Knows more than the app realizes | Allow any lesson immediately. Let performance change support. Under **Progress and settings**, correct one skill without making claims about the other three. |
| Changes the subject | Follow the chosen topic. Leave previous work available. A sentence someone wants to say can become practice immediately. A saved, matching example can come back when it fits. |
| Says one useful thing independently | Suggest trying that specific action with a person. Someone can greet a neighbor long before they can follow a whole conversation. Leave the invitation easy to ignore. |
| Returns after a show, a meetup or time away | Offer a related exchange. Use the response to revise the estimate. A link click, elapsed time or lesson completion alone says nothing about what the person learned. |

## Where these decisions live

- [Lesson guidance](../src/core/guide.ts) selects from [33 short exchanges](../src/course/en-ko/exchanges.ts) across all 15 lessons. At the end it can revisit one reply the learner tried with help. It avoids immediately repeating the last line. When starting a new recommended lesson after a gap, it can bring back one familiar exchange. A saved place or a topic the person has just chosen takes priority. There is no backlog.
- [Review](../src/core/review.ts) checks the specific form the learner has seen. [Practice clues](../src/course/en-ko/practice-guides.ts) explain one part of each new example. The [alphabet](../src/ui/pages/letters.tsx) introduces small sound groups and demonstrates both sides of a comparison before asking for a distinction.
- [Evidence](../src/core/evidence.ts) separates listening, reading, speaking and writing. A course-checked reply to an unaided written message can tell us about reading even if the learner replies aloud. A completed recording is needed for the corresponding listening inference. Self-comparison can inform speaking practice. It cannot verify pronunciation or prove comprehension. [Reading support](../src/core/support.ts) fades locally and returns after difficulty.
- [Conversation](../src/core/talk.ts) uses the actual question selected, even after a pause. Both the example and the checker use the same branches. A polite ending alone gives no reason to assume the reply fits. [Korean reply patterns](../src/course/en-ko/responses.ts) still accept short contextual answers. The checker can miss a valid alternative, so a route to compare and retry remains important.
- [Personal examples](../src/course/en-ko/personal.ts) use phrases the learner chose to save. Reusing a line never sets a permanent fact about the learner. A guided conversation can open on the particular turn where those words fit. Starting a live chat keeps the saved list private. **Use Korean outside the app → My usual AI chats** gives the learner an editable note to copy.
- [Outside suggestions](../src/course/en-ko/bridges.ts) connect a demonstrated action with a small real encounter. [Broader suggestions](../src/core/select.ts) require listening and production and distinguish typed from spoken replies. Viewing suggestions draw from nine curated options and rank by topic and evidence. The follow-up is about the subject of the recommendation. The app has no access to what anyone actually watched.

Timing and thresholds are product choices to test. Six hours can make a return exchange eligible. Three different items with sufficient written evidence can start fading pronunciation help. Neither number is a target for the learner. There are no penalties for stopping or staying away.

## Follow the meaning across screens

Start a test with a sentence you want someone else to hear. Write down which detail makes it yours. Try the ordinary example, then put the detail back. A person ordering decaf needs the difference to survive even if either order would have counted as an acceptable request.

| Moment | Check |
| --- | --- |
| Finding the words | Can I stay on the current turn and change what I say? [Local composition](../src/course/en-ko/details.ts) can combine familiar parts. If part of the idea is missing, keep the original available. Show where AI is involved. |
| Saying it | Keep speaking as the main action. In a quiet place I can use the keyboard. Only guide me through keys for an example I already see. Let me check the Hangul before sending it. |
| Hearing an answer | [The next question](../src/course/en-ko/follow.ts) should make sense in light of what I just said. Try adding a detail that answers two questions at once. If only part fits, give me control of what goes forward. Never discard a correction. |
| Looking back | Show my actual reply, a transcript with its uncertainty, or a clearly identified example. Keep my work separate from what I copied, revealed or skipped. |
| Returning | Pause before and after sending. Refresh, change focus and come back. A [review round](../src/core/review.ts) remembers what it already offered. That list affects variety only. It carries no evidence of proficiency. |
| Leaving | [A next suggestion](../src/course/en-ko/next-use.ts) should reflect what I managed with and without help. Finishing the material can mean I am ready to try speaking for the first time. Stopping now is always fine. |

The same checks apply when writing a new lesson or adding another language. Run `npm run e2e -- walkthrough` after building. The [expression tests](../tests/expression.test.ts) follow several English ideas through Korean, a matching prompt, an answer and a saved place. Try a sentence missing from those tests too. A useful failure is a reply that the software accepted while losing the very thing the learner cared about.

## Put a person's meaning to the test

Three simulated beginners took the same starter course through its endings, returned to Review and tried again after changes. Each had a reason to speak. The hardest step was taking a phrase that was almost right and making it their own. Copying a fluent line could get someone all the way through a conversation. That alone told us very little about what they could say later.

To test a change, bring a new example and keep the other person's next line in the test. Start with the smallest detail that would matter outside the app.

| Try this | What to look for |
| --- | --- |
| Use a different name and add another thought to the greeting. | The name stays intact. A single saved introduction can appear as an example. It never sets the learner's identity. A second possible name makes the choice ambiguous again. |
| Introduce yourself and say what you enjoy in the same breath. Then try giving a time or a price instead. | [The introduction](../src/course/en-ko/introduction.ts) needs an actual name. The next question can follow the interest. Only the introduction was being practised. A price or a count with the same polite ending should never pass for a name. |
| Change “I’m a cook” to “I like to cook.” Then say why you’re learning Korean. | The job, activity and reason each belong with a different question. Try similar words the course hasn't taught. Keep unsupported details visible. |
| Put two details in one request, reverse their order and shorten the next reply. | Acknowledgements and follow-up questions reflect what was already said. The app asks before adapting a quantity or leaving part of a reply out. |
| Begin with a polite acknowledgement, then turn down an invitation. Offer to pay on the next run. | The complete response determines whether plans continue. Avoid scoring acceptance from one familiar word. |
| Pause between clauses or miss a shifted vowel. | A partial transcript gets a chance to recover. Keyboard support uses the visible reference, including in the personal editor. Neither event proves that the person misunderstood the language. |
| Return on a quiet day. Change the example, type a little, leave and resume. Try leaving again immediately after a skip. | The prompt, choice and draft still belong together. A skipped prompt stays skipped on return within that round. Selecting an example gives no speaking credit. A supported attempt stays distinct from recalling a line unaided. |

[Activities](../src/course/en-ko/activities.ts) and [course wording](../src/course/en-ko/wording.ts) help compose a thought locally. [Personal examples](../src/course/en-ko/personal.ts) look for a suitable place to use it. The question still has to accept the Korean independently. The learner can take a phrase into another conversation, practise it separately, or keep a draft and leave. Reopening the app never submits an English draft to a language model.

For a new answer pattern, also try model replies from other parts of the course. If several end the same way, check what distinguishes them. For example, the plain statement “I like coffee” and the question “Do you like coffee?” can use the same words in Korean. A follow-up about when you started an activity makes little sense for a favourite drink. Verify the question a learner actually hears after the answer and again after a reload.

During the next real visit, try recalling a saved reply after a break. Pay attention to which part needs help and whether the other person's answer makes sense. A simulated visit can establish that this path works. Only using the language can establish how much it helped.

## How to check the next change

1. Run `npm run typecheck`, `npm run content` and `npm test`. The content check ties each clue to text in the recording, checks that expected replies and fixes work, and verifies the local audio index and files. Try a plausible answer to a different question as well as a correct one.
2. Build with `npm run build`, install Playwright if needed and run `npm run e2e`. The browser tests use isolated records and simulated audio input. The local screen checks open all practice prompts, guided question variants and return exchanges at 1280 × 720. For that subset, run `npm run e2e -- "whole course screen check"`.
3. Follow the main action without knowing the product. Try the same course while declining every speaking turn. Compare the practice histories. Then answer in a different situation, lose the microphone, ask for a hint, leave halfway through and come back. A learner should never need to work out what the software wanted them to click.
4. Check transfer away from the screen. After some time away, can the learner understand a familiar question from a different person, give an answer that is true for them, or ask for help if they miss something? Which part still requires the app? Let that observation guide the next revision.

## What remains open

This is a starter course. The checks establish behavior and coverage. They cannot tell us how well a particular microphone recognizes a voice, whether every Korean variant sounds natural or how much sticks after a week. Live providers and account services have local test doubles. Timing, sound recognition and the pace of introducing new language still need experience with the actual learner. A useful sign of success is doing more outside the app and needing less help inside it.
