use serde_json::{json, Value};
use std::{
    fs,
    io::Write,
    net::Ipv6Addr,
    path::Path,
    process::{Command, Stdio},
};

const API: &str = "http://127.0.0.1:5600/api/0";
const CURL: &str = "/usr/bin/curl";

pub fn request(value: &Value) -> Option<Value> {
    let result = match value["action"].as_str()? {
        "website-time-status" if value.as_object()?.len() == 1 => {
            if Path::new(CURL).is_file()
                && bucket_path().is_ok()
                && matches!(http("/info", None), Ok(200))
            {
                Ok(())
            } else {
                Err("activitywatch_unavailable")
            }
        }
        "website-time-write" => write_visit(value),
        _ => return None,
    };
    Some(match result {
        Ok(()) => json!({"ok":true}),
        Err(code) => json!({"ok":false,"code":code}),
    })
}

fn valid_hostname(host: &str) -> bool {
    if let Some(ipv6) = host
        .strip_prefix('[')
        .and_then(|value| value.strip_suffix(']'))
    {
        return ipv6.parse::<Ipv6Addr>().is_ok();
    }
    !host.is_empty()
        && host.len() <= 254
        && host.bytes().all(|byte| {
            byte.is_ascii_lowercase() || byte.is_ascii_digit() || b".-_".contains(&byte)
        })
}

fn valid_timestamp(timestamp: &str) -> bool {
    timestamp.len() == 24
        && timestamp
            .bytes()
            .zip(b"0000-00-00T00:00:00.000Z")
            .all(|(actual, template)| {
                if *template == b'0' {
                    actual.is_ascii_digit()
                } else {
                    actual == *template
                }
            })
}

fn visit(value: &Value) -> Option<Value> {
    let hostname = value["hostname"].as_str()?;
    let timestamp = value["timestamp"].as_str()?;
    let millis = value["durationMs"].as_u64()?;
    if value.as_object()?.len() != 4
        || !valid_hostname(hostname)
        || !valid_timestamp(timestamp)
        || !(1..=60_000).contains(&millis)
    {
        return None;
    }
    // The dashboard expects a URL and a title field. Both are built solely
    // from the hostname, never from the real document URL or title.
    Some(json!([{
        "timestamp": timestamp,
        "duration": millis as f64 / 1_000.0,
        "data": {
            "url": format!("https://{hostname}"),
            "title": hostname,
            "audible": false,
            "incognito": false
        }
    }]))
}

fn bucket_path() -> Result<(String, String), &'static str> {
    let hostname =
        fs::read_to_string("/proc/sys/kernel/hostname").map_err(|_| "activitywatch_unavailable")?;
    let hostname = hostname.trim();
    if hostname.is_empty()
        || !hostname
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"._-".contains(&b))
    {
        return Err("activitywatch_unavailable");
    }
    Ok((
        format!("/buckets/aw-watcher-web-chrome_{hostname}"),
        hostname.to_owned(),
    ))
}

fn write_visit(value: &Value) -> Result<(), &'static str> {
    let event = visit(value).ok_or("invalid_request")?;
    let (bucket, hostname) = bucket_path()?;
    let events = format!("{bucket}/events");
    let mut status = http(&events, Some(&event))?;
    if status == 404 {
        let metadata =
            json!({"type":"web.tab.current","client":"aw-client-web","hostname":hostname});
        if !matches!(http(&bucket, Some(&metadata))?, 200..=299 | 304) {
            return Err("activitywatch_write_failed");
        }
        status = http(&events, Some(&event))?;
    }
    match status {
        200..=299 => Ok(()),
        _ => Err("activitywatch_write_failed"),
    }
}

fn http(path: &str, body: Option<&Value>) -> Result<u16, &'static str> {
    let mut curl = Command::new(CURL);
    // Disable user config and proxies. This command never follows redirects
    // and has no caller-supplied destination.
    curl.args([
        "-q",
        "--noproxy",
        "*",
        "--max-time",
        "2",
        "--silent",
        "--output",
        "/dev/null",
        "--write-out",
        "%{http_code}",
    ]);
    curl.arg(format!("{API}{path}"));
    let output = if let Some(body) = body {
        let mut child = curl
            .args([
                "--header",
                "Content-Type: application/json",
                "--data-binary",
                "@-",
            ])
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()
            .map_err(|_| "activitywatch_unavailable")?;
        let written = child
            .stdin
            .take()
            .unwrap()
            .write_all(body.to_string().as_bytes());
        let result = child
            .wait_with_output()
            .map_err(|_| "activitywatch_unavailable")?;
        written.map_err(|_| "activitywatch_unavailable")?;
        result
    } else {
        curl.output().map_err(|_| "activitywatch_unavailable")?
    };
    if !output.status.success() {
        return Err("activitywatch_unavailable");
    }
    let code = std::str::from_utf8(&output.stdout)
        .ok()
        .and_then(|code| code.parse().ok());
    code.ok_or("activitywatch_unavailable")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_only_hostname_and_bounded_time() {
        let mut input = json!({
            "action": "website-time-write",
            "hostname": "shop.example",
            "timestamp": "2026-12-10T14:30:25.133Z",
            "durationMs": 2500
        });
        let event = visit(&input).unwrap();
        assert_eq!(event[0]["data"]["url"], "https://shop.example");
        assert_eq!(event[0]["duration"], 2.5);
        for hostname in [
            "user@shop.example",
            "shop.example:80",
            "shop.example/path",
            "shop.example?q=secret",
            "shop.example#fragment",
            "shop.example\n",
        ] {
            input["hostname"] = json!(hostname);
            assert!(visit(&input).is_none());
        }
        input["hostname"] = json!("[::1]");
        assert!(visit(&input).is_some());
        input["title"] = json!("secret");
        assert!(visit(&input).is_none());
    }
}
