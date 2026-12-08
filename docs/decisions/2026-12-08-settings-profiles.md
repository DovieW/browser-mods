# Settings Profiles

**Options → Maintenance → Profiles** migrates the current configuration into an enabled, device-only Personal profile on first visit. Other profiles are created empty and disabled. A browser can enable multiple profiles and choose one override. A missing setting inherits from another enabled profile or uses the application default. Edit scopes Options to the selected profile, including when it is disabled.

The URL, link-opening, pin, and page rule lists compose across enabled profiles. The override decides conflicting redirects, link behavior, and page appearance rules. Existing specificity breaks ties within a profile. A conflicting URL redirect cycle keeps the higher-priority path when it can be applied safely. Existing Chrome grants are still required. Rule projections are bounded at 256 records per rule family. Rules that apply on navigation or tab activation keep their existing triggers.

Profiles can be shared individually through Chrome Sync. Receiving an incoming profile keeps the browser's local activation and precedence choices. Manual export and import carry the same portable settings and can be used when Chrome Sync is unavailable. Import creates a disabled copy and requires normal site grants on the destination. Portal details and instant bookmark folder IDs are device-only fields. API credentials, browser permissions, Chrome shortcuts, extension-manager presets, logs, transcripts, and live sessions keep their existing storage. Earlier versions' native Sync entries remain available for rollback and older installations.

## Architecture and workload

Pure policy resolves enabled profiles back to existing feature keys. The platform adapter serializes same-browser writes with Web Locks and writes the local snapshot and effective values together. Runtime features consume their effective settings and reuse their existing permission gates and event listeners. Profiles use the existing storage permission. No polling or new page permissions are required. An unopened Profiles page leaves existing installations on their legacy storage path.

Chrome Sync uses revisioned chunks, each below the per-item limit. Receivers apply complete, consistent snapshots and leave the prior version intact while a transfer is partial. A shared profile uses last-writer-wins across browsers. Stopping sharing removes the shared copy from Sync and leaves previously received copies available locally. A browser can only share when Chrome supports extension Sync for the installation and signed-in profile. [Chrome storage API limits](https://developer.chrome.com/docs/extensions/reference/api/storage)

The existing Options fields and React-facing Redact components serve the new settings page. No external dependency was added. The packaged browser fixture covers legacy migration, editing a disabled profile, effective preference and redirect precedence, received profile opt-in, and device-only field exclusions in both Sync and manual export.

## Measurements

Three fresh Chromium 153 profiles per version on the IdeaPad with 15 shortcut-layout popup opens per profile. The new build had Profiles enabled. Values are medians in milliseconds.

| Workload                               | 0.11.3 | 0.12.0 |
| -------------------------------------- | -----: | -----: |
| Browser launch and worker ready        |  492.5 |  520.6 |
| First popup open                       |  157.4 |  121.3 |
| Warm popup P50                         |  113.5 |  111.3 |
| Warm popup P95                         |  132.9 |  135.6 |
| Copy links across 500 mock tabs, P95   |    2.7 |    2.6 |
| Copy links across 1,000 mock tabs, P95 |    3.5 |    6.0 |

The packaged service worker grew 9.9 kB and the popup entrypoint grew 120 bytes. Profile management loads in Options. A Web Locks transaction runs on settings edits, with no polling or work on ordinary web pages.
