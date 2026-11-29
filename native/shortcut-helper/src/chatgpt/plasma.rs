use std::{
    env, fs, io,
    os::unix::fs::OpenOptionsExt,
    path::PathBuf,
    process::{Command, Stdio},
    thread,
    time::{Duration, SystemTime, UNIX_EPOCH},
};

use crate::backend;

const TRACKER: &str = "browser-mods-chatgpt-recency";
const KWIN: &str = "org.kde.KWin";
const SCRIPTING: &str = "org.kde.kwin.Scripting";
const TRACKING_SCRIPT: &str = r#"
function chatGPTWindow(window) {
    if (!window || !window.normalWindow || window.transient ||
        String(window.resourceClass).toLowerCase() !== "chatgpt") return null;
    return { id: String(window.internalId), pid: window.pid };
}

let activeChat = chatGPTWindow(workspace.activeWindow);
let recent = null;
workspace.windowActivated.connect(window => {
    const next = chatGPTWindow(window);
    if (activeChat && (!next || next.id !== activeChat.id)) {
        recent = { id: activeChat.id, pid: activeChat.pid, at: Date.now() };
    }
    activeChat = next;
});
registerShortcut("browser-mods-chatgpt-recency", "Browser Mods ChatGPT window lookup", "", () => {
    const source = workspace.activeWindow;
    if (!recent || !source || !source.normalWindow || source.transient ||
        !/^google-chrome(-stable)?$/i.test(String(source.resourceClass))) {
        print("BModsChatGPTRecent none");
        return;
    }
    print("BModsChatGPTRecent " + recent.id + " " + recent.pid + " " + recent.at +
        " " + String(source.internalId));
});
"#;

fn run(program: &str, args: &[&str]) -> Result<String, &'static str> {
    let result = Command::new("/usr/bin/timeout")
        .args(["--kill-after=0.1s", "0.7s", program])
        .args(args)
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .output()
        .map_err(|_| "desktop_unavailable")?;
    if !result.status.success() {
        return Err("desktop_unavailable");
    }
    String::from_utf8(result.stdout)
        .map(|value| value.trim().to_string())
        .map_err(|_| "desktop_unavailable")
}

fn dbus(args: &[&str]) -> Result<String, &'static str> {
    run("/usr/bin/qdbus6", args)
}

fn scripting(method: &str, args: &[&str]) -> Result<String, &'static str> {
    let method = format!("{SCRIPTING}.{method}");
    let mut command = vec![KWIN, "/Scripting", &method];
    command.extend_from_slice(args);
    dbus(&command)
}

struct Script {
    path: PathBuf,
    name: String,
}

impl Script {
    fn new(name: &str, body: &str) -> Result<Self, &'static str> {
        use std::io::Write;

        let runtime = env::var_os("XDG_RUNTIME_DIR").ok_or("desktop_unavailable")?;
        let path = PathBuf::from(runtime).join(format!("{name}-{}.js", std::process::id()));
        let mut file = fs::OpenOptions::new()
            .create_new(true)
            .write(true)
            .mode(0o600)
            .open(&path)
            .map_err(|_| "desktop_unavailable")?;
        let script = Self {
            path,
            name: name.into(),
        };
        file.write_all(body.as_bytes())
            .map_err(|_| "desktop_unavailable")?;
        Ok(script)
    }

    fn start(&self) -> Result<(), &'static str> {
        let path = self.path.to_str().ok_or("desktop_unavailable")?;
        let id = scripting("loadScript", &[path, &self.name])?;
        let id = id.parse::<u32>().map_err(|_| "desktop_unavailable")?;
        dbus(&[
            KWIN,
            &format!("/Scripting/Script{id}"),
            "org.kde.kwin.Script.run",
        ])?;
        Ok(())
    }
}

impl Drop for Script {
    fn drop(&mut self) {
        let _ = fs::remove_file(&self.path);
    }
}

pub(super) fn status() -> Result<(), &'static str> {
    if !backend::ready() {
        return Err("input_unavailable");
    }
    scripting("isScriptLoaded", &[TRACKER]).map(|_| ())
}

pub(super) fn track(enabled: bool) -> Result<(), &'static str> {
    match (enabled, scripting("isScriptLoaded", &[TRACKER])?.as_str()) {
        (false, "true") => {
            if scripting("unloadScript", &[TRACKER])? != "true" {
                return Err("desktop_unavailable");
            }
        }
        (true, "false") => {
            if !backend::ready() {
                return Err("input_unavailable");
            }
            let script = Script::new(TRACKER, TRACKING_SCRIPT)?;
            if let Err(error) = script.start() {
                let _ = scripting("unloadScript", &[TRACKER]);
                return Err(error);
            }
        }
        (_, "true" | "false") => {}
        _ => return Err("desktop_unavailable"),
    }
    if !enabled {
        dbus(&[
            "org.kde.kglobalaccel",
            "/kglobalaccel",
            "org.kde.KGlobalAccel.unregister",
            "kwin",
            TRACKER,
        ])?;
    }
    Ok(())
}

fn epoch() -> Result<Duration, &'static str> {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| "desktop_unavailable")
}

fn reply(prefix: &str, since: Duration) -> Result<String, &'static str> {
    let since = format!("@{}.{:06}", since.as_secs(), since.subsec_micros());
    for attempt in 0..3 {
        if attempt > 0 {
            thread::sleep(Duration::from_millis(45));
        }
        if let Ok(output) = run(
            "/usr/bin/journalctl",
            &[
                "--user",
                "--no-pager",
                "-o",
                "cat",
                "--since",
                &since,
                "-u",
                "plasma-kwin_wayland.service",
                "-u",
                "plasma-kwin_x11.service",
                "-n",
                "1",
                "--grep",
                &format!("^js: {prefix} "),
            ],
        ) {
            if let Some(value) = output.strip_prefix(&format!("js: {prefix} ")) {
                return Ok(value.to_string());
            }
        }
    }
    Err("desktop_unavailable")
}

fn window_id(id: &str) -> bool {
    let Some(id) = id.strip_prefix('{').and_then(|id| id.strip_suffix('}')) else {
        return false;
    };
    id.len() == 36
        && id.split('-').map(str::len).eq([8, 4, 4, 4, 12])
        && id
            .bytes()
            .all(|byte| byte.is_ascii_hexdigit() || byte == b'-')
}

struct Target {
    id: String,
    pid: u32,
    source: String,
    at: u64,
}

fn target(response: &str, now: u64, seconds: u64) -> Option<Target> {
    let mut fields = response.split_ascii_whitespace();
    let (id, pid, at, source) = (
        fields.next()?,
        fields.next()?.parse::<u32>().ok()?,
        fields.next()?.parse::<u64>().ok()?,
        fields.next()?,
    );
    let age = now.checked_sub(at)?;
    if fields.next().is_some()
        || !window_id(id)
        || !window_id(source)
        || id == source
        || pid == 0
        || age > seconds * 1000
    {
        return None;
    }
    Some(Target {
        id: id.into(),
        pid,
        source: source.into(),
        at,
    })
}

fn chatgpt_process(pid: u32) -> io::Result<bool> {
    Ok(fs::read_link(format!("/proc/{pid}/exe"))?.as_os_str() == "/usr/lib/chatgpt/ChatGPT")
}

fn observe(seconds: u64) -> Result<Target, &'static str> {
    let requested = epoch()?;
    track(true)?;
    dbus(&[
        "org.kde.kglobalaccel",
        "/component/kwin",
        "org.kde.kglobalaccel.Component.invokeShortcut",
        TRACKER,
    ])?;
    let response = reply("BModsChatGPTRecent", requested)?;
    let target =
        target(&response, epoch()?.as_millis() as u64, seconds).ok_or("no_recent_chatgpt")?;
    if !chatgpt_process(target.pid).unwrap_or(false) {
        return Err("no_recent_chatgpt");
    }
    if !backend::ready() {
        return Err("input_unavailable");
    }
    Ok(target)
}

pub(super) fn recent(seconds: u64) -> Result<u64, &'static str> {
    Ok(observe(seconds)?.at)
}

pub(super) fn paste(seconds: u64, expires: u64, expected: Option<u64>) -> Result<(), &'static str> {
    let now = epoch()?.as_millis() as u64;
    if expires < now || expires - now > 5000 {
        return Err("expired");
    }
    let target = observe(seconds)?;
    if expected.is_some_and(|at| at != target.at) {
        return Err("focus_unconfirmed");
    }
    let expires = expires.min(target.at + seconds * 1000);
    let now = epoch()?;
    let name = format!("browser-mods-chatgpt-focus-{}", std::process::id());
    let marker = format!("BModsChatGPTFocus{}", std::process::id());
    let body = format!(
        r#"
const source = workspace.activeWindow;
const isTarget = window => window && String(window.internalId) === "{id}";
const target = workspace.windowList().find(window =>
    isTarget(window) && window.pid === {pid} &&
    window.normalWindow && !window.transient &&
    String(window.resourceClass).toLowerCase() === "chatgpt");
if (Date.now() <= {expires} && source && String(source.internalId) === "{source}" && target) {{
    workspace.activeWindow = target;
    if (isTarget(workspace.activeWindow)) {{
        workspace.windowActivated.connect(window => {{
            if (!isTarget(window)) print("{marker} changed");
        }});
        print("{marker} " + Date.now());
    }} else {{
        print("{marker} changed");
    }}
}} else {{
    print("{marker} changed");
}}
"#,
        id = target.id,
        pid = target.pid,
        source = target.source
    );
    let script = Script::new(&name, &body)?;
    let focused = script
        .start()
        .and_then(|()| reply(&marker, now))
        .ok()
        .and_then(|value| value.parse::<u128>().ok())
        .is_some_and(|focused_at| {
            epoch().is_ok_and(|now| {
                let now = now.as_millis();
                now <= expires.into() && now.checked_sub(focused_at).is_some_and(|age| age <= 250)
            })
        });
    let pasted = if focused {
        backend::paste()
    } else {
        Err("focus_unconfirmed")
    };
    let _ = scripting("unloadScript", &[&name]);
    pasted
}

#[cfg(test)]
mod tests {
    use super::target;

    #[test]
    fn recent_window_response_requires_exact_ids_and_fresh_timestamp() {
        let id = "{11111111-1111-1111-1111-111111111111}";
        let source = "{22222222-2222-2222-2222-222222222222}";
        let response = format!("{id} 123 4000 {source}");
        assert_eq!(target(&response, 5000, 1).unwrap().pid, 123);
        assert!(target(&response, 5001, 1).is_none());
        assert!(target(&response, 3999, 1).is_none());
        assert!(target(&format!("{response} extra"), 5000, 1).is_none());
        assert!(target(&format!("invalid 123 4000 {source}"), 5000, 1).is_none());
        assert!(target(&format!("{id} 123 4000 {id}"), 5000, 1).is_none());
    }
}
