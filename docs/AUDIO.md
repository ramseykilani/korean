# Voices

Every authored course line has a recorded voice. All recordings are **synthetic**. The app discloses this in Progress and settings.

| Who | Voice |
|---|---|
| Jiwoo, Seoyeon, Doyun, Minho, staff | One each, so listening practice has variety |
| Your own lines | A higher and a lower one. Choose under Progress and settings |
| Letters and single words | One clear voice, a little slower |

Made with [Supertonic 3](https://huggingface.co/Supertone/supertonic-3), which runs on an ordinary computer. The code is MIT and the model is OpenRAIL-M. Its licence claims no rights over the output but does restrict some uses and asks that machine-made output be disclosed. Read it before reusing the clips.

## Personal replies

The [recording list](../scripts/audio-list.ts) includes both learner voices for the built-in names, common orders and ways to talk about people and interests. It uses the course dictionary and example templates. It never reads a learner profile. A joined story can have one recording for the whole sentence and shorter recordings for the parts a learner can explore.

[Playback](../src/ui/audio.ts) looks for a whole recording first. If every sentence has a recording in the same voice, it can play them in order. A new combination without complete coverage needs a configured voice service or a Korean voice on the device. The content check covers the authored course. It cannot guarantee audio for every possible personal sentence.

## Make them again

After changing any Korean in the course:

```bash
pip install supertonic faster-whisper numpy
```

```bash
node scripts/audio-list.ts audio-list.json
```

```bash
python scripts/synthesize.py audio-list.json public/audio/en-ko
```

Only new lines are recorded, and clips no longer used are removed. Then have a speech recogniser listen back:

```bash
python scripts/check-audio.py audio-list.json public/audio/en-ko report.json
```

To redo particular clips, put their file names in a JSON list and pass `--redo list.json --seed 11` to the synthesizer.

## How far to trust the check

A recogniser can flag words to listen to again. It sometimes writes a name in English, joins sounds across syllables or guesses at a single letter. Compare the recording with the expected line before replacing it. Naturalness and intonation still need a listener.
