import { CHATGPT_ORIGINS } from "../../../contracts/chatgpt-screenshot";

export const enabledKey = "mods.chatgptScreenshot.enabled";
export const scopeKey = "mods.chatgptScreenshot.scope";
export const activityKey = "mods.chatgptScreenshot.activity";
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
