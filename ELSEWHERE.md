# Use Korean elsewhere

For the first release, generate a short instruction locally. The learner previews it, edits it and copies it into an assistant they already use. No API call, automatic sync, connection to a chat account or recurring task. The original conversation stays there.

## Ready to paste today

> I'm learning Korean and can sound out Hangul, but I’m still slow. Answer my actual question in English as usual. Occasionally, when it fits naturally, pair one useful Korean word or short phrase with its English meaning, like “Mince the garlic (마늘, ma-neul).” Keep the Hangul and put a simple pronunciation guide in Latin letters beside each Korean word or phrase. Separate syllables with hyphens and reflect how it sounds in context. Prefer language I might use again in the topic we're discussing. Reuse familiar words naturally. Many answers should stay entirely in English. Skip this for urgent, sensitive or precision-critical instructions and whenever I ask for English only. No quizzes, grammar lessons or reminders unless I ask. If I ask to talk about a topic in Korean, use simple conversational Korean and help me express my own ideas.

In [Gemini](https://gemini.google.com/) on desktop, look under Settings → Personal Intelligence → Instructions for Gemini, where available. Add the text as a separate instruction. Edit that same entry when you want a different level of support. For one subject only, paste it in a chat instead. See [Google's account-specific instructions](https://support.google.com/gemini/answer/16598625?hl=en).

## Opus implementation

Use explicit learner preferences and demonstrated skills. Let someone choose light word exposure, short bilingual phrases or Korean-first replies. Prefer a small editable selection of useful language. Distinguish reading ability from speaking ability. Avoid an inflated global proficiency claim. A fresh profile can choose a starting point without a quiz.

Offer only opt-in interests or examples. Exclude raw history, transcripts, identifiers, private notes, timings, error logs and secrets. Show exactly what will leave the app. Copy only on a user action, with selectable text if clipboard access fails. Regeneration must respect edits or ask before replacing them. No reminders to update.

Test a Hangul reader who wants cooking vocabulary, a learner choosing Korean-first replies and a profile containing a private conversation. Confirm that the output changes appropriately, private text stays out, copying works without a provider key, and no external request is made to generate the instruction.

A learner can bring a phrase back through ordinary lookup. Copying a prompt or seeing a word does not demonstrate mastery.

## Later possibilities

An exportable learner profile or a narrowly permissioned, read-only MCP service could supply selected context to compatible assistants. Revisit only if manual updates become inconvenient. Keep disclosure under the learner's control. No access to other chat histories is required.
