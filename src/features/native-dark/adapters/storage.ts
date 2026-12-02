import {
  nativeThemeGrant,
  nativeThemeKey,
  readDarkRules,
} from "../domain/rules";

export async function readNativeThemeRules() {
  const data = await chrome.storage.local.get(nativeThemeKey);
  const rules = readDarkRules(data[nativeThemeKey]);
  return Promise.all(
    rules.map(async (rule) => ({
      ...rule,
      granted: await chrome.permissions.contains(nativeThemeGrant(rule.origin)),
    })),
  );
}
