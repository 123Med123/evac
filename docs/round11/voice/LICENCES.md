# Voice credits

English Evac cue text comes from the team’s Round 9 and Round 10 briefs. Hindi and Spanish wording is an unreviewed translation draft prepared for Team Evac.

**Suggested game credit:** “Speech generated with Kokoro-82M v1.0 by hexgrad, using the ONNX Community conversion. Apache License 2.0 model. English af_heart, Hindi hf_alpha, Spanish ef_dora.”

- [Kokoro-82M model card and upstream credits](https://huggingface.co/hexgrad/Kokoro-82M) · [Apache 2.0 license](https://github.com/hexgrad/kokoro/blob/main/LICENSE)
- [ONNX Community conversion at the model revision used](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/tree/1939ad2a8e416c0acfeecc08a694d14ef25f2231) · [Official voice list](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md)
- Kokoro’s upstream training-data credits include the Koniwa TNC data under CC BY 3.0 and the SIWIS corpus under CC BY 4.0. Follow the upstream sources for their full notices. [Kokoro training-data attribution](https://huggingface.co/hexgrad/Kokoro-82M#creative-commons-attribution)
- English synthesis used kokoro-js 1.2.1 with Transformers.js. Hindi and Spanish inference used the same ONNX model, voice vectors and native eSpeak NG 1.52 phonemes through espeakng-loader 0.2.4. Encoding used FFmpeg and libvorbis. [kokoro-js](https://www.npmjs.com/package/kokoro-js) · [eSpeak NG](https://github.com/espeak-ng/espeak-ng) · [espeakng-loader](https://pypi.org/project/espeakng-loader/0.2.4/) · [FFmpeg](https://ffmpeg.org/) · [Vorbis](https://xiph.org/vorbis/)

The handoff contains rendered speech, text and measurements. It contains no model weights, voice vectors, samples from the training corpora, or synthesis binaries.
