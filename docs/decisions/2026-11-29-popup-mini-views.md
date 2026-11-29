# Toolbar popup mini views

The toolbar is a personal layout of selected mini views and shortcut buttons. Options shows inert samples using the toolbar’s rendering components. Each view has a saved initial size and a temporary disclosure control in the popup. The editor supports keyboard reordering and native drag and drop. It uses the existing Redact, Radix and cmdk patterns without a new dependency.

Keep the ordered popup identifiers in the existing sync field and store initial sizes alongside them. Load old backups with optional sizes. Older toolbar links and playlist displays retain their previous presentation until edited. The picker adds new views compact unless the user chooses expanded.

The popup loads its mini-view renderer and browser data adapter only when a view is selected. Context changes invalidate snapshots and discard confirmations. Media refreshes on existing tab events and coalesces updates within 150 ms. The Performance mini view reads one recorder snapshot through the existing native grant and closes the connection. Preview data never uses browser or native access. All listeners and pending reads belong to the popup lifetime. The implementation uses existing permissions and adds no persistent listeners or page scripts.

The worker accepts an unload confirmation from the private popup only with the matching active source tab, exact URL, and valid window or hostname scope. It retains ordinary target protection for active, pinned, audible, loading and Chrome-protected tabs. Batch execution rechecks the previewed targets. Options keeps its existing batch path. Bookmark search uses the existing picker and optional grant.

## Startup measurements

Measured with disposable profiles on Chromium 153.0.8010.12, Node 26.13.1 and an Intel Core Ultra 9 285H. Each run measured one first open and 14 warm opens. The shortcut-only row uses the median of three runs per build, alternating the run order. The baseline is `1182270`.

| Layout                | First open, before → after | Warm P50, before → after | Warm P95, before → after |
| --------------------- | -------------------------: | -----------------------: | -----------------------: |
| Empty toolbar         |           177.1 → 161.4 ms |         106.5 → 105.2 ms |         150.0 → 151.6 ms |
| Shortcut buttons only |           157.7 → 157.7 ms |          97.9 → 106.2 ms |         131.4 → 126.9 ms |
| Six expanded views    |             254.6 ms after |           139.9 ms after |           210.9 ms after |

The six-view run waits for all six summaries with the desktop helper permission off. Opening an equivalent layout has no baseline in the previous toolbar. The first implementation loaded the renderer eagerly and crossed the startup review threshold in one shortcut-only run. Once the renderer was deferred, neither comparable layout crossed both the 20 ms and 20% thresholds in the measurements above. These samples measure time to visible content. They do not establish memory usage or long-session responsiveness.

## Editor layout refinement

The editor uses aligned rows and puts the preview below the list on narrow windows. It reuses the existing controls and sample renderer without adding dependencies. A repeat of the 15-open shortcut-only benchmark against `c2062ab` measured 145.9 → 149.5 ms on first open, 84.0 → 82.6 ms for warm P50 and 103.5 → 95.1 ms for warm P95. The packaged editor fit at 390, 960 and 1400 pixels with both shortcut buttons and mini views selected.

## Toolbar actions

Mini views surface frequent actions in the toolbar. The settings preview uses inert samples. Tab switching exposes recent history and window switching. Media supports pausing a single playing tab through the same permission-gated media script used for pausing all tabs. Middle-click search can change the gesture state using its existing website grant. The link-rules action opens a draft scoped to the source origin and leaves saving and access approval in the existing editor. Unicode warning remains informational. RDP and playlist controls are available on supported pages.

Tab Discarder previews the exact targets for the window, hostname, hostname and subdomains or all normal windows in the same browsing context. A separate current-tab preview can include its active source. The worker permits that exception only for the exact source tab. All scopes protect pinned, audible, loading, captured and Chrome-protected tabs. The full Tab Discarder remains available for advanced filters and opt-ins.

Performance exposes the existing profiler and can start, pause or resume the recorder. The recorder command reads current settings from the helper, requests a mode change and disconnects on completion, popup teardown or timeout. A new snapshot is read after the change or on manual refresh. No recurring browser work, new dependencies or new grants are required.

With six expanded views, the median across three 15-open runs per build against `1e08cc8` was 121.5 → 128.0 ms for warm P50 and 160.5 → 166.6 ms for warm P95. Individual first opens and warm-tail samples varied. An isolated shortcut-only run measured warm P50 at 97.3 → 97.8 ms and warm P95 at 123.3 → 121.2 ms.
