# Full-page screenshots

The full-page shortcut uses the method and result chosen in Screenshots settings. The command palette and the toolbar mini view offer both methods directly. The action panel opens on the source page, with the toolbar popup as a fallback. The crop editor opens beside the source tab.

[GoFullPage's public implementation](https://github.com/mrcoles/full-page-screen-capture-chrome-extension) scrolls the document, captures successive viewports and composes the images. Its Store branch is private. Browser Mods implements the selected workflow independently.

- **Fast** uses Chrome's Page domain on the one tab invoked by the user. It detaches before processing the image. Chrome requires a manifest-level debugger permission and may show a banner. Layout dimensions and pixel scale determine when the engine uses strips. The desktop helper is unnecessary.
- **Scroll and stitch** uses the existing active-tab grant and Chrome's viewport capture quota. It checks the tab throughout the run, crops viewport overlap and restores the previous scroll position. A viewport resize caused by Chrome's debugger banner is handled by measuring the available area at each step. Independent scroll containers and infinite feeds are outside this version. Scroll mode can render lazy content that responds to viewport entry. A changing document extent can require a retry.
- **Storage and permissions.** Captures are bounded to 120 megapixels and 96 MiB encoded. Small images use the existing clipboard infrastructure. A one-shot alarm removes unopened results after 15 minutes. An opened editor retains its capture until the editor closes. The browser's session storage holds origin metadata and ownership. Image data stays in local IndexedDB. Incognito and protected Chrome pages are excluded. The workflow has no persistent page scripts, recurring jobs, or native dependency.
- **PDF.** The export path is separate from capture. A raster PDF paginates screenshot strips using a lazily loaded jsPDF bundle. Chrome's print renderer produces a searchable PDF while the source document is available. Downloads access is optional. The extension copies the final path reported by Chrome after completion. A canceled save leaves the clipboard alone.

## Verification

The packaged browser fixture checks both engines against a tall, colored page and validates pixels from its bottom edge after a real paste. The suite also verifies bottom-edge pixels at 125% browser zoom, cancellation, clipboard limits, crop, and both PDF exports. A separate Chromium run exercised the two capture methods with a 2× emulated display scale. The performance fixture uses a disposable profile on the IdeaPad and times invocation through clipboard confirmation. A headed Wayland run on Chromium 153 took 1.02 s for Fast and 7.45 s for Scroll and stitch. A headless run took 0.72 s and 8.46 s respectively. These are individual runs of the same fixture. They include capture, local staging, and clipboard work. They exclude on-demand PDF generation.

The 15-open shortcut-only popup benchmark against `4946e7f` measured 182.1 → 179.6 ms on first open, 117.1 → 123.8 ms for warm p50, and 140.1 → 145.1 ms for warm p95. The repository’s performance comparison flagged no regressions for review. The PDF exporter is outside the worker and ordinary popup startup.

The end-to-end headless fixture, including the oversized capture, crop, and both PDF exports, reported 267 MiB maximum process RSS via Linux time.
