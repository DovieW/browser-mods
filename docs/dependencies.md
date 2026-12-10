# Runtime dependency decisions

Reviewed 2026-11-29. This document records adopted dependencies and remaining candidates. Browser Mods ships pinned Redact 0.3.1 for its workspace UI; native React is excluded by bundle checks. Build/check/test tools are development dependencies; the shared package contributes local theme assets.

The goal is reliable, maintainable functionality with good measured performance. Zero dependencies is not a goal in itself, and a few extra kilobytes are not sufficient reason to prefer a harder-to-maintain implementation.

## Selection preference

Prefer established, widely adopted, actively maintained packages when they fit the job comparably. Documentation, integrations, familiar APIs and long-term maintainability matter more than shaving a few speculative kilobytes. Use a less familiar alternative only for a concrete advantage. Popularity does not require adding a framework for a small task that native APIs already handle.

Performance remains the first priority: evaluate responsiveness, startup, memory and idle cost with correct behavior. Among choices with comparable performance, prefer fewer future compatibility and maintenance problems. Bundle size counts when it causes a material runtime cost; smaller output alone does not justify a replacement runtime or additional integration risk. See the [TanStack review](tanstack-review.md) for the full public library catalog, adoption triggers and extension-specific limits. A TanStack package's maturity must be assessed independently of the reputation of Query or Table.

The [initial comparison is complete](performance/ui-runtime-2026-11-16.md). **The user selected Redact for the redesigned extension-page UI.** Its tested native/Radix dialog interactions and direct-esbuild integration passed. The production popup/options/palette shell uses Redact, and retained maintenance views remain native. Pin and test exact components/adapters; do not assume blanket React compatibility or ship native React alongside Redact. The tested Preact/Radix pairing remains blocked. Other comparison candidates remain isolated in `experiments/ui-runtime/`; production imports no experiment code.

WXT 0.21.5 owns the production build and manifest generation. Its Vite build aliases React imports to Redact and uses the existing component and packaged-browser checks. The project checks its own TypeScript in strict mode and skips checking dependency declarations because WXT's browser types redeclare HAR types that Chrome's declarations also supply. Esbuild remains in the test harness. See the [development workflow](development.md) and [packaged popup measurements](performance.md).

Extension-page forms share the shadcn Input, Checkbox and Select adaptations in `src/ui/`. Checkbox and Select use the pinned Radix primitives `@radix-ui/react-checkbox` 1.4.1 and `@radix-ui/react-select` 2.4.1 with the existing CSS theme. Use these components for settings fields and test the exact keyboard, labels, form events and focus behavior under Redact. The Options sidebar uses disclosure buttons and links. The new primitives load with Options. [Input source](https://ui.shadcn.com/r/styles/new-york-v4/input.json), [Checkbox source](https://ui.shadcn.com/r/styles/new-york-v4/checkbox.json), [Select source](https://ui.shadcn.com/r/styles/new-york-v4/select.json).

The toolbar item picker uses the shadcn Command and Popover pattern with pinned cmdk 1.1.1 and Radix Popover 1.3.1. The picker mounts only when opened and filters the local catalog. Options exclusively loads these dependencies. The packaged browser fixture exercises grouped results, text filtering, selection, and focus restoration with Redact. [shadcn Command](https://ui.shadcn.com/docs/components/radix/command) · [cmdk](https://github.com/dip/cmdk).

## Icons and remaining gaps

Lucide is the standard for controls such as close, reorder, and disclosure. Browser Mods pins
`lucide-react` 1.84.0 and imports individual named icons. The Vite React alias
renders them through Redact. Preserve visible labels on navigation and
accessible names on icon-only controls. The toolbar wrench precedes the gear.
The shared form indicators and Options section controls use Lucide.
The packaged build passed the renderer and context checks. On the IdeaPad,
15 shortcut-only popup opens per package measured first opens at 142.8 ms on
0.8.7 and 149.2 ms on 0.8.8. Warm p95 measured 113.5 ms and 127.1 ms.
[Lucide React guide](https://lucide.dev/guide/react/)

Feature pictograms are packaged 64 px transparent PNGs generated with the installed `imagegen` CLI. The icon names and renderer live in `src/ui/`. Settings declare their icon alongside each route, and the workspace maps command IDs and mini views to the same set. Visible labels provide the accessible name. The images load from the extension package with fixed dimensions. Long lists use browser lazy loading.

The 43 PNGs total 72 kB. In the 15-sample shortcut popup benchmark on the IdeaPad with Chromium 153, first open measured 193 ms in 0.12.12 and 171 ms in 0.12.13. Warm median measured 110 and 114 ms, and warm p95 measured 157 and 146 ms. Asset loading is scoped to the open extension surfaces.

- **Tooltips become more useful as icon actions spread.** Evaluate Radix
  Tooltip when multiple toolbars need consistent hover and keyboard discovery.
  Keep accessible names on the buttons themselves.
  [Radix Tooltip](https://www.radix-ui.com/primitives/docs/components/tooltip)
- **Options list reordering** uses native Pointer Events, capture, and keyed Redact rows. The toolbar and palette editors share the same single-axis interaction, with persistent move buttons and an announced position change. Pragmatic Drag and Drop was evaluated for its framework-independent element and auto-scroll adapters. Both lists require a small, touch-capable gesture with the real row as the preview. Revisit the package when cross-list moves or cross-window drag become necessary. [Pragmatic Drag and Drop](https://atlassian.design/components/pragmatic-drag-and-drop/core-package)

## TanStack and Zod in 0.8.9

| Dependency                                | Where it runs                                                                                                                                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| TanStack Charts 1.5.0                     | Performance dashboard. Canvas time series share a cursor and time range. The canvas mounts with the dashboard, uses its existing snapshot, and releases resources on teardown. |
| TanStack Table 8.21.3 and Virtual 3.14.29 | Tab Discarder in Options. Sort the current snapshot and render the visible rows plus overscan. Chrome applies the same protections and batch limits when discarding.           |
| TanStack Hotkeys 0.29.4                   | Command palette search. The bindings attach to the search input when the palette opens. Chrome still owns extension shortcuts.                                                 |
| TanStack Form 1.33.6                      | Link opening rule editor. Form state and validation run in Options and use the existing save and site permission flow.                                                         |

The new libraries require no additional Chrome permissions, background timers, or tab observation. Redact renders the React adapters through the existing WXT alias. WXT builds and packages the extension, `vp` runs project scripts, and npm supplies reproducible installs. Use the same providers on feature surfaces with equivalent requirements. Add schemas at input boundaries and retain the documented defaults and stable error codes.

## Revisit with a concrete feature

| Candidate        | Plain-language purpose                                           | Revisit trigger                                                                           | Preferred direction                                                                                                                                                                                                                           |
| ---------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI runtime       | Build stateful popup/options screens from reusable components    | Substantial UI redesign                                                                   | Redact is selected. Keep the tested aliases in the WXT Vite build, verify responsiveness, startup, memory, cleanup and exact third-party controls, and keep renderer code out of worker/content/offscreen bundles.                            |
| Radix Primitives | Accessible React dialogs, menus, popovers and related controls   | A React-compatible UI needs those interactions                                            | Prefer established primitives over custom focus/keyboard/accessibility infrastructure. Apply the shared theme; import only needed components. Verify actual controls under Preact/Redact; React compatibility is not blanket library support. |
| Floating UI      | Position anchored menus/overlays and handle scrolling/collisions | Media controls or anchored menus need robust positioning                                  | Already an established positioning option, evolved from Popper. Keep it as the preferred candidate; compare native CSS first and clean up updates on close/navigation. Do not choose older Popper solely for name recognition.                |
| lit-html         | Declarative HTML templates with incremental DOM updates          | A template-only solution has a demonstrated advantage over a component runtime/native DOM | A focused alternative when the redesign needs templates rather than a component ecosystem.                                                                                                                                                    |

Recheck current support, licenses and measured cost at adoption. These candidates are not mandatory installations. Virtualization needs keyboard/focus/accessibility tests and does not speed up the search algorithm itself. Positioning does not solve media-player compatibility or speed arbitration.

Sources: [React components](https://react.dev/learn), [Radix introduction](https://www.radix-ui.com/primitives/docs/overview/introduction), [Floating UI and Popper](https://floating-ui.com/docs/migration), [Floating UI cleanup](https://floating-ui.com/docs/autoupdate), [TanStack Virtual](https://tanstack.com/virtual/latest/docs/introduction), [framework adapters/core](https://tanstack.com/virtual/latest/docs/installation), [react-window](https://github.com/bvaughn/react-window), [standalone lit-html](https://lit.dev/docs/libraries/standalone-templates/).

## Full-page screenshot exports

Browser Mods pins jsPDF 4.2.1 for compositing PNG strips into paginated, raster PDF files. It is used only by the offscreen document when the user chooses **Screenshot appearance**. HTML rendering, PDF import, and PDF editing are outside this dependency’s use. Chrome renders **Searchable print layout** directly. The browser package grew from 0.97 MB to about 1.83 MB, mostly in the lazily loaded exporter and its upstream optional rendering chunks. [jsPDF release](https://github.com/parallax/jsPDF/releases/tag/v4.2.1)

## How to keep this actionable

Before implementing runtime validation, overlays, large lists or a UI redesign, consult the corresponding entry above and record adoption or deferral in the feature decision/PR. Update the status here after a real comparison or installation. These recommendations do not install anything automatically and do not make future projects depend on the same libraries.

All adopted code ships locally in the extension. Keep dependencies out of unrelated contexts, pin the resolved version in the lockfile, and review transitive dependencies, maintenance, licenses and actual bundled cost. A small library that removes substantial risk can be preferable to a larger body of custom code.

## ChatGPT Markdown export

Turndown and its GFM plugin convert message markup in the offscreen document. The converter loads on explicit copy or download. See the [export decision](decisions/2026-12-06-chatgpt-markdown-export.md) for alternatives, package cost, and browser checks.

## OpenAI requests in the desktop helper

The helper uses the official OpenAI TypeScript SDK 7.68.0 and its `ws` peer
dependency 8.23.1. Bun 1.4.5 bundles both into the companion shipped with the
Kubuntu and Windows helpers. Rust owns native messaging and key loading. The
companion starts for a meeting or a single API request. The desktop playback
adapter uses PulseAudio-compatible utilities on Kubuntu.
[OpenAI SDK](https://github.com/openai/openai-node)

## Media and automatic darkening

- Mediabunny 1.66.5 muxes compatible separate HLS tracks into MP4 with a
  streaming file target. Its chunk loads when saving one of those streams.
  License and corresponding source information accompany the artifact.
  [Mediabunny HLS](https://mediabunny.dev/guide/reading-hls)
- Dark Reader 4.9.135 runs in its own injected script after the native theme
  and brightness checks. The build keeps its embedded message bus separate
  from Chrome messaging. Disabling the feature, revoking access or excluding
  a site tears down its theme engine and cancels pending stylesheet reads.
  [Dark Reader](https://github.com/darkreader/darkreader)

## Extension archives and root domains

- **fflate 0.8.3** reads local ZIP and CRX payloads and writes normalized ZIPs.
  The 34 KB archive worker also contains the validation code for this workflow.
  It starts when a user exports a package and terminates after export or cancel.
  Both downloaded and expanded bytes are bounded. [fflate](https://github.com/101arrowz/fflate)
- **tldts 7.6.4** supplies the Public Suffix List for Copy Root Domain, including
  private suffixes. The roughly 277 KB lookup chunk loads in the offscreen
  document on the first copy. The worker and Options startup paths do not load
  the suffix index. [tldts](https://github.com/remusao/tldts)

## AI Assistant

The side panel uses the pinned OpenAI Agents SDK core and Responses provider packages. The SDK handles orchestration, streaming, conversation-backed state, Programmatic Tool Calling and approval interruptions. The regular OpenAI SDK is shared with Options and handles direct Conversations calls. Browser Mods owns permissions and all browser effects. The Agents SDK is loaded lazily in the assistant and the bundle check excludes it from every other entrypoint. SDK trace export is disabled.

The panel adapts the shadcn AI Elements Message, Message Scroller, Prompt Input, Tool and Confirmation patterns to Redact and the shared theme. It uses the existing shadcn Select adaptation and the Radix popover. This keeps the existing renderer, focus behavior, and compact styles. [shadcn AI Elements](https://ui.shadcn.com/docs/ai-elements) · [OpenAI Agents SDK](https://openai.github.io/openai-agents-js/)

## Desktop helper

Website time uses Chrono 0.4.45 with standard-library support on Linux to parse ActivityWatch's RFC 3339 timestamps and clip intervals at millisecond precision. Clock and timezone database features are disabled. The locked native dependencies add about 35 KB to the optimized Kubuntu executable. The extension and Windows helper do not include Chrono. [Chrono](https://docs.rs/chrono/0.4.45/chrono/)
