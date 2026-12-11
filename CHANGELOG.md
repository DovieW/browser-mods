# Changelog

## Unreleased

## 0.12.50

- Opt in to **Pause restored tabs** under **Features → Performance**. Chrome restores the tab layout and eligible web tabs show **Load page**. Add exact URL, prefix, or domain exemptions under **URL rules**. Optional recently closed window access covers window reopens Browser Mods can identify.

## 0.12.39

- Choose manual approval or full access in the AI Assistant sidebar. The assistant can inspect the new page after it reloads a tab with rewrite rules.

## 0.12.38

- Manage document rewrite rules from the AI Assistant, including on-demand mode, ordering, and reloading the tab with rules.

## 0.12.37

- Set a document rewrite rule to run only when you choose **Reload with rules** in Page Scripts. Browser Mods detaches the debugger after handling the response unless an automatic rewrite rule still needs it.

## 0.12.36 — 2026-12-10

- Save Page rules that remove exact text from matching HTML responses. AI Assistant can identify an inline script or fragment, propose a rule, and check whether the response was rewritten.

## 0.12.30 — 2026-12-10

- AI Assistant can find visible sections and propose a cosmetic Hide element rule for the exact page. Approve the rule in the sidebar, then reload the page to see it take effect.
- Website time uses the local ActivityWatch window timeline to save only confirmed Chrome foreground time. Requires desktop helper 0.6.3 and the ActivityWatch desktop window watcher.

## 0.12.29 — 2026-12-10

- Website time drops an interval when its checkpoint finds that Chrome lost focus or the active site changed without an event.

## 0.12.28 — 2026-12-10

- Choose a remembered reasoning effort in the AI Assistant sidebar. AI provider settings identify the tier and effort used by the task model and inherited by the sidebar when set to Default.

## 0.12.27 — 2026-12-10

- Save multiple model IDs per AI provider and choose the task model for Page Scripts and other shared AI features.
- Choose a model in the AI Assistant sidebar. Browser Mods remembers it on this device for the current profile and provider. A resumed approval keeps the model that started the turn.

## 0.12.26 — 2026-12-10

- On Kubuntu, opt in per Chrome profile to record hostname-only time in local ActivityWatch. Recording follows the foreground tab and pauses when Chrome loses focus, the device is idle or locked, or an incognito window is in front. Requires desktop helper 0.6.2.

## 0.12.25 — 2026-12-10

- Choose Standard, Flex, or Priority from the AI Assistant sidebar. The override is remembered on this device per Browser Mods profile and applies to assistant replies and tool continuations.

## 0.12.24 — 2026-12-10

- AI Assistant uses the attached tab directly for page requests and skips redundant settings discovery when the requested change is clear.
- Improve how the assistant reports declined approvals, stale targets, and whether a draft was submitted.
- Save Conversations items so hosted tool calls can continue on OpenAI. Clear the separate response copies once the conversation can continue from its saved items.

## 0.12.23 — 2026-12-09

- Set an optional Conversations base URL for AI Assistant on OpenAI-compatible gateways. It handles chat history, replies, and tool continuations using the existing provider key. A blank field uses the regular API base URL.
- Recover device API keys saved before the first Settings Profile was created. Show the provider host and HTTP status when the Conversations endpoint is unavailable.

## 0.12.22 — 2026-12-09

- Request official OpenAI Structured Outputs for Page Scripts AI Search using the Zod answer schema. Compatible gateways that reject the schema get one retry with the existing tool protocol.
- Recover compatible gateway answers with numeric script IDs, omitted evidence, or Markdown JSON fences. Keep script and evidence references tied to the current scan.

## 0.12.21 — 2026-12-09

- Ask AI Assistant how any Browser Mods settings page works, open the exact control, and inspect supported settings and live status.
- Run Browser Mods commands through their usual handlers after approval. The assistant shows which commands require Chrome’s toolbar, a shortcut, or a dedicated feature screen.
- Review recent command, meeting, and voice note outcomes in the assistant or Maintenance logs.
- Show the provider, response format, and invalid fields when Page Scripts AI Search fails. External script rows show their block action before expanding.

## 0.12.20 — 2026-12-09

- Open AI Assistant in the Chrome side panel. Inspect one tab or work across windows with tool activity, batch approvals, and saved conversations.

## 0.12.19 — 2026-12-09

- View and copy the full source of a script in Page scripts. External scripts also link to the original URL and offer a prefilled domain rule with editable scope.

## 0.12.18 — 2026-12-09

- Transcribe individual voice notes in WhatsApp Web and Google Messages. Enable each site under **Voice note transcripts**. Requires desktop helper 0.6.1.

## 0.12.17 — 2026-12-09

- Browse the current page’s images in a gallery. Copy one, copy a selection or the entire gallery, or paste one contact sheet.

## 0.12.16 — 2026-12-09

- Reorder toolbar popup items and command palette actions with drag handles, an insertion indicator, auto-scroll, and keyboard controls.
- Let Page Scripts AI Search use up to 64 tool calls and answer with the evidence it found when it reaches its investigation budget.

## 0.12.15 — 2026-12-09

- Add Playback Speed for video and audio, with remappable speed and seek shortcuts, toolbar controls, and a brief bottom-center indicator.
- Configure site exclusions, an allowlist, and default rates by profile. Preview and import supported settings from Video Speed Controller.

## 0.12.9 — 2026-12-08

- Add tab title rules, parameter-prefix cleanup, and a same-site link-only trigger for URL rules on Chrome 135 and later.
- Pick a page element to darken and save site-specific shortcut protection in Page rules.
- Compare Chrome resource use and tab interaction timing across two runs of a browsing task with an extension on and off.
- Save supported unencrypted DASH streams with separate audio and video as one MP4.

## 0.12.8 — 2026-12-08

- Browse inline and external scripts together, search explanations, and expand a script for its evidence, source details, and actions. Batch analysis reports successes and failures.

## 0.12.7 — 2026-12-08

- Move shared AI provider settings to Maintenance and use the extension’s shadcn Select controls. Page scripts uses the shared provider and keeps its script analysis and saved explanations in Page rules.

## 0.12.6 — 2026-12-08

- Inspect local script evidence and request individual or batch AI explanations from OpenAI or a compatible provider. Explanations are saved by script fingerprint. Provider keys support optional passphrase-encrypted Chrome Sync.

## 0.12.5 — 2026-12-08

- Inspect inline script metadata and local fingerprints. Page scripts now reports when the external URL list reaches its display limit.
- Find Page scripts in the command palette or add it to the toolbar popup. The palette indexes every settings page alongside individual settings and actions.

## 0.12.4 — 2026-12-08

- Show script preloads and JavaScript module assets in Page scripts, including supported assets loaded without a script tag.

## 0.12.3 — 2026-12-08

- Copy the current page or highlighted web tabs as Markdown from the command palette or a keyboard shortcut. Each page includes a title, source URL, available metadata, and opening and closing markers for pasting multiple pages into a chat.
- Include the configured shortcut hints in Chrome’s shortcut editor on the signed release builds.

## 0.12.2 — 2026-12-08

- Save daily, device-only snapshots per settings profile. Recover a snapshot as a separate disabled profile from Settings → Maintenance → Profiles.
- Preserve populated profiles when Chrome Sync delivers an empty update and save a recovery copy before applying valid settings changes from another browser.

## 0.12.1 — 2026-12-08

- Use the active override profile when editing Settings by default. Apply a synced profile on this browser in one action.
- Sync additional portable preferences, including WebMCP, YouTube background autoplay, page performance alerts, screenshot destinations, and RDP download behavior.

## 0.12.0 — 2026-12-08

- Add Settings Profiles for Personal, Work, and other configurations. Enable several profiles, choose a local override, and combine compatible rules.
- Share individual profiles through Chrome Sync or move them with JSON export and import. Existing preferences move into a device-only Personal profile on first visit.

## 0.11.3 — 2026-12-08

- Pin the GitHub release ZIP to the signed Browser Mods extension ID so ZIP installs use the same identity across machines.

## 0.11.2 — 2026-12-06

- Copy or download the current ChatGPT conversation as Markdown from the command palette or an assigned shortcut. The export collects off-screen messages and preserves formatting, then restores the conversation’s scroll position.

## 0.11.1 — 2026-12-03

- Give a stalled F5 sign-in attempt one fresh start when the desktop tile is missing, the portal lands on an unfamiliar page, Microsoft sign-in stalls without a usable prompt, or the tile silently fails to download. Returning to a previously used portal tab can make a fresh visit when the desktop helper confirms the remote session has closed.

## 0.11.0 — 2026-12-02

- Meeting notes supports Realtime, configurable chunks and overlap, custom model IDs, and a meeting time limit. Copy the visible transcript or send a chunk while recording. The updated desktop helper bundles the OpenAI SDK.
- Save supported HLS streams with separate audio and video to one MP4.
- Playlist duration uses the YouTube page. [YouTube Data API sign-in](docs/feature-roadmap.md#youtube-data-api-sign-in) is deferred.
- Automatically darken bright sites with Dark Reader and manage site exclusions from the page notice or Options.

## 0.10.5 — 2026-12-02

- Control automatic RDP file downloads separately from sign-in assistance. By default, download only after a fresh F5 portal flow and wait until the portal tab is active.

## 0.10.4 — 2026-12-02

- Ship the Browser Mods New Tab page with a ChatGPT composer, rotating quotes, and customizable backgrounds.
- New Tab shortcuts close other empty New Tabs in the current window. Tab switching settings let you disable cleanup or include other groups. Drafts and pinned tabs are preserved.

## 0.10.3 — 2026-12-02

- Pin matching tabs by domain or URL. Choose a one-time run, automatic pinning on navigation, or pinning when a loaded tab becomes active.

## 0.10.2 — 2026-12-02

- Run an enabled URL rule on matching loaded tabs. Background updates follow Tab-load protection.
- Opt in per rule to apply URL changes when a loaded tab becomes active.

## 0.10.0 — 2026-12-02

- Queue background opens and reloads handled by Browser Mods when Chrome reaches the configured loading limit. The default is five simultaneous loads and a ten-second pause.
- Find and remember a website’s built-in dark theme. Optional AI-assisted discovery and the Dark Reader right-click action use desktop helper 0.5.0.
- Record meeting audio from a Chrome tab or Kubuntu desktop output. Transcribe and generate notes in the sidebar or dedicated page with desktop helper 0.5.0 and an OpenAI key.
- Save a direct video or a finished, unencrypted HLS stream that carries both audio and video.
- Choose per-site search engines and tab-opening behavior for middle-click search, or search B&H from the selection menu.
- Put recently used folders first in Quick Bookmark. Builds with a YouTube OAuth client can save to a confirmed playlist and check for duplicates.
- List external scripts on the current page and block a chosen script. Improve site-access settings and shared rule previews.

## 0.8.28 — 2026-12-01

- Bundle Dovie’s Theme 1.0.34 with “Accelerate.” in the vertical tab sidebar.

## 0.8.27 — 2026-12-01

- Give the Options tab a gold gear favicon.

## 0.8.26 — 2026-12-01

- Clarify that the RDP download helper expects the name of the desktop tile shown after F5 sign-in.
- Recognize Microsoft's security-key link on the password screen, including when it renders after the username step.
- Resume once if a Microsoft sign-in returns to the filled F5 login form.

## 0.8.25 — 2026-12-01

- Use Alt+B for Bitwarden autofill during Microsoft sign-in. Automatic autofill requires desktop helper 0.4.6 or later.

## 0.8.24 — 2026-12-01

- Bundle Dovie’s Theme 1.0.33 with a darker GitHub Dark Default toolbar and active-tab fill.

## 0.8.23 — 2026-12-01

- Bundle Dovie’s Theme 1.0.32 with a blue-slate toolbar and a more visible active tab, including pinned tabs in the vertical sidebar.

## 0.8.22 — 2026-11-30

- Configure the F5 portal, desktop link, and work email directly in RDP download helper settings.

## 0.8.21 — 2026-11-30

- Add an opt-in security-key preference for the RDP helper’s Microsoft sign-in flow.
- Bundle Dovie’s Theme 1.0.31 with matching title bar and sidebar colors and a neutral inactive sidebar tint.

## 0.8.20 — 2026-11-30

- Bundle Dovie’s Theme 1.0.29 in Options with the activation-tile sidebar and AI logo wallpaper.

## 0.8.19 — 2026-11-30

- Add a custom GitHub Dark Default Chrome theme download under Appearance & controls.

## 0.8.18 — 2026-11-30

- Explain how to get started with the toolbar popup or recover when its saved actions do not apply to the current tab.
- Clarify what the command palette searches, distinguish settings results, and return from tab search before leaving the palette.
- Keep the current Options page in view on narrow windows and show recorder setup ahead of unavailable system metrics.
- Group full-page screenshot setup, put download access with export recovery, and separate crop controls from export actions.
- Avoid background-only Fast captures when the source tab has just come to the foreground.

## 0.8.17 — 2026-11-30

- Add fast and scrolling full-page screenshot methods to the command palette and toolbar mini view. Assign one shortcut and choose whether it shows actions, copies quietly, or opens the crop editor.
- Export a PDF that preserves the screenshot or a searchable PDF using Chrome's print layout. Copy the absolute path after the file saves.

## 0.8.16 — 2026-11-30

- Replace the Herdr pane-marking shortcut with a terminal-window option. It raises the most recently used supported terminal and sends Ctrl+V once.

## 0.8.15 — 2026-11-30

- Clear the toolbar error and badge after 10 seconds. Keep the error available while the toolbar popup is open and clear it on close if its time has elapsed.

## 0.8.14 — 2026-11-30

- Consider recent ChatGPT tabs, desktop windows and remembered local Herdr Codex panes together. Try the next candidate if the first becomes unavailable before paste. Requires helper 0.4.4 for desktop window history and Codex.

## 0.8.13 — 2026-11-29

- On Kubuntu, switch to the most recently active eligible ChatGPT conversation and paste the screenshot with Ctrl+V when clipboard copying and helper access are enabled. Requires desktop helper 0.4.3.

## 0.8.12 — 2026-11-29

- Attach screenshots to ChatGPT web drafts with temporary local IDs.
- Verify recent activity in the live tab, including clicks outside the composer, before selecting the newest destination.

## 0.8.11 — 2026-11-29

- Restore preferred shortcut hints in Chrome’s extension shortcut descriptions on the signed update feed.

## 0.8.10 — 2026-11-29

- Put the Options gear to the right of the Chrome extension details wrench.

## 0.8.9 — 2026-11-29

- Link time inspection across Performance charts and add keyboard navigation.
- Sort Tab Discarder by title, window, or state and scroll long lists without changing selection.
- Use shared libraries for link rule forms, command palette navigation, and validation of interface backups and command requests.

## 0.8.8 — 2026-11-29

- Use Lucide for the gear, wrench, settings navigation and shared form indicators.
- Reopen Options to the last section on this device and keep direct links to specific settings.
- Recover recent activity directly from the ChatGPT composer when the worker missed it, and add specific browser-side reasons to Logs.

## 0.8.7 — 2026-11-29

- Add a gear for Browser Mods Options and a wrench for Chrome’s extension details, using the running extension’s ID.
- Record ChatGPT web activity after switching conversations in an already-open tab.

## 0.8.6 — 2026-11-29

- Open Options from the toolbar or command palette immediately after the source tab.
- Preserve recent ChatGPT web activity when leaving the window, recognize edits in an empty composer, and restore tracking on already-open tabs after an extension reload.
- Report when neither ChatGPT destination has recent qualifying activity.

## 0.8.5 — 2026-11-29

- Recognize the current ChatGPT web composer’s conversation ID so recent browser activity can win over desktop activity.
- Add Maintenance → Logs with an error filter and seven days of local command history. Keep separate browser diagnostics when both ChatGPT screenshot destinations are unavailable.

## 0.8.4 — 2026-11-29

- Pick between enabled ChatGPT tab and desktop destinations by most recent activity. Use a bounded native connection and surface desktop helper errors separately. Desktop paste requires helper 0.4.1.

## 0.8.3 — 2026-11-29

- Fix Quick Bookmark after Chrome grants access while the extension is running. Clear the warning after a successful bookmark action.

## 0.8.2 — 2026-11-29

- Add an opt-in ChatGPT desktop destination for the screenshot shortcut on Kubuntu.

## 0.8.1 — 2026-11-29

- Add **Mute all tabs** to Media controls, the command palette, and the toolbar popup picker.
- Wait for the published update feed and signed package to propagate before reporting a verified deployment.

## 0.8.0 — 2026-11-29

- Add a performance dashboard with live tab state, charts for local system and Chrome metrics, and a short on-demand tab profiler.
- Desktop helper 0.3.0 adds optional recording through browser shutdowns and configurable desktop alerts for sustained CPU or memory pressure on Kubuntu and Windows.

## 0.7.0 — 2026-11-13

- Finish recent-tab switching after a configurable pause (1.5 seconds by default), so the next Older recent tab press returns to your last-used tab. Quick Older/Newer presses continue through the same stable list.
- Remember only the final tab by default; intermediate previews no longer reshuffle recent history. Copy links and other commands that leave you on the same tab no longer reset the walk.
- Add popup **Settings** with an editable pause and slider, a switch to disable the pause, other-window scope, wrapping, preview-history recording, and Restore defaults. Preferences save automatically in Chrome Sync; tab history stays on the device.
- Preserve session timing across worker suspension, apply synced changes on the next history shortcut, and retain Last active tab as a separate two-tab toggle.

No new permissions or shortcut assignments. Chrome Web Store publication is separate from this GitHub release.

## 0.6.0 — 2026-10-11

- Add **Unload tabs**, which unloads every highlighted tab while keeping it in the tab bar with its URL, position, pin state, and group membership. The active tab is included: focus moves to an unselected loaded tab, or a new tab when needed. Already unloaded tabs stay unloaded, and other windows are unaffected.
- Report Chrome refusals and tab-change races without stopping the rest of the selection from being attempted. Selecting an unloaded tab reloads it; save unsent messages and other page edits before unloading.
- Preserve recent-tab history when Chrome replaces an unloaded tab's internal ID, so Last active tab can still return to it.

No new permissions or suggested key assignments. Assign **Unload highlighted tab(s), keeping them open** in Chrome's shortcut settings.

## 0.5.1 — 2026-10-08

- Add **Newer recent tab**, which retraces the same frozen history used by Older recent tab toward newer entries. Both commands stop at their respective boundaries, skip closed/ineligible tabs, and allow immediate reversal without changing the Last active tab toggle.

## 0.5.0 — 2026-10-06

- Add **Older recent tab**, which walks backward through a stable history of up to 32 tabs, skips closed tabs, and stops at the oldest entry. Last active tab remains a two-tab toggle.
- Improve last-active history across rapid presses, worker suspension, closed tabs, normal windows, and privacy contexts. Reveal collapsed destination groups and ignore stale window events.
- Remember shortcut assignments per operating system in Chrome sync storage. Compare missing/changed keys and export/import JSON backups for manual restoration. Chrome does not let extensions assign keys or read their global scope.
- Copy all highlighted tab links in tab-strip order with the existing Copy links shortcut.
- Add visible-page PNG screenshots directly to the clipboard, suggested on **Alt+Shift+S**.
- Add group cycling, Pause all media with optional site access, and audible/muted tab controls.
- Simplify the popup with search, short button labels, read-only shortcut rows, and a new generated keycap icon.
- Preserve selection order, pin/group membership, and native navigation history when duplicating or moving tabs. Improve group rearrangement and cross-window targeting; exclude app/popup windows.
- Protect loading and unrelated tabs during new-tab creation and handle collapsed group boundaries safely.
- Report actionable, privacy-safe failures through the popup and extension badge.

Requires Chrome 116 or newer. New required permissions are `offscreen` and `clipboardWrite`; media site access is optional and requested when pausing. Existing command names are preserved, so existing assignments remain associated with their commands. Newly added commands may need manual assignments when suggested keys conflict.

Shortcut backups cover Simple Shortcuts only and restore a checklist, not Chrome's actual key assignments. Screenshots cover the visible page area, excluding browser toolbars. No analytics, remote scripts, or permanent required host permissions were added.
