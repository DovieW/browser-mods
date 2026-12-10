# Browser Mods development

Use Node and npm from the checkout. Use the Vite+ CLI (tested with `vp` 0.3.3) to run project tasks. npm owns the lockfile and installs dependencies. WXT builds the Chrome MV3 extension from `src/entrypoints/` and writes the unpacked extension to `.output/chrome-mv3/`. The task runner calls the existing scripts without caching the WXT build or packaged tests. The build verifies the generated manifest against `manifest.json` and the command catalog. Existing popup, Options, launcher, and maintenance URLs are preserved.

## Isolated iteration

```sh
npm ci
vp run verify
vp run dev
vp run dev:browser -- inspect
vp run dev:browser -- reload
vp run dev:browser -- stop
```

`dev` builds, then installs or reloads the unpacked extension through the installed Chrome DevTools CLI. Chrome uses a dedicated profile under `${XDG_STATE_HOME:-$HOME/.local/state}/browser-mods/`, derived from the checkout path. The dev commands print the session ID and discover the current worker and Options targets. Use `vp run dev -- --headed` when starting a visible session. Stop the current development session before changing its headed setting.

Use the returned session ID with Chrome DevTools CLI for extension lifecycle and diagnostics. Use Playwright for website and extension behavior. When troubleshooting a real toolbar popup, trigger the extension action and inspect the new popup target. Re-discover page and worker targets after a reload. Refresh only affected fixture tabs when checking changed content scripts. Use the [Chrome DevTools extension guide](https://developer.chrome.com/docs/devtools/agents/extensions) and [WXT entrypoint guide](https://wxt.dev/guide/essentials/entrypoints.html).

```sh
npx playwright install chromium
vp run test:browser:packaged
vp run test:performance
vp run package
```

The packaged browser suite launches disposable Chromium profiles. It checks two successive same-version reloads and verifies the extension ID, a saved setting, and the new manifest after a browser restart with the same unpacked path. The local DevTools session and packaged tests use separate profiles. `vp run package` creates archives locally.

## Review UI changes

Capture the packaged extension before and after a UI change. Build the checkout or pass `--extension` with the path to an unpacked build. Always choose a new output directory for each run.

```sh
npm run build
npm run ui:review -- --output test-results/ui-review/before --label "Before"

# Build again after editing, then capture the comparison.
npm run build
npm run ui:review -- --output test-results/ui-review/after --label "After" --baseline test-results/ui-review/before
```

Open the generated `index.html` in a browser. Search screen and setting names, filter by surface or viewport, and click a screenshot for full size. The side-by-side report can filter for changed, added, removed, and identical captures. Those labels compare screenshot files exactly, so fonts, browser versions, clock-dependent text, or platform differences can register as changes. Use the same browser and machine for both runs. Check changed screens visually and exercise their affected workflows in the packaged browser.

The command captures every Options route at desktop and narrow widths, empty and configured toolbar states, both command palette placements, New Tab menus, and task and status pages. It uses a disposable Chromium profile, sample data, and an isolated loopback fixture for the centered palette. Captures show initial or explicitly named states. Signed-in workflows and the desktop helper still have their existing separate checks.

The report is portable as a directory. Keep `index.html`, `review.json`, and its image folders together when sharing it. Comparison reports include their own copy of their baseline images. Generated reviews go under ignored `test-results/ui-review/` by default. The tracked capture script and gallery reproduce them. For a UI PR, share the comparison report or the relevant screenshot pair and note which states you exercised.

## Complexity and duplication

```sh
npm run fallow
npm run fallow:audit -- --base origin/master
```

The first command scans extension source, including the New Tab preview. The audit compares changed code against a Git ref and identifies new, worsened, and inherited findings. The audit command uses standard Git diff prefixes so Fallow can identify which duplicated lines the change adds. The **Fallow** pull request workflow puts the advisory report in its GitHub Actions job summary.

Knip checks for unused code, and `npm run verify` enforces source and bundle boundaries. Fallow's audit disables dead-code checks because its dependency resolution misidentifies some WXT dependencies in this project. The Fallow config also disables the CRAP threshold until measured function coverage is available. [Fallow audit documentation](https://fallow.tools/docs/cli/audit/)

## Update the existing unpacked Chrome install on Kubuntu

Use a browser-level Chrome DevTools session explicitly authorized for the profile that already loads this checkout's `dist/`. Chrome can request debugging consent when the session connects. Developer mode must be enabled for the unpacked install. The Playwright browser connector cannot open the private Browser Mods Options context used by this workflow.

```sh
vp run verify
chrome-devtools start --sessionId <devtools-session-id> --autoConnect=true --categoryExtensions=true --no-usage-statistics --no-performance-crux
vp run deploy:local -- --session <devtools-session-id> --verify-only
vp run deploy:local -- --session <devtools-session-id>
```

Choose a separate session ID made of hexadecimal digits and hyphens. Use the same ID throughout the update.

The deployment command expects GNU `mv` with atomic directory exchange and the candidate and install on the same filesystem. It verifies the current running manifest, exchanges the directories at the original unpacked path, calls Chrome's extension reload from the extension's own Options context, and verifies that Options reopened with the deployed build. It keeps the previous unpacked build at the printed backup path. If verification fails after the exchange, it restores the previous files. If Chrome already accepted the reload, verify the running extension again before relying on the restored copy.

Use a permanent install directory for everyday Chrome. For a first local installation, extract a packaged archive to that directory. Regular builds overwrite `.output/chrome-mv3/`.

## Publish signed updates for personal Linux installs

Chrome’s shortcut editor reads description text from the packaged manifest. A local build with `--shortcut-labels` appends hints from the chosen snapshot. For signed releases, save the chosen snapshot as `shortcut-labels.json` in the local release configuration directory. The release builder uses it when `BROWSER_MODS_SHORTCUT_LABELS` is unset or blank. The release build includes those hints in its public package. Options also shows the saved desired shortcuts.

Release ZIPs use the signed build's ID starting in 0.11.3. Development builds loaded from this checkout use path-based IDs. Export settings before switching from an older path-based install if you need to carry its settings over.
Keep using `vp run dev` for immediate build and reload in the development
browser. Chrome's periodic update checks service installed release builds.

For YouTube Data API support, enable YouTube Data API v3 in Google Cloud and
create a Chrome Extension OAuth client for the signed extension ID. Configure
its consent screen for the users who will connect. Save the public client ID
as `youtube-client-id.txt` in the local release configuration directory, or
provide `BROWSER_MODS_YOUTUBE_CLIENT_ID` at build time. Playlist totals request
read-only access through Connect YouTube on the playlist card. Quick Bookmark
requests its write scope when you choose to connect its playlist picker.
[Chrome OAuth setup](https://developer.chrome.com/docs/extensions/how-to/integrate/oauth)

The release configuration lives in
`${XDG_STATE_HOME:-$HOME/.local/state}/browser-mods/self-hosted/`. Its signing
key, encrypted backup, and release archive are local files. Back up the
encrypted file outside the publisher machine and save its passphrase separately.
Restore the existing key before initializing a replacement publisher.
Initializing a fresh signing key creates a different extension ID.

```sh
cf auth login
npm run release:self-hosted -- --init --origin YOUR_WORKERS_DEV_ORIGIN --account YOUR_CLOUDFLARE_ACCOUNT_ID
npm run release:self-hosted -- --backup
npm run release:self-hosted -- --prepare
vp run release:self-hosted
```

Run initialization and backup once. Prepare just builds and signs into the local
`prepared/` directory for inspection. Publishing requires a clean checkout, a
verified build, the packaged browser tests, and a version higher than the live
feed. It embeds the feed URL only in the staged CRX, publishes the feed and the
current and previous package together, then checks the public response. The
release tool uses Linux Google Chrome, GPG for backup, Unzip for package
inspection, and Cloudflare's `cf` for deployment. Set `BROWSER_MODS_CHROME` to
the Chrome executable if it differs from the default.

For a narrowly scoped release, use a named packaged browser test, for example
`npm run release:self-hosted -- --browser-test assistant-browser`. Repeat
`--browser-test` for each affected browser fixture. The release still runs
`npm run verify`. With no explicit test selection, it runs the full packaged
browser suite.

For the IdeaPad's release feed, run `dot browser-mods check` before
`dot browser-mods apply`. Verify in `chrome://policy` and
`chrome://extensions`. Before migrating, export the interface and shortcut
backups. Disable the unpacked copy when switching to the signed copy, import the
interface backup, and use Chrome's shortcuts editor for missing bindings. If
you use the desktop helper, run its existing `install` command with the signed
extension ID.

Post each verified signed update on GitHub Releases under its version tag as well. Use the commit verified by the release run, the exact published CRX from the local release archive, and a ZIP made from the verified build. Check the uploaded assets and confirm the release appears as Latest. Historical backfills keep the active release marked Latest.

Archive the source commit for each published version. To recover a bad rollout,
rebuild the known-good code with a higher version. Chrome does not downgrade an
extension when it sees an older feed. Removing the force-install policy can
uninstall the extension, so export your settings before removing that policy.

Changes to distribution add no extension listeners, permissions, or background
work. Chrome handles package checks and activation.
