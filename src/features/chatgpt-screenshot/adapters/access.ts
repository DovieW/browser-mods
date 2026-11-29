import { CHATGPT_ORIGINS } from "../../../contracts/chatgpt-screenshot";
import { desktopCommand, desktopPermission } from "./desktop";

export const enabledKey = "mods.chatgptScreenshot.enabled";
export const scopeKey = "mods.chatgptScreenshot.scope";
export const activityKey = "mods.chatgptScreenshot.activity";
export const desktopKey = "mods.chatgptScreenshot.desktop";
const chatgptAccess = { origins: CHATGPT_ORIGINS };

export async function canAttach() {
  const stored: unknown = (await chrome.storage.local.get(enabledKey))[
    enabledKey
  ];
  return stored === true && (await chrome.permissions.contains(chatgptAccess));
}

export async function setChatgptAccess(enabled: boolean) {
  if (enabled && !(await chrome.permissions.request(chatgptAccess)))
    throw Error("ChatGPT site access was declined.");
  await chrome.storage.local.set({ [enabledKey]: enabled });
}

export async function desktopSelected() {
  return (await chrome.storage.local.get(desktopKey))[desktopKey] === true;
}

export async function selectDesktop(enabled: boolean) {
  if (enabled) {
    if (!(await chrome.permissions.request(desktopPermission)))
      throw Error("Desktop helper access was declined.");
    if ((await desktopCommand({ action: "chatgpt-status" })) !== "ok")
      throw Error(
        "Desktop paste needs the updated helper and keyboard input service on Kubuntu.",
      );
  }
  await chrome.storage.local.set({ [desktopKey]: enabled });
}
