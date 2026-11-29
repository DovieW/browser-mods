import { parseSettings } from "../domain/hosts";

export const settingsKey = "mods.domainWarning.v1";
export const allowedOrigins = ["http://*/*", "https://*/*"];

export async function readDomainWarningSettings() {
  const value = await chrome.storage.sync.get(settingsKey);
  return parseSettings(value[settingsKey]);
}
