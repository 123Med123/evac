# Deferred audio integration notes

The offline baseline fetches 27 audio-related requests at town entry, transferring 1,146,930 encoded bytes. The supplied manifest includes rain, water rush, thunder and siren, and warm.json contains them.

On the target source, keep the click and engine cues on the initial path. Move ambient sample fetch and decode behind the first rendered frame, through an idempotent Sound method. Reuse the existing synthesized fallback. When a recorded loop decodes, start it only if the drive still wants that loop, and crossfade the fallback. Leaving the drive, losing focus, or muting while a request is pending must not start audible playback after the state changes. Keep all assets in the release and warm list. Current-source edits and listening checks are NOT TESTED.
