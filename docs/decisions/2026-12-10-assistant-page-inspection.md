# Inspect the previous page from the Assistant

In All tabs, a turn can address the latest loaded web tab in the sidebar’s window as `previous`. The foreground tab remains `current`. When Chrome settings or an extension page is active, assistant guidance points to the previous page for inspection and names the target. The sidebar can grant site access for the previous page. This tab mode retains its single-tab scope.

DOM inspection returns a bounded preview of the live element hierarchy and selected structural attributes with existing element references. Computed CSS uses an allowlist of layout and appearance properties. The script inventory returns metadata. Resource Timing exposes browser-recorded URLs without queries or fragments, initiator types, timings and available status codes. Existing tab, URL, document, private-window and host permission checks apply. On-demand reads can be sent to the configured assistant provider. Inspection adds no new permissions, dependency, page listeners, polling or background jobs.

The packaged Assistant fixture used Chrome’s extensions page in the foreground and checked DOM, styles, script inventory, timing and tab ownership while inspecting its previous web tab. This used an isolated Chrome profile and deterministic provider responses.
