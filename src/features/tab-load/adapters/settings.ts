import {
  editorProfile,
  readSettings,
  writeSettings,
} from "../../../platform/storage/settings-profiles";
import { loadSettingsKey, readLoadSettings } from "../domain/settings";

export async function getLoadSettings() {
  return readLoadSettings(
    (await readSettings("local", loadSettingsKey, editorProfile()))[
      loadSettingsKey
    ],
  );
}

export async function saveLoadSettings(
  value: ReturnType<typeof readLoadSettings>,
) {
  await writeSettings("local", {
    [loadSettingsKey]: readLoadSettings(value),
  });
}
