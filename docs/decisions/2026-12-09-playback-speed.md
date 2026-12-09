# Playback Speed

Playback Speed is part of Browser Mods. Start in Options to activate it and choose wide or individual website access. On an eligible media page, the plain arrows provide speed and seek controls and the toolbar shows the player and its current rate. The command palette exposes the same actions for use on pages whose own keyboard controls take precedence. Use Chrome's shortcut editor to assign modifier shortcuts. Seek commands use the player's available ranges and leave the key to the page when no change is possible. [Chrome Commands API](https://developer.chrome.com/docs/extensions/reference/api/commands) · [HTML media seekable ranges](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/seekable)

The importer previews a Video Speed Controller JSON export and adds compatible site rules to the selected profile. Site grants remain device-specific. The importer reports unsupported patterns and legacy controller settings. Existing settings profile snapshots and exports provide recovery. The feature starts disabled so it can be tried without changing playback on existing installs.

## Ownership and lifecycle

The feature owns its rules, import translation, media discovery, keyboard handling, and views. Browser Mods' existing action and profile infrastructure handles commands and portable settings. Per-site rules accumulate across enabled profiles. Exclusions take precedence and conflicting rates use the profile priority. The last chosen rate is optional device state. Private windows use profile configuration without reading or changing that rate.

The existing optional HTTP and HTTPS permissions cover a whole scheme or individual hosts. A registered isolated content script reads native media elements and observes changes on eligible pages and their available open shadow roots. It scans added subtrees. Disabling the module or revoking a matching origin disposes listeners, observers, timers, and the indicator. Same-document navigation re-evaluates URL prefixes. The worker coordinates cross-origin iframe navigation under Chrome's grants. There is no polling. Opening the toolbar reads player snapshots and listens for changes only while it remains open. An action targets one player in an exact Chrome document and rechecks the active tab. Each audible or visual change stays in the browser. [Chrome scripting API](https://developer.chrome.com/docs/extensions/reference/api/scripting)

Live MediaStream players use their native rate. Buffered video and audio use native playback rate and seek controls. Site reset protection, when enabled on a rule, makes up to three attempts to restore the chosen rate after a reset to 1×. The indicator fades by opacity and honors reduced-motion preferences. [MDN playbackRate](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/playbackRate) · [Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance/guides)

## Dependencies

The feature uses the existing Redact and shadcn form controls. Native media APIs and a fixed-position popover cover the controller and indicator. Anchored positioning, virtualization, and another media library are deferred because they do not help with the supported workflows. The observer runs only within a granted, eligible frame.

## Measurements and verification

The IdeaPad benchmarks use Chromium 153.0.8010.12, 15 shortcut-layout popup opens per run, and the published 0.12.14 ZIP as the baseline. The first regression check measured 180 ms versus 213 ms for first open, 115 ms versus 127 ms for warm median, and 143 ms versus 166 ms for warm p95. Neither of the two latency changes above 20 ms also exceeded 20%. The final benchmark is run with `npm run test:performance`. The feature's packaged test measures input-to-observed-rate latency over 15 real keypresses and checks that disabling the feature removes its registration. The first measured input run had a 6.3 ms median and 10.8 ms p95. The isolated media script is about 22 kB of minified code.

In a separate no-media HTTP fixture, CDP reported no additional script time in 1.2 seconds of steady idle with the feature on or off. Across 16 batches replacing 1,000 hidden DOM nodes each, median and p95 script time were under 0.02 ms with the feature off and 2.0 ms and 3.8 ms with it on.

The browser fixture exercises the shipped code with isolated local site grants. It covers the arrow defaults and typing, toolbar changes, the indicator, unavailable actions, profile import, pathname boundaries, switching site modes, and same-origin and permitted cross-origin media frames. A separate disposable profile verified the two rate arrows on a public YouTube video. Keep the old extension available during rollout for sites that use a custom player.
