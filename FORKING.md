# Adapt this project to another language

The first app teaches Korean from English. This guide is for an agent adapting a separate copy. The current project is at the planning stage. It does not yet ship a runnable engine or a second course.

## Prompt for a friend

> In my fork, adapt this desktop app for a person who speaks [source language] and wants to learn [target language and variety] to [personal goal]. Read PHILOSOPHY.md and FORKING.md first. Preserve the learning experience and replace Korean-specific assumptions with teaching designed for this language pair. Use my fork as the only write destination. Start with one complete everyday conversation, then expand the starter course. Test with fresh data, tell me what works and flag what still needs checking.

## Before making changes

Confirm the repository, write remote and intended language pair. Check reuse permissions for code, text, voices, dictionaries, fonts and media. [GitHub's licensing guide](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository) explains the distinction between a public fork and permission to redistribute adaptations. Do not assume all assets share a license.

Work with a clean profile. Leave credentials, recordings and private data behind. Update agent instructions and project branding for the fork. Keep the original Korean project's history separate from the new learner's goals.

## What to preserve

Reuse interruption-safe drafts, skill-specific evidence, personalized review, conversational practice, privacy controls, optional explanations, media suggestions and the editable assistant instruction. Keep learning independent of any particular AI vendor.

## What to rethink

- Pick regional speech and writing conventions. Choose fonts, text direction, line breaks, keyboard composition, segmentation, accent handling and speech locales accordingly.
- Design a fresh sequence around communicative goals, frequent expressions and difficulties specific to the language pair. Replace script lessons, grammar contrasts, social register, answer variants and cultural assumptions. Translating Korean exercises word for word will carry the wrong difficulties into the new course.
- Check dictionaries, audio, prompts, fallback content and examples in the interface. Validate language-specific scoring against natural alternatives and near misses. Preserve meaningful distinctions in spelling and sound.
- Give the course a unique identifier and version. Scope saved evidence and imports to the pair and course so knowledge cannot silently transfer between unrelated objectives.

Try one unfamiliar conversation, a valid alternative, a real misunderstanding, an interrupted answer and an offline restart. Confirm that lookup, audio, typing, exported assistant instructions and saved work all use the intended language. Document what you tested and any remaining Korean assumptions.

## For the original implementer

Keep course data and language-specific behavior easy to locate. Document their actual paths here once implemented. A small interface for text handling, input, voice selection and answer evaluation is enough. Avoid building a multi-language product or a second course now.
