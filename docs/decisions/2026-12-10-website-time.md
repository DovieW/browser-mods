# Hostname-only website time on Kubuntu

Browser Mods has an optional website-time setting for one Chrome profile on the IdeaPad. The user opens **Options → Features → Website time**, tests the existing desktop helper and local ActivityWatch connection, then enables recording after turning off ActivityWatch Web Watcher in that Chrome profile. The connection test reads ActivityWatch's service status and writes no events.

The extension uses its existing tabs, window and alarms APIs plus optional idle detection and Native Messaging. Sampling follows focus, tab selection, hostname navigation, and idle changes. It reads at most the focused Chrome window and one active tab per sample. The timestamp range starts when the extension confirms an eligible tab. The host is extracted before saving session state or messaging the helper. Incognito windows and tabs are excluded. The 60-second idle threshold follows Chrome's idle API.

The service worker keeps one active interval in session storage. While a site is eligible, it schedules one write checkpoint for the end of the interval. The checkpoint preserves completed time through worker suspension and bounds losses when Chrome closes. A checkpoint delivered more than five seconds late drops the unverifiable interval. Focus loss and inactivity clear the checkpoint. The setting is off by default, stored per Chrome profile on the device, and bypasses Browser Mods profile sharing. Synchronously registered browser event callbacks use one cached opt-in read on worker wake. When disabled, there are no tab queries, page scripts, scheduled writes or native messages. Permission loss clears the current interval, and the settings page shows how to restore access.

The Kubuntu helper validates the hostname, duration and event shape before calling ActivityWatch's fixed local address using the system curl executable. It passes the JSON on standard input, uses no proxy or redirect, and creates the canonical Chrome bucket only when it is missing. ActivityWatch represents the hostname as a URL and display label so its standard dashboard can read the event. No original title, credentials, port, path, query, or fragment is included. The helper uses one request per normal write and a two-second timeout per request. An unacknowledged write is left alone to avoid duplicate events. The settings page reports failures, and there is no replay queue or additional database.

The canonical bucket keeps prior Chrome history and works with the existing ActivityWatch Browser view and `dot-traffic --by 15min --with-activity`. Have one writer during cutover. Disable Browser Mods before re-enabling the official watcher when rolling back. Session state ends on browser shutdown. Earlier events with full URLs and titles are managed in ActivityWatch.

## Verification

On the IdeaPad, the packaged Chromium extension called the native helper with a private fixture URL. A separate network namespace ran ActivityWatch 0.14.3 with a disposable database on its normal loopback port. The Browser view and the installed `dot-traffic --by 15min --with-activity` both showed the same hostname-only interval in two runs (1.38 and 1.37 seconds). The recorded URL and label contained only the fixture hostname. The options flow was inspected at 1200 px and 390 px, including keyboard toggle and missing-helper feedback. The unit suite exercises background windows, idle changes, incognito, navigation within a hostname, delayed checkpoints, and teardown. No production browser history was used by this fixture.

Run `node tests/website-time-browser.cjs` after building the extension to check the settings entry point. For the local ActivityWatch integration, run it in a network namespace with a testing ActivityWatch instance listening on port 5600. Set `MODS_WEBSITE_TIME_TEST_HELPER` to the built native helper and optionally `MODS_WEBSITE_TIME_TEST_TRAFFIC` to the installed `dot-traffic` executable. When checking traffic, the device must have a traffic row in the current 15-minute window. The test refuses to add fixtures unless the ActivityWatch server reports testing mode.

With recording off, `npm run test:performance` used Chromium 153 and Node 26.15 on the IdeaPad (Intel Core Ultra 9 285H). The first run's warm popup p95 crossed the review threshold. Three alternating runs per build, each with 15 popup opens and 25 samples per mock tab workload, did not reproduce it. Median-of-run results in milliseconds:

| Measurement               | Before | After |
| ------------------------- | -----: | ----: |
| Browser launch and worker |  471.8 | 470.2 |
| First popup               |  248.3 | 244.6 |
| Warm popup p50            |  143.2 | 138.4 |
| Warm popup p95            |  189.3 | 187.5 |
| 500 synthetic tabs p95    |   4.89 |  2.37 |
| 1,000 synthetic tabs p95  |   7.35 | 10.12 |

[Chrome idle API](https://developer.chrome.com/docs/extensions/reference/api/idle) · [ActivityWatch REST API](https://docs.activitywatch.net/en/latest/api/rest.html)

## Checkpoint focus regression

A checkpoint now writes only if Chrome still reports the same foreground window, active tab, and hostname. An observed blur or tab switch still closes the interval at the time of the event. If the checkpoint discovers a transition that Chrome did not report, it discards the interval because no transition timestamp is available.

On the IdeaPad, a disposable Chromium 153 window running on KDE Wayland was minimized by KWin. Chrome's focus query changed from focused to unfocused without a focus-loss callback. The packaged 0.12.29 worker, with a test interval at its deadline, cleared the interval and made zero native writes. The production Chrome profile was outside this test. There were no new permissions, repeated checks, or helper changes.

The packaged popup benchmark compared 15 opens each on 0.12.28 and 0.12.29. Warm median was 118.8 ms before and 118.4 ms after. Warm p95 was 150.9 ms before and 136.0 ms after. The comparator flagged no metric for review.
