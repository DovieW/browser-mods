import {
  editorProfile,
  readSettings,
  settingChanges,
  writeSettings,
} from "../../../platform/storage/settings-profiles";
import { isOptionsSender } from "../../../platform/chrome/options-sender";

export const autoDarkKey = "mods.autoDark.enabled";
export const autoDarkExcludedKey = "mods.autoDark.excluded";
export const autoDarkPermissionKey = "mods.autoDark.permissionRevision";
const autoDarkOrigins = ["http://*/*", "https://*/*"];

export async function automaticDarkReaderEnabled(edit = editorProfile()) {
  return (await readSettings("local", autoDarkKey, edit))[autoDarkKey] === true;
}

export async function setAutomaticDarkReader(enabled: boolean) {
  if (
    enabled &&
    !(await chrome.permissions.request({ origins: autoDarkOrigins }))
  )
    throw Error("Allow website access to darken bright pages.");
  await saveAutomaticDarkSetting(enabled);
}

export function automaticDarkSite(url: string) {
  const parsed = URL.parse(url);
  if (
    parsed &&
    (parsed.protocol === "https:" || parsed.protocol === "http:") &&
    !parsed.username &&
    !parsed.password
  )
    return parsed.hostname;
}

export function readExcludedSites(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      (value.slice(0, 512) as unknown[]).filter(
        (site): site is string =>
          typeof site === "string" &&
          site.length <= 253 &&
          automaticDarkSite("https://" + site) === site,
      ),
    ),
  ];
}

export async function automaticDarkExclusions(edit = editorProfile()) {
  return readExcludedSites(
    (await readSettings("local", autoDarkExcludedKey, edit))[
      autoDarkExcludedKey
    ],
  );
}

export function watchDarkExclusions(refresh: () => void) {
  function changed(changes: Record<string, chrome.storage.StorageChange>) {
    if (autoDarkExcludedKey in settingChanges(changes, "local", "local", true))
      refresh();
  }
  chrome.storage.local.onChanged.addListener(changed);
  return () => {
    chrome.storage.local.onChanged.removeListener(changed);
  };
}

export async function removeDarkExclusion(site: string) {
  const response: unknown = await chrome.runtime.sendMessage({
    type: "mods.auto-dark.include",
    site,
  });
  if (response !== true) throw Error("Couldn’t remove the site exclusion.");
}

export function isDarkReaderOptions(sender: chrome.runtime.MessageSender) {
  return isOptionsSender(sender) && !sender.tab?.incognito;
}

export async function saveAutomaticDarkSetting(
  enabled: boolean,
  edit?: string,
) {
  if (
    enabled &&
    !(await chrome.permissions.contains({ origins: autoDarkOrigins }))
  )
    throw Error("Allow all-sites access in Browser Mods first.");
  await writeSettings("local", { [autoDarkKey]: enabled }, edit);
}
