# Browser workflows

Browser Mods will keep these workflows in the same extension. The reference
projects provide behavior examples. Existing Browser Mods features, settings
and command IDs stay in place.

| Workflow                       | Ownership and access                                                                                                                                   | Activation, failure and acceptance                                                                                                                              |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page rules and editor          | A shared pure matcher and form controls, with a page-rules adapter for Chrome requests and content. Site and script patterns request optional origins. | Chrome evaluates saved network rules. Cosmetic rules load only on granted sites. Check independent tabs, permissions, exceptions, reload and removal.           |
| Site blocking and marked links | Page rules redirect GET navigation to a packaged explanation. Link marking requests permission where it is enabled.                                    | Recognition observes only relevant links and stops on disable. The explanation has no privileged actions.                                                       |
| Image rules                    | Page rules can append an image policy to document responses or apply scoped cosmetic CSS.                                                              | Verify path boundaries, same-site tabs, CDN image requests, dynamic images, and restoration after reload. Document policy applies for the life of the document. |
| Script and element rules       | Page rules block a selected external script by URL and requesting domain. Selectors apply through CSS on matched pages.                                | Check required access, fail without widening a rule, and verify script blocking on a separate host. Page CSS can change visibility without executing user code. |
| Extension profiles             | An Options view uses optional management access and syncs named definitions. Undo is device-local.                                                     | Read state when opened or changed. Preview explicit changes and preserve recovery state across partial failure.                                                 |
| Versioned archives             | An Options view reads bounded local archives and can resolve public Store downloads with separate permission.                                          | Parse and validate only on request. Check manifest, localized names, paths, size limits and standard extraction.                                                |
| Copy root domain               | A link context action uses the public suffix list and the shared clipboard.                                                                            | Run only after selection. Check multi-label suffixes and local addresses.                                                                                       |
| YouTube autoplay               | A YouTube-only opt-in content adapter gates initial watch playback.                                                                                    | Use page and playback events. Verify the three-second cutoff, deliberate playback, player replacement and disable.                                              |
| Mono                           | Media uses an explicit tab capture and an audio graph in the shared offscreen document.                                                                | Create only on request. Verify downmix, concurrent clipboard work and normal playback after stop.                                                               |
| Performance alerts             | Performance uses opt-in page measurements and its existing discard protections.                                                                        | Coalesce alerts and stop observation on disable. Verify measurement and local tab action over a disposable workload.                                            |
| Virtual desktop moves          | Tab operations use native desktop information and Chrome tab moves.                                                                                    | Resolve a destination on demand. Verify both supported platforms and preserve the tab when resolution fails.                                                    |
| WebMCP inspector               | An opt-in content adapter and extension side panel read browser-exposed tool metadata.                                                                 | Wait for tool changes only on supported pages, with dismissal and per-site suppression. Verify the feature on a supported build.                                |

Reuse the existing Zod validation and Redact form controls. Browser fixtures
exercise persisted settings and Chrome behavior with disposable profiles.
Measure the existing popup and worker baseline before and after this batch.

## Browser boundaries

The page editor shares scope validation and fields with automatic URL rules.
Link opening rules use the shared address and hostname functions and preserve
their saved scopes and ordering. DNS matching, path matching, and the preview
use the same normalization. Site and image rules use a page URL. Script rules
match the script resource URL and the requesting domain.

Chrome applies the image request policy to the top-level document. Appending
the image policy preserves the site's existing content security policy.
Reopening or reloading the document applies the rule for the new address.
External script blocks cover HTTP requests from the selected domain and its
subdomains. Element selectors and image hiding apply inside the top-level page.

The extension manager previews protected and missing extensions. Local undo
records the affected extensions before any toggle. The ZIP exporter validates
paths and versions in a dedicated worker and uses a separate permission grant
for Google's public package service.

YouTube observes the native tab selection while the initial three-second window
is open. The extension disconnects once it resolves that choice. The optional
performance observer runs in visible pages and shows measured long tasks. Its
unload action opens Tab Discarder with the affected tab selected. The direct
unload from the page made Chrome for Testing 153 terminate during the test.
WebMCP inspects the browser's tool registry and keeps displayed metadata in
memory. The side panel and dismissal are user actions.

The desktop helper uses one native request per shortcut. KDE's lookup reported
an adjacent real desktop and the edge of the current layout. The Windows
adapter compiles for x64 and uses virtual desktop IDs from Chrome windows and
the order published locally by Explorer. The live Windows move still needs
platform verification.

Mono and clipboard share one offscreen document. Each audio session owns its
tracks and closes its audio graph when it stops or loses capture access.
Stopping audio leaves clipboard and image export URLs available. Copy Root
Domain loads its suffix index only on use.

## Performance checks

On the IdeaPad with Chrome for Testing 153 and Node 26, three alternating
baseline and candidate pairs measured 15 popup opens each. The median first
open across runs was 162 ms on 0.9.1 and 182 ms on the candidate. The median
warm p95 was 148 ms and 161 ms. One first-open pair crossed the review
threshold and the other two stayed within it. The 500 and 1,000 tab synthetic
operations stayed below the 20 ms absolute review threshold in all pairs.
The measurement covers the shortcut-only popup and synthetic copy operations.

The new page observers and content registrations default to off. The archive
worker, system audio graph, extension management view, and desktop lookup
activate on their corresponding user actions.
