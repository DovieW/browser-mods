import { readPageRules } from "../domain/rules";

export const pageRulesKey = "mods.pageRules.v1";
export const activePageRulesKey = "mods.pageRules.active.v1";
export const markedLinksKey = "mods.pageRules.markLinks.v1";
export const allWebOrigins = ["http://*/*", "https://*/*"];

export async function readRuleSettings() {
  const values = await chrome.storage.local.get([
    pageRulesKey,
    activePageRulesKey,
    markedLinksKey,
  ]);
  return {
    rules: readPageRules(values[pageRulesKey]),
    active: readPageRules(values[activePageRulesKey]),
    markLinks: values[markedLinksKey] === true,
  };
}
