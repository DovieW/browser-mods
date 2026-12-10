# Codex as a sidebar method

The Assistant method picker offers Codex and the existing API provider. The
choice is device-local per Browser Mods profile. Task-model tools still use
the configured API provider. Codex uses Desktop Mods and its managed ChatGPT
sign-in inside WSL or on Linux. The Linux companion owns the transcript in a
private state directory per Chrome installation and Browser Mods profile.
Chrome local storage holds the index, selected thread and preferences.

The sidebar requests the existing optional native messaging permission on
Connect. It registers bounded browser tools on a new Codex thread and runs the
tools in Chrome with the existing tab scope and site access checks. The Codex
catalog excludes arbitrary CDP commands, document response rewriting and
generic command execution. Debugger diagnostics always show their approval.
The bridge uses the existing extension origin and opens no listening port.

The browser starts no Codex process when the API method is selected or until
Connect is used in Codex mode. Closing the sidebar or switching methods drops
its connection. Codex uses a dedicated thread store and a connection lock to
avoid competing writers. In-flight browser approvals are discarded on Stop
or disconnect. Reopen the chat for its saved history.

Verify the framed companion handshake, the existing native host rollback,
and the packaged Assistant fixture. The packaged fixture substitutes a
controlled native port to test a Codex tool round trip and history. The
Windows WSL launch and ChatGPT-authenticated turns require live acceptance
before release.
