# Settings profile recovery

Recover a single profile from **Settings → Maintenance → Profiles → Profile snapshots**. The first capture runs on profile activation or upgrade. Chrome schedules daily captures while it is running and checks the schedule on startup. Recovery creates a disabled copy with a new profile ID. Existing active profiles and their override order stay in place.

An independent profile has a different ID even when its display name matches. Sync still delivers complete revisions by ID and uses last-writer-wins ordering. An empty revision cannot replace a profile with portable settings. An explicit stop-sharing revision preserves the local profile and detaches it from future shared updates. Before applying a valid replacement, the receiving browser stores the prior profile under the same Web Lock. If saving that copy fails, the browser keeps the existing profile.

Snapshots remain in the local Chrome extension store. Each profile retains up to 14 daily captures and five copies from before incoming changes, within a 2 MiB history limit. Removing the extension or clearing its local storage removes the history. Manual profile export remains available to keep a portable copy elsewhere. Recovery uses the same profile data contract as Options, including settings that stay on the device. Chrome-managed permissions and shortcut assignments remain separate.

The backup uses one existing Chrome alarm, one bounded write per capture, and no polling or per-tab work. Browsers that have never opened Profiles schedule no alarm. The snapshot list reads local storage when opened. Recovery uses no new permissions or runtime dependencies. [Chrome alarm lifecycle](https://developer.chrome.com/docs/extensions/reference/api/alarms) · [Chrome storage areas and limits](https://developer.chrome.com/docs/extensions/reference/api/storage)

The packaged Chromium fixture verifies the initial local backup, scheduled capture, preservation of populated profiles during an empty delivery, capture before a changed revision, and recovery without updating Chrome Sync or enabling the copy.

## Measurements

Three alternating disposable Chromium 153 profiles per ZIP on the IdeaPad ran 15 shortcut-layout popup opens with Profiles enabled. Medians are in milliseconds. The browser checks were running during the benchmark, so timing includes that background load.

| Workload                        | 0.12.1 | 0.12.2 |
| ------------------------------- | -----: | -----: |
| Browser launch and worker ready |  477.5 |  483.8 |
| First popup open                |  167.5 |  150.7 |
| Warm popup P50                  |  140.2 |  140.3 |
| Warm popup P95                  |  170.4 |  173.3 |
