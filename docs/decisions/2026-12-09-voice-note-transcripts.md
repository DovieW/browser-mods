# Voice note transcripts

Browser Mods adds a per-message action and collapsible transcript to WhatsApp
Web and Google Messages. Options grants site access and desktop helper access
only when the user enables a site. Both sites start disabled. The WhatsApp
adapter also adds a menu action when it can identify the note's menu and
Download action. The per-note control remains available when the menu changes.
Audio that a player makes available through its own same-origin source is
used directly. If a site requires playback to load the note, the user can
press Play and retry. For an opaque Download action, the user can explicitly
select the downloaded audio from that note's card.

The isolated content script owns row discovery and the inline UI. The worker
authorizes messages by extension, top frame, site, regular tab, current
conversation and grants. The Rust helper and Bun companion reuse the existing
OpenAI key and send a bounded file to the speech-to-text endpoint. Audio is kept
in memory. The Chrome profile stores up to 100 transcripts by SHA-256 of the
exact audio. Clicking the same note after reloading can reuse its saved
transcript when the original audio is available. A settings action clears
stored transcripts. The inline view renders text only.

Work runs on site opt-in, scoped page changes, or an explicit per-note
gesture. Disabling or revoking site access removes the controls and cancels
their requests. Only one request can run at a time. There is no polling,
permanent tab capture, background download monitor, credential storage change,
or added dependency. Native disclosure and isolated styling cover the UI.
Automatic transcription remains a follow-up because incoming-message
identity and silent pre-play retrieval still need live verification.

On the IdeaPad with Chromium 153, 15 shortcut-only opens per package measured
first open at 193 → 207 ms and warm p95 at 187 → 177 ms compared with 0.12.17.
The performance comparison flagged neither change. In the packaged browser
fixture a 230 KB Google Messages attachment completed the round trip to a
local mock native host in 345 ms. The fixture exercised the WhatsApp menu,
multi-frame transfer, one control per note, cache reuse after reload, and
teardown on disable. The native companion also rejected oversized and
incomplete inputs without making a provider call. Signed-in sites and
provider turnaround require a separate live compatibility check.
