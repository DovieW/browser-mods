# Browsing workflows in 0.9.0

This release adds ten workflows to the existing extension. Each starts from Options or the command palette. Existing command IDs and the Tab Discarder settings link carry forward.

| Workflow                     | Entry point and repeat use                                                                                                                                                          | Permission and lifecycle                                                                                                                                                                                                                                                                                      |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Background link opening      | **Link opening rules** has a global default and exact source-site overrides. Matching link opening rules and explicit Chrome gestures take priority.                                | Grant HTTP and HTTPS access to the matching source. The existing link-routing script handles standard new-tab links. On removal or revocation it detaches from excluded pages.                                                                                                                                |
| Automatic redirects          | **URL rules** accepts exact addresses, URL prefixes, and domains with optional subdomains. Preview a rule, save it, then browse normally.                                           | Chrome applies declarative rules to main-frame GET requests on granted sites. Scope and priority are compiled before use. The worker reconciles on permission changes and validates redirect chains before saving.                                                                                            |
| Automatic URL stripping      | **URL rules** can remove named query parameters or the whole query. Named rules can keep specific keys. Rules can exclude domains and their subdomains.                             | Uses the same Chrome rules and opt-in grants. Chrome retains the other query entries when removing named parameters. Preview runs locally and sends no request.                                                                                                                                               |
| Reload and activate tabs     | **Tab Discarder → Tab action → Reload or activate** reuses the existing filters and selection. Reload works in place. Activate focuses one tab and wakes it if Chrome discarded it. | Uses existing tab access. A reload verifies each tab's address, window, and browsing mode. Captured and in-flight tabs are skipped.                                                                                                                                                                           |
| Scheduled refresh            | In **Reload or activate**, select a loaded tab and set an interval from 30 seconds to 24 hours. Manage up to 20 schedules in the same panel.                                        | Regular-window jobs live in extension session storage and use one Chrome alarm. Closing or replacing a tab cancels its schedule. A different address retires it when next checked. Discarded, frozen, captured, and loading tabs skip a turn. Sleep advances the deadline without replaying missed intervals. |
| Tab groups                   | Search **Find tab groups** in the palette, then enter part of a group's name. Jump to the group or open a new tab in it.                                                            | Reads open normal-window groups only while the picker is open and keeps browsing modes separate. A shared title or URL flags possible duplicates. Operations verify the group and target window again before switching.                                                                                       |
| Tab deduplication            | **Tab Discarder → Tab action → Review duplicates** filters by identical full URL. Select copies and confirm closure.                                                                | A batch rechecks eligibility and a surviving copy before closing each tab. Active, pinned, audible, loading, and captured tabs are protected.                                                                                                                                                                 |
| Instant Bookmark             | **Quick Bookmark** lets you choose a folder. Run **Instant Bookmark** from the palette or assign its shortcut. Repeat saves keep one bookmark at that address in the folder.        | Uses optional bookmark access and a local folder ID. The active tab and folder are validated before a save. Saving from private windows is disabled.                                                                                                                                                          |
| Selection highlighting       | **Selection highlighting** supports a site list or all websites with exclusions and case and whole-word matching. Select text to see matches.                                       | Scripts run only on granted sites and frames. CSS Highlights preserve DOM structure and selection. The text index is bounded and built only with a selection. Clearing or disabling detaches range and mutation work. Selected text stays in the page.                                                        |
| ChatGPT responding indicator | **ChatGPT tabs** adds `◌` to the title while the composer shows a stop control. The normal title returns when it clears.                                                            | Uses optional `chatgpt.com` access and observes the composer and title. It stores only the device preference and grant state. Disabling it detaches observers and restores the title it owns.                                                                                                                 |

Standard anchor links are the first scope for background opening. Script-created windows and forms stay with Chrome. Browser Mods can apply the saved rules on open matching pages. URL cleanup covers query strings. Prefix-based parameter removal and fragment and path edits remain separate work. The picker lists open tab groups. Chrome-owned closed or synced groups remain a separate investigation.

The load-protection prototype stays on the roadmap. Calling Chrome discard on a tab that was still loading destabilized the disposable Chromium profile. A separate probe also failed while programmatically reloading a discarded tab. Reload in place is limited to loaded tabs, and the existing Chrome activation action handles selection of a discarded tab.

No runtime dependency was added. The settings panels load on demand in Options. The platform guidance for forms and CSS Custom Highlights came from Modern Web Guidance. Chrome owns the network transforms and alarms. [Declarative rules](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest) · [Tab groups API](https://developer.chrome.com/docs/extensions/reference/api/tabGroups) · [Tab API](https://developer.chrome.com/docs/extensions/reference/api/tabs) · [Alarms API](https://developer.chrome.com/docs/extensions/reference/api/alarms)

## Performance and lifecycle

The first comparison found a 58 ms higher median first popup open. The final build skips initial reconciliation for these device-local features on a fresh install. It still restores configured features after Chrome starts or the extension updates. Refresh schedules now react to changes to the disabled-feature list. They use a single alarm when scheduled, and each batch checks its live tabs before acting.

Three alternating clean profiles per build on Chromium 153.0.8010.12 and Node 26.14.0 used 15 opens each with the shortcut-only popup. Figures are medians across profiles, in milliseconds. The baseline is 0.8.28 at `7cf08bd`. One candidate profile had a 110 ms warm P95. The other two were 41 ms and 39 ms.

| Workload                         | 0.8.28 | 0.9.0 |
| -------------------------------- | -----: | ----: |
| Launch and worker readiness      |  179.8 | 174.0 |
| First popup open                 |   57.3 |  62.0 |
| Warm popup P50                   |   31.6 |  34.1 |
| Warm popup P95                   |   39.9 |  40.8 |
| Copy links, 500 mock tabs, P95   |    1.1 |   1.5 |
| Copy links, 1,000 mock tabs, P95 |    2.7 |   3.0 |

The unpacked package grew from 2,075,420 to 2,167,110 bytes. The worker grew from 174,144 to 201,464 bytes. Selection highlighting and ChatGPT activity add 18,669 and 2,804 bytes of JavaScript respectively, loaded on opted-in pages. Fresh installs register neither content script and install no URL rules. Selection highlighting caps each frame at 6,000 text nodes, 300,000 characters per pass, and 600 highlights. It observes changes only while there is a selection. ChatGPT activity coalesces composer and title changes and removes its observers when disabled. Packaged fixtures exercise both cleanup paths.

## Verification

The packaged workflows exercised real navigations and a Chrome alarm, group actions across windows, repeat bookmarking, focus preservation, and selection highlighting on a changing page. The ChatGPT indicator ran against two simulated ChatGPT tabs in disposable Chromium. A signed-in ChatGPT session remains unverified. URL Rules and Tab Actions were inspected in the packaged Options UI, including URL Rules at a 450 px viewport.

## ChatGPT composer compatibility in 0.9.1

ChatGPT's current composer identifies its form with data attributes and labels its streaming button **Stop**. Browser Mods recognizes that control within matching forms and still supports the older stop buttons. It observes the composers and their direct ancestor changes. When there is no composer, it looks for newly mounted composer elements in inserted subtrees. The indicator ignores hidden controls, preserves the latest ChatGPT title, and allows a one-time 200 ms grace period when the controls disappear during a redraw. A visible Send or Voice button clears it immediately. The Chrome fixture exercises the old and current markup, an unrelated Stop button, hidden copies, a composer replacement, a complete unmount and remount, background tabs, and disabling the feature. [ChatGPT composer](https://chatgpt.com/cdn/assets/startup-v2/optimized/assets/337882.38be049a4e.js) · [Button rendering](https://chatgpt.com/cdn/assets/startup-v2/optimized/assets/7078.94e861d157.js) · [CSS visibility](https://drafts.csswg.org/cssom-view/#dom-element-checkvisibility)

Across three alternating profiles per version and 15 shortcut-only popup opens per profile on Chromium 153.0.8010.12, the median first open was 65.7 ms in 0.9.0 and 54.6 ms in 0.9.1. Median warm P95 was 38.7 and 41.6 ms, with a 109.5 ms outlier in one candidate profile. The popup and worker bundles matched byte for byte. The opt-in content script grew from 2.8 to 4.3 kB.

## URL rules for loaded tabs

Keep this in the URL rules editor. The per-rule **Run on open tabs** action
looks up loaded tabs in the Options tab's browsing mode. **Also run when a
loaded tab becomes active** checks the selected tab on a Chrome activation
event. Existing rules default to navigation-time behavior.

Both actions use the same matcher, exceptions and site grants as the URL
preview and network rules. The bulk action goes through Tab-load protection.
Before a queued navigation starts, Browser Mods rechecks the tab's address,
the rule, and its site grant. Disabling or removing a rule stops its pending
updates. The worker caches the activation rules until settings change and
reads tab state only when an enabled rule has opted in. There are no new
permissions, dependencies or page scripts.

The Chrome fixture exercises running a saved rule on two loaded tabs, pacing
at the load limit, selecting a loaded tab after worker suspension, and
disabling the rule. The Options page uses the existing form controls and a
live result message. [Performance record](../performance.md)
