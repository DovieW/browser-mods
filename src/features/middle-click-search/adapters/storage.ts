import { preferences } from "../domain/search";
export const settingsKey = "mods.middleClickSearch.v1";
export const scopeKey = "mods.middleClickSearch.active.v1";

export async function readSearchSettings() {
  return preferences(
    (await chrome.storage.local.get(settingsKey))[settingsKey],
  );
}
