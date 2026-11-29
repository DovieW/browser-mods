export const desktopPermission: chrome.permissions.Permissions = {
  permissions: ["nativeMessaging"],
};

type DesktopRequest =
  | { action: "chatgpt-status" | "chatgpt-track" | "chatgpt-untrack" }
  | { action: "chatgpt-paste"; seconds: number; expiresAt: number };

export async function desktopCommand(request: DesktopRequest) {
  try {
    const response: unknown = await chrome.runtime.sendNativeMessage(
      "com.doview.browser_mods",
      request,
    );
    if (response && typeof response === "object") {
      if ("ok" in response && response.ok === true) return "ok";
      if ("code" in response && response.code === "no_recent_chatgpt")
        return "chatgpt_desktop_recent";
      if ("code" in response && response.code === "focus_unconfirmed")
        return "chatgpt_desktop_target";
    }
  } catch {
    // The installed helper may be missing or too old to accept the request.
  }
  return "chatgpt_desktop_unavailable";
}
