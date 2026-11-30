# Browser Mods desktop helper

The helper supports Google Chrome on **Kubuntu x64** and **Windows x64**. It checks for an existing Remote Desktop session and sends **Ctrl+Shift+P** to Bitwarden when enabled in Browser Mods. It runs on demand through Chrome Native Messaging and can also run an optional browser performance recorder independently of Chrome.

## Install a release

Download the archive for your computer from the [Browser Mods releases](https://github.com/DovieW/browser-mods/releases) and extract it. Get the Browser Mods extension ID from `chrome://extensions` with Developer mode enabled.

On Kubuntu:

```sh
./browser-mods-helper install YOUR_EXTENSION_ID
```

The helper uses `/usr/bin/ydotool`. Install the `ydotool` package if needed and use the distribution's keyboard input service. Run `ydotoold` as your session user with access to `/dev/uinput` and a user-owned mode-0600 socket at `$XDG_RUNTIME_DIR/.ydotool_socket`. If that service is already running, keep using it. The helper installer does not change device permissions or start a daemon.

On Windows, from PowerShell in the extracted folder:

```powershell
.\browser-mods-helper.exe install YOUR_EXTENSION_ID
```

The installer registers the Chrome host for the current user. In the RDP download helper settings, choose **Allow desktop session checks** if Chrome has yet to grant desktop helper access. Enabling **Use the desktop helper for Bitwarden autofill** also grants that access. For autofill, set Bitwarden's shortcut to **Ctrl+Shift+P** in `chrome://extensions/shortcuts`.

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

## Attach screenshots in local Herdr Codex panes

With helper 0.4.4, add a Herdr binding that remembers the idle Codex pane
you are using. The helper checks the pane and foreground Codex process.
Each remembered pane has its own timestamp and expires according to the
activity window in Browser Mods.

```toml
[[keys.command]]
key = "prefix+shift+i"
type = "shell"
command = 'HERDR_PANE_ID="$HERDR_ACTIVE_PANE_ID" ~/.local/lib/browser-mods/browser-mods-helper remember-codex'
description = "remember this Codex draft for a browser screenshot"
```

In Browser Mods **Features → Screenshots**, enable **Paste into remembered
local Codex panes**. Use the Herdr binding in the desired Codex pane, return to
Chrome and invoke the existing **Attach screenshot to ChatGPT** command. The
helper stages the PNG in the local runtime directory and inserts only the
image attachment path. It never presses Enter. Remote Herdr panes still
use their existing clipboard image bridge.

## Build and release

Run `cargo test --locked` and `cargo build --release --locked` in this directory. A `helper-v*` tag matching `Cargo.toml` builds both platform archives and publishes their SHA-256 checksums. The extension keeps its own version and release tags.
