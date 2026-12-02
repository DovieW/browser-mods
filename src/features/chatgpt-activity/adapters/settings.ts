import { CHATGPT_ORIGINS } from "../../../contracts/chatgpt-screenshot";

export const activityKey = "mods.chatgptActivity.v1";
export const activeKey = "mods.chatgptActivity.allowed.v1";
export const siteAccess = { origins: CHATGPT_ORIGINS };

export const activityOptions = {
  async read() {
    const data = await chrome.storage.local.get([activityKey, activeKey]);
    return {
      enabled: data[activityKey] === true,
      active: data[activeKey] === true,
    };
  },
  async save(enabled: boolean) {
    if (enabled) await chrome.permissions.request(siteAccess);
    const result: unknown = await chrome.runtime.sendMessage({
      type: "mods.chatgptActivity.save",
      enabled,
    });
    if (
      !result ||
      typeof result !== "object" ||
      !("ok" in result) ||
      result.ok !== true
    )
      throw Error("Could not save the ChatGPT activity indicator.");
    return activityOptions.read();
  },
};
