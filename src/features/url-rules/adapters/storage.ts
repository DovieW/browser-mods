import {
  maxNavigationRules,
  originPattern,
  readNavigationRules,
  type NavigationRuleDraft,
} from "../domain/rules";

export const urlRulesKey = "mods.urlRules.v1";
export const firstRuleId = 31001;
export const ownedRule = (id: number) =>
  id >= firstRuleId && id < firstRuleId + maxNavigationRules;

export async function loadUrlRules() {
  const stored = await chrome.storage.local.get(urlRulesKey);
  return readNavigationRules(stored[urlRulesKey]);
}

export async function urlRuleSiteRequirements() {
  return (await loadUrlRules())
    .filter(({ enabled }) => enabled)
    .map((rule) => [originPattern(rule)]);
}

export async function allowedPatterns(rules: NavigationRuleDraft[]) {
  const patterns = [
    ...new Set(rules.filter(({ enabled }) => enabled).map(originPattern)),
  ];
  const grants = await Promise.all(
    patterns.map((origin) =>
      chrome.permissions.contains({ origins: [origin] }),
    ),
  );
  return new Set(patterns.filter((_pattern, index) => grants[index]));
}
