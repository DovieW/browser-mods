# Tab, site and media workflows

These eight workflows fit in Browser Mods. They reuse the existing settings,
context menus, bookmark picker, tab operations and desktop helper as
appropriate. The background entry point supplies browser adapters to feature
modules. Existing commands and saved preferences keep their identifiers.

## Tabs and search

- **Tab-load protection** admits background navigations and reloads from
  Browser Mods after checking Chrome’s loading tabs. Five concurrent loads and
  a ten-second hold are the defaults. Regular and private windows have
  separate queues. Chrome session storage preserves the intended tab and URL
  across worker suspension. A closed or changed tab drops out of the queue.
  Disabling the setting releases pending work. There is no additional site
  access or polling. The packaged test covers two bursts, an early completion,
  and a worker stop during the second hold.
- **Middle-click search rules** reuse the rule editor and match the initiating
  site with the existing precedence rules. The selected engine receives the
  search on a qualifying gesture. Site access and cleanup use the existing
  gesture feature. Existing behavior remains the fallback when a rule is
  absent. Browser fixtures cover native links, saved rules and teardown.
- **B&H search** uses the shared optional context menu to open a new tab.
  B&H receives the selected text as a query only when the menu is
  chosen. The menu can be removed from Options. The browser fixture checks
  query encoding with punctuation and whitespace.

## Dark mode

- **Native dark mode** inspects the selected page on demand and verifies a dark
  result before saving a rule. Automatic replay uses granted sites and an
  exact-origin match. Disabling the last rule unregisters the script. The
  assisted command can send bounded appearance labels to OpenAI through the
  desktop helper. The package test covers a native switch, a menu, verification,
  replay and removal.
- **Dark Reader fallback** checks brightness and the active tab and window
  before the helper sends Alt+Shift+E. The action requires a deliberate
  context-menu selection because the site preferences are private to Dark
  Reader. The browser fixture checks shortcut dispatch on bright pages and
  suppression after the site turns dark.

## Media

- **YouTube playlist saving** appears in Quick Bookmark on eligible video
  pages with a configured OAuth client. Chrome Identity handles the grant.
  The YouTube adapter checks playlist membership after confirmation and
  serializes writes. A disconnected or failing account leaves Chrome bookmark
  saving available. Fixtures cover account selection and duplicate handling.
  Live verification requires the client for this extension identity.
- **Video saving** inspects candidates on request and hands them off to a
  dedicated extension page with a bounded lifetime. Direct downloads use
  Chrome downloads. Supported HLS streams use granted source access and write
  directly to the selected file. Failed saves report the source limitation.
  Tests cover the handoff and seekable audio and video in the resulting files.
- **Meeting notes** shares a session across the Chrome side panel and
  dedicated page. Tab capture uses the shared offscreen audio document.
  Kubuntu desktop playback uses the native helper, which also handles all
  OpenAI requests. Capture starts explicitly and releases the audio source on
  stop or disconnect. Session text can be cleared, and the key remains in the
  helper’s configuration. Validation uses synthetic tab audio, isolated native
  capture and fixture responses from OpenAI.

The dependencies, permission grants, retention and measured costs are recorded
with this batch. The build remains local pending release approval.
[Dependencies](../dependencies.md) · [Privacy](../../PRIVACY.md) · [Performance](../performance.md)
