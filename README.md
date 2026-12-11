# Dovie's Browser Mods

[Install for Chrome](https://chromewebstore.google.com/detail/simple-shortcuts/ahocokogjkjpkdjaobcjjdnmmlhpcapn)

Keyboard shortcuts for tabs, groups, windows, navigation, and media. Requires Chrome 116 or newer.

## Migration build

This repository brings browser tools into one extension with typed modules, tested architecture boundaries, and a shared theme. The migration status lists which workflows are available in the current source.

Run `npm ci` and `npm run verify`, then use `npm run dev` to load the unpacked build into a dedicated development browser. Choose toolbar items in **Options → Appearance & controls → Toolbar popup**. Add **YouTube playlist duration** to show it when you open the popup on a playlist. Use the separate command palette to search all actions. Use `npm run test:browser:packaged` for disposable-profile regression checks. See [Development workflow](docs/development.md) and [UI interaction](docs/ui-interaction.md).

See [architecture](docs/architecture.md), [feature admission and performance policy](docs/feature-admission.md), and [migration status](docs/migration.md). The shared standards repository is https://github.com/DovieW/dovies-mods-shared.

## Setup

Open **Options → Maintenance → Profiles** to group your settings into Personal, Work, and other profiles. On first visit, Browser Mods copies the current settings into Personal. Enable the profiles you want on this browser and pick which one wins conflicts. Use **Sync profile** to share it through Chrome Sync, or **Export** and **Import profile** to move it between installations.

Open **Options → Shortcuts → Keyboard shortcuts → Edit in Chrome**, or visit `chrome://extensions/shortcuts`, to assign keys. **Assignment history** shows differences from your saved setup. Assign **Open Browser Mods command palette** separately, then choose its placement in **Options → Appearance & controls → Command palette**.

Choose **Save bookmark** or **Open bookmark** from the command palette to use your existing Chrome bookmarks. Allow bookmark access on first use. In Open bookmark, press Enter for the current tab, Ctrl+Enter for a nearby tab, or Ctrl+Shift+Enter for the end of the window. Turn on URL and domain matching under **Options → Features → Quick Bookmark**.

Use **Options → Features → Link opening rules** to choose where links to a domain open. Each rule can apply to a source website, a URL path prefix, or any website. Choose the current tab, a foreground tab, or a background tab.

Turn on **Options → Features → Unicode domain warning** to compare Unicode and Punycode hostnames before deciding whether to continue. You can skip a specific hostname for the session, always allow it, or ignore particular Unicode characters. The warning appears after navigation starts.

This README describes the current source. See [the changelog](CHANGELOG.md) for released and unreleased changes. To install a [GitHub release](https://github.com/DovieW/browser-mods/releases), extract its extension ZIP, enable **Developer mode** at `chrome://extensions`, choose **Load unpacked**, and select the extracted directory. Keep that directory at the same path when updating to preserve the unpacked extension ID and its settings. An unpacked copy can have different shortcut assignments from the installed Web Store version. GitHub releases and Chrome Web Store publication are separate.

For a local unpacked build, run `npm run build -- --shortcut-labels /path/to/shortcuts-backup.json` to append your saved keys to their descriptions in Chrome’s shortcut settings. Commands with an empty or missing saved key show only the category and description. Chrome still controls the actual assignments.

Chrome sorts shortcut rows by command ID, so Browser Mods prefixes its IDs with their categories. If you upgraded from a build with ungrouped IDs, you may need to reassign your keys once. Saved shortcut history and backups still use the same action IDs.

Four shortcuts are suggested by the extension on installation. Chrome can assign them differently or leave them unset if they conflict with existing shortcuts. Everything else below is a recommendation you must assign yourself. Chrome allows at most four suggested shortcuts in an extension manifest.

| Command                                            | Suggested on installation | Recommended manual binding |
| -------------------------------------------------- | ------------------------- | -------------------------- |
| Duplicate highlighted tab(s)                       | Alt+Shift+D               |                            |
| Unload highlighted tab(s), keeping them open       |                           | Choose an unused key       |
| Open highlighted web tabs in incognito             | Alt+Shift+N               |                            |
| Toggle pin highlighted tab(s)                      | Alt+Shift+P               |                            |
| Copy a screenshot with the page URL                | Alt+Shift+S               |                            |
| Copy a screenshot without the page URL             |                           |                            |
| New tab near current, in the same group            |                           | Ctrl+E                     |
| New tab at the end of the current group            |                           | Ctrl+Shift+G               |
| New ungrouped tab at the end of the window         |                           | Ctrl+Shift+E               |
| Move highlighted tabs left / right                 |                           | Alt+Shift+Left / Right     |
| Move highlighted tabs to front / back              |                           | Alt+Shift+Up / Down        |
| Switch to last active tab                          |                           | Alt+A                      |
| Walk backward through recently used tabs           |                           | Choose an unused key       |
| Walk forward toward newer tabs in the same history |                           | Choose an unused key       |
| Cycle normal windows                               |                           | Alt+Shift+A                |
| Move highlighted tabs to the next normal window    |                           | Ctrl+Shift+A               |
| Toggle collapse all groups in this window          |                           | Ctrl+G                     |
| Move all groups to front / back                    |                           | Alt+Shift+G                |
| Copy highlighted tab URLs, one per line            |                           | Ctrl+Shift+C               |
| Go to the current site's root                      |                           | Ctrl+Shift+H               |
| Move highlighted tabs to the next group            |                           | Choose unused keys         |
| Pause media in all normal browser tabs             |                           | Choose an unused key       |

Chrome and operating-system shortcuts can take precedence. On macOS, use the shortcut settings to choose your preferred Command/Control bindings; the popup displays them separately.

## Unload tabs

Assign **Unload highlighted tab(s), keeping them open** in **Edit keys**. The popup calls it **Unload tabs**. It unloads every highlighted tab in the current normal window, including the active tab, while keeping each tab's URL, tab-strip position, pin state, and group membership. Selecting an unloaded tab reloads it.

Chrome cannot discard an active tab, so the command first focuses an unselected loaded tab outside collapsed groups. If all tabs are selected, or no such tab is available, it opens an ungrouped new tab. It captures the selection before changing focus, so all originally highlighted tabs are unloaded. Already unloaded tabs stay unloaded, and selections in other windows are unaffected.

Save unsent messages and form edits first: unloading can lose unsaved page state. Chrome refusals are reported in the popup and badge while the command still attempts the other selected tabs. This stops tab page code; separate apps, service workers, and server-side tasks can continue.

## Playback Speed

Open **Options → Features → Playback Speed**, enable it, and save. Blacklist mode works on granted websites except matching exclusions. In Whitelist mode, add an **Allow** rule and grant access to that site. The toolbar shows the current rate and controls for eligible media on the active tab.

By default, **↑** and **↓** change speed by **0.5×**, and **←** and **→** seek **5 seconds**. Edit those bindings under **In-page shortcuts**. The command palette also offers speed, seek, reset, and preferred-speed actions, which can be assigned Chrome shortcuts.

To move from Video Speed Controller, export its settings as JSON. Open **Import Video Speed Controller settings** in Browser Mods and review the rules, preferences, and key mappings before applying them to the selected profile. **Paste exclusions** accepts one hostname or URL prefix per line.

## Browser performance

Search for **Open the performance dashboard** in the command palette, or use **Options → Features → Performance**. The dashboard shows open tab states and can track discard and reload-after-discard counts. **Open Tab Discarder** takes you to the tab management controls.

To record system CPU, Chrome CPU and memory, available RAM, swap or pagefile, Chrome I/O and Linux pressure, install [desktop helper 0.3.0](https://github.com/DovieW/browser-mods/releases/tag/helper-v0.3.0). Connect it from the dashboard and choose **Start desktop recorder**. It keeps a local history and can show sustained-pressure alerts with Chrome closed. Use the dashboard to pause, stop, mute alerts, or export and clear history.

For a short page capture, open the toolbar popup on the page you want to measure, choose **Command palette**, and search for **Profile the current tab**. You can also assign that action a shortcut. Keep using the page during the capture, then open the dashboard to see the result. The tab inventory and profiler are available without the desktop helper.

## Copy links and screenshots

The existing **Copy links** command copies all highlighted tabs in tab-strip order, one URL per line. With one tab selected it still copies just that URL. Its command name is unchanged, so existing shortcut assignments carry over. It includes pinned/grouped tabs, keeps duplicate URLs, and ignores selections in other windows. If a selected tab has no available URL, it reports that instead of silently omitting the tab.

**Copy screenshot with URL** captures the active tab's visible page area as a PNG image that you can paste directly into an image-capable application. It excludes browser toolbars and does not capture the full scrolling page. Chrome grants temporary capture access through `activeTab` when you invoke an extension shortcut. Focus the page and press **Alt+Shift+S**, or assign another binding in Chrome's shortcut settings. File pages additionally require Chrome's **Allow access to file URLs** setting. Chrome may restrict captures through browser or administrator policies. By default, web screenshots include the page URL in yellow on black in the bottom-right corner. Long URLs are shortened to fit. Customize the label under **Options → Mods → Clipboard**. Use **Copy screenshot without URL** for an unmarked image and assign it a separate key in Chrome.

The clipboard helper stays hidden and copies an actual image, not an image URL. Screenshots are never saved to disk, extension storage, or logs. If the active tab or its address changes during capture, the operation stops without replacing the clipboard. Capture failures also leave the clipboard alone; clipboard failures are reported. Very rapid captures can hit Chrome's rate limit. Global invocation while another app or Chrome app window is focused may lack capture access; focus the target page and retry when prompted.

## Export a ChatGPT conversation

On the ChatGPT tab, open **Browser Mods → Command palette** and search for **ChatGPT conversation**. Choose **Copy ChatGPT conversation as Markdown** or **Download ChatGPT conversation as Markdown**. Both actions are available as assignable shortcuts. The export includes both sides of the current conversation branch. Wait for the response to finish before exporting. Attached images appear as descriptions in the Markdown.

## Copy web pages as Markdown

Run **Copy page as Markdown** from the command palette, or assign it a key in `chrome://extensions/shortcuts`. Highlight multiple tabs to copy a batch in tab order. Each page starts with its title and source URL and carries its own opening and closing markers, so you can paste successive copies into the same chat draft. The command captures the loaded top-level document, including below-the-fold text, headings, links, lists, tables, and code. Images contribute their descriptions when available.

The active page uses the temporary access granted by Chrome’s toolbar gesture or shortcut. Background tabs need site access. **Settings → Maintenance → Site access → Allow multi-tab Markdown copy** lets you grant access across web sites. If Chrome cannot read one of the selected tabs, you can retry with a smaller selection while keeping the current clipboard.

## Remember shortcuts across browsers

After setting your preferred shortcuts, open the popup and click **Save** to remember the current assignments. The extension saves a snapshot of actual keys, including intentionally unassigned commands, in Chrome's sync storage.

On another browser, the popup compares its actual bindings with that snapshot. Missing or changed shortcuts show their previous keys; **Changes** filters the list into a restoration checklist. Newly added commands are marked as absent from the saved setup. Searching also matches remembered keys.

Saved shortcuts are never replaced simply by opening another browser with empty or default assignments. Click **Save** deliberately to adopt a new setup; replacing an existing different snapshot requires confirmation. Snapshots are kept separately for Linux, Windows, macOS, and other supported Chrome platforms, with a platform selector under **Backup** to inspect another setup.

Chrome Sync must be enabled and the extension must have the same extension ID in both browsers. Unpacked installations at different paths can have different IDs, and the Web Store and unpacked versions generally have different IDs. Under **Backup**, use **Export / Import** to transfer a remembered snapshot without relying on Sync. Each export contains the selected platform's snapshot and covers this extension's commands only. Imports update the checklist; they do not assign shortcuts. Sync transport itself is managed by Chrome and cannot be verified by the extension.

Chrome's Commands API can read assignments but cannot set them or report whether their scope is global. Use **Edit keys** to restore flagged bindings manually and check their scope there. The extension cannot recover assignments that were lost before you saved a snapshot.

## Tab and group behavior

- New-tab commands open the Browser Mods New Tab page and close other empty New Tabs in the same window by default. **Settings → Features → Tab switching** lets you disable cleanup or include New Tabs in other groups. Pinned tabs, drafts, loading tabs, and other windows are excluded. When the current tab is ungrouped, “new tab at the end of the current group” creates a tab beside it.
- Duplication uses Chrome's native tab duplication, including navigation history. Copies stay beside their originals and retain pin/group membership. The copies are selected together.
- Left/right moves preserve the selection's relative order. Entering an expanded group joins it; leaving a group ungroups the selection on the first press. Crossing the pinned boundary pins or unpins the selection. Collapsed groups are skipped.
- Front/back operates within the current group or pinned section. With an ungrouped selection it uses the unpinned window area. A repeated press within two seconds with the same selection can leave a group, pin tabs at the front, or unpin tabs at the back. Running another command cancels that repeated-press action.
- Selections spanning pin/group sections move within each existing section. They do not implicitly merge groups or change pinned status. Ungrouped tabs in a mixed selection move within their own contiguous ungrouped segments.
- Last active tab follows your usage history rather than tab-strip order, and can return to a tab in another normal window in the same privacy context. Repeated presses switch between the two most recently used tabs. If its group is collapsed, the group expands to reveal the tab. For example, after switching from tab 2 to tab 7, Last active tab returns to tab 2; pressing it again returns to tab 7.
- Group cycling follows the groups' order in the tab strip, includes collapsed groups, and expands the destination. It unpins any selected pinned tabs so they can join the group. From an ungrouped tab it starts at the first group.
- Moving tabs to another window preserves their relative order and pinned state, and recreates the selected groups' titles and colors in the destination. Destination groups are expanded so moved tabs remain visible.
- “Move all groups” gathers groups at the back; if they are already gathered there, it moves them to the front, after pinned tabs. Group order is retained.

## Walk recent tab history

Assign **Walk backward through recently used tabs (up to 32)** and **Walk forward toward newer tabs in the same recent-tab history** in **Edit keys**. The popup calls them **Older recent tab** and **Newer recent tab**. This is separate from **Last active tab**, which keeps toggling between your two most recently used tabs.

The first press freezes the current recent-tab list. Press again within the switching pause to continue to older tabs, or use **Newer recent tab** to retrace that list. For example, after using A → B → C → D, quick Older presses take you D → C → B → A. Newer reverses those steps. Closed tabs are skipped, collapsed destination groups expand, and tabs in app windows or the other privacy context are excluded.

By default, a **1.5-second pause** finishes the switching session. The next Older press returns to your last-used tab. For example, walk D → C → B, pause, then press Older to return to D. Only the tab you finish on moves to the top of recent history; tabs you pass through do not reshuffle it. After a pause, Newer starts at the newest end of a fresh list and reports that boundary unless wrapping is enabled. This uses elapsed time between history commands, not release of the Alt key.

Open the popup and choose **Settings** to experiment. Changes save automatically to Chrome Sync and apply on the next history shortcut. Changing a setting starts a fresh walk on that next shortcut. These settings control Older/Newer recent tab; Last active tab remains a two-tab toggle.

| Setting                            | Default     | Effect                                                                                                  |
| ---------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------- |
| Start a fresh switch after a pause | On          | Turn off to continue the same walk until you select another tab/window or use Last active tab.          |
| Pause before a fresh switch        | 1.5 seconds | Adjust with the slider or number field, from 0.25 to 10 seconds.                                        |
| Include tabs from other windows    | On          | Turn off to walk only tabs in the starting window. Regular and incognito contexts always stay separate. |
| Wrap around at the ends            | Off         | Turn on to continue from the opposite end of the same list.                                             |
| Remember tabs I pass through       | Off         | Turn on to count every preview as used, reproducing the previous recency behavior.                      |

**Restore defaults** resets these five preferences without changing your keys or saved shortcut snapshots. To approximate the previous persistent-walk behavior, turn off the pause and turn on remembering tabs you pass through. Copy links, pinning, and other commands that leave you on the same tab no longer independently reset the walk.

Without wrapping, either end reports a boundary; you can immediately reverse direction. Boundary presses refresh the pause. Manually selecting a different tab or normal window commits your final preview and ends the walk. The cursor and its timing survive worker suspension within the browser session; an expired walk starts fresh on the next use. The 32-entry history limit includes the starting tab and entries from other windows/privacy contexts, so a full list allows at most 31 backward steps and filtering may leave fewer.

Preferences sync across operating systems when Chrome Sync is enabled and the extension ID is the same. Tab history stays in local session storage and is never synced. The shortcut snapshot Export / Import feature covers key assignments only, not these preferences. Chrome manages sync delivery; the popup confirms local saves, not delivery to another device.

## Windows and global shortcuts

Set a command's scope to **Global** in Chrome's shortcut settings if you want to invoke it while another application has focus. Each command resolves and focuses the last normal Chrome window before acting. App and popup windows are excluded from command targets and last-tab history.

Outside a history walk, last-tab history records activations immediately and survives extension worker suspension. During a walk, the preview-recording preference described above applies. Closing several tabs removes them from history; switching also checks that each candidate still exists and selects the most recently used surviving tab. If the active tab closes, Chrome chooses a replacement and the shortcut switches from that replacement to the previous surviving tab. If no other remembered tab remains, it reports that without changing tabs. History retains up to 32 tab entries. It is stored in memory for the current browser session and discarded on browser restart or extension reload. Window cycling, cross-window moves, last-tab switching, and media controls stay within the current normal window's regular/incognito context. Enable the extension in incognito in Chrome if needed.

The **New tab near current** command creates a new tab; it does not focus the current tab’s address bar. Assign its key manually in Chrome’s shortcut settings.

Chrome extensions cannot focus the existing address bar or remap F6. Use Ctrl+L (Cmd+L on macOS). To use Ctrl+K instead, configure your desktop key-remapping tool to send Ctrl+L while Chrome is focused. Issue #34 was closed as not planned for this browser API limitation.

## Media and permissions

The popup lists audible and muted tabs across normal windows in the current privacy context. Click a title to focus that tab, or use **Mute / Unmute**. **Mute all tabs**, available in Media controls and as an addable toolbar action, silences every open tab in that browsing mode without pausing playback.

**Pause all** and the pause shortcut request optional HTTP/HTTPS site access on first use. If declined, no scripts run. When granted, the extension pauses HTML `<audio>` and `<video>` elements in accessible frames and open shadow roots across normal browser windows in the current privacy context. Access can be revoked with **Revoke media** under **Backup** in the popup.

Browser pages, restricted pages, Web Audio, closed shadow roots, and players that resume themselves may not support pausing. A partial failure is shown in the popup; this command does not promise to stop every possible source of sound.

Required permissions:

- `tabs`: read tab URLs/titles for duplication, navigation, and the audio list.
- `tabGroups`: group navigation and rearrangement.
- `storage`: session tab history/command status and synced shortcut snapshots.
- `offscreen` and `clipboardWrite`: copy tab URLs and screenshot images through a hidden clipboard helper, without injecting clipboard code into websites.
- `activeTab`: temporary access to capture or profile the current tab after you invoke an extension action.
- `scripting`: pause media when optional site access has been granted.

There are no permanent required host permissions, remote scripts, analytics, or runtime dependencies. Command errors display an `!` badge and an actionable popup message. The session stores only a command name, a fixed error code, and a timestamp; raw browser errors, URLs, and titles are not retained. Messages distinguish closed tabs/windows, missing destinations, denied site/capture access, partial media failures, and clipboard failures.

## Development and verification

WXT builds the Chrome extension to `.output/chrome-mv3/`. See the [development workflow](docs/development.md) for programmatic reload, runtime inspection, and updating the existing local install.

```sh
npm ci
npm run verify
npx playwright install chromium
npm run test:browser:packaged
npm run icons
```

The Node regression suite uses a stateful Chrome API mock to verify tab unloading, partial failures, destructive-tab safeguards, selection ordering, group boundaries, rapid history, privacy/window targeting, screenshot races, clipboard errors, and media permission denial. Browser tests verify multi-tab unloading, reload behavior, and a new active tab when every tab is selected. The discard fixture disables viewport emulation and enables discarding DevTools-attached tabs because Playwright attaches to its test pages. These test-only browser settings follow Playwright's own discard regression fixture. Browser tests load the actual extension into bundled Chromium with a disposable `/tmp` profile; they never connect to your existing browser. The clipboard fixture verifies pasted text and PNG content, including screenshot dimensions and pixels. Test screenshots are saved to temporary artifact directories, or `SHORTCUTS_TEST_ARTIFACTS` if set.

The media browser fixture separately verifies pausing after site access is granted. Beyond the isolated screenshot accelerator check below, native shortcut dispatch, OS focus, incognito enablement, and permission prompts still need manual checks in an installed Chrome extension. Suggested checks:

1. Assign left/right commands and move several highlighted tabs across pinned and expanded/collapsed group boundaries.
2. Use global shortcuts with Chrome app windows and another native app focused.
3. Enable incognito access and verify regular/incognito windows remain separate.
4. Decline media access, grant it on a later attempt, pause a real player, and revoke access.
5. Copy an HTTP URL and a `chrome://` URL, then paste into a text field.
6. Highlight several tabs and copy links, then use each screenshot command and paste into an image-capable application.

The screenshot accelerator was also verified with real X11 key events against the production manifest in an isolated Xvfb display. To repeat this optional Linux check, start a private Xvfb display and run `SHORTCUTS_NATIVE=1 SHORTCUTS_ISOLATED_DISPLAY=1 DISPLAY=:<test-display> node tests/clipboard-browser.cjs`. It requires Python 3, libX11, and libXtst. The default headless clipboard fixture grants capture access only in a temporary extension copy; the main browser suite separately confirms the production extension rejects capture without a user grant. Desktop global invocation and incognito behavior still require checks on the target desktop.

Last-active toggling and recent-tab traversal across windows were also checked in headed Chromium on a private Xvfb display. Repeat that check with `SHORTCUTS_HEADED=1 DISPLAY=:<test-display> node tests/browser.cjs`. The default headless cross-window history check supplies explicit source-window contexts because headless Chromium can report multiple focused windows and stale focus order; the headed check exercises actual command window resolution.

Icons are resized from the generated image at `assets/icon.png`; `npm run icons` renders all checked-in PNG sizes. The image-generation prompt is saved in `assets/icon-prompt.md`. Playwright and Sharp are development dependencies only.

## Desktop helper

The optional [desktop helper](native/shortcut-helper/README.md) checks for an existing Remote Desktop connection before downloading and can invoke the Bitwarden shortcut during RDP sign-in. It has separate releases for Windows and Kubuntu.

### Codex sidebar on Windows and WSL

Use the [copyable PowerShell agent prompt](https://github.com/DovieW/desktop-mods/blob/main/README.md#copyable-setup-prompt-for-a-powershell-agent) to set up both the Windows host and WSL 2 companion. Then select **Codex → Connect** in the Browser Mods Assistant and sign in with ChatGPT.

### Website time on Kubuntu

Install [desktop helper 0.6.3](https://github.com/DovieW/browser-mods/releases/tag/helper-v0.6.3) and start local ActivityWatch with its desktop window watcher. In the Chrome profile you want to record, open **Options → Features → Website time** and choose **Test connection**. After testing, turn off **ActivityWatch Web Watcher** in that profile, then turn on **Record website time in this Chrome profile**.

The ActivityWatch **Activity → Browser** view and `dot-traffic --by 15min --with-activity` use the existing Chrome timeline. Browser Mods records the hostname and desktop-confirmed duration of the foreground HTTP(S) tab while you're active, excluding incognito windows. The desktop watcher's sampling cadence can leave part of a short visit unconfirmed. To switch back, turn off recording in Browser Mods before enabling the previous watcher.

## Release packaging

Run `npm run package` to create `/tmp/browser-mods-release-<version>/browser-mods-v<version>.zip`. It requires the `zip` command. The archive contains the built extension with `manifest.json` at its root and uses the signed Browser Mods ID. To choose another output directory, use `npm run package -- /path/to/output`.

To verify the extracted ZIP instead of the source directory, run `SHORTCUTS_TEST_EXTENSION=/path/to/extracted npm run test:browser`. Test fixtures still use disposable profiles and local pages.

Store listing text, permission explanations, and manual submission instructions are in [store-assets/UPLOAD.md](store-assets/UPLOAD.md). Run `node scripts/render-store-assets.cjs` to generate the icon, screenshots, and promotional tiles in `/tmp/simple-shortcuts-store-<version>`. The screenshots use the shortcut maintenance view in a disposable fixture profile. See [the privacy policy](PRIVACY.md) for data handling details.

## Local agent access

Open **Assistant → Agent access → Start pairing** to connect a local agent to
your regular Chrome profile. Give the agent the displayed port and pairing
token through its local environment. The agent requests access, then the
popup lets you choose **Scoped access** for the selected tab and action groups
or **Full access (YOLO)** for all regular tabs and supported settings. Both
modes end at the approved time or when you close the popup. Existing Chrome
site permissions still apply to page reads.

With [Desktop Mods v0.1.0-rc.3](https://github.com/DovieW/desktop-mods/releases/tag/v0.1.0-rc.3)
registered as the native host, run these commands on the same machine as Chrome. Set `BROWSER_MODS_AGENT_TOKEN` in the agent's environment and
replace `PORT` with the pairing port. The helper reads one JSON object from
standard input and returns JSON.

```sh
printf '%s\n' '{"action":"request_access","agent":"My agent","minutes":10,"mode":"scoped","actions":["read","settings"]}' | desktop-mods browser-agent PORT
printf '%s\n' '{"action":"list_tools"}' | desktop-mods browser-agent PORT
printf '%s\n' '{"action":"call_tool","name":"browser_list_tabs","arguments":{"query":null,"offset":null}}' | desktop-mods browser-agent PORT
```

Use `"mode":"full"` to request Full access. The local API is newline-delimited
JSON on IPv4 loopback. Scripts may send the same request with a top-level
`token` field, one request per TCP connection. The API exposes named browser
and settings operations. It does not open a Playwright or DevTools debugging
connection.
