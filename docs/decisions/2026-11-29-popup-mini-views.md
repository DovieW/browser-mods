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
