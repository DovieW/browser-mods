import { inspectPageBrightness } from "../../../platform/chrome/page-brightness";
import { automaticDarkReaderEnabled } from "./automatic-settings";

export async function probeAutomaticDarkReader(triedNative: boolean) {
  if (
    chrome.extension.inIncognitoContext ||
    !(await automaticDarkReaderEnabled())
  )
    return;
  if (triedNative) {
    // Give the site's own listener time to apply its theme.
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 750);
    });
  }
  if (inspectPageBrightness() === "bright")
    await chrome.runtime.sendMessage({ type: "mods.auto-dark.apply" });
}
