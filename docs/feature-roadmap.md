# Selected Browser Mods workflows

Status: scope and architecture plan, 2026-11-16. These are modules of **one extension**, with a common popup, options, shortcut registry and settings system. No new feature below is implemented by this document. The existing [migration backlog](migration.md) remains; these additions do not silently replace it.

The reference projects describe useful behavior. Implement our own selected workflows; do not import their source, assets, branding or entire feature sets. Use maintained libraries for difficult archive/media/PDF primitives when justified, with the existing dependency review.

## Confirmed product choices

- **Redact** is the selected renderer for the redesigned extension-page UI. Keep the measured performance and compatibility gates in the [UI decision](decisions/2026-11-16-ui-runtime.md). The first Redact workspace shell is implemented; native maintenance screens remain linked from options. See [UI interaction](ui-interaction.md).
- **Full-page screenshots:** one keyboard shortcut starts capture and automatically copies the complete image to the clipboard, without a manual preview/save step. PDF export is required for larger pages. "Instant" means minimal interaction and fast completion, not a promise of zero capture time on arbitrarily long pages.
- **Extension management:** search, individual toggles, saved profiles and bulk toggling are required.
- **Extension package export:** save `extension-name-v1.2.3.zip`, using the actual package version and placing the extension files directly at ZIP root, with `manifest.json` at the root. A source browser/editor is not needed.
- **Video saving:** deliver one usable video file with the expected picture and sound. MP4 is preferred where suitable, but another playable container is acceptable. A playlist, URL list, separate audio/video tracks or a directory of fragments is not the requested result.
- **Mono audio:** per-tab toggle, reversible to normal audio.
- **YouTube autoplay:** keep normal playback when a video opens in the foreground or its background tab is selected within three seconds. After that, require Play.
- **Selection highlighting and refresh:** keep their basic workflows simple. Proposed matching options and refresh restart/interval behavior below are implementation defaults to verify against use, not extra requested feature sets.

## Existing extensions to integrate

Plan the popup, options page, and any UI that appears inside web pages before implementing these integrations. Review the existing UI and how the command palette should expose and run actions across modules. Use that plan to decide where each workflow belongs and how to sequence the integrations.

Complete the existing [migration backlog](migration.md), including [Instant Omnivore Add](https://github.com/DovieW/instant-omnivore-add), along with the remaining shortcut and media-control work. Simple Shortcuts is the original Browser Mods project.

[Quick Bookmark](https://github.com/DovieW/quick-bookmark) is available in the command palette for saving and opening Chrome bookmarks. Its YouTube playlist destination is available on video pages in builds configured for the retained Browser Mods identity. See the [migration backlog](migration.md) for the live OAuth check.

[Tab Discarder](https://github.com/DovieW/dovies-tab-discarder) is available under **Features → Tab Discarder** with manual selection, combined filters and optional active-tab unloading.

The selected-text web search and URL-opening workflow from [Middle Click to Search](https://github.com/DovieW/middle-click-search) is available under **Features → Middle-click search**. Site rules can set the search engine, choose whether to switch to the result, or leave middle-click handling to the site. Rules use the shared domain, path and exact URL scopes. The [migration backlog](migration.md) tracks the remaining optional workflows.

[Instant Bookmark](https://github.com/DovieW/instant-bookmark) and [Simple Tab Deduplicate](https://github.com/DovieW/simple-tab-deduplicate) shipped their first workflows in 0.9.0. Pick an Instant Bookmark destination under **Quick Bookmark**. Review duplicates under **Tab Discarder → Tab action**.

The integration backlog includes these workflows.

- [Dovie's Site Blocker](https://github.com/DovieW/dovies-site-blocker) for site blocking, saved reasons, and recognition of links to those sites.
- [Copy Root Domain](https://github.com/DovieW/copy-domain) for copying a link's root domain from its context menu.
- **Window Hopper** for its window-switching workflow. Review the source workflow alongside Browser Mods' existing window commands during planning.

Enable **B&H search** in Options to search B&H for selected text from Chrome’s right-click menu. This is the selected workflow from [Right Click B&H Search](https://github.com/DovieW/bh-search).

[BarPilot](https://github.com/DovieW/barpilot), which switches bookmarks-bar profiles by site, is a long-term idea outside the near-term integration sequence. B&H Site Tools is out of scope. Browser Mods already handles Go Home Shortcut through its **Site home** command.

## First useful scope per reference

| Reference                                                                                                                  | Module and deliverable                                                                                                                                     | Leave out initially                                                                                                                |
| -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| [Full Page Screen Capture](https://github.com/mrcoles/full-page-screen-capture-chrome-extension)                           | `capture`: full image → clipboard shortcut; large-page PDF export; cancel/progress only while a job is active                                              | Annotation editor, cloud sharing, recording, elaborate screenshot management                                                       |
| [Extensity](https://github.com/sergiokas/Extensity)                                                                        | `extensions`: search, toggles, named profiles, bulk apply and restore previous device state; protect Browser Mods itself and explicit always-on entries    | Legacy Chrome Apps launcher, unrelated app/store administration                                                                    |
| [CRX Viewer](https://github.com/Rob--W/crxviewer)                                                                          | `extension-packages`: resolve a Chrome Web Store package or accept a local CRX/ZIP; produce the versioned ZIP with files at root                           | Source viewer, syntax highlighting, beautifier, regex search, nested archive browsing, cross-browser stores                        |
| [FetchV](https://chromewebstore.google.com/detail/fetchv-video-downloader-f/nfmmmhanepmpifddlkkmihkalkoekpfd)              | `media-downloads`: direct files plus supported non-DRM HLS/DASH inputs → one final playable file, including matching audio where the source has it         | Universal site support, automatic transcoding, subtitles/audio-only tools, silent live recording or always-on network surveillance |
| [toMono](https://github.com/mihaimpop/toMono)                                                                              | Extend `media`: current-tab mono/stereo toggle, visible state and reliable audio restoration                                                               | Per-video mixing UI, equalizer, global always-on audio processing                                                                  |
| [Unicode Domain Warning](https://chromewebstore.google.com/detail/unicode-domain-warning/khijgpndoffkmanglickjbnkbjimcdhn) | `domain-warning`: show Unicode and ASCII/Punycode hostname, highlight affected labels, exact-host allowlist, dismiss/back actions                          | A general phishing verdict, remote reputation service, large confusable-character rules engine                                     |
| [Selection Highlighter](https://github.com/neaucode/selection-highlighter)                                                 | `selection-highlight`: mark matching occurrences of selected text, preserve selection, simple case/whole-word and site-disable controls                    | Persistent annotation database, synchronization of selected/page text, code-editor features                                        |
| [just-refresh](https://github.com/Claxtastic/just-refresh)                                                                 | Extend `tabs` with refresh scheduling: interval per selected tab, start/stop, next-run status, stop on close/disable, defined behavior on navigation/sleep | Content-change monitoring, arbitrary user scripts, random schedules and speculative conditions                                     |

Full Page Screen Capture's public README says its Store release uses a private branch. FetchV was reviewed through its Store description. Unicode Domain Warning's initial scope is now implemented. See the [feature decision](decisions/2026-11-29-unicode-domain-warning.md) for behavior, permissions and source references.

## Feature design and acceptance

The [0.9.0 browsing workflows](decisions/2026-12-01-roadmap-browsing-workflows.md) cover background link opening, URL redirects and query stripping, reload and activation, scheduled refresh, open tab groups, tab deduplication, Instant Bookmark, selection highlighting, and the ChatGPT responding indicator. The decision records the shipped scope and the remaining browser constraints.

### Export ChatGPT conversations

**First priority for this batch, implemented in 0.11.2.** Copy an entire ChatGPT conversation as Markdown or download it as a `.md` file from the command palette. The export covers the current branch, including earlier messages that load as you scroll. Processing stays local and preserves message order, formatting, and links. [Implementation and checks](decisions/2026-12-06-chatgpt-markdown-export.md)

### YouTube Data API sign-in

Deferred from 0.11.0. Enable YouTube Data API v3 in Google Cloud, configure a Chrome Extension OAuth client for the signed Browser Mods ID, and supply its public client ID when building the release. Verify read-only playlist duration and the separate write consent for saving videos from Quick Bookmark on live YouTube. Playlist duration can read the YouTube page in the meantime.

### Custom New Tab page

**Planned — multiple New Tab page types.** Add a remembered choice of New Tab experience. Include the current ChatGPT page with company logos and a new **Rebbe Dot** page that opens instantly and presents a beautiful, subtle conversation with Rebbe Dot. Make the initial page immediately available while conversation content loads. Design the conversation experience, visual treatment, and continuity between new tabs before implementation.

Use the [quote collection](new-tab-quotes.md) when designing the Browser Mods New Tab page. Dovie's Theme uses “Accelerate.” in the vertical tab sidebar.

### AI meeting helper

**Meeting notes** shares the current session between a Chrome sidebar and a dedicated extension tab. Start playback transcription from a browser tab's right-click menu, or start desktop output capture on Kubuntu for a native meeting app. Choose Realtime for live drafts or Chunks for configurable batch length, overlap and Send chunk now. Each mode supports a custom model and a meeting time limit. Copy the visible transcript during capture, or generate and copy a summary, decisions and action items after stopping.

The OpenAI key belongs to the desktop helper. The initial sources are playback audio from a Chrome tab and Kubuntu's current default output device. Additional sources such as microphone input and Windows desktop audio are future scope. The [desktop helper guide](../native/shortcut-helper/README.md#openai-features) describes key setup.

### Voice note transcripts in WhatsApp Web and Google Messages

Enable each site under **Voice note transcripts**. Use the action next to a note or, where available, the WhatsApp message menu. Transcripts appear under the message. Automatic transcription of incoming notes depends on proving reliable message identity and exact audio access before playback. See the [voice note transcripts decision](decisions/2026-12-09-voice-note-transcripts.md).

### Automatic URL redirects

**Implemented in 0.9.0** under **URL rules**. Match an exact address, a URL prefix, or a domain with optional subdomains. Preview and toggle each rule. More specific scopes take precedence, and rules that can loop are rejected.

**0.12.9** adds **On same-site links only** on Chrome 135+. Broader trigger filters require a reliable signal before navigation. [Decision and browser checks](decisions/2026-12-08-roadmap-rules-and-media.md)

### Automatic URL stripping

**Implemented in 0.9.0** under **URL rules**. Remove named query parameters or the entire query from matching navigations. Rules support scope, domain exceptions and a local preview. Named rules can keep specific parameters.

**0.12.9** adds parameter-name prefixes. Fragment and path stripping are follow-ups.

### Rewrite tab titles by URL

**Implemented in 0.12.9** as **Add tab title rule** in **URL rules**. Set a custom title for tabs that match an exact URL, path prefix, or domain. Reuse rule exceptions, precedence, and preview so you can see the resulting title before enabling the rule. For example, label a work portal tab “Work RDP.”

Verify that the title stays applied when a matching site updates it, restores the page's title when the tab stops matching or the rule is disabled, and works alongside the ChatGPT responding indicator.

### Pin tabs by address

Use **Pin rules** to pin matching tabs on navigation, on activation or in a
one-time run across open tabs. Rules use the shared address scopes and
exclusions. [Pin rules decision](decisions/2026-12-02-pin-rules.md)

### Keep newly opened tabs in the background

**Implemented for ordinary links in 0.9.0** under [Link opening rules](ui-interaction.md). Enable it globally or for selected source sites. Explicit Chrome gestures and matching link-opening rules take precedence.

The browser test showed tabs opened by scripts can already be active when the extension receives the navigation target. [Probe and remaining Chrome API limitation](decisions/2026-12-08-roadmap-rules-and-media.md#browser-checks-and-boundaries)

### Block injected scripts and content on selected pages

Add a tool to inspect unwanted JavaScript and injected page elements on a selected page, then save a blocking rule scoped to that URL or path. Show what each rule matched and let the user disable it if the page breaks.

Verify which sources Chrome allows Browser Mods to intercept before execution, including loaded scripts, inline code, and injections from other extensions. Report pre-execution blocking separately from removing page elements after they appear.

### Turn off images on selected pages

Add **Block images** and **Allow images** rules for an exact page URL, a path prefix, or a domain with optional subdomains. Match the page address so the rule also covers images served from another domain. For example, block images under `example.com/news/` and allow them on one selected article. Show which rule applies and whether a reload is needed to restore images after a change.

Chrome's native image setting uses site-wide patterns. Verify request blocking for exact URLs and path prefixes separately, with an allowed and a blocked page from the same site open together. Test cross-origin images, lazy loading, CSS backgrounds, inline images, and same-tab navigation. Label the available effects **Block image requests** and **Hide images**, and verify each effect at the saved scope. [Chrome image settings](https://developer.chrome.com/docs/extensions/reference/api/contentSettings#images) · [Chrome network rule conditions](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest#type-RuleCondition)

### Shared rule behavior

Standardize matching and editing for rules across Browser Mods. Start with image rules and reuse the shared parts for script and element rules, Site Blocker, and later rule-based features. Use existing URL Rules and Link opening rules as the starting point for the match types and editor.

- **Scope.** Offer exact URL, path prefix, domain with optional subdomains, and all sites where the action supports it. Define how scheme, port, query, and fragment affect matches. Label the address being tested, such as **Page URL**, **Link source**, **Link destination**, or **Resource URL**.
- **Exceptions and precedence.** Check each rule's exceptions before applying it. For actions that select one rule, prefer exact URLs, then the longest matching path prefix, then the most specific domain, then all sites. Use the displayed order to break ties. For actions that run in sequence, show each applied rule in that order.
- **Controls.** Reuse rule names, on/off switches, and a preview that answers which rules apply to a sample URL and why. Show the action, missing site access, and any reload needed. Offer the scope and action options each feature can enforce.

Share the scope validator, matching logic, preview, and editor controls. Keep redirecting, opening tabs, filtering requests, and changing page content in their feature adapters. Adopt the shared controls in existing features incrementally, with migration tests for saved rule IDs, enabled state, matches, and precedence.

### Shortcut stealer blocker

**0.12.9** adds **Protect a shortcut** in Page rules. The packaged fixture reproduces an early window keydown listener. The live Google Messages conflict still needs site-specific verification. Save the protected key combinations using the shared site and page scopes, and let the user disable the rule when they want the site's shortcuts back.

Verify which browser and extension shortcuts can be restored after a page intercepts them. Check that protecting one combination preserves normal typing, text editing, and unrelated shortcuts.

### Discover and enable websites’ native dark mode

The first local workflow is in **Options → Dark mode**. Enable the right-click action, then choose it on a bright page with a recognizable native theme control. Browser Mods verifies the visual result and saves the exact site origin. Enable the learned rule to use that control on future visits where the site still opens light. The rule runs once at document idle on granted sites.

For an unfamiliar bright site, optionally enable **Find dark mode with AI** in the same settings. This explicit action tries a recognizable theme switch first and can use OpenAI to choose among the page's visible appearance controls. It supports up to three choices on the selected document. A rule is saved after the page turns dark. Enabled rules replay on their exact origin with a local check and no model call.

### Use Dark Reader as a fallback for very bright pages

**Dark mode** offers opt-in automatic Dark Reader for pages that stay very bright after native rules run. The first automatic application on each site offers **Exclude this site**. Options manages those exclusions. The manual context-menu action remains available for the separate Dark Reader extension and uses its **Toggle current site** shortcut through the desktop helper. [Dark Reader site toggling](https://darkreader.org/tips/configure-toggle-automation/)

### Paint a selected page element dark

**0.12.9** adds **Pick an element to darken** in Page rules. Click a bright panel to preview its colors and confirm the selection before saving the rule. Use the shared rule scopes so the style can return on refresh and future visits to the chosen page, path, or site. Let the user edit, disable, or remove the rule in **Page rules**.

### Detect WebMCP tools on a page

When a page exposes WebMCP tools, show a small on-page popup. **Dismiss** hides it for the current visit. **Never show again** remembers the choice for that site. **Show more details** opens a Chrome sidebar listing the tools available to that page, with their names, descriptions, and inputs where available.

Verify tool discovery on supported Chrome versions, including tools registered after page load. Trigger the popup when tools are available and use the sidebar for inspection. [Chrome WebMCP documentation](https://developer.chrome.com/docs/ai/webmcp/imperative-api)

### Chrome performance diagnostics and alerts

Show an on-page alert in the active tab when Browser Mods detects a Chrome performance problem. Report the symptom, name the responsible tab, extension, or Chrome process when the evidence supports it, and offer a relevant action such as **Unload tab**. Offer **View details** when the cause is unknown or the issue needs further diagnosis.

Use the Performance page to inspect CPU, memory, background activity, and page responsiveness. Explore opt-in alerts for sustained resource use or unusually frequent activity, with configurable thresholds and cooldowns. Include the measured signal and time window. Measure the monitoring overhead before enabling ongoing collection.

**0.12.9** adds a comparison of two repeatable browsing runs with an extension enabled and disabled. It uses Chrome-wide resource measurements and the tab profiler. A timeline that attributes activity to individual extensions remains a separate diagnostic question.

### Full image clipboard and large-page PDF

Implemented in 0.8.17. See the [full-page screenshot decision](decisions/2026-11-30-full-page-screenshots.md) for the shipped workflow, permissions, and measurements.

Keep the existing visible-page screenshot command's ID. Its default-on page URL label is configurable under Options → Mods → Clipboard. Reuse the same setting and label for full-page clipboard captures. Add a distinct full-page copy action in the typed catalog, reusing active-tab/navigation safeguards and clipboard infrastructure. The new workflow must capture the full intended page, then copy the complete bitmap automatically. PDF is a real first-version output for larger pages, not an indefinite follow-up. Keep PDF and composition code out of ordinary popup startup.

Prototype capture paths before selecting one: scrolling/stitching through `captureVisibleTab`, versus an explicitly activated debugger/CDP capture if its performance gain warrants the privilege and interaction cost. The documented visible-tab API allows only two captures per second, so do not promise an arbitrarily long scroll-and-stitch capture is instantaneous. CDP exposes screenshot/PDF operations, but their behavior through the extension debugger API must be verified on supported Chrome versions before adoption; it is not a guaranteed shortcut to every page/output.

Bound total pixels, temporary blobs and composition memory; use tiled/paginated PDF output instead of allocating an unlimited canvas. Preserve the image's useful resolution. Test normal and extremely long pages, zoom/device scale, fixed/sticky elements, nested scrolling, lazy content, navigation/tab switching, cancellation and clipboard failure. Restore any changed page state on completion/error. Confirm that a paste receives the whole bitmap and that PDF pages are complete and legible. Do not silently replace a failed full capture with a viewport image.

Sources: [tabs/capture limits](https://developer.chrome.com/docs/extensions/reference/api/tabs), [debugger](https://developer.chrome.com/docs/extensions/reference/api/debugger), [CDP Page](https://chromedevtools.github.io/devtools-protocol/tot/Page/).

### Page image gallery and bulk clipboard copy

Open **Page images** from the command palette or add it to the toolbar popup. Browse a compact grid of unique images in page order, including responsive images, images below the fold, and CSS backgrounds. Preview an image, copy it on its own, or use Shift-click to select a range. **Copy selected** and **Copy all** preserve the order in the gallery. **Copy as contact sheet** produces one bitmap for applications that accept only one image. See the [page image gallery decision](decisions/2026-12-09-page-image-gallery.md) for clipboard compatibility and scan limits.

### Capture both panes of Chrome Split View

The Copy highlighted tab URLs shortcut includes both panes of the active split in tab-strip order. It uses the existing tab metadata and leaves explicit multi-tab selections available.

The screenshot shortcut captures both panes into one PNG with a divider when you grant **Allow split screenshots** in **Options → Mods**. Chrome requires optional all-sites access to capture the other pane after switching focus. The shortcut restores the original pane before copying and stops if the split or active window changes. The shortcut with a URL labels each pane using the configured appearance. The separate shortcut without a URL uses the same split composition. Chrome can still restrict capture on certain pages. [Chrome Split View API](https://developer.chrome.com/blog/split-view-api-extensions) · [Chrome screenshot API](https://developer.chrome.com/docs/extensions/reference/api/tabs#method-captureVisibleTab)

Split capture registers temporary focus listeners only during the shortcut and checks the two captured tab IDs directly. The Chrome 155 fixture verified both pixels and URL stamps, focus restoration, and unchanged recent-tab history. A warm split capture on the local 800 × 600 fixture took 91 ms in one measured run, including stitching and clipboard submission.

### Attach a screenshot to the last ChatGPT chat

**Implemented for ChatGPT in Chrome.** **Attach screenshot to ChatGPT** is a separate, assignable shortcut using the same PNG and configurable URL label as **Copy screenshot with URL**. Enable it under **Features → Screenshots**. It captures the source, attaches one image to the draft in the most recently interacted-with ChatGPT conversation, and brings that tab forward after confirmation. Existing draft text and attachments stay in place. The user sends the message.

A destination qualifies only after actual user interaction in that conversation within the configured **Recent ChatGPT activity window**, which defaults to **1 minute**. An open or automatically refreshed ChatGPT tab alone does not qualify. Track tab, conversation identity, and interaction time locally for the current browser session. Recheck the tab, conversation, browser profile context, and attachment availability before handing over the image. Scope any requested site access to ChatGPT.

**Also copy to clipboard** defaults to on. Copy the captured PNG to the system clipboard as well as attaching it to the draft. Turning the setting off leaves the clipboard untouched on confirmed attachment. If no eligible conversation exists or the attachment fails or cannot be confirmed, always ensure the PNG is copied to the clipboard regardless of the setting. Reuse a successful copy from the same invocation or attempt the clipboard write as a fallback. Surface the attachment failure in a toolbar warning badge with the reason in the popup. Report any clipboard write failure separately. Avoid retrying an uncertain attachment in a different conversation. Make it clear during shortcut setup that attaching an image can transfer it to ChatGPT before the user submits the draft.

The optional site script listens for real input on ChatGPT and coalesces updates. Its session record is bounded and contains only tab, document and conversation identifiers, activity time and browsing mode. The worker rechecks the source's browsing mode and the destination, and addresses the exact document. The script dispatches a file paste to the one recognized composer and observes its attachment area only during the bounded confirmation window. Revoking permission or turning off the feature tears down the listeners and clears recent activity. No native helper, background polling, or new required permission is used. [ChatGPT image inputs](https://help.openai.com/en/articles/8400551-chatgpt-image-inputs-faq)

The packaged browser fixture verifies trusted activity, conversation changes, draft preservation, both clipboard settings, fallback, and teardown. It uses a local composer fixture. Three alternating 15-open shortcut-only benchmark runs on Chromium 153.0.8010.12 measured median first open at 168.1 → 136.8 ms and median warm P95 at 109.7 → 116.4 ms against `6e10bd7`. The popup reads any previous warning after its initial render.

**The Kubuntu desktop destination** uses the same shortcut and activity window.
Enable it in Screenshots settings and leave the ChatGPT composer ready. When both destinations are enabled, use whichever was used most recently. The
helper records when focus leaves the ChatGPT window, checks the window and its
process, then brings it forward and requests a single paste. Desktop mode uses
the clipboard for the handoff. [Desktop helper setup](../native/shortcut-helper/README.md#paste-screenshots-into-chatgpt-on-kubuntu)

### Indicate when a ChatGPT tab is responding

**Implemented in 0.9.0** under **ChatGPT tabs**. The opt-in indicator adds `◌` while a stop control is visible, including in background tabs. It preserves the conversation title and clears when the control disappears or the feature is disabled.

### Reload and activate selected tabs

**Implemented in 0.9.0** under **Tab Discarder → Tab action → Reload or activate**. Reuse the existing filters to reload loaded tabs in place or activate one tab. Activating a discarded tab lets Chrome wake it.

Bulk wake stays on the roadmap after the background-reload probe for discarded tabs crashed Chromium.

### Protect against too many tabs loading at once

**Performance → Tab-load protection** defaults to **5 simultaneous loads** and a **10-second pause** at the limit. It queues background links opened by Browser Mods and background reloads from Tab Actions and refresh schedules. The pause lasts the full interval even when the original loads finish early. Tabs opened by the queue stay in their intended position, with an **Open now** button when selected.

During design, verify which load events can be counted reliably and how unloading interacts with restored sessions, foreground navigation, and tabs Chrome protects from discard.

The 0.9.0 probe crashed Chromium while discarding a loading tab. The current queue defers navigation before it starts. Chrome's own navigation, restore and page-initiated traffic remain outside its control.

### Manage tab groups from the command palette

**Implemented for open groups in 0.9.0** with **Find tab groups** in the command palette. Fuzzy search covers open windows. Jump to a group, open a tab in it, or review flags for matching names and shared tab addresses.

**Browser Mods copies added in 0.12.10.** Save an open group from **Find tab groups**, then use **Saved tab groups** to reopen its tabs with the same title, color, and order. The copies are local. The Chromium 153 probe found no closed saved group identity that an extension can reopen directly. Revisit native restoration when Chrome exposes its saved or synced group registry. [Chrome tab groups API](https://developer.chrome.com/docs/extensions/reference/api/tabGroups#method-query) · [Chrome group assignment](https://developer.chrome.com/docs/extensions/reference/api/tabs#method-group)

### Separate sign-ins for tabs on the same site

Research whether two tabs in one Chrome window can stay signed in to different accounts in the same web app. Check what Browser Mods can isolate, look for existing tools that handle account separation, and compare separate Chrome profiles as a fallback.

The local two-account probe found that Chrome tabs in one profile shared cookies and local storage. Separate browser contexts preserved both sessions. [Findings and options](decisions/2026-12-08-roadmap-rules-and-media.md#browser-checks-and-boundaries)

Test with two accounts in the same app. Verify that cookies and other site data stay separate through reloads and single sign-on redirects, and that signing out in one tab leaves the other signed in. Check whether a link opened from an isolated tab can inherit its session. Record the setup and permissions each viable approach requires.

### Move the active tab across virtual desktops

Add two Chrome shortcuts for Windows and KDE Plasma. **Move tab to desktop on the left** and **Move tab to desktop on the right** send the active tab to an existing Chrome window on the neighboring virtual desktop in that direction.

Prototype using the desktop helper to identify desktop neighbors and map native Chrome windows to extension window IDs. Keep the actual tab move in Browser Mods. Decide how to choose among several eligible windows and what feedback to show when there is no neighboring desktop or destination window.

### Name Chrome windows from pinned tabs

**Planned once Chrome ships native window-name access for extensions.** A rule matches a pinned tab by exact URL or domain and sets the containing window’s built-in name to the name configured in the rule. Evaluate rules when a tab is pinned or when a pinned tab moves or navigates.

The proposed API exposes the native name through `chrome.windows` with the existing `tabs` permission. Revisit this feature when a released Chrome build supports reading and updating the name. Open decisions include rule priority and how to handle existing names or windows that stop matching. [Chromium issue #40174035](https://issuetracker.google.com/issues/40174035) · [Proposed patch 8619106](https://chromium-review.googlesource.com/c/chromium/src/+/8619106)

### Streamline RDP file downloads

**First slice implemented.** [The RDP download helper](decisions/2026-11-26-rdp-download.md) provides local setup and a popup switch that defaults to on. It runs on deliberate visits to a configured remote access portal. A fresh visit requests one new RDP file. Keep the portal origin, recognized page variants, and selected remote desktop in local configuration.

- If the authenticated portal is ready, use the configured desktop's normal download control.
- If the portal shows a recognized signed-out or expired-session page, follow its normal start-session link once. Leave policy acceptance, sign-in submission, and verification to the user. Existing F5 autofill can run as usual. On Microsoft, the user invokes Bitwarden on both the username and password screens.
- After any verification method, resume as soon as the same tab reaches the verified authenticated portal and the expected desktop control is available. Use navigation and page readiness events. A return to the portal origin by itself is insufficient because the sign-in and signed-out pages share it.
- Confirm one completed RDP download for that run. Stop on cancellation, an unknown page, an ambiguous desktop selection, a failed download, or a second signed-out screen in the same run. A reload, redirect, or worker restart must not trigger a duplicate download. A later deliberate visit can start a fresh run.

Keep passwords, verification codes, and session tokens out of extension storage and logs. Test an already-authenticated visit, the known signed-out page, other observed restart screens, return from MFA, navigation away, repeated redirects, and a completed download. Capture the other signed-out variant and confirm the portal's desktop control before enabling automation on the live site.

### Extension profiles and versioned ZIPs

The manager reads installed extension state on opening, then uses management events instead of polling. A profile records desired extension IDs, with always-on protection and Browser Mods excluded from disabling. Applying a profile shows its concrete changes; missing or policy-controlled extensions are reported, and failures do not erase the saved profile. Retain the actual pre-apply device state for explicit restore. Verify Chrome's user-gesture requirements through our UI/client/worker route. Sync profile definitions and deliberate preference edits, not unrequested activation changes on another device.

Package export is a separate operation/module reachable from the manager or a Store URL. It does not need the manager permission merely to accept a URL/local archive. Isolate the Store package resolver: endpoints, redirects, availability and version/platform selection need a real probe and useful failure behavior. Chrome management metadata is not an API for reading another installed extension's private files. Be explicit when exporting a published package rather than an exact installed/unpacked copy.

Read the downloaded manifest to obtain the actual version and a safe display name, resolving a localized manifest name when needed. Strip the CRX container or repack archive entries as appropriate without adding a wrapping folder. Test the ZIP with a standard extractor: `manifest.json`, scripts and assets at root, valid relative paths and a sanitized filename such as `extension-name-v1.2.3.zip`. Bound archive bytes/entries and reject unsafe paths or malformed containers. Never install or execute the package to export it. Do not add a source viewer just because the reference project has one.

Sources: [management and gesture requirements](https://developer.chrome.com/docs/extensions/reference/api/management), [CRX Viewer feature/reference](https://github.com/Rob--W/crxviewer), [downloads](https://developer.chrome.com/docs/extensions/reference/api/downloads).

### One usable video file

Enable **Video saving** in Options for **Save video…** in the right-click menu. Direct files and finished, unencrypted HLS save to a single file. Mediabunny combines supported separate audio and video renditions into MP4. **0.12.9** adds single-period static DASH with separate unencrypted fragmented MP4 audio and video and a supported segment timeline.

Start with a source-discovery and output feasibility slice before building a downloader UI. A direct file may already be the desired artifact. HLS/DASH may need segment fetching, separate audio/video track selection, timestamp handling and remuxing into one container. Preserve the original quality by preferring remuxing over re-encoding; do not force MP4 when a suitable source/container combination can avoid costly transcoding.

Use scoped, user-started discovery in the selected tab. Attach any required network observation only for an active inspection/download workflow and the relevant tab/origins. Detach it on stop, permission loss, navigation or module disable. Do not inject global fetch/player hooks or monitor all tabs by default. Load media parsing/muxing only for the job, with bounded concurrency, cancellation, storage and memory. Persist only recoverable job state locally; do not sync media URLs, cookies, signed URLs or segments.

Test direct MP4/WebM and representative non-DRM HLS/DASH, including separate audio, fragmented media, failures and cancellation. Acceptance is one file that opens in an ordinary local player, has expected duration/quality and sound, seeks, and stays synchronized. A successful HTTP download or a file named `.mp4` does not establish those properties. Live/opaque blob-player recording is a separate explicit capture workflow if real source cases require it; do not silently claim it is covered by segment downloading. DRM circumvention is outside this implementation. The user should not need to understand stream/container details to save a supported video.

Source scope: [FetchV's advertised formats and boundaries](https://chromewebstore.google.com/detail/fetchv-video-downloader-f/nfmmmhanepmpifddlkkmihkalkoekpfd).

### YouTube autoplay for background tabs

Start with top-level YouTube watch pages, including playlist watch links. If the page opens in the active tab, let YouTube start normally. If it opens in a background tab, hold initial playback while the tab is inactive. Count the three seconds from when the video page opens, including time before the player is ready. Selecting the tab within three seconds lets YouTube start normally, even on a slow load. After more than three seconds in the background, switching to the tab keeps the video paused until the user presses Play. Once the video starts intentionally, switching tabs leaves it playing. Keep YouTube's Up Next setting independent.

Prototype a YouTube-scoped playback gate early enough to prevent a burst of audio at load or on the first switch. Track tab activation and player readiness with events. Recheck when YouTube replaces the player during same-tab navigation. Tear down listeners on navigation or disable, with no polling and no changes to other sites. Test foreground opening, selection just before and after the cutoff, delayed player creation, several queued tabs, manual Play, and same-tab navigation. Verify on real YouTube as well as deterministic browser fixtures.

References for the early-load and player-navigation behavior. [Chrome content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts) · [YouTube Enhancer releases](https://github.com/YouTube-Enhancer/extension/releases)

### Per-tab mono

Prefer an explicit tab-audio processing session for the user's per-tab requirement, subject to a prototype. Capture is user-initiated; route captured audio back to playback with a tested mono downmix, and restore normal playback on stop/failure. Test left-only/right-only samples, clipping, volume/mute, navigation and tab closure. Do not build a graph or observer on every media page before the feature is used.

Chrome tab capture suppresses the tab's normal local playback, so rerouting and cleanup are essential. A worker-created stream ID can be consumed by an offscreen document on Chrome 116+, within the existing minimum-version range. Audio session ownership must coordinate with clipboard and any future recording; one feature must not stop another feature's tracks or close its document. Do not automatically restart capture on another device from synced preferences.

Sources: [toMono workflow](https://github.com/mihaimpop/toMono), [tab capture and audio playback](https://developer.chrome.com/docs/extensions/reference/api/tabCapture).

### IDN awareness, selection highlighting and refresh

Selection highlighting and scheduled refresh shipped in 0.9.0. The [feature decision](decisions/2026-12-01-roadmap-browsing-workflows.md) records their matching, site access, and session behavior.

Domain warnings operate on normalized hostname labels, including TLDs/subdomains, not text search over the whole URL. Use a maintained standards-based decoder for display; preserve ASCII/Punycode alongside Unicode. IDN is not itself evidence of phishing. Match allowlists exactly with explicit subdomain semantics. If the selected behavior requires a warning before the destination loads, prototype declarative main-frame interception and its permission/redirect rules. A notification after navigation must not be described as preventing page execution. No remote reputation calls or per-page DOM scan is needed for hostname detection.

Highlight using the CSS Custom Highlight API where supported, preserving DOM structure and current selection. Build/search a bounded text-node index only while enabled; coalesce selection changes, skip editable/password fields and clear owned ranges/listeners on disable/navigation. Scope any mutation observer to this active feature; do not rescan an entire large document for every selection or mutation. First acceptance covers selected-text matches, dynamic pages, large documents, frame access and teardown, without persistent annotations.

Refresh schedules are local device jobs, with persisted intent/deadline and alarm reconciliation after worker restart. Skip missed refresh bursts after sleep; cancel owned alarms on stop/close/disable. Define same-tab navigation behavior explicitly before implementation. Chrome 127 remains the supported floor: its lifecycle documentation describes the 30-second alarm minimum introduced in Chrome 120, while current API docs describe a lower limit. Verify the supported-version behavior before offering short intervals or relying on newer persistence fields. Do not keep a worker/offscreen page alive just to manufacture precise timers.

Sources: [Unicode Domain Warning](https://chromewebstore.google.com/detail/unicode-domain-warning/khijgpndoffkmanglickjbnkbjimcdhn), [declarative rules](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest), [selection reference](https://github.com/neaucode/selection-highlighter), [CSS Highlight specification](https://www.w3.org/TR/css-highlight-api-1/), [alarms](https://developer.chrome.com/docs/extensions/reference/api/alarms), [version-specific lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle).

## Shared architecture work before integration

Keep the existing feature/domain/adapter/UI boundaries; create the proposed module folders only when implementing them. Composition routes cross-feature commands through explicit public contracts. This list is not a reason to create a generic plugin framework or shared mutable feature registry.

1. **Redact page shell:** implement the first real options/palette slice with the verified esbuild aliases. Extend TypeScript/JSX, typed lint, dependency/context checks, Knip and negative fixtures to cover TSX. Assert that native React and unrelated feature bundles do not enter the UI/worker outputs. Use the shared theme and test each adopted control/adapter.
2. **Module lifecycle and permissions:** centralize enable/disable and permission-change handling. Feature factories own listeners, observers, timers and jobs. Disabled modules do no feature-specific work; shared control-plane events remain bounded. Request optional capabilities for their actual workflow and verify which permissions can be optional.
3. **Shared offscreen ownership:** clipboard currently creates the document in its own adapter. Before audio/composition consumers, introduce a narrow platform/composition service with serialized creation, explicit job/session leases, legitimate creation reasons, restart reconciliation and safe release. Chrome permits one offscreen document per profile context, not one per feature. Its extension API calls go through runtime messaging. Test simultaneous clipboard/mono use, failed/concurrent creation, reason/capability changes and worker reconnection; releasing a copy/PDF job must not interrupt active audio.
4. **Jobs and status:** capture/download/refresh jobs need bounded progress, cancellation, error recovery and coordinated badge/status ownership. Store feature-owned data behind ports; share lifecycle primitives only when a second real caller needs them. CPU-heavy archive/PDF/media work must not run in the service worker or block ordinary UI interaction.
5. **Settings and shortcuts:** validate versioned feature settings at boundaries, preserve deliberate user intent/conflict resolution and keep content/jobs local. Register new actions in the typed catalog without changing old IDs or consuming extra suggested-default slots. File bytes, selections and media URLs are not preference-sync data.

Sources: [offscreen limits](https://developer.chrome.com/docs/extensions/reference/api/offscreen), [optional permissions](https://developer.chrome.com/docs/extensions/reference/api/permissions). Existing [architecture](architecture.md), [dependency decisions](dependencies.md) and [feature admission](feature-admission.md) remain applicable. Store scope still needs review before publication; this plan does not change the one-extension direction or promise Store acceptance.

## Proposed implementation order

Plan the popup, options, in-page UI, and command palette first. Revisit the sequence below during that planning round.

1. Prove the consequential paths early with disposable fixtures: full-image clipboard/large PDF, versioned root ZIP export, single-file HLS/DASH with audio, and mono playback/restoration. Resolve capture privileges, supported formats and peak-memory limits before a broad UI build.
2. Build the Redact shell, lifecycle/permission services and extension manager **including profiles/bulk toggling** as the first substantial UI slice. Make package export reachable from it without coupling the two modules' internals.
3. Deliver screenshot/clipboard/PDF and simple refresh; add per-tab mono after shared offscreen ownership is verified. Build selection and domain warnings as separately enabled modules with idle/teardown checks.
4. Deliver supported single-file video saving behind its own job UI and lazy processing path. Keep format support tied to verified playback fixtures, not a universal downloader claim.
5. Sequence the [existing extension integrations](#existing-extensions-to-integrate) alongside the reference workflows. Keep standalone installations available until their Browser Mods replacements are verified.

This order is a proposal, not a delivery-date estimate or approval of every optional upstream feature. Each implementation gets a focused decision with actual permissions, lifecycle, failure cases, migration and measurements. Compare popup/worker cost with modules disabled as well as active workloads; page-count multiplication, idle wakeups and cleanup matter more than dependency bytes alone.
