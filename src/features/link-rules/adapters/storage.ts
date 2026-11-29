import { rulesFrom, sourcePattern, type LinkRule } from "../domain/rules";

export const rulesKey = "mods.linkRules.v1";
export const grantsKey = "mods.linkRules.available.v1";

export async function readRouting() {
  const stored = await chrome.storage.local.get([rulesKey, grantsKey]);
  const rules: LinkRule[] = rulesFrom(stored[rulesKey]);
  const available: unknown = stored[grantsKey];
  const grants = new Set<string>(
    Array.isArray(available)
      ? available.filter((value): value is string => typeof value === "string")
      : [],
  );
  return { rules, grants };
}

export async function resolveGrants(rules: LinkRule[]) {
  const patterns = [...new Set(rules.map(sourcePattern))];
  const allowed = await Promise.all(
    patterns.map((pattern) =>
      chrome.permissions.contains({ origins: [pattern] }),
    ),
  );
  return patterns.filter((_, index) => allowed[index]).sort();
}
