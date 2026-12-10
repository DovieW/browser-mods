# Browser Mods desktop helper

The helper supports Google Chrome on **Kubuntu x64** and **Windows x64**. It checks for an existing Remote Desktop session and sends **Alt+B** to Bitwarden when enabled in Browser Mods. It runs on demand through Chrome Native Messaging and can also run an optional browser performance recorder independently of Chrome.

Starting with helper 0.5.0, the Dark Reader context-menu action sends **Alt+Shift+E** to a focused Chrome window. Set Dark Reader's **Toggle current site** command to that shortcut in Chrome. The extension first checks the selected page's brightness.

## Website time on Kubuntu

Helper 0.6.3 writes hostname-only events to ActivityWatch at `127.0.0.1:5600` using foreground intervals from the ActivityWatch desktop window watcher. It uses `/usr/bin/curl` from Kubuntu's `curl` package. Enable **Website time** in Browser Mods after testing the connection and disabling ActivityWatch Web Watcher for the same Chrome profile.

## OpenAI features

Realtime and configurable chunk transcription require helper 0.6.0. Individual voice notes from WhatsApp Web or Google Messages require helper 0.6.1. The helper starts its bundled OpenAI SDK companion when an AI feature runs. Place the key in the helper’s private configuration. Enter it directly into the local file and keep it out of browser settings, source control and chat.

- **Kubuntu:** `~/.config/browser-mods/openai-api-key` with file mode `0600`. If Chrome inherits `XDG_CONFIG_HOME`, use the `browser-mods` directory there.
- **Windows:** `%LOCALAPPDATA%\Browser Mods\Helper\openai-api-key` in the current user's private profile.

A Chrome process launched with `OPENAI_API_KEY` in its environment can also pass that value to the helper. **Meeting notes → Check OpenAI setup** checks whether the helper can read a correctly formatted key. A transcription or theme decision verifies API access.

Kubuntu desktop output capture uses `pactl` and `parec` to read from the default audio output's monitor. Chrome tab playback uses the browser's capture permission. The helper sends audio to OpenAI for transcription and sends the transcript when you generate notes. Both meeting views show the same browser session.

## Install a release

Download the archive for your computer from the [Browser Mods releases](https://github.com/DovieW/browser-mods/releases) and extract it. Keep both executables in the extracted folder when you run the installer. Get the Browser Mods extension ID from `chrome://extensions` with Developer mode enabled.

On Kubuntu:

```sh
./browser-mods-helper install YOUR_EXTENSION_ID
```

The helper uses `/usr/bin/ydotool`. Install the `ydotool` package if needed and use the distribution's keyboard input service. Run `ydotoold` as your session user with access to `/dev/uinput` and a user-owned mode-0600 socket at `$XDG_RUNTIME_DIR/.ydotool_socket`. If that service is already running, keep using it. The helper installer does not change device permissions or start a daemon.

On Windows, from PowerShell in the extracted folder:

```powershell
.\browser-mods-helper.exe install YOUR_EXTENSION_ID
```

The installer registers the Chrome host for the current user. In the RDP download helper settings, choose **Allow desktop session checks** if Chrome has yet to grant desktop helper access. Enabling **Use the desktop helper for Bitwarden autofill** also grants that access. For autofill, use Browser Mods 0.8.25 and desktop helper 0.4.6 or later. Set Bitwarden's shortcut to **Alt+B** in `chrome://extensions/shortcuts`.

With desktop helper 0.2.0 or newer, Browser Mods checks the focused portal tab before downloading and again when you return to that tab. An established TCP connection owned by Remmina on Kubuntu or Remote Desktop Connection (`mstsc.exe`) on Windows counts as active. The check uses standard RDP (3389) and RD Gateway (443) ports. It suits a single desktop workflow and does not identify the destination. The check reports only whether a connection is active. An unavailable or older helper leaves the existing download and duplicate protection behavior in effect.

The RDP helper runs the shortcut only in a tracked work sign-in tab that is active in the focused Chrome window. If Bitwarden is locked, focus is elsewhere, or the form differs, take over manually. MFA always uses the user's chosen method. The native helper receives no usernames, passwords or URLs.

## Performance recorder

Install helper 0.3.0 or newer with the extension ID as above. From Browser Mods, open **Performance**, grant desktop helper access, and select **Start desktop recorder**. Kubuntu uses a user systemd service linked to the graphical session. Windows uses a per-user scheduled task that starts at sign-in. Windows notifications use the current user's Start menu shortcut. Kubuntu notifications use the desktop's `notify-send` command. The dashboard has a **Send test notification** button.

The helper keeps numeric system-wide and Chrome-process metrics in its per-user install directory under `performance/`. Recording samples every 15 seconds. Chrome can be closed, frozen, or restarted while the recorder runs. Private windows contribute to the aggregate OS metrics. The helper saves no tab information and uses no network, elevated privileges, or instrumentation inside Chrome.

Pause keeps autostart configured while suspending collection. Stop removes the recorder's autostart registration. Rolling history is limited to the last seven days and 50 MB, with retention applied during recording or when the helper opens history. Use **Stop and turn off at login** before upgrading a running Windows recorder or uninstalling Browser Mods. If Chrome is unavailable, stop it and disable autostart from the OS.

- Kubuntu: `systemctl --user disable --now browser-mods-performance.service`.
- Windows: In Task Scheduler, stop and delete **Dovie Browser Mods Performance**.

## Paste screenshots into ChatGPT on Kubuntu

Install helper 0.4.1 or newer. In Browser Mods, open **Features → Screenshots**
and select **Paste into the ChatGPT desktop app on Kubuntu**. This uses Plasma 6,
its session journal, the existing keyboard input service, and the ChatGPT package
whose executable is at `/usr/lib/chatgpt/ChatGPT`. Leave the chat composer
ready, return to a regular Chrome window, then use **Attach screenshot to
ChatGPT** within the configured activity window.

Desktop mode copies the PNG to the clipboard before requesting a single paste.
The helper verifies the selected window before sending Ctrl+V. Check the draft
and send it yourself. If Chrome is no longer focused, the destination has
changed, or the helper cannot send the keystroke, use the clipboard manually.
Enable both destinations to use whichever had the most recent activity. Turning off desktop paste keeps any enabled browser destination available.

Helper 0.4.3 also supports Chrome tabs. In Screenshots, enable **ChatGPT tab
attachment**, **Also copy to clipboard**, and helper access with **Allow
keyboard paste in Chrome** if prompted. Select the ChatGPT conversation tab,
return to the tab you want to capture, and run the screenshot shortcut. The
helper verifies that the selected Chrome window is still in front and sends
Ctrl+V once. Chrome checks that the selected conversation received the PNG paste
event.

## Paste screenshots into terminals on Kubuntu

With helper 0.4.5, enable **Paste into recent terminal windows on Kubuntu**
under **Features → Screenshots**. Use a supported terminal such as Ghostty
before returning to Chrome. Invoke the existing screenshot attachment shortcut.
The helper verifies and raises the selected terminal window, then sends Ctrl+V.
The terminal or multiplexer handles paste in the current pane. For a remote
Herdr pane, this uses its configured clipboard image bridge when available.
The helper never presses Enter.

## Build and release

Run `cargo test --locked` and `cargo build --release --locked` in this directory.
Install the locked JavaScript dependencies from the repository root and build the
companion with Bun 1.4.5. Place `browser-mods-ai` beside the Rust helper
(`browser-mods-ai.exe` on Windows).

```sh
bun build --compile --no-compile-autoload-dotenv --no-compile-autoload-bunfig ../../src/native-ai/main.ts --outfile target/release/browser-mods-ai
```

A `helper-v*` tag matching `Cargo.toml` builds both platform archives and publishes their SHA-256 checksums. The extension keeps its own version and release tags.

## Desktop Mods compatibility

[Desktop Mods](https://github.com/DovieW/desktop-mods) is the successor to this helper. Its opt-in migration switches the executable path in the existing Chrome native-messaging manifest. Browser Mods still uses `com.doview.browser_mods`, the installed extension origin and the same request and response protocol.

Keep the standalone helper installed during the transition. Desktop Mods includes `browser-mods-ai` and uses the existing Browser Mods helper settings locations. Its `browser-host rollback` command restores the original manifest. The current Browser Mods helper release remains available for installations that have yet to migrate.

## Moving tabs between virtual desktops

Version 0.4.7 adds left and right virtual desktop lookup for Chrome on KDE
Plasma and Windows. Install it with the Browser Mods extension ID and grant
access in **Options → Virtual desktops**. Assign both shortcuts in **Keyboard
shortcuts**, then open a normal Chrome window on each desktop you want to use.
Chrome moves the selected tab when the helper identifies one destination
window in the same browsing mode. Windows reads the desktop order exposed by
Explorer and checks window membership with the virtual desktop manager.
