#[cfg(target_os = "linux")]
mod plasma;

pub fn request(value: &serde_json::Value) -> Option<Result<(), &'static str>> {
    let object = value.as_object()?;
    let action = object.get("action")?.as_str()?;
    match action {
        "chatgpt-status" if object.len() == 1 => Some(status()),
        "chatgpt-track" if object.len() == 1 => Some(track(true)),
        "chatgpt-untrack" if object.len() == 1 => Some(track(false)),
        "chatgpt-paste" if object.len() == 3 => {
            let seconds = object.get("seconds")?.as_u64()?;
            let expires = object.get("expiresAt")?.as_u64()?;
            (1..=3600)
                .contains(&seconds)
                .then(|| paste(seconds, expires))
        }
        _ => None,
    }
}

fn status() -> Result<(), &'static str> {
    #[cfg(target_os = "linux")]
    return plasma::status();
    #[cfg(not(target_os = "linux"))]
    Err("unsupported")
}

fn track(enabled: bool) -> Result<(), &'static str> {
    #[cfg(target_os = "linux")]
    return plasma::track(enabled);
    #[cfg(not(target_os = "linux"))]
    {
        let _ = enabled;
        Err("unsupported")
    }
}

fn paste(seconds: u64, expires: u64) -> Result<(), &'static str> {
    #[cfg(target_os = "linux")]
    return plasma::paste(seconds, expires);
    #[cfg(not(target_os = "linux"))]
    {
        let _ = (seconds, expires);
        Err("unsupported")
    }
}
