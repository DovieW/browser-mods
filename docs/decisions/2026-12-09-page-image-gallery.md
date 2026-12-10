# Page image gallery

Page images is an on-demand Clipboard command in Browser Mods. From the palette or an opt-in toolbar item it scans the active regular web tab and opens a compact Redact gallery beside it. The view owns selection, previews, and clipboard feedback. The action only runs in the existing authorized launcher and toolbar contexts. There are no new dependencies, default toolbar items, background observers, or persistent jobs.

The scan reads the top document's image elements and CSS backgrounds. It does not scroll, change the source page, or traverse embedded frames. Scans are bounded at 8,000 elements, 500 unique URLs, and 1.5 million URL characters. The session handoff keeps one snapshot, superseded by the next scan. The open view holds its own copy. Clicking an image action fetches its bytes. Same-origin and blob requests can reuse the exact source document, with a document ID and URL check. Other image hosts can be granted optional access from the gallery when required. Copies cap individual files at 10 MiB and a batch at 40 MiB. Skips are counted.

Single-image copy and the explicit contact sheet write PNG. Bulk copy writes embedded images in a single rich HTML clipboard entry so a compatible paste target can receive each image. Target applications determine which clipboard formats they accept. The commands do not overwrite existing settings, and removing the build needs no migration.

On the IdeaPad with Chromium 153.0.8010.12, 15 shortcut-only popup opens per
package measured a first open of 180 ms on both builds. Warm median was
133 → 132 ms and warm p95 was 149 → 173 ms. The repository comparison flagged
no timing threshold. The gallery browser test uses the unmodified package and
a local image fixture. It checks deduplication, the below-fold image, CSS
backgrounds, keyboard selection, and real paste events for the three embedded
images, an individual PNG, and the contact sheet.
