# 6 · Feasibility and cost

Checked 30 December 2026. Prices are USD list prices, before tax, read from official pages unless marked.

**Short answer.** Technology and running cost are not obstacles. Expect about **$1 a month or less for light use** and **$4–15 for sustained use**. Checked Korean content is the expensive part.

## Monthly running cost

| | Light | Sustained |
|---|--:|--:|
| Use | 10 min × 8 days | 40 min × 22 days |
| Model calls (1.5 per minute) | 120 | 1,320 |
| Learner speech transcribed (25% of time) | 20 min | 220 min |
| New speech generated (60 characters/min) | 4,800 | 52,800 |
| **Small model** (Claude Haiku 5.5) | $0.05 | $0.52 |
| *or* **mid-size model** (Claude Sonnet 5.6) | $0.95 | $10.43 |
| Speech-to-text (Google, first 60 min free) | $0.00 | $3.84 |
| Text-to-speech (Google Chirp 3 HD, first 1M characters free) | $0.00 | $0.00 |
| **Total, small model** | **$0.05** | **$4.36** |
| **Total, mid-size model** | **$0.95** | **$14.27** |

**Assumptions** · Each call sends 2,700 tokens and returns 250. No prompt caching, so this is on the high side. No free credits. Speech recognition at the *no data logging* rate. Hosting, a domain and storage are excluded. Usage figures are guesses until a pilot measures them.

**Without free tiers** · Sustained speech-to-text would be $5.28 and Chirp 3 HD speech $1.58.

**Live voice conversation** costs more. At $0.05 a minute, using it for half the time adds about $2 light or $22 sustained. Turn-by-turn speaking gives most of the benefit for a pilot and leaves time to think.

**Prices used** · [Claude](https://platform.claude.com/docs/en/about-claude/pricing): Haiku 5.5 $0.10 in / $0.50 out per million tokens, Sonnet 5.6 $2 / $10. [Google speech-to-text](https://cloud.google.com/speech-to-text/pricing): $0.024/min without logging, $0.016 with. [Google text-to-speech](https://cloud.google.com/text-to-speech/pricing): Chirp 3 HD $30, Neural2 $16 per million characters. [OpenAI](https://developers.openai.com/api/docs/pricing): gpt-live-1.2 $0.05/min active audio, gpt-live-transcribe $0.017/min.

These are examples to size the budget. I did not test which model is better at Korean. No model credentials were available, and the owner asked not to dwell on this. Keep the model behind one small interface and swap freely.

## Speech

| Need | Finding | Decision |
|---|---|---|
| Playback | Google and [Azure](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support) offer several Korean voices | Generate ahead, have a person check, store as files. Costs almost nothing and works offline |
| Understanding the learner | Recognisers produce the *likely* word, which can hide a pronunciation error | Use it to follow meaning only |
| Browser recognition | [Limited availability, and may send audio to a server](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) | Don't depend on it |
| Pronunciation feedback | Researchers report [no public dataset of learner Korean labelled with actual pronunciation](https://doi.org/10.3390/app16052426) | **No pronunciation scores.** Offer listen, record, compare |

## Correcting Korean

| Tool | What I ran | Result |
|---|---|---|
| [Kiwi](https://github.com/bab2min/kiwipiepy) (Apache-2.0) | 28 sentences, Python 3 on Linux | Installed after building its model package from source. Loaded in 1.2 s. Sensible analysis. **Accepted wrong sentences without complaint**: 카페에 친구를 만났어요, 드시고 갈게요, 비가 올게요 |
| [kiwi-nlp](https://www.npmjs.com/package/kiwi-nlp) | Metadata only | Browser build, Apache-2.0, about 5.9 MB. Not run |
| g2pk (spelling to sound) | Tried to install | **Failed**: needs a native component that wouldn't build. Avoid |
| Particle shape, 을/를, 은/는, (으)로 | Ten-line script, 6 words | All correct, including 서울**로** |

So software can reliably check the *shape* of a particle. It cannot tell whether the *right* particle was chosen.

**Models over-correct.** A [2026 study](https://www.castledown.com/journals/lea/article/download/lea.2026.103750/1186) found GPT-4o rewrote learners' text too freely, even when told to make minimal edits. Note this was *Korean speakers writing English*, so it is indirect. For Korean, [KoLLA v2.0](https://link.springer.com/article/10.1007/s10579-025-09882-9) was built with two human corrections per sentence because several can be right. A 2026 preprint found [fine honorific control "unstable"](https://arxiv.org/pdf/2605.21086) in current models.

**Therefore** · Authored units list acceptable answers. The model's verdicts are limited to *fine*, *understandable*, *different register*, *wrong* and *not sure*. Run [the check cases](korean-check-cases.md) whenever the model or prompt changes.

## Content and rights

| Source | Position | Use |
|---|---|---|
| NIKL learners' dictionary | Reported as [CC BY-SA 2.0 KR](https://github.com/spellcheck-ko/korean-dict-nikl) by a third-party mirror. Its notes exclude linked audio, images and video. **The official policy page could not be reached** | Promising. Confirm first. Share-alike terms affect redistribution |
| [Tatoeba](https://tatoeba.org/en/terms_of_use) sentences | Creative Commons. The site doesn't guarantee accuracy | Only after human review |
| YouTube | [Terms](https://www.youtube.com/static?template=terms) bar downloading and automated access without permission | Link out. No caption scraping |
| Netflix | [Terms](https://help.netflix.com/legal/termsofuse) bar extraction, and use with machine learning | Suggest by title only |
| Courses such as How to Study Korean | Copyright of their authors | Link to them. Never copy |

Consequence for TV: the app cannot honestly claim to know an episode's words. It should say "probably suits you, not checked". Learners who want interactive subtitles can use Migaku or Language Reactor.

This is a reading of published terms, not legal advice.

## Privacy and ownership

- History lives in one readable file on the learner's computer: viewable, correctable, exportable, deletable.
- Audio is discarded after transcription. Conversations are not kept by default.
- Send only the current exchange and a few evidence lines. No name, no full history.
- Keys stay on a small server-side function, never in the page.
- Before use, check each provider's retention terms. **Not reviewed here.**

## If AI is unavailable

Lookup in authored material, all recorded audio, scripted practice and saved work must still function. This also keeps the pilot cheap and makes the course outlive any provider.
