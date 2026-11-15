# Easy mode voice shortlist

Review model-specific terms and sample the actual Evac lines before selecting a voice. The ratings below remain blank because no listening review was completed for these candidates. The reported Apache-2.0 licence is for the Kokoro model weights. Check the selected voice's attribution and any redistribution obligations before bundling generated audio.

| Language | Candidate for audition | Licence evidence and status | Quality / calmness |
|---|---|---|---|
| English | Kokoro `af_heart` | Apache-2.0 model card. Upstream documents this voice. Shortlisted. | Unrated |
| Hindi | Kokoro `hf_alpha` and `hm_omega` | Listed in Kokoro’s voice inventory. The compared Piper Pratham model card lists CC BY-NC-SA 4.0 for its dataset, so it was excluded from this pack. | Unrated |
| Telugu | eSpeak NG `te` for offline prototype only | Supported-language list. No natural voice cleared and auditioned. | Unrated |
| Tamil | eSpeak NG `ta` for offline prototype only | Supported-language list. No natural voice cleared and auditioned. | Unrated |
| Bengali | eSpeak NG `bn` for offline prototype only | Supported-language list. No natural voice cleared and auditioned. | Unrated |
| Marathi | eSpeak NG `mr` for offline prototype only | Supported-language list. No natural voice cleared and auditioned. | Unrated |
| Gujarati | eSpeak NG `gu` for offline prototype only | Supported-language list. No natural voice cleared and auditioned. | Unrated |
| Kannada | eSpeak NG `kn` for offline prototype only | Supported-language list. No natural voice cleared and auditioned. | Unrated |
| Malayalam | eSpeak NG `ml` for offline prototype only | Supported-language list. No natural voice cleared and auditioned. | Unrated |
| Urdu | eSpeak NG `ur` for offline prototype only | Supported-language list. No natural voice cleared and auditioned. | Unrated |
| Spanish | Kokoro `ef_dora` or `em_alex` | Listed in Kokoro’s voice inventory. Shortlisted. | Unrated |

Meta’s MMS-TTS collection lists CC BY-NC 4.0. It was excluded from this shortlist for a public release that may be reused. The eSpeak NG entries are availability leads and do not certify that a specific binary, bundled voices or output may be redistributed under the team’s chosen terms. No models or synthesized audio are included.

## Audition order

Start with `intro`, `noroad`, `water`, `bag_intro`, and a left/right pair. Check that the listener understands the next action on the first hearing. Reject clipped word endings, misplaced stress, indistinct directional contrasts and rushed speech. Have a fluent reviewer listen in each language. Use the exact current interface labels in the shipped build when resolving a mismatch.

Official sources

- [Kokoro model card and credits](https://huggingface.co/hexgrad/Kokoro-82M) · [Kokoro voice inventory](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md)
- [Piper Pratham model card](https://huggingface.co/rhasspy/piper-voices/blob/main/hi/hi_IN/pratham/medium/MODEL_CARD)
- [eSpeak NG supported languages](https://github.com/espeak-ng/espeak-ng/blob/master/docs/languages.md) · [eSpeak NG COPYING](https://github.com/espeak-ng/espeak-ng/blob/master/COPYING)
- [Meta MMS-TTS model card](https://huggingface.co/facebook/mms-tts)
