# Tab Discarder

Move the manual workflow from [Dovie's Tab Discarder](https://github.com/DovieW/dovies-tab-discarder) into Browser Mods. The Options pane shows loaded and discarded web tabs and previews combined filters by window, hostname, URL, title, group and tab state. Users can choose arbitrary rows or all eligible matches. The existing highlighted-tab shortcut keeps its original command and behavior. The old toolbar count badge stays in the archived version. The new panel shows the counts beside the selection.

The feature uses Browser Mods' existing tabs and tab groups permissions. The private Options view reads a snapshot on open, explicit refresh or completion. It renders up to 40 rows at a time. Only the existing command worker can execute the batch. It validates the previewed tab IDs, URLs and windows, keeps normal and incognito windows separate, and rechecks each tab's eligibility before unloading. Capture, navigation and Chrome protections stay in force. Active or pinned tabs and tabs playing audio require explicit inclusion. The worker uses up to four concurrent discard operations and confirms successes against Chrome's returned tab IDs and a final snapshot.

Chrome keeps an active tab in each window. When the planned batch includes it, Browser Mods rechecks the active tab, then uses an unselected loaded tab or creates a blank tab. It keeps the original tab entries and grouping. Web page memory, including unsaved fields, can be lost when Chrome unloads the page. [Chrome Tabs API](https://developer.chrome.com/docs/extensions/reference/api/tabs#method-discard)

Filters and previewed URLs are held only in memory. There is no content script, persistent observer, new permission, new dependency or polling. The packaged check covers filtered selection, the original tab, multiple windows, pinned and grouped targets, blank-tab fallback, and a URL changed after preview.

A 500-tab synthetic run over five windows used 25 measured batches after one warm-up with the stateful tabs mock. It took 2.23 ms p50 and 4.08 ms p95 in the Kubuntu IdeaPad's Node process. Each batch made seven tab queries, 500 last-moment tab lookups and 500 discard calls, with a maximum of four discard calls in flight. These numbers describe runtime orchestration, separate from Chrome's actual unload latency and memory recovery.

One before/after run of the standard 15-open popup fixture on Chromium 153.0.8010.12 measured 137.3 → 122.2 ms for the first open, 80.3 → 81.1 ms for warm p50, and 101.0 → 94.7 ms for warm p95. All comparisons were within the review thresholds.

## Hostname actions

Two assignable actions unload matching tabs across all normal windows in the active browsing mode. One matches the current hostname exactly and the other includes its subdomains. Both explicitly include matching active, pinned and audible tabs. The worker captures the invoking tab, checks that it is still current, then selects targets from the same cross-window snapshot used by the batch. It reuses the existing per-tab rechecks, focus fallback and concurrency limit. The actions add no permissions, background listeners or idle work.

In 25 alternating synthetic runs on the IdeaPad, both the manual batch and the hostname action unloaded 250 of 500 tabs across five windows. The already selected manual batch measured 9.1 ms p50 and 36.5 ms p95. The hostname action, including source checks and target selection, measured 9.6 ms p50 and 34.3 ms p95. This measures orchestration in the stateful mock.

Initial popup samples triggered timing review. In three alternating repeats after the browser regression suite finished, the median first-open, warm p50 and warm p95 were 155.8 → 137.2 ms, 101.9 → 108.2 ms, and 129.7 → 125.6 ms. All three medians stayed below the review thresholds on Chromium 153.0.8010.12.
