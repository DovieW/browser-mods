import {
  editorProfile,
  writeSettings,
} from "../../../platform/storage/settings-profiles";
import {
  autoDarkKey,
  autoDarkExcludedKey,
  autoDarkPermissionKey,
  automaticDarkExclusions,
  automaticDarkReaderEnabled,
  automaticDarkSite,
  isDarkReaderOptions,
  readExcludedSites,
} from "./automatic-settings";

const notifiedKey = "mods.autoDark.notified";

export function registerAutomaticDarkReader() {
  let pending: Promise<unknown> = Promise.resolve();
  chrome.permissions.onRemoved.addListener(({ origins }) => {
    if (origins?.length)
      void automaticDarkReaderEnabled()
        .then(async (enabled) => {
          if (enabled)
            await chrome.storage.local.set({
              [autoDarkPermissionKey]: crypto.randomUUID(),
            });
        })
        .catch(() => {});
  });
  chrome.runtime.onMessage.addListener((request: unknown, sender, respond) => {
    if (
      sender.id !== chrome.runtime.id ||
      sender.frameId !== 0 ||
      sender.tab?.incognito ||
      !request ||
      typeof request !== "object" ||
      !("type" in request)
    )
      return;
    const type = request.type;
    if (type === "mods.auto-dark.include") {
      if (
        !isDarkReaderOptions(sender) ||
        !("site" in request) ||
        typeof request.site !== "string"
      )
        return;
      const site = request.site;
      const update = pending.then(async () => {
        const edit = editorProfile(sender.url);
        const sites = await automaticDarkExclusions(edit);
        await writeSettings(
          "local",
          {
            [autoDarkExcludedKey]: sites.filter((entry) => entry !== site),
          },
          edit,
        );
        return true;
      });
      pending = update.catch(() => {});
      void update.then(respond, () => {
        respond(false);
      });
      return true;
    }
    if (
      type !== "mods.auto-dark.apply" &&
      type !== "mods.auto-dark.notice" &&
      type !== "mods.auto-dark.exclude" &&
      type !== "mods.auto-dark.allowed"
    )
      return;
    const address = URL.parse(sender.url ?? "");
    const site = automaticDarkSite(sender.url ?? "");
    const id = sender.tab?.id;
    const documentId = sender.documentId;
    if (!address || !site || id === undefined || !documentId) return;
    const hostname = site;
    const target = { tabId: id, documentIds: [documentId] };
    const grant = { origins: [`${address.protocol}//${site}/*`] };

    async function allowed() {
      return (
        (await automaticDarkReaderEnabled()) &&
        (await chrome.permissions.contains(grant)) &&
        !(await automaticDarkExclusions()).includes(hostname)
      );
    }

    async function act() {
      if (!(await allowed())) return false;
      if (type === "mods.auto-dark.allowed") return true;
      if (type === "mods.auto-dark.apply") {
        await chrome.scripting.executeScript({
          target,
          files: ["automatic-dark.js"],
        });
        return true;
      }
      if (type === "mods.auto-dark.exclude") {
        const exclusions = await automaticDarkExclusions();
        if (exclusions.length >= 512) return false;
        await writeSettings("local", {
          [autoDarkExcludedKey]: [...exclusions, site],
        });
        return true;
      }
      const notified = readExcludedSites(
        (await chrome.storage.local.get(notifiedKey))[notifiedKey],
      );
      if (notified.includes(hostname)) return false;
      await chrome.storage.local.set({
        [notifiedKey]: [site, ...notified].slice(0, 512),
      });
      return true;
    }
    // Only writes to the notice and exclusion lists need serialization.
    const update =
      type === "mods.auto-dark.notice" || type === "mods.auto-dark.exclude"
        ? pending.then(act)
        : act();
    if (type === "mods.auto-dark.notice" || type === "mods.auto-dark.exclude")
      pending = update.catch(() => {});
    void update.then(respond, () => {
      respond(false);
    });
    return true;
  });
}

export async function automaticDarkMatches() {
  if (!(await automaticDarkReaderEnabled())) return [];
  const origins = (await chrome.permissions.getAll()).origins ?? [];
  return origins.flatMap((origin) =>
    origin === "<all_urls>"
      ? ["http://*/*", "https://*/*"]
      : /^(?:https?|\*):\/\//.test(origin)
        ? [origin]
        : [],
  );
}

export function automaticDarkSettingChanged(
  changes: Record<string, chrome.storage.StorageChange>,
) {
  return autoDarkKey in changes;
}
