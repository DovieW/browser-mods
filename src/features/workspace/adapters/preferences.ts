import {
  parseScreenshotLabel,
  screenshotLabelDefaults,
} from "../../../core/clipboard/screenshot-label";
import {
  validatePreferences,
  parsePreferences,
  preferenceDefaults,
  type Preferences,
} from "../domain/preferences";
const prefix = "mods.ui.v1.";
export async function readPreferences(): Promise<Preferences> {
  const all = await chrome.storage.sync.get(
    Object.keys(preferenceDefaults).map((k) => prefix + k),
  );
  return parsePreferences(
    Object.fromEntries(
      Object.entries(all)
        .filter(([k]) => k.startsWith(prefix))
        .map(([k, v]) => [k.slice(prefix.length), v]),
    ),
  );
}
export async function savePreference<K extends keyof Preferences>(
  key: K,
  value: Preferences[K],
): Promise<void> {
  await chrome.storage.sync.set({
    [prefix + key]: parsePreferences({ [key]: value })[key],
  });
}
export async function savePopupLayout(
  items: string[],
  modes: Preferences["popupModes"],
) {
  const next = parsePreferences({ popupItems: items, popupModes: modes });
  await chrome.storage.sync.set({
    [prefix + "popupItems"]: next.popupItems,
    [prefix + "popupModes"]: next.popupModes,
  });
}
export function watchPreferences(
  callback: () => void,
  field?: keyof Preferences,
) {
  const listener = (
    changes: Record<string, chrome.storage.StorageChange>,
    area: string,
  ) => {
    if (area !== "sync") return;
    const changed = field
      ? prefix + field in changes
      : Object.keys(changes).some((key) => key.startsWith(prefix));
    if (changed) callback();
  };
  chrome.storage.onChanged.addListener(listener);
  return () => {
    chrome.storage.onChanged.removeListener(listener);
  };
}
async function savePreferences(value: Preferences): Promise<void> {
  await chrome.storage.sync.set(
    Object.fromEntries(Object.entries(value).map(([k, v]) => [prefix + k, v])),
  );
}
export async function readScreenshotLabelStyle() {
  const keys = Object.keys(screenshotLabelDefaults);
  const stored = await chrome.storage.sync.get(keys.map((key) => prefix + key));
  return parseScreenshotLabel(
    Object.fromEntries(keys.map((key) => [key, stored[prefix + key]])),
  );
}
export async function importPreferences(value: unknown): Promise<void> {
  if (!validatePreferences(value)) throw Error("Invalid settings backup.");
  await chrome.storage.local.set({
    "mods.ui.importBackup": await readPreferences(),
  });
  await savePreferences(parsePreferences(value));
}
export async function restorePreferences(): Promise<void> {
  const value: unknown = (
    await chrome.storage.local.get("mods.ui.importBackup")
  )["mods.ui.importBackup"];
  if (!validatePreferences(value))
    throw Error("No previous import to restore.");
  await savePreferences(parsePreferences(value));
}
