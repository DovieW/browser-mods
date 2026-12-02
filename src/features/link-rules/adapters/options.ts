import { sourcePattern, type LinkRuleDraft } from "../domain/rules";
import { backgroundKey, grantsKey, readRouting, rulesKey } from "./storage";

async function change(message: Record<string, unknown>) {
  const result: unknown = await chrome.runtime.sendMessage(message);
  if (
    result &&
    typeof result === "object" &&
    "ok" in result &&
    result.ok === true
  )
    return;
  throw Error(
    result &&
      typeof result === "object" &&
      "error" in result &&
      typeof result.error === "string"
      ? result.error
      : "Could not update link opening rules.",
  );
}

export const linkRulesOptions = {
  read: readRouting,
  watch(update: () => void) {
    const listener = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string,
    ) => {
      if (
        area === "local" &&
        (rulesKey in changes ||
          grantsKey in changes ||
          backgroundKey in changes)
      )
        update();
    };
    chrome.storage.onChanged.addListener(listener);
    return () => {
      chrome.storage.onChanged.removeListener(listener);
    };
  },
  requestAccess: (draft: LinkRuleDraft) =>
    chrome.permissions.request({ origins: [sourcePattern(draft)] }),
  save: (id: string | null, draft: LinkRuleDraft) =>
    change({ type: "mods.linkRules.save", id, draft }),
  remove: (id: string) => change({ type: "mods.linkRules.remove", id }),
  requestBackgroundAccess: (origin: string) =>
    chrome.permissions.request({ origins: [origin] }),
  saveBackground: (
    update: { enabled: boolean } | { host: string; mode: boolean | null },
  ) => change({ type: "mods.linkRules.background", change: update }),
};
