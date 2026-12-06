# Neural TTS component notices

The Audio Room's experimental browser-side neural TTS panel loads third-party components at runtime.

## Piper Indonesian Q8 acoustic model

- Model: `okasi/piper-indonesian-news-tts-onnx-q8`
- Model card and files: https://huggingface.co/okasi/piper-indonesian-news-tts-onnx-q8
- License declared by the model release: MIT
- Model file: `id_ID-news_tts-medium-q8.onnx`
- The model is downloaded by the browser from Hugging Face; it is not committed to this repository.

## eSpeak NG phonemization via Spellophone

- Package: `@spelling-creator/spellophone`
- Project and documentation: https://spellophone.spellingcreator.org/
- Source: https://github.com/spelling-creator/spellophone
- License: GPL-3.0-or-later
- The browser module is loaded from esm.sh and its language data is fetched from jsDelivr. eSpeak NG is used to convert Indonesian text into phoneme tokens expected by the Piper model.
- eSpeak NG upstream: https://github.com/espeak-ng/espeak-ng

Because the phonemizer is GPL-licensed, maintainers distributing a bundled or modified version must review and satisfy the applicable GPL source and notice requirements. This project does not copy the Spellophone or eSpeak NG implementation into its own source tree.

## ONNX Runtime Web

- Project: https://github.com/microsoft/onnxruntime
- Browser runtime is loaded from jsDelivr at runtime.
- Runtime version used by the Audio Room panel: 1.31.1.
- Consult the upstream package metadata for the applicable license and notices.

## Operational notes

- The acoustic model and runtime are downloaded on first use and may consume mobile data.
- Inference is intended to run locally in the browser; the narration text is not sent to a Bang Stick backend.
- The initial UI limits a single generation to 1,800 characters to reduce memory pressure on phones.
- Android browser compatibility, inference quality, memory use, and generated WAV playback still require real-device testing.
- The panel currently exports WAV only. It does not claim to export MP3.
