# Maintenance logs

The Logs page helps diagnose command failures after the transient notice is dismissed.
Browser Mods stores the timestamp, allowlisted action and stable error code in
device-local extension storage. Private-window activity, screenshots, URLs, raw
browser errors and page contents are excluded. Command errors are recorded after
the worker identifies the browsing context. Completed screenshot commands also
record a status entry. If neither ChatGPT destination qualifies and the desktop
error takes precedence in the notice, the log also records the browser-side cause.

The worker serializes writes and keeps the newest 200 entries from the last
seven days. The view filters out expired entries when it loads or receives an
update. The next write removes expired entries from storage. The view subscribes
only while mounted and renders 30 entries at a time. Logging adds a bounded
read and write per event and has no idle jobs or browser permissions. The log
uses the existing error catalog and settings Select with no new dependencies.
Storage failures leave command behavior and the transient notice available.
Earlier transient notices are outside the history. Older releases ignore the
new storage key.

The packaged screenshot fixture covers command error and completion records,
the independent web error, filter behavior, expiry and unknown action rejection.

A sequential pair against the signed 0.8.4 package measured first popup open at
55.2 ms before and 62.5 ms after, with warm p95 at 42.6 and 43.2 ms. This used
15 opens per build on the IdeaPad with Chromium 153.0.8010.12 and a
shortcut-only layout. The popup does not subscribe to the log.
