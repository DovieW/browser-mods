# Performance baseline

For the separate native DOM/Preact/React/Redact experiment, see [UI runtime results](performance/ui-runtime-2026-11-16.md). Those fixtures are not the production popup and their timings must not be compared directly with the architecture baseline below.

The architecture refactor is compared with commit `3bf1b0a`, before the runtime extraction. Measurements used disposable profiles and fictional local tab data; no live browser or user content was accessed.

## Method

Three alternating before/after runs, each launching Chromium 153.0.8010.12 on Linux, Intel Core Ultra 9 285H, Node v26.13.1. Each run opens the popup 15 times and waits for usable command rows. The first popup is reported separately; the remaining 14 supply warm percentiles. Each tab-size fixture executes 25 copy-links operations against the stateful browser mock. The table shows medians across the three runs. Browser launch time includes browser overhead and is not an isolated worker-start metric.

| Metric (ms)                         | Before |  After |
| ----------------------------------- | -----: | -----: |
| First popup                         | 182.85 | 153.39 |
| Warm popup p50                      |  87.79 |  87.60 |
| Warm popup p95                      | 110.48 | 112.27 |
| 500 synthetic tabs: copy links p95  |   3.84 |   3.30 |
| 1000 synthetic tabs: copy links p95 |   3.32 |   3.21 |

Warm popup latency is broadly unchanged; these samples do not establish a general speed improvement. Cold timings vary between runs. No repeatable regression crosses both the 20% and 20ms review thresholds. Raw measurements are in [2026-11-16.json](performance/2026-11-16.json); [before](performance/before-median.json) and [after](performance/after-median.json) summaries can be compared with the CLI.

## Repeat

The configurable screenshot label adds one synced settings read to each labeled capture and no recurring work. Plain single-tab captures skip that read and reuse the original PNG. Split View still stitches the two panes for both commands. Both use the existing capture permissions and clipboard cleanup. In one before/after benchmark against the original Split View implementation (`ea156de`), first popup time was 151 to 166 ms and warm p95 was 106 to 95 ms. The benchmark does not time screenshot rendering.

```sh
npm run test:performance
MODS_BENCH_OUTPUT=/tmp/mods-current.json npm run test:performance
npm run performance:compare -- docs/performance/after-median.json /tmp/mods-current.json
```

Compare only matching hardware/browser/Node conditions. `MODS_BENCH_EXTENSION` and `MODS_BENCH_HARNESS` select a separately built baseline checkout. The comparison command flags meaningful regressions for repeated investigation; do not treat a single noisy sample as a release verdict. CI records a fresh benchmark artifact, not a cross-hardware comparison against this laptop.

## Unified popup and Options navigation

Three alternating before/after runs on the same Linux machine with Chromium 153.0.8010.12 used the standard 15-load fixture. Medians across runs were 157.8 → 157.0 ms for the first popup, 77.7 → 90.0 ms for warm p50, and 102.2 → 103.8 ms for warm p95. The repeated measurements stayed below the latency review threshold. An initial standalone post-change run measured 243.1 ms for the first popup. The alternating runs did not reproduce that result.

Gzipped popup JavaScript grew from 35.1 to 64.7 KiB. The Radix dropdown is loaded only in the popup. Options moved from 37.9 to 38.6 KiB and the launcher from 35.0 to 33.7 KiB. The worker still contains neither Redact nor Radix. The navigation adds no permissions, polling, or persistent page scripts. The popup menu unmounts with the popup, options listeners detach with their view, and the in-page palette retains its on-demand lifecycle. The contextual controls in the workflow fixture do not ship.

## WXT build migration

One before/after pair on the Kubuntu IdeaPad used Chromium 153.0.8010.12, Node 26.13.1, and the standard 15-load popup fixture. The first popup measured 181.0 → 166.6 ms, warm p50 measured 88.5 → 84.1 ms, and warm p95 measured 128.5 → 101.2 ms. A later WXT run measured 208.8, 93.6, and 102.1 ms respectively. Both WXT runs stayed below the regression threshold against this baseline. These samples do not establish a speedup.

The packaged manifest comparison verifies the same permission set, content-script registration, and background entrypoint. WXT and DevTools run outside the extension, Redact stays in the UI, and the existing runtime listeners retain their lifecycle. The migration adds no polling, keepalive, or persistent page code. The benchmark does not measure idle CPU or memory.

## Remote Desktop session check

The enabled RDP helper checks the configured, focused portal when its desktop control is ready. The desktop query uses the existing Native Messaging grant and runs once per eligible browser event. It adds no native process, polling, or listener on unrelated tabs or while idle. It returns only a boolean.

On the Kubuntu IdeaPad with Remmina connected via RD Gateway, 20 framed requests through freshly launched helper processes measured p50/p95 of 2.2/2.5 ms for version 0.1.0, which rejected the new request, and 18.6/21.2 ms for version 0.2.0, which detected the connection. This measures the native round trip outside Chrome. The browser fixture covers repeated activation, suppression, and download after disconnect. Windows compilation and release checks are separate from live desktop measurements.

## Expandable Options sidebar and curated popup

Three alternating before/after runs on the Kubuntu IdeaPad compared `8301f5d` with the curated popup. Chromium 153.0.8010.12 and Node v26.13.1 opened each build 15 times with the same four actions visible. Across those runs, medians were 204.0 → 146.0 ms for first open, 96.4 → 96.0 ms for warm p50, and 123.6 → 108.4 ms for warm p95. One standalone run flagged a warm p95 of 134.1 ms against the initial baseline of 107.0 ms. The alternating runs had no warm p95 above 124.2 ms on either build. The unpacked build went from 395.3 to 311.5 kB after removing the popup row menu and Radix dependency.

The popup reads its ordered sync preference and only looks up the active tab when a contextual item is enabled. Its storage listener detaches when the popup closes. Inline tab-switching settings listen for changes only while their pane is open. The redesign adds no permissions, polling, or persistent page code. The benchmark measures popup rendering and does not cover contextual tool latency or idle memory.

## Link opening rules

On the Kubuntu IdeaPad with Chromium 153.0.8010.12, 15 alternating clicks to the same local destination measured 69.5 ms p50 and 92.6 ms p95 for Chrome's native Ctrl-click. A plain click routed to a background tab measured 71.6 ms p50 and 86.1 ms p95. Both timings include Playwright dispatch and destination navigation. An earlier build measured a slower routed p95. The revised handler reads the current tab and rule storage concurrently. Repeat the local comparison with `MODS_LINK_RULES_PERF=1 node tests/link-rules-browser.cjs` after a build. These runs cover warm background-tab clicks and leave cold wake and large browser sessions unmeasured.

With no rules the package registers no page scripts. Adding a source makes one query for matching open tabs and injects in batches of 16 while skipping tabs Chrome reports as frozen or discarded. Eligible tabs attach click listeners for capture and bubbling, plus a storage change listener. Capture handles declared new-tab links and recognized Gmail safety links before site handlers. A matching click that needs an override checks the live source and uses one Chrome tab operation. Removing the last eligible source unregisters the script and detaches existing listeners. The packaged fixture verifies registration scope and teardown, and an unchanged-manifest smoke test confirms a saved all-websites rule has no effect without a grant.

The standard 15-open popup benchmark with no rules stayed below the review thresholds. On the same Chrome build, first open was 135.6 → 135.5 ms, warm p50 was 79.8 → 89.3 ms, and warm p95 was 106.0 → 124.4 ms in one before/after pair.

After adding the capture listener, 15 alternating warm clicks measured 71.9 ms p50 and 87.8 ms p95 for native Ctrl-click, and 70.4 ms p50 and 89.9 ms p95 for routed background opens. The packaged fixture covers sites that open their own tab or stop click propagation and checks that Gmail's safety URL is the address sent to Chrome.

An initial popup comparison flagged first-open latency. Three alternating repeats had medians of 120.5 → 127.8 ms for first open, 89.5 → 83.0 ms for warm p50, and 102.8 → 120.2 ms for warm p95. The repeated comparison stayed below the review thresholds.

Per-rule placement reuses the live source tab’s index and pin state. Positioning at a group boundary queries only that group’s members. Joining or leaving a group requires a second tab operation when Chrome's initial placement differs from the rule. The controls reuse the existing Options select component. Placement adds no permissions, listeners, or idle work.

One popup comparison flagged warm p95. In three alternating repeats with Chromium 153.0.8010.12, the median first open was 195.1 → 175.7 ms, warm p50 was 104.2 → 96.5 ms, and warm p95 was 116.4 → 131.1 ms. The repeated medians stayed below the review thresholds.

In a separate before/after pair on the same Chromium version, 15 warm routed clicks measured 76.3 → 68.7 ms p50 and 85.3 → 104.2 ms p95. These timings include click dispatch and destination navigation. Native Ctrl-click p95 varied from 146.9 to 86.5 ms across the same pair. The samples cover default placement next to an ungrouped source tab.

## Shadcn form controls

Three alternating runs on the Kubuntu IdeaPad with Chromium 153.0.8010.12 opened the Link opening rules pane 15 times per build. A test-only browser timing mark recorded when **Add rule** appeared. Medians were 112.4 → 142.4 ms for the first open, 74.4 → 77.5 ms for warm p50, and 101.7 → 106.8 ms for warm p95. One warmed run had a 197 ms p95. The first-open median exceeded the review threshold. The added cost was concentrated in the first open, and the new controls passed the keyboard, focus, selection and save checks without startup placeholders.

The gzipped Options entrypoint grew from 8.1 to 40.2 kB. The new Radix code is scoped to that entrypoint. The standard 15-open popup comparison measured first open 116.2 → 123.4 ms, warm p50 78.2 → 83.0 ms, and warm p95 95.4 → 100.7 ms. The update adds no background listeners, host access or recurring page work. Dropdown focus and positioning run while the list is open.

The searchable toolbar item picker increased the unpacked Options script from 118.50 to 138.13 kB. The menu mounts on demand and searches the local command catalog without listeners or recurring work while closed. On the Kubuntu IdeaPad with Chromium 153.0.8010.12, the standard 15-open popup fixture measured 148.8 → 134.1 ms for first open, 82.2 → 90.0 ms for warm p50, and 109.2 → 114.8 ms for warm p95. The popup comparison stayed below the review thresholds.

## Automated protections and limits

- Lifecycle tests verify zero recurring tab queries/writes/injections during idle quiescence and removal of runtime listeners on disposal.
- Shortcut-service tests verify unchanged observations do not write storage; failed sync retries preserve local intent; concurrent requests do not duplicate history.
- Architecture tests reject forbidden dependencies and direct APIs in pure code. Build guards reject DOM/UI inputs in the worker and any test bridge in shipped bundles.
- Packaged browser checks cover real interactions and behavior preservation. White-box tests use a bridge only in disposable instrumented fixtures.

This is an initial baseline, not a full browser profiler. Synthetic tab timings do not measure renderer memory or the cost of 1000 live pages. These runs do not establish long-session heap stability, precise idle CPU usage, or page-observer cost. Existing media pausing injects only on demand; future persistent page scripts need their own realistic workload, retention and disabled-state tests. No new persistent polling or page observers were introduced by this refactor.

## TanStack and Zod adoption in 0.8.9

One before/after pair on the Kubuntu IdeaPad with Chromium 153.0.8010.12
and Node 26.13.1 used 15 shortcut-only popup opens per package. The cold open
measured 139 → 161 ms, warm p50 105 → 103 ms, and warm p95 131 → 135 ms.
The first-open result is one observation per build. The existing 500- and
1,000-tab mock command fixtures stayed under 5 ms p95 in both builds.

The dashboard fixture seeded 40,320 metric samples at 15-second intervals in
a disposable helper directory. Selecting 7 days and waiting for the loaded
charts took 1.26 s on 0.8.8 and 1.08 s on 0.8.9, including native history
loading. Twenty successive pointer moves followed by an animation frame took
34 ms p95 and 40 ms p95 respectively. Both are single runs. The new build
linked all five chart readouts and supported keyboard time navigation. Dense
plots retain minimum and maximum values per time bucket and split at missing
values or recording gaps. The readout and JSON export use the recorded data.

The Tab Discarder browser fixture feeds 1,000 synthetic rows through the
normal Options screen, checks that it mounts fewer than 19 rows, and verifies
sorting and offscreen selection. Charts load with the dashboard. Table,
Virtual and Form load when their settings pages open. Hotkeys activates with
palette search, and backup validation loads on import. The worker validates
command messages with Zod Mini. There are no new permissions, polling, or
tab-wide observation. Idle CPU and memory were not measured.

Run the week fixture after building, with an existing Linux desktop helper
binary. The fixture installs the binary only into its disposable profile.

```sh
PERF_TEST_HELPER="$PWD/native/shortcut-helper/target/release/browser-mods-helper" \
  PERF_TEST_WEEK=1 node tests/performance-browser.cjs
```

## Toolbar error expiry in 0.8.15

Three alternating IdeaPad runs compared the signed 0.8.14 package and the
0.8.15 build with Chromium 153.0.8010.12 and 15 shortcut-only popup opens
per run. Median first open was 128.9 → 125.2 ms and median warm p95 was
109.5 → 108.4 ms. The popup opens one lifetime connection and sends a
close notification. The worker uses one timeout for a pending error,
restores it from session storage when needed, and does no idle polling.

## Toolbar script inspection

Page scripts adds a static toolbar button and scans on demand in the Page
rules pane. Each scan checks one main frame and collects up to 64 distinct
HTTP(S) script URLs. The pane holds those results in memory and filters them
locally. Blocking a URL reuses the Page rules host grants, validation, and
declarative network rules. The pane’s existing storage subscription ends
when it closes.

Three alternating runs compared the `46c7762` build with the script picker
on the Kubuntu IdeaPad using Chromium 153.0.8010.12 and Node v26.14.0.
Each run opened the shortcuts popup 15 times. Median first-open times were
170.7 → 176.4 ms, warm p50 was 122.9 → 118.4 ms, and warm p95 was
141.6 → 159.8 ms. The repeated medians stayed below the review threshold.

## Mixed link, URL and page workload

`npm run test:browser` runs the mixed fixture against the unmodified package.
Its disposable Chromium profile starts with optional grants representing prior
approval. The browser APIs report, revoke, and restore those grants. A local
link opens a background tab, redirects, strips a query parameter, and lands on
a page with selectable text, a cross-origin frame, and a script from the other
origin. The fixture checks the Rules preview against the browser, shared-grant
revocation, back/forward-cache restoration, and a link action after an
observed service-worker stop.

After a build, run the timing variant with the same fixture and grants.

```sh
MODS_MIXED_REPORT=/tmp/browser-mods-mixed.json node tests/mixed-workflows-browser.cjs
```

Set `MODS_MIXED_EXTENSION` to compare another unpacked build. The fixture
alternates the rules and highlighting enabled, disabled, disabled, and enabled,
six visits per phase. It measures click through destination load and the same
two-animation-frame selection endpoint in each mode. It also counts worker
starts in two 1.5-second idle windows per mode after confirmed worker stops.
This samples short-session latency and unsolicited wakeups. Long-session
memory and CPU require a separate workload.

One paired run compared the pre-change 0.9.2 working build and the sweep on the
Kubuntu IdeaPad with Chromium 153.0.8010.12. Times are in milliseconds.

| Workload                               | Before p50 | After p50 | Before p95 | After p95 |
| -------------------------------------- | ---------: | --------: | ---------: | --------: |
| Click to load, enabled                 |      173.3 |     186.5 |      213.5 |     207.9 |
| Click to load, disabled                |      160.6 |     168.6 |      182.0 |     211.1 |
| Selection through two frames, enabled  |       18.3 |      16.2 |       65.1 |      29.3 |
| Selection through two frames, disabled |       29.6 |      19.6 |       79.3 |      31.2 |

Each mode had zero worker wakeups during the idle windows. The separate
15-open popup benchmark recorded 148.8 → 173.7 ms on first open,
116.9 → 111.6 ms at warm p50, and 151.2 → 125.4 ms at warm p95.
The pair passed the repository's performance comparison. Small samples can
move with browser scheduling, especially the p95 of 12 visits.

## Tab loading, site themes, video and meeting workflows

Three alternating pairs compared the pre-batch 0.9.2 build and the completed
local build on the Kubuntu IdeaPad with Chromium 153.0.8010.12. Each disposable
profile opened the popup 15 times. Across the three pairs, the median first
open changed from 181.9 to 191.0 ms, warm p50 from 127.5 to 132.6 ms, and warm
p95 from 163.0 to 160.9 ms. No median crossed the review thresholds. One
candidate first open measured 258.5 ms. Its other two first opens were 186.1
and 191.0 ms. Background JavaScript grew from 220.5 to 255.0 kB, or 67.4 to
78.6 kB gzipped.

Tab-load protection reads Chrome's loading state when admitting a background
navigation or reload. Deferred work uses a finite timer for the hold and a
one-shot recovery alarm. Idle and disabled operation use no polling, recurring
alarms or tab-wide scans. Closing a waiting tab cancels its navigation. The
fixture held a server response open, observed a queued placeholder, released
the first response and verified the hold still elapsed before the next request.
A second burst repeated the check after a forced worker stop and confirmed
that the queued request ran once when Chrome resumed the worker.

The optional menus and playlist destination do work when selected. Brightness
checks sample nine viewport positions. Saved theme rules run once on granted
origins. Video saves inspect the selected page on demand and stream one
segment at a time into the selected output. The HLS fixture wrote playable
H.264 and AAC in both MP4 and MPEG-TS and decoded from a seek point.

Meeting capture starts with a user action. Tab audio is processed in six-second,
192 kB PCM blocks, bounded to four blocks in the browser queue. The native
desktop recorder uses a bounded channel and stops on request or disconnect.
The Chrome session retains at most 180 kB of transcript. Native HTTP
dependencies increased the optimized Linux helper from about 1.59 to 4.44 MB.
Thirty alternating runs of the existing native status request measured
2.35 to 2.54 ms median. The local key checks and isolated silent desktop
capture used the actual compiled helper. Browser fixtures used synthetic audio
and fixture responses for cloud requests.

## URL rules on loaded tabs

Three alternating comparisons of 0.10.0 and the 0.10.1 candidate on the Kubuntu IdeaPad used
Chromium 153.0.8010.12 and 15 popup opens per disposable profile. Across the
three runs per build, median first open was 167.6 to 175.1 ms, warm p50 was
119.3 to 121.6 ms, and warm p95 was 150.2 to 146.9 ms. No median reached the
review threshold.

One manual run queries loaded tabs once using the saved site's address
pattern. It matches addresses locally, then sends only matching updates
through the existing Tab-load protection. The browser fixture opens
two matching tabs and one nonmatching tab and observes a single load in
progress at a limit of one. A cold activation reads saved rules once.
Warm activations with the feature off make no rule-specific Chrome API calls.
There are no new timers or page observers.

## Pin rules in 0.10.3

Three alternating pairs on the Kubuntu IdeaPad used Chromium 153.0.8010.12
and 15 popup opens per disposable profile. Median first open moved from
165.5 to 175.9 ms, warm p50 from 118.3 to 116.8 ms, and warm p95 from
133.6 to 146.8 ms. No median crossed the review threshold.

The focused Chrome test checked the Options editor, pinning already-open
tabs, a new navigation, and a tab activation after worker suspension.
In a mocked 500-tab workload with 50 matching tabs in the test browsing
mode, 20 bulk runs used one tab query each. The median was 0.65 ms and p95
was 1.84 ms, excluding Chrome’s IPC and tab-strip UI. Warm events with no
rules enabled for the trigger perform no pin-specific Chrome calls.

### Page scripts inspection, 0.12.8

The inspector searches the bounded scan in memory, renders twelve results per page, and mounts one expanded analysis. It uses Redact, the shared search input, and local text formatting. Pagination bounds the rendered list without a virtualization or Markdown dependency. Opening a row and filtering the list perform no browser scan, network request, or storage write. The change adds no permission or background activity.

In packaged Chromium 153.0.8010.12 on the Kubuntu IdeaPad at 1280 × 900, the same long fixture answer with its fingerprint visible used a 1,646 CSS-pixel row in 0.12.7. Its metadata column measured zero pixels wide. In 0.12.8 the row used 556 pixels and the fingerprint had 812 pixels of width. These are single layout measurements. The browser fixture also checks a 390-pixel viewport, batch results across pages, and keyboard access. AI responses in the fixture come from a local mock.

### Options reordering and Page Scripts AI Search in 0.12.16

The toolbar and palette editors attach drag listeners only while their lists are mounted. Pointer tracking schedules animation frames during a drag and removes them on release, cancellation, or unmount. Each successful reorder writes the existing profile setting once. The shared component adds about 5.7 kB to the Options entrypoint. The popup and worker gain no drag listeners.

The packaged shortcut-layout benchmark used 15 popup opens per build in Chromium 153.0.8010.12 on the IdeaPad. From the 0.12.15 release to the 0.12.16 build, first open measured 181 and 183 ms, warm median 108 and 124 ms, and warm p95 136 and 148 ms. The packaged Options fixture covers drag in both lists, a cancelled drop, a keyboard move, and an editor filtered to matching actions.

AI Search work starts on submit and stops on cancel. Its session caps tool execution at 64 calls and 32 rounds, with 64 KiB of source and 160 KiB of tool output, reserving a final answer. The packaged Page Scripts test checks the final answer after parallel batches cross the tool limit on Responses, and checks ordinary tool calls on Chat Completions.

### AI provider routing and key recovery in 0.12.23

The URL override is read with the existing profile settings. It adds no listener, background work, or manifest permission. AI Assistant uses the existing site access control for the selected endpoint. Key recovery checks the old device slot only when the current slot is empty and the selected profile owns the legacy settings. Keys already saved under a current profile use the existing read path.

In one packaged benchmark per build on the IdeaPad, first popup open went from 165 to 170 ms, warm median was 35 ms in both builds, and warm p95 went from 39 to 41 ms. The 500- and 1,000-tab copy-link workloads stayed within the review thresholds. The popup benchmark measures incidental impact. The packaged profile and assistant tests separately verify key recovery and routing through a loopback gateway.

### Assistant conversations and service tier in 0.12.24 and 0.12.25

Conversation storage adds one deletion attempt per separate provider response copy, in batches of up to four, with an eight-second cleanup limit. The live compatibility probe completed two responses and removed both copies and the test chat in 7.5 seconds. That duration includes model inference and network traffic. The service-tier selector reuses the existing sidebar preferences read, listens for changes while the panel is mounted, and cleans up its listener on unmount. Changing the tier updates one device setting and makes no provider call.

One packaged shortcut-layout benchmark per build on the IdeaPad measured first popup open at 170, 167, and 185 ms for 0.12.23, 0.12.24, and 0.12.25. Warm p95 measured 41, 41, and 42 ms. Neither comparison crossed the review thresholds for the popup or synthetic tab workloads. The browser fixtures separately verify the service-tier control at 320 CSS pixels, reload persistence, and isolation from Page Scripts.
