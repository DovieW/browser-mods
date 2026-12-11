# Local agent access

Assistant → Agent access opens a regular extension popup for pairing. Desktop
Mods exposes a temporary IPv4 loopback port. The helper requires a random
connection token and sends authorized requests over native messaging. The
extension owns consent, scope, tool schemas, and time limits. Close the
popup or revoke access to end the connection.

Scoped grants use the tab shown at approval and the selected action groups.
Full access covers all regular tabs and the same supported actions without
per-call confirmation. Both retain existing site grants, schema validation,
and settings guards. The bridge exposes no generic command runner or debugger
transport. It stores no pairing tokens or grants on disk.

The assistant opens a native connection only after Start pairing. Idle
pairing expires in three minutes. There is one request in flight per
connection and no polling. Calls recheck expiration and profile ownership,
and writes use the existing assistant mutation lock.

On the IdeaPad, the 15-sample Chromium 153 shortcut popup benchmark compared
the v0.12.40 release ZIP with the v0.12.41 candidate. The first run showed a
cold open of 172 → 232 ms and warm p95 of 187 → 199 ms. On repeat, cold open
was 195 → 214 ms and warm p95 was 173 → 197 ms. The repeat did not cross both
the 20 ms and 20% review thresholds. The test measured the regular shortcut
popup, not time spent waiting for consent in the Agent access dialog.
