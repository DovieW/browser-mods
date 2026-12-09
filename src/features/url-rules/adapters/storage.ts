import { maxEffectiveRules } from "../../../core/settings-profiles/model";
import { readSettings } from "../../../platform/storage/settings-profiles";
import {
  compatibleProfileRules,
  originPattern,
  readNavigationRules,
  type NavigationRuleDraft,
} from "../domain/rules";

export const urlRulesKey = "mods.urlRules.v1";
export const activePageUrlRulesKey = "mods.urlRules.activePage.v1";
export const firstRuleId = 31001;
export const ownedRule = (id: number) =>
  id >= firstRuleId && id < firstRuleId + 3 * maxEffectiveRules;

export async function loadUrlRules(edit?: string) {
  const stored = await readSettings("local", urlRulesKey, edit);
  const rules = readNavigationRules(stored[urlRulesKey]);
  return edit ? rules : compatibleProfileRules(rules);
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
