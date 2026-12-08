# Browser Mods interaction design

One extension with Redact 0.3.1, shared GitHub Dark Default tokens, and shadcn Input, Checkbox and Select components adapted to the local theme. New feature implementations remain in the feature roadmap.

## Everyday interaction

Direct Chrome commands execute existing actions without rendering UI. The unassigned `open-palette` action opens search independently of the toolbar home. Configure its key through Chrome’s shortcut editor. The four suggested defaults still apply.

Chrome displays command descriptions in its shortcut editor but sorts and stores bindings by manifest command ID. The build prefixes native IDs with the catalog category so related commands appear together. Chrome treats the move to these prefixed IDs as new commands, so existing assignments may need to be set again. Internal IDs continue to identify actions in preferences, history and backups. Keep published native IDs stable, including their category prefixes. Editing descriptions or adding commands preserves existing bindings.

The toolbar opens a single-column, 800 × 600 popup in the user’s saved order. New installations and older layouts without selections start with **Customize popup**. In **Appearance & controls → Toolbar popup**, add mini views or shortcut buttons from the searchable picker. Preview a mini view before adding it and choose whether it starts compact or expanded. Drag rows or use their move buttons to order the two item types together. A full preview shows the saved layout using sample data and inactive controls.

The popup hides site-specific and disabled views when unavailable. Expanding a view in the popup affects that opening only. The Command palette remains separate and returns to the toolbar popup with Back or Escape. The layout and initial presentation sync through the existing versioned settings and round-trip through backups. Legacy layouts retain their item order and previous playlist, RDP, and Tab Discarder presentation until edited. Older backups still import. Chrome resolves competing edits to the same layout fields.

On a website, **Page scripts** in the toolbar popup opens a searchable inspection of that tab in **Page rules**. **Block** saves the exact script URL for the requesting hostname and its subdomains. Chrome can request site access the first time. **Reload tab** explicitly reloads the inspected tab, and saved rules can be turned off or edited in Page rules. If the original tab changes or closes, open Page scripts from the intended tab again.

Palette placement is toolbar (default) or an on-demand centered launcher. The latter uses a modal native dialog and isolated extension iframe, with a short-lived session authorization bound to the source tab, a private MessageChannel, explicit readiness handshake, and focus restoration. Unauthorized embedded launchers do not render; privileged requests revalidate the session and active tab. Unsupported pages or denied injection use the toolbar fallback. No launcher listeners, polling, or page scripts run before invocation.

Palette search can show actions and settings with separate tab and bookmark searches (default), search all four together, or show actions only. Disabled actions may appear in search if explicitly enabled in Appearance & controls. Roadmap items stay in project documentation. Search matches descriptions, command IDs, categories and aliases. Tab metadata is fetched when entering its search mode, not for every character; bookmark search is optional-permission, debounced, and stale results are discarded. Search renders at most 100 results; refine the query for others. Extension/profile search becomes available with the actual extension manager, rather than returning fictional entries.

Settings results name the Options page they open. Arrow keys navigate results, Enter runs, and Escape clears a query, returns from tab search, then dismisses or returns to the toolbar. One-shot actions close; toggles stay open. Errors are actionable; routine success notifications are omitted. Future persisted jobs must expose progress/cancellation without depending on popup lifetime; no new long-running job module is implemented here.

## Options and maintenance

Options opens on Tab switching. Its expandable sidebar keeps the selected leaf and detail pane together. Search results, older settings links, and browser history select the leaf and expand its parent. On narrow screens, **Browse settings** opens the section navigation. Selecting a page closes the navigation and focuses its heading. Feature switches still gate commands across surfaces.

Tab switching uses the existing synced settings and shows its controls directly. Keyboard shortcuts shows actual assignments and links to Chrome's shortcut editor. Assignment history stays under Shortcuts. Maintenance contains Site access and a Backups page with separate interface and keyboard-shortcut backup sections. Older backup links still jump to their matching section. Assignment history records actual and desired keys with device revisions. Choosing to adopt this device's assignment creates a newer revision. Chrome owns actual assignment.

**Maintenance → Profiles** starts by copying the current configuration into Personal. New profiles start empty and disabled. Local checkboxes and an override radio set which profiles apply on this browser. Move buttons order the remaining enabled profiles. **Edit** scopes Options to the chosen profile, and the editing notice names it on each page. An unset preference uses the effective setting or the built-in default. The URL, link, pin, and page rule editors list the selected profile's rules. **Effective settings sources** shows which enabled profiles contribute.

Profiles are device-only until explicitly shared through Chrome Sync. Incoming profiles start disabled. **Apply on this browser** enables the chosen synced profile and gives it override priority on this browser. Ordinary Options edits target the override or first enabled profile. **Export** and **Import profile** move portable settings when Sync is unavailable. RDP portal configuration and instant bookmark folder IDs stay on the device. Chrome site grants, actual shortcut assignments, shortcut backups, and extension-manager presets keep their existing owners and access paths.

**Profile snapshots** shows local recovery history by profile. Browser Mods saves populated profiles once per day while the browser is running and saves the previous settings before applying a changed shared revision. A fully empty shared revision leaves an existing populated profile intact. **Recover a copy** creates a new device-only, disabled profile without modifying the original or changing which profiles apply. Export a profile to retain a portable copy outside the browser.

The toolbar error and badge clear 10 seconds after a command fails. If the
popup is open when the error expires, it stays visible until the popup closes.
Maintenance logs keep their normal retention.

The Lucide gear opens the Options section last visited on this device. Direct links select their requested section. The wrench to its left opens Chrome’s details for the current extension installation. Both open beside the source tab, subject to Chrome’s pinned-tab placement. The toolbar popup’s **Command palette** button opens the palette in place. The Command palette Options pane also has **Open command palette** and shows the assigned keyboard shortcut or a link to set it. The shortcut uses the chosen palette location. In Toolbar popup settings, **Add an item** opens a searchable list grouped by workflow. Selecting a shortcut adds it to the popup. A mini view opens its sample preview before you add it.

**Save bookmark** and **Open bookmark** use the existing command palette in either placement. They can also be added to the toolbar popup or assigned Chrome shortcuts. Quick Bookmark requests optional bookmarks access. With an empty search, Save lists up to ten recent destinations from successful quick saves, newest first. Open uses the same folder order and shows the newest bookmarks first within each folder. Typing searches the full library by folder name, parent path, or bookmark title, with URL and domain matching available under **Features → Quick Bookmark**. Enter opens a bookmark in the current tab, Ctrl/Command+Enter opens nearby, and Ctrl/Command+Shift+Enter opens at the end.

**Features → Tab Discarder** lists loaded and discarded web tabs in the same browsing mode. Combine window, group, state, domain, title and URL filters. Select matching tabs individually or select all eligible matches, then choose **Discard selected**. Current, active, pinned and audible tabs are protected by default and can be included explicitly. Captured, loading and Chrome-protected tabs are always skipped. Browser Mods parks focus on an unselected loaded tab, or opens a blank tab, when unloading a window's active tab. The panel shows confirmed results and skip reasons. Add **Tab Discarder** to the toolbar popup for direct access from the current tab.

**Unload all tabs on this domain** uses the active web tab’s exact hostname across all regular windows in the same browsing mode. **Unload all tabs on this domain and subdomains** also matches hosts beneath that exact hostname. Both actions are shortcut-assignable and can be added to the toolbar popup. They include matching active, pinned and audible tabs and keep Chrome’s capture, navigation and discard protections.

**Features → Link opening rules** lets you add, edit, and remove rules. Enter a destination domain and optionally include its subdomains. Enter a source site or URL prefix to scope the rule. Leaving the source blank requests optional access to all HTTP and HTTPS websites. A denied or revoked grant leaves the rule saved and inactive with an **Allow site access** control. Rules stay in the selected settings profile. Among rules from the same profile, the longest matching source path takes precedence, and an explicit source takes precedence over a rule for any website. Choose a foreground new tab, a background new tab, or the existing tab. Manual modifier clicks and middle-click retain Chrome's behavior.

For a new tab, each rule also sets placement, pinning, and grouping. Use the slot before or after the source, the beginning, or the end. Pinning can match the source tab. An unpinned tab can use the source group, stay outside groups, or follow Chrome's placement. Beginning and end apply to the pinned or unpinned section, or to the source group when selected. Rules saved before these fields were added default to the next unpinned slot after the source tab.

**Features → URL rules** applies enabled rules during navigation. Use **Run on open tabs** on a saved rule to open the updated address in matching loaded tabs in the same browsing mode. Background updates use Tab-load protection, and the result shows how many started or were queued. **Also run when a loaded tab becomes active** is a per-rule setting that defaults to off. With it enabled, switching tabs can open the updated address in that tab. Both actions require the existing site grant and skip loading, frozen, discarded and captured tabs.

**Features → Rules → Test a URL** previews the saved link, URL, and Page rules together. Choose how the navigation starts and supply a source address for a link. The preview follows redirects and query cleanup to the destination, including site blocks along the way. Enter a script URL to test it as a resource of the destination page. The preview identifies effects that need another page load and matching rules that need access. It uses the current grants and models ordinary HTTP(S) GET navigation. Server responses and site click handlers are outside the preview. The three editors are available from the same screen.

**Features → Pin rules** pins matching tabs by domain or URL. Each saved
rule offers **Run on open tabs** in the same browsing mode. Pinning on
navigation starts enabled, and pinning when switching to an already loaded
tab is optional. Turn both triggers off for manual use. **Rules → Test a URL**
previews pinning on navigation.

**Maintenance → Site access** lists Chrome's optional host grants and the enabled Browser Mods features that use each grant. Revoking access keeps saved rules and reports the outcome from Chrome. A grant covering the same addresses can continue to provide access.

Interface backups use a versioned, strictly validated JSON envelope, a 64 KiB input limit, one sync write, and a local pre-import recovery snapshot. Import does not assign browser keys or grant permissions. Shortcut backups retain their existing separate format and safeguards. Optional site grants can be revoked from options.

## Engineering and verification

Workspace feature adapters own browser access, pure preference policy owns normalization/validation, and feature UI owns search and presentation. Options UI is a separate entrypoint dependency and is absent from popup/launcher bundles. Privileged actions use existing typed worker dispatch; the renderer stays out of worker/offscreen output. TSX participates in strict typing, typed lint, dependency/context checks, Knip and negative fixtures. React-facing imports resolve to pinned Redact; production metadata rejects actual React/ReactDOM and test instrumentation.

The typed Options catalog supplies sidebar routes and both settings searches. Deep links, including the legacy backup routes, resolve through the catalog. Lazy panels load only in Options. A deep link focuses its control when the panel renders, and navigation or a new user interaction cancels pending focus.

The workspace uses local components and CSS. The in-page preview fixture covers a selection control, bookmark folder picker, and duplicate review using sample data. The fixture is excluded from the extension package.

Packaged tests cover popup curation, live sync, contextual items, expandable Options navigation, keyboard focus, deep links, browser history, maintenance views, and malformed imports. A separate centered-launcher fixture adds localhost host access only in its disposable manifest so injection can be tested without changing production grants; it checks the handshake, Escape, focus restoration and repeat-invocation cleanup. Existing native maintenance, media, clipboard, and tab operation suites remain regression coverage.
