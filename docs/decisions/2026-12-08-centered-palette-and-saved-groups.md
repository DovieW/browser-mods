# Centered palette, saved groups, and tab focus

Browser Mods 0.12.10 uses the same placement preference for the **Command palette** toolbar button and shortcut. The default is centered. An explicit toolbar selection is preserved. The web page regains focus after dismissal. On a restricted page or if the iframe cannot connect, the palette opens in the toolbar. Existing command IDs and Chrome shortcut assignments are preserved.

**Find tab groups** saves a copy of an open group. **Saved tab groups** reopens the copy with its title, color, and ordered web addresses. Copies live in device-local extension storage and exclude private windows. A user can save 30 groups with up to 50 web tabs in each. Saving an identical group reuses the existing copy. The palette returns only names, colors, and counts for search. Restore uses the existing background load guard. If Chrome refuses part of an operation, the UI reports how many tabs opened and keeps the saved copy for recovery. Native Chrome saved groups still use Chrome's own controls.

**Background tabs → Site overrides** can opt an exact hostname into restoring focus after a page opens a new tab. Chrome's tab creation event arrives after initial activation and does not distinguish a script call from a normal link. The worker acts only when Chrome exposes an opener, access is still granted, and both tabs are in the same focused normal window with the new tab still selected. A delayed event expires without switching focus. The app may briefly show the new tab. The same action can affect regular foreground tabs on the opted-in site. Separate popup windows and the page's opener references follow Chrome's normal behavior.

## Runtime and dependencies

The centered launcher uses the existing native dialog and Redact palette, with a constructable stylesheet for the isolated dialog. It waits for an authorized iframe handshake before making the page modal. Closing releases both ends of the channel and removes the dialog. An unsuccessful handshake times out once and clears its handoff. The existing Chrome `activeTab` grant supports on-demand injection without new host permissions.

Saved groups reuse the Zod validator and read storage only when the user enters the saved-group search or acts on a group. The worker serializes group mutations and holds no saved URLs in session state. Tab focus recovery uses an existing tab creation event, a cached set of opted-in sources and the regular site grants. The handler exits before tab lookups when no site opts in. Removing a rule invalidates the cached set, and each recovery checks the grant before switching. The three changes use no new dependencies, background timers, or polling.

## Browser verification

The packaged Chromium 153 fixture drives the toolbar button in the shipped popup with a Chrome toolbar gesture to grant the page temporary access. It checks centered bounds, keyboard focus and Escape, a narrow viewport, repeat invocation, and saving, deduplicating, reopening, and removing a group. The rules fixture exercises script-tab focus opt-in and removal, the ordinary link path, and a separate popup window with its original opener.

On the Kubuntu IdeaPad, the shortcut-only popup benchmark opened each package 15 times in a disposable Chromium 153.0.8010.12 profile. Version 0.12.9 to 0.12.10 measured 209 → 183 ms on first open, 135 → 126 ms at warm p50, and 160 → 164 ms at warm p95. The 500-tab and 1,000-tab synthetic timings also stayed below the review threshold. The popup comparison used default rules and measures startup rather than restore throughput.
