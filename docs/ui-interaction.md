# Browser Mods interaction design

One extension with Redact 0.3.1, shared GitHub Dark Default tokens, and shadcn Input, Checkbox and Select components adapted to the local theme. New feature implementations remain in the feature roadmap.

## Everyday interaction

Direct Chrome commands execute existing actions without rendering UI. The unassigned `open-palette` action opens search independently of the toolbar home. Configure its key through Chrome’s shortcut editor. The four suggested defaults still apply.

Chrome displays command descriptions in its shortcut editor but sorts and stores bindings by manifest command ID. The build prefixes native IDs with the catalog category so related commands appear together. Chrome treats the move to these prefixed IDs as new commands, so existing assignments may need to be set again. Internal IDs continue to identify actions in preferences, history and backups. Keep published native IDs stable, including their category prefixes. Editing descriptions or adding commands preserves existing bindings.

The toolbar opens a single-column, 800 × 600 popup in the user’s saved order. New installations and older layouts without selections start with **Customize popup**. In **Appearance & controls → Toolbar popup**, add mini views or shortcut buttons from the searchable picker. Preview a mini view before adding it and choose whether it starts compact or expanded. Drag rows or use their move buttons to order the two item types together. A full preview shows the saved layout using sample data and inactive controls.

The popup hides site-specific and disabled views when unavailable. Expanding a view in the popup affects that opening only. The Command palette remains separate and returns to the toolbar popup with Back or Escape. The layout and initial presentation sync through the existing versioned settings and round-trip through backups. Legacy layouts retain their item order and previous playlist, RDP, and Tab Discarder presentation until edited. Older backups still import. Chrome resolves competing edits to the same layout fields.

Palette placement is toolbar (default) or an on-demand centered launcher. The latter uses a modal native dialog and isolated extension iframe, with a short-lived session authorization bound to the source tab, a private MessageChannel, explicit readiness handshake, and focus restoration. Unauthorized embedded launchers do not render; privileged requests revalidate the session and active tab. Unsupported pages or denied injection use the toolbar fallback. No launcher listeners, polling, or page scripts run before invocation.

Palette search can show actions and settings with separate tab and bookmark searches (default), search all four together, or show actions only. Disabled actions may appear in search if explicitly enabled in Appearance & controls. Roadmap items stay in project documentation. Search matches descriptions, command IDs, categories and aliases. Tab metadata is fetched when entering its search mode, not for every character; bookmark search is optional-permission, debounced, and stale results are discarded. Search renders at most 100 results; refine the query for others. Extension/profile search becomes available with the actual extension manager, rather than returning fictional entries.

Settings results name the Options page they open. Arrow keys navigate results, Enter runs, and Escape clears a query, returns from tab search, then dismisses or returns to the toolbar. One-shot actions close; toggles stay open. Errors are actionable; routine success notifications are omitted. Future persisted jobs must expose progress/cancellation without depending on popup lifetime; no new long-running job module is implemented here.

## Options and maintenance

Options opens on Tab switching. Its expandable sidebar keeps the selected leaf and detail pane together. Search results, older settings links, and browser history select the leaf and expand its parent. On narrow screens, **Browse settings** opens the section navigation. Selecting a page closes the navigation and focuses its heading. Feature switches still gate commands across surfaces.

Tab switching uses the existing synced settings and shows its controls directly. Keyboard shortcuts shows actual assignments and links to Chrome's shortcut editor. Assignment history stays under Shortcuts. Maintenance contains Site access and a Backups page with separate interface and keyboard-shortcut backup sections. Older backup links still jump to their matching section. Assignment history records actual and desired keys with device revisions. Choosing to adopt this device's assignment creates a newer revision. Chrome owns actual assignment.

The toolbar error and badge clear 10 seconds after a command fails. If the
popup is open when the error expires, it stays visible until the popup closes.
Maintenance logs keep their normal retention.

The Lucide gear opens the Options section last visited on this device. Direct links select their requested section. The wrench to its left opens Chrome’s details for the current extension installation. Both open beside the source tab, subject to Chrome’s pinned-tab placement. The toolbar popup’s **Command palette** button opens the palette in place. The Command palette Options pane also has **Open command palette** and shows the assigned keyboard shortcut or a link to set it. The shortcut uses the chosen palette location. In Toolbar popup settings, **Add an item** opens a searchable list grouped by workflow. Selecting a shortcut adds it to the popup. A mini view opens its sample preview before you add it.

**Save bookmark** and **Open bookmark** use the existing command palette in either placement. They can also be added to the toolbar popup or assigned Chrome shortcuts. Quick Bookmark requests optional bookmarks access. Search folders by name or parent path, or search bookmark titles with URL and domain matching available under **Features → Quick Bookmark**. Folder suggestions favor successful saves by frequency and recency. Enter opens a bookmark in the current tab, Ctrl/Command+Enter opens nearby, and Ctrl/Command+Shift+Enter opens at the end.

**Features → Tab Discarder** lists loaded and discarded web tabs in the same browsing mode. Combine window, group, state, domain, title and URL filters. Select matching tabs individually or select all eligible matches, then choose **Discard selected**. Current, active, pinned and audible tabs are protected by default and can be included explicitly. Captured, loading and Chrome-protected tabs are always skipped. Browser Mods parks focus on an unselected loaded tab, or opens a blank tab, when unloading a window's active tab. The panel shows confirmed results and skip reasons. Add **Tab Discarder** to the toolbar popup for direct access from the current tab.

**Unload all tabs on this domain** uses the active web tab’s exact hostname across all regular windows in the same browsing mode. **Unload all tabs on this domain and subdomains** also matches hosts beneath that exact hostname. Both actions are shortcut-assignable and can be added to the toolbar popup. They include matching active, pinned and audible tabs and keep Chrome’s capture, navigation and discard protections.

**Features → Link opening rules** lets you add, edit, and remove rules. Enter a destination domain and optionally include its subdomains. Enter a source site or URL prefix to scope the rule. Leaving the source blank requests optional access to all HTTP and HTTPS websites. A denied or revoked grant leaves the rule saved and inactive with an **Allow site access** control. Rules stay on this device. The longest matching source path takes precedence, and an explicit source takes precedence over a rule for any website. Choose a foreground new tab, a background new tab, or the existing tab. Manual modifier clicks and middle-click retain Chrome's behavior.

For a new tab, each rule also sets placement, pinning, and grouping. Use the slot before or after the source, the beginning, or the end. Pinning can match the source tab. An unpinned tab can use the source group, stay outside groups, or follow Chrome's placement. Beginning and end apply to the pinned or unpinned section, or to the source group when selected. Rules saved before these fields were added default to the next unpinned slot after the source tab.

Interface backups use a versioned, strictly validated JSON envelope, a 64 KiB input limit, one sync write, and a local pre-import recovery snapshot. Import does not assign browser keys or grant permissions. Shortcut backups retain their existing separate format and safeguards. Optional site grants can be revoked from options.

## Engineering and verification

Workspace feature adapters own browser access, pure preference policy owns normalization/validation, and feature UI owns search and presentation. Options UI is a separate entrypoint dependency and is absent from popup/launcher bundles. Privileged actions use existing typed worker dispatch; the renderer stays out of worker/offscreen output. TSX participates in strict typing, typed lint, dependency/context checks, Knip and negative fixtures. React-facing imports resolve to pinned Redact; production metadata rejects actual React/ReactDOM and test instrumentation.

The workspace uses local components and CSS. The in-page preview fixture covers a selection control, bookmark folder picker, and duplicate review using sample data. The fixture is excluded from the extension package.

Packaged tests cover popup curation, live sync, contextual items, expandable Options navigation, keyboard focus, deep links, browser history, maintenance views, and malformed imports. A separate centered-launcher fixture adds localhost host access only in its disposable manifest so injection can be tested without changing production grants; it checks the handshake, Escape, focus restoration and repeat-invocation cleanup. Existing native maintenance, media, clipboard, and tab operation suites remain regression coverage.
