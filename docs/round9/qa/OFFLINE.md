# Offline QA

On the live site in Chrome, I loaded Home, enabled Chromium's offline network emulation, and reloaded. Reload failed with `net::ERR_INTERNET_DISCONNECTED`. This represents a live-URL reload with a disconnected Chrome profile. See [the screenshot](evidence/offline-reload.png) and [browser log](live-log.json).

The judging requirement is the downloadable local build. The owner’s `evac-offline.zip` is still needed to start from `README-OFFLINE.txt`, time the launch on a clean machine, and check a full Easy mode run, fonts, thumbnails, audio, and voice.

In a separate check with Home already open, Chrome could reach Practice valley’s untimed Easy mode go-bag after going offline. A full drive was unverified. See [the warm-tab screenshot](evidence/warm-bag.png).
