import {
  highlightPatterns,
  hostPattern,
  parseHighlightSettings,
  type HighlightSettings,
} from "../domain/settings";
import { highlightGrantsKey, highlightKey, loadHighlight } from "./storage";

const id = "browser-mods-selection-highlight";

async function apply(settings: HighlightSettings, previous: string[]) {
  const desired = highlightPatterns(settings);
  const allow = await Promise.all(
    desired.map((origin) => chrome.permissions.contains({ origins: [origin] })),
  );
  const matches = desired.filter((_origin, index) => allow[index]).sort();
  const [installed] = await chrome.scripting.getRegisteredContentScripts({
    ids: [id],
  });
  if (matches.length) {
    const excludeMatches = settings.excluded.map(hostPattern).sort();
    const value = {
      id,
      matches,
      excludeMatches,
      allFrames: true,
      runAt: "document_idle" as const,
      js: ["selection-highlight.js"],
      css: ["selection-highlight.css"],
    };
    if (!installed) await chrome.scripting.registerContentScripts([value]);
    else if (
      JSON.stringify(installed.matches) !== JSON.stringify(matches) ||
      JSON.stringify(installed.excludeMatches ?? []) !==
        JSON.stringify(excludeMatches)
    )
      await chrome.scripting.updateContentScripts([value]);
  } else if (installed)
    await chrome.scripting.unregisterContentScripts({ ids: [id] });
  if (JSON.stringify(matches) !== JSON.stringify(previous))
    await chrome.storage.local.set({ [highlightGrantsKey]: matches });
}

export function registerSelectionHighlight() {
  let pending = Promise.resolve<unknown>(undefined);
  function queue<T>(task: () => Promise<T>) {
    const work = pending.then(task);
    pending = work.catch(() => undefined);
    return work;
  }
  function reconcile() {
    void queue(async () => {
      const { settings, grants } = await loadHighlight();
      await apply(settings, grants);
    }).catch(() => {
      console.error("Browser Mods: Could not update selection highlighting.");
    });
  }

  chrome.runtime.onInstalled.addListener(({ reason }) => {
    if (reason !== "install") reconcile();
  });
  chrome.runtime.onStartup.addListener(reconcile);
  for (const event of [
    chrome.permissions.onAdded,
    chrome.permissions.onRemoved,
  ])
    event.addListener(({ origins }) => {
      if (origins?.length) reconcile();
    });
  chrome.runtime.onMessage.addListener((raw: unknown, sender, send) => {
    if (
      sender.id !== chrome.runtime.id ||
      sender.frameId !== 0 ||
      sender.url?.split(/[?#]/, 1)[0] !==
        chrome.runtime.getURL("options.html") ||
      !raw ||
      typeof raw !== "object" ||
      !("type" in raw) ||
      raw.type !== "mods.selectionHighlight.save" ||
      !("settings" in raw)
    )
      return false;
    const next = parseHighlightSettings(raw.settings);
    if (!next) return false;
    void queue(async () => {
      const { settings, grants } = await loadHighlight();
      await chrome.storage.local.set({ [highlightKey]: next });
      try {
        await apply(next, grants);
      } catch (reason) {
        await chrome.storage.local.set({ [highlightKey]: settings });
        await apply(settings, (await loadHighlight()).grants).catch(() => {});
        throw reason;
      }
      return (await loadHighlight()).grants;
    }).then(
      (grants) => {
        send({ ok: true, grants });
      },
      () => {
        send({ error: "Chrome could not apply selection highlighting." });
      },
    );
    return true;
  });
}
