import { readPinRules } from "../domain/rules";

export const pinRulesKey = "mods.pinRules.v1";

export async function loadPinRules() {
  const stored = await chrome.storage.local.get(pinRulesKey);
  return readPinRules(stored[pinRulesKey]);
}
