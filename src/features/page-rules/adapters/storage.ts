import { readPageRules } from "../domain/rules";
import { ruleOrigins } from "../domain/network";

export const pageRulesKey = "mods.pageRules.v1";
export const activePageRulesKey = "mods.pageRules.active.v1";
export const markedLinksKey = "mods.pageRules.markLinks.v1";
export const pendingPageRulesKey = "mods.pageRules.pending.v1";
export const allWebOrigins = ["http://*/*", "https://*/*"];

export async function readRuleSettings() {
  const values = await chrome.storage.local.get([
    pageRulesKey,
    activePageRulesKey,
    markedLinksKey,
    pendingPageRulesKey,
  ]);
  return {
    rules: readPageRules(values[pageRulesKey]),
    active: readPageRules(values[activePageRulesKey]),
    markLinks: values[markedLinksKey] === true,
    pending: values[pendingPageRulesKey] === true,
  };
}

export async function pageRuleSiteRequirements() {
  const { rules, markLinks } = await readRuleSettings();
  return [
    ...rules.filter(({ enabled }) => enabled).map(ruleOrigins),
    ...(markLinks ? [allWebOrigins] : []),
  ];
}
