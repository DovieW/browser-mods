# ChatGPT desktop screenshot paste

The existing screenshot shortcut keeps its command ID. Screenshots settings can
select the desktop app on an individual Kubuntu device. The browser destination
continues to use its existing attachment flow. Desktop mode copies the image and
asks the native helper for one paste from a regular Chrome window. It requires
the user to leave the ChatGPT composer ready before switching back to Chrome.

Reuse the optional native messaging permission, KWin 6 scripting, the local
session journal and ydotool. No new package dependency or browser host access is
required. The native protocol accepts a fixed action, a bounded activity window
and a short deadline. The helper verifies the ChatGPT binary, exact compositor
window and originating Chrome window. KWin checks the focus after raising the
target. Sending Ctrl+V confirms input delivery to the compositor. The desktop
app manages the resulting draft and there is no attachment confirmation from
the app. Unknown targets, stale requests and failures leave the image available
on the clipboard. There is no automatic retry or send.

The checkbox is off by default. On opt-in, a KWin listener holds one recent
window identifier in memory and reacts to focus changes. It starts on opt-in
and on Chrome startup. The helper process exits after each request and there
are no browser timers, keepalives or tab injections for desktop mode. The
KWin script never reads window captions or conversation contents. On a request,
KWin prints the window identifiers and time to the local journal for the helper.
The script is unloaded when the checkbox or Clipboard feature is turned off
with helper permission. Revoking the shared native messaging permission prevents
Chrome from contacting the helper immediately. The in-memory KWin listener can
then stay loaded through that Plasma session, with no logging or keystrokes
until requested. Ending the Plasma session clears it.

Verified the installed ChatGPT window class and executable, scoped KWin
registration and unload, and expired and malformed requests. Packaged tests
cover browser attachment, clipboard fallback, and the native messaging
handoff with a disposable host.
The actual paste into a user conversation is a manual acceptance check.

In 0.8.4, the helper supplies the recent desktop activity time through a
short-lived native connection. The worker compares it with the most recent
eligible browser interaction when both destinations are enabled. A failed
desktop lookup leaves the browser destination available. If desktop paste is
selected, the helper rechecks the same activity time before pressing Ctrl+V.
The packaged test verifies that either destination can win and that the
other draft stays untouched. A disposable Chromium worker also connected
to the real helper and verified protocol readiness and deadline rejection.

On the IdeaPad (Core Ultra 9 285H, Chromium 153.0.8010.12), two paired
15-open shortcut-only runs against `c03d388` measured first opens at
52.2–55.2 ms before and 54.0–58.1 ms after. Warm p95 ranged from 33.8–35.6 ms
before and 36.1–37.8 ms after. The standalone helper's status, tracking,
expired-request, and cleanup smoke test took 330 ms in total. It sent
no input.

In 0.8.5, inspection of a live web composer found that its conversation marker
uses `chatgpt:<id>`. The content script accepts either the exact route ID or
that exact prefixed ID. A differing marker still blocks activity tracking and
attachment. The packaged fixture verifies both formats and that an eligible
web composer with the prefixed marker can win against the desktop destination.

In 0.8.6, a loaded web composer can record a trusted edit while its attachment
tray is absent. Attachment success still requires verification in the tray.
Pending activity flushes on window blur as well as visibility changes.
Reinjection can replace old document listeners after an extension update even
if Chrome has invalidated the older bindings. The listeners are scoped to
opted-in ChatGPT pages, keep the existing timing limits and use no additional
permissions or idle polling. The packaged regression keeps an existing tab open
across a disposable package reload and checks its next screenshot.

A paired IdeaPad run on Chromium 153.0.8010.12 with 15 shortcut-only popup opens
per package measured a first open of 169.3 ms on 0.8.5 and 120.5 ms on 0.8.6,
with warm p95 at 108.4 and 108.9 ms. These are popup measurements and exclude
the ChatGPT composer workload.

In 0.8.7, the browser regression exercises a conversation switch through the
History API with the original document still loaded. The worker checks the
tab’s current URL when Chrome’s message sender URL still points to the original
conversation. That adds one tab lookup per flushed interaction in the
changed-route case. The existing document and conversation checks still run
before attachment. No idle work or permissions were added.

A paired IdeaPad run used Chromium 153.0.8010.12 with 15 shortcut-only popup
opens per package. The first open measured 165.0 ms on 0.8.6 and 128.8 ms on
0.8.7, with warm p95 at 111.6 and 107.3 ms. The popup benchmark does not
measure the changed-route activity lookup.

In 0.8.8, a missing worker record can be recovered from the most recently
accessed eligible Chrome tab. The isolated content script supplies the
timestamp of a real interaction with the exact conversation. Tab activation
alone does not establish activity. The worker checks the returned document
and the existing permission, conversation and expiry boundaries before
attaching. The fallback runs only on a screenshot request and has a 750 ms
deadline. Logs expose fixed reasons for missing or expired browser activity.
The packaged fixture removes the worker's record after a trusted interaction
and verifies that the screenshot still reaches that draft.

KWin can allocate a script ID that still belongs to another script after an
unload. Helper 0.4.2 checks the D-Bus paths before starting a script and skips
occupied IDs with temporary inert reservations. It waits for the desktop
tracker to acknowledge that it registered its lookup callback before removing
its temporary script. Upgrading replaces the old tracker at the next opted-in
lookup. Reservations and acknowledgments are bounded and run on demand.

In 0.8.12, a ChatGPT conversation may expose a temporary local draft ID. The
content script accepts that ID on ChatGPT’s composer and keeps the exact form
and draft identity with the trusted interaction. Only the conversation and
timestamp go to the extension worker. A changed local draft must receive
another interaction before it can receive the screenshot.

On each shortcut invocation, the worker checks the live activity of up to
two loaded ChatGPT tabs. It compares the most recently accessed tab and the
best tab in its saved activity, and uses the newest confirmed timestamp.
Clicks elsewhere in the conversation count. The extension attaches the
image to the draft through the existing paste event and checks for the
attachment. These checks run on demand.

In 0.8.13 with helper 0.4.3, the regular Chrome destination on Kubuntu can use
tab activation time directly. This requires site access, native messaging
access and clipboard copying. The screenshot command copies the image, brings
the selected conversation to the foreground and checks the active tab and
focused document. The helper checks the compositor window again before sending
one Ctrl+V. A temporary listener confirms receipt of a trusted PNG paste in the
same document and expires after the attempt. There is no additional idle work.
The packaged test exercises a real Chromium paste on a page without a composer
and checks clipboard fallback when paste is not confirmed.

The standard 15-open popup benchmark on the IdeaPad used Chromium
153.0.8010.12. Against 0.8.12, first open was 60.0 → 51.0 ms and warm p95
was 35.8 → 36.7 ms. This one comparison measures popup workload only.

In 0.8.14, Browser Mods orders desktop windows, ChatGPT web conversations
and remembered local Herdr Codex panes by recent activity. It applies the
same configurable cutoff to all routes. It skips an expired or unavailable
target before dispatch and stops after a paste with an unknown outcome.
Desktop focus history stays in KWin memory, bounded to 32 entries.
Browser keyboard paste uses Chrome tab activation history and validates
the current document before dispatch.

Codex attachment is an independent per-device opt-in on Kubuntu. A Herdr
keybinding explicitly remembers the pane, so terminal window focus alone
cannot nominate a shell, another client's pane, or an SSH destination.
The helper checks the local Herdr endpoint, terminal identifier, foreground
Codex process and process start time, and compares the native session ID
when Herdr reports one. It reads the clipboard only on dispatch, writes a
private PNG in the user runtime directory and sends a bracketed path paste
to that pane. It never presses Enter. It keeps up to 32 recent panes, uses
no new dependencies or browser permissions, and starts no idle watcher.
Turning off the option stops Chrome from considering Codex destinations.
The local records age out and are pruned on later requests. Herdr's remote
clipboard bridge remains available as a manual workflow.

On the IdeaPad, the 15-open disposable Chromium 153.0.8010.12 popup fixture
measured first open at 127.1 → 135.7 ms and warm p95 at 115.7 → 118.9 ms.
This comparison measures the popup. A disposable local Herdr session also
accepted the same bracketed PNG path into the Codex draft as an image.

In 0.8.16, the separate terminal-window option replaces explicit Codex pane
marking. It keeps a bounded in-memory KWin focus history only while enabled.
The helper checks the supported terminal class and process, raises the exact
window and sends one Ctrl+V after confirming focus. The terminal owns pane
selection and clipboard delivery. No extra keybinding, terminal inspection,
additional permissions, or polling is required. The option is opt-in because
any selected input in the terminal can receive the keystroke.

One IdeaPad before-and-after pair used Chromium 153.0.8010.12 and the
15-open shortcut popup fixture. First open was 138.2 → 131.6 ms and warm p95
was 117.7 → 99.8 ms. This measures ordinary popup use. The matching KWin
tracker was also started, queried and unloaded on the live Plasma session.
