import { loadSettingsKey, readLoadSettings } from "../domain/settings";

export async function getLoadSettings() {
  return readLoadSettings(
    (await chrome.storage.local.get(loadSettingsKey))[loadSettingsKey],
  );
}

export async function saveLoadSettings(
  value: ReturnType<typeof readLoadSettings>,
) {
  await chrome.storage.local.set({
    [loadSettingsKey]: readLoadSettings(value),
  });
}
