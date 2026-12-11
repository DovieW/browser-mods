# Optional localhost Codex connection

The Codex sidebar can connect to Desktop Mods when native-host registration is unavailable. Native Messaging remains the default. The user explicitly starts the helper and pairs from Desktop connection in the sidebar.

Desktop Mods listens on 127.0.0.1:8878 and checks the signed Browser Mods extension origin. A random 256-bit code can be redeemed once for a token stored only in Chrome local storage and helper memory. Helper restart requires pairing again. Tokens never enter Chrome Sync. Windows launches the existing configured WSL companion. The transport carries the existing Codex frames and preserves the execution settings and browser tool authorization.

The sidebar holds its own WebSocket while connected and closes it on teardown. No worker keepalive or background polling is introduced. Disabled cost is one local settings read at connection. The helper listener runs only when explicitly started. Disconnect closes the session process. Native Messaging and localhost profiles use the same installation/profile hash and lock.

Desktop Mods adopts tungstenite 0.28 for the WebSocket handshake and framing. Existing native process framing and lifecycle remain in the existing bridge. Tests cover pairing, rejected origins, rejected tokens and Codex initialization. Windows release builds run in CI, with interactive managed-Windows verification pending.
