# Evac voice recordings

The pack contains the 26 Round 9 and Round 10 cue IDs for English, Hindi and Spanish. Each language has its own measured MANIFEST.json. Copy a language folder only after the target build’s cue mapping and native listening review are ready.

- English preserves the 26 cue texts from the briefs. GO was passed to the synthesizer as “Go” to avoid spelling the letters.
- Hindi and Spanish use draft translations. They were synthesized with language-specific phonemes and the corresponding Kokoro voice vectors.
- Start a listening pass with left, right, stop, noroad, intro and bag_intro. Compare GO and the keyboard instructions with the current game. The English brief says “Press” while the live Easy HUD has previously said “Hold.” Resolve that wording before release.
- The speech files passed machine checks for decoding, mono Ogg Vorbis at 22.05 kHz, size, duration and loudness. Shorter clips use a nominal 48 kbps. Long files that would exceed the size cap use a lower nominal bitrate. See ENCODING-QA.csv for individual measurements.
- The environment did not support audio input for a listening pass. Pronunciation, calmness and perceived clarity are pending native review. Telugu, Tamil, Bengali, Marathi, Gujarati, Kannada, Malayalam and Urdu remain open.

Use LISTENING.csv to log any clipped word ending, wrong stress, robotic artefact or line that feels too fast. Fix the cue in place under its existing ID and rerun the file checks.

Chrome decoded all 78 files as mono audio. The longest decoded clip was 7.06 seconds. The largest file was 39,286 bytes. The container duration and Web Audio decode duration differed by at most 0.104 seconds. The manifests report the Ogg container duration. See BROWSER-DECODE.json for the browser measurements.
