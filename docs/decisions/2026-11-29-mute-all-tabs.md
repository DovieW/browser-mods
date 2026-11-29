# Mute all tabs

Media controls includes a one-shot action that can also be added to the toolbar
popup. It uses Chrome's tab mute state, so playback continues silently and each
tab can still be unmuted individually. The existing pause action can still
stop playback.

The media adapter queries unmuted tabs in normal windows and checks their
browsing mode before applying changes, with up to eight updates in flight.
It uses the existing tabs access and does not request site access, inject
scripts, focus a window, or navigate. Already-muted tabs need no write.
A failed update is reported after the remaining tabs are attempted. There are
no new listeners, timers, stored settings, or idle work. Disabling media tools
disables the action.

The disposable Chrome check exercises a playing page, a second window, and
a discarded tab. It covers the Options button and the addable toolbar action,
and confirms that discarding and playback state survive muting.

On the IdeaPad with Chromium 153 and 15 popup opens per run, the first
expanded-mini-view comparison had a 28 ms warm p95 increase. Two paired
rechecks measured 160 to 149 ms and 143 to 146 ms, so the increase did not
repeat.
