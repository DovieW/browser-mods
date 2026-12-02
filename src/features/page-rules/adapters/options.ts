import { ruleOrigins } from "../domain/network";
import type { PageDraft } from "../domain/rules";
import { allWebOrigins, readRuleSettings } from "./storage";

type Change =
  | { operation: "mark"; enabled: boolean }
  | { operation: "save"; id: string | null; rule: PageDraft }
  | { operation: "remove"; id: string }
  | { operation: "move"; id: string; offset: -1 | 1 };

async function change(change: Change) {
  const response: { ok?: boolean; error?: string } | undefined =
    await chrome.runtime.sendMessage({
      type: "mods.pageRules.change",
      ...change,
    });
  if (!response?.ok)
    throw Error(response?.error ?? "Could not change page rules.");
}

export const pageRulesOptions = {
  read: readRuleSettings,
  async save(id: string | null, rule: PageDraft, grant: boolean) {
    const access = { origins: ruleOrigins(rule) };
    if (rule.enabled && grant && !(await chrome.permissions.contains(access)))
      await chrome.permissions.request(access);
    await change({ operation: "save", id, rule });
  },
  remove: (id: string) => change({ operation: "remove", id }),
  move: (id: string, offset: -1 | 1) =>
    change({ operation: "move", id, offset }),
  async mark(enabled: boolean) {
    if (
      enabled &&
      !(await chrome.permissions.contains({ origins: allWebOrigins })) &&
      !(await chrome.permissions.request({ origins: allWebOrigins }))
    )
      throw Error("Site access is needed to mark blocked links on web pages.");
    await change({ operation: "mark", enabled });
  },
  watch(refresh: () => void) {
    const changed = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (Object.keys(changes).some((key) => key.startsWith("mods.pageRules.")))
        refresh();
    };
    chrome.storage.local.onChanged.addListener(changed);
    return () => {
      chrome.storage.local.onChanged.removeListener(changed);
    };
  },
};
