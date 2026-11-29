import { engines, origins, webUrl } from "../domain/search";
import { readSearchSettings } from "./storage";

export async function middleClickPreview(url: string) {
  if (!webUrl(url)) return;
  const [settings, granted] = await Promise.all([
    readSearchSettings(),
    chrome.permissions.contains({ origins }),
  ]);
  return {
    engine:
      Object.entries(engines).find(
        ([, template]) => template === settings.template,
      )?.[0] ?? "Custom search engine",
    availability: !settings.enabled
      ? "Gesture off"
      : granted
        ? "Available on this page"
        : "Site access needed",
  };
}
