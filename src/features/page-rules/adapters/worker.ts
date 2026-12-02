import { originPattern } from "../../../core/rules/scope";
import {
  pageNetworkRules,
  firstPageNetworkId,
  ruleOrigins,
} from "../domain/network";
import {
  maxPageRules,
  needsPageStyle,
  validatePageRule,
  type PageRule,
} from "../domain/rules";
import {
  allWebOrigins,
  activePageRulesKey,
  markedLinksKey,
  pageRulesKey,
  readRuleSettings,
} from "./storage";

const contentId = "browser-mods-page-rules";

export function registerPageRules() {
  let pending: Promise<unknown> = Promise.resolve();
  function queue<T>(task: () => Promise<T>) {
    const work = pending.then(task);
    pending = work.catch(() => undefined);
    return work;
  }

  async function apply(rules: PageRule[], markLinks: boolean) {
    const [granted, installed, network, markAllowed] = await Promise.all([
      Promise.all(
        rules.map(
          async (rule) =>
            rule.enabled &&
            chrome.permissions.contains({ origins: ruleOrigins(rule) }),
        ),
      ),
      chrome.scripting.getRegisteredContentScripts({ ids: [contentId] }),
      chrome.declarativeNetRequest.getDynamicRules(),
      markLinks && chrome.permissions.contains({ origins: allWebOrigins }),
    ]);
    const active = rules.filter((_rule, index) => granted[index]);
    const wanted = pageNetworkRules(
      active,
      chrome.runtime.getURL("blocked.html"),
    );
    const existing = network.filter(
      ({ id }) =>
        id >= firstPageNetworkId && id < firstPageNetworkId + 2 * maxPageRules,
    );
    if (JSON.stringify(existing) !== JSON.stringify(wanted)) {
      await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: existing.map(({ id }) => id),
        addRules: wanted,
      });
    }
    const matches = markAllowed
      ? allWebOrigins
      : [...new Set(active.filter(needsPageStyle).map(originPattern))].sort();
    if (matches.length) {
      const script: chrome.scripting.RegisteredContentScript = {
        id: contentId,
        matches,
        js: ["page-rules.js"],
        runAt: "document_start",
      };
      if (!installed.length)
        await chrome.scripting.registerContentScripts([script]);
      else if (
        JSON.stringify(installed[0]?.matches) !== JSON.stringify(matches)
      )
        await chrome.scripting.updateContentScripts([script]);
    } else if (installed.length)
      await chrome.scripting.unregisterContentScripts({ ids: [contentId] });
    const previous = await readRuleSettings();
    if (
      JSON.stringify(active) !== JSON.stringify(previous.active) ||
      JSON.stringify(rules) !== JSON.stringify(previous.rules) ||
      markAllowed !== previous.markLinks
    )
      await chrome.storage.local.set({
        [activePageRulesKey]: active,
        [pageRulesKey]: rules,
        [markedLinksKey]: markAllowed,
      });
  }

  function reconcile() {
    void queue(async () => {
      const { rules, markLinks } = await readRuleSettings();
      if (rules.length || markLinks) await apply(rules, markLinks);
    }).catch(() => {
      console.error("Browser Mods: Could not reconcile page rules.");
    });
  }
  chrome.runtime.onStartup.addListener(reconcile);
  chrome.runtime.onInstalled.addListener(({ reason }) => {
    if (reason !== "install") reconcile();
  });
  for (const event of [
    chrome.permissions.onAdded,
    chrome.permissions.onRemoved,
  ])
    event.addListener(({ origins }) => {
      if (origins?.length) reconcile();
    });

  chrome.runtime.onMessage.addListener((raw: unknown, sender, respond) => {
    if (
      sender.id !== chrome.runtime.id ||
      sender.frameId !== 0 ||
      sender.url?.split(/[?#]/, 1)[0] !==
        chrome.runtime.getURL("options.html") ||
      !raw ||
      typeof raw !== "object" ||
      !("type" in raw) ||
      raw.type !== "mods.pageRules.change" ||
      !("operation" in raw)
    )
      return false;
    const request = raw;
    void queue(async () => {
      const previous = await readRuleSettings();
      let { rules, markLinks } = previous;
      if (
        request.operation === "mark" &&
        "enabled" in request &&
        typeof request.enabled === "boolean"
      )
        markLinks = request.enabled;
      else if (
        "id" in request &&
        (request.id === null || typeof request.id === "string")
      ) {
        const id = request.id;
        const index = rules.findIndex((rule) => rule.id === id);
        if (id && index < 0)
          throw Error("This rule was changed in another settings tab.");
        if (request.operation === "remove" && index >= 0) {
          rules = rules.filter((rule) => rule.id !== id);
        } else if (
          request.operation === "move" &&
          index >= 0 &&
          "offset" in request &&
          (request.offset === -1 || request.offset === 1)
        ) {
          const target = index + request.offset;
          if (target < 0 || target >= rules.length) return;
          rules = [...rules];
          const [rule] = rules.splice(index, 1);
          if (rule) rules.splice(target, 0, rule);
        } else if (request.operation === "save" && "rule" in request) {
          const rule = validatePageRule(request.rule);
          if (!rule)
            throw Error("Check the rule name, address and action fields.");
          if (!id && rules.length >= maxPageRules)
            throw Error(`You can save up to ${maxPageRules} page rules.`);
          rules = id
            ? rules.map((previousRule) =>
                previousRule.id === id ? { ...rule, id } : previousRule,
              )
            : [...rules, { ...rule, id: crypto.randomUUID() }];
        } else throw Error("Unknown rule change.");
      } else throw Error("Unknown rule change.");
      try {
        await apply(rules, markLinks);
      } catch {
        await apply(previous.rules, previous.markLinks).catch(() => {});
        throw Error(
          "Chrome could not apply this change. Check the address length and permissions.",
        );
      }
    }).then(
      () => {
        respond({ ok: true });
      },
      (reason: unknown) => {
        respond({
          error:
            reason instanceof Error
              ? reason.message
              : "Could not update page rules.",
        });
      },
    );
    return true;
  });
}
