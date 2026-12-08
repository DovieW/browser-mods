# Copy web pages as Markdown

**Copy page as Markdown** belongs with the existing clipboard commands. The command palette and Chrome’s shortcut editor expose the same action. The command reads the active web page or all highlighted web tabs in the source window. It writes one batch in tab order, with a title, source URL, available metadata, and opening and closing markers per page. The outer spacing makes repeated pastes usable in one draft.

The capture reads the loaded top-level document from Chrome’s isolated world, including navigation, footer, and below-the-fold content already in the document. It keeps HTML structure for Markdown conversion, omits scripts, embedded documents, elements marked hidden, and form controls, and uses descriptions for images and media. Text that a site has yet to render requires loading it first. Browser-internal pages and PDFs are outside the web capture.

The active tab uses Chrome’s temporary grant. Background tabs need existing host access. The Site access pane offers an explicit optional grant for HTTP and HTTPS sites and uses the existing revocation list. The command adds no required permissions, content-script registration, startup polling, network calls, or persistent page data. It validates the initiating tab, selection, navigation, and scope. A failed or oversized batch leaves the clipboard intact. Work is bounded to 50 tabs and four million HTML characters in total, with capture dispatched serially. [Chrome activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) · [Chrome optional permissions](https://developer.chrome.com/docs/extensions/reference/api/permissions)

The offscreen document validates the batch, parses markup in an inert template, resolves safe HTTP and HTTPS links, and copies plain text. Turndown and GFM share the existing conversation exporter’s converter configuration. The DOM conversion loads on demand. The app never renders captured markup or creates a permanent page observer. Modern Web Guidance informed the inert parsing and URL validation. [Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance/guides)

The focused packaged fixture measured 80 ms for the first single-tab copy and 31 ms for a warm two-tab copy in disposable Chromium. It exercises temporary active-tab grants, an allowed background origin, selection order, denied access, full document structure, clipboard preservation on failure, and the capture size limit. It checks the palette and Settings affordance and uses a fixture-only grant for the background origin. The existing ChatGPT Markdown browser fixture verifies the shared converter still handles conversations.

Three alternating disposable Chromium 153 profiles per ZIP on the IdeaPad each opened the shortcut-layout popup 15 times with Profiles enabled. These medians are in milliseconds. Browser checks ran during measurement.

| Workload                        | 0.12.2 | 0.12.3 |
| ------------------------------- | -----: | -----: |
| Browser launch and worker ready |  436.6 |  458.9 |
| First popup open                |  109.3 |  116.7 |
| Warm popup P50                  |  108.8 |  115.4 |
| Warm popup P95                  |  133.8 |  133.1 |
