# Transcription and media upgrades

**Meeting notes** keeps a shared transcript in the sidebar and standalone tab.
Save the transcription settings before starting capture. Chunks starts with a
six-second maximum and zero overlap. Realtime streams PCM through the helper
and shows draft text. Stop, tab closure, a capture error or the optional
meeting limit terminates capture. Chrome stores the transcript for the browser
session. The helper buffers audio in memory and starts only for an explicit
capture or AI request. The previous helper protocol still accepts its legacy
requests during an update.

**Video saving** keeps direct downloads and existing single-track HLS saves.
A finished HLS stream with separate audio and video uses Mediabunny and an
MP4 file stream. The adapter allows only validated playlists and their
declared same-origin media. It checks site access before fetching each item.
Cancellation aborts the file write and disposes the input.

**Playlist duration** uses a read-only YouTube OAuth grant when connected
through the playlist card. Each request is bounded and cancelled when the card
closes. It counts positions individually, even when metadata for repeated
videos is retrieved once. The existing page-based result covers unconfigured
builds and playlists that the API does not return.

**Automatic Dark Reader** is off initially. Enabling it asks for website
access. The native rule and a bounded brightness sample run before the embedded
engine is loaded. The first automatic application on a hostname offers Exclude
this site. Exclusions and notice state stay local. Site access revocation or
turning off the feature removes registered coverage and ends affected themes.
Existing manual Dark Reader shortcut settings are still available.

## Measurement

On the IdeaPad with Chromium 153, the native-theme probe grew from 23.52 kB
to 23.85 kB. The 111 kB Dark Reader script and 534 kB Mediabunny chunk load
only when their features apply. The compiled companion took 32 ms to start
during a local framing smoke test and used 62.9 MiB peak RSS while processing
60 seconds of silent audio at accelerated input. The companion exited after
the stop acknowledgement.

Three alternating 0.10.5 and 0.11.0 runs used disposable Chromium 153
profiles on the same IdeaPad, with 15 shortcut-only popup opens per run.
The median first open moved from 69.3 ms to 64.6 ms. The median warm p95
moved from 41.5 ms to 38.9 ms. A higher first-open sample in the initial
run did not repeat under these conditions.

On ten fresh tabs per configuration with a 300-card bright fixture, renderer
task time through initial load was 25.6 ms at p50 with automatic Dark Reader
off and 53.0 ms with it on. The corresponding p95 values were 56.2 ms and
68.1 ms. A following 600 ms quiet interval had 0.24 ms and 3.12 ms p50 task
time, respectively. This workload includes the opt-in engine's initial styling
and short settling period.

Verification covered 151 automated tests, the packaged Chrome workflows,
the Rust tests, both native builds, and a real HLS fixture that produced
H.264 video and AAC audio. The full Chrome run timed out once in New Tab's
send test. The isolated New Tab rerun passed on both versions.
