import {
  allWebsites,
  gmailProtectedDestination,
  maxRules,
  normalizeDraft,
  rulesForPage,
  selectRule,
  sourcePattern,
  webUrl,
  type LinkRule,
} from "../domain/rules";
import { grantsKey, readRouting, resolveGrants, rulesKey } from "./storage";

const scriptId = "browser-mods-link-opening-rules";
const file = "link-rules.js";

async function openRuleTab(
  source: chrome.tabs.Tab,
  url: string,
  rule: LinkRule,
) {
  const pinned =
    rule.pin === "pinned" || (rule.pin === "source" && source.pinned);
  const after = rule.placement === "near";
  const before = rule.placement === "before";
  const near = after || before;
  const joinGroup = !pinned && source.groupId >= 0 && rule.group === "source";
  const outsideGroup = !pinned && rule.group === "outside";
  let index = near
    ? source.index + Number(after)
    : rule.placement === "start"
      ? 0
      : undefined;

  if ((joinGroup && !near) || (outsideGroup && near && source.groupId >= 0)) {
    const members = await chrome.tabs.query({
      windowId: source.windowId,
      groupId: source.groupId,
    });
    if (members.length) {
      const slots = members.map((tab) => tab.index);
      index =
        before || rule.placement === "start"
          ? Math.min(...slots)
          : Math.max(...slots) + 1;
    }
  }

  const opened = await chrome.tabs.create({
    windowId: source.windowId,
    ...(index === undefined ? {} : { index }),
    pinned,
    url,
    active: rule.mode === "foreground",
  });
  if (opened.id === undefined) return;
  // The link is open even if Chrome changed the group during the operation.
  if (joinGroup && opened.groupId !== source.groupId)
    await chrome.tabs
      .group({ groupId: source.groupId, tabIds: opened.id })
      .catch(() => {});
  if (outsideGroup && opened.groupId >= 0)
    await chrome.tabs.ungroup([opened.id]).catch(() => {});
}

export function registerLinkRules() {
  let queue = Promise.resolve<unknown>(undefined);
  function enqueue<T>(task: () => Promise<T>) {
    const result = queue.then(task);
    queue = result.catch(() => undefined);
    return result;
  }

  async function reconcile(reinject = false) {
    const { rules, grants: previous } = await readRouting();
    const grants = await resolveGrants(rules);
    const matches = grants.includes(allWebsites) ? [allWebsites] : grants;

    const [registered] = await chrome.scripting.getRegisteredContentScripts({
      ids: [scriptId],
    });
    const before = registered?.matches ?? [];
    if (!matches.length && registered) {
      await chrome.scripting.unregisterContentScripts({ ids: [scriptId] });
    } else if (matches.length && !registered) {
      await chrome.scripting.registerContentScripts([
        { id: scriptId, js: [file], matches, runAt: "document_start" },
      ]);
    } else if (
      registered &&
      JSON.stringify(before) !== JSON.stringify(matches)
    ) {
      await chrome.scripting.updateContentScripts([
        { id: scriptId, js: [file], matches },
      ]);
    }

    if (
      grants.length !== previous.size ||
      grants.some((pattern) => !previous.has(pattern))
    )
      await chrome.storage.local.set({ [grantsKey]: grants });

    const newlyCovered = reinject
      ? matches
      : matches.filter(
          (pattern) =>
            !before.includes(allWebsites) && !before.includes(pattern),
        );
    if (!newlyCovered.length) return;
    const open = await chrome.tabs.query({ url: newlyCovered });
    const targets = open.flatMap(({ id, discarded, frozen }) =>
      id === undefined || discarded || frozen ? [] : [id],
    );
    const batchSize = 16;
    for (let start = 0; start < targets.length; start += batchSize) {
      await Promise.allSettled(
        targets.slice(start, start + batchSize).map((tabId) =>
          chrome.scripting.executeScript({
            target: { tabId },
            files: [file],
            injectImmediately: true,
          }),
        ),
      );
    }
  }

  const schedule = (reinject = false) =>
    void enqueue(() => reconcile(reinject)).catch(() => {
      console.error("Browser Mods: Could not apply link opening rules.");
    });

  async function save(id: string | null, input: unknown) {
    const draft = normalizeDraft(input);
    const { rules } = await readRouting();
    if (!draft || (id && !rules.some((rule) => rule.id === id)))
      return {
        error: "This rule could not be saved. Check the site and domain.",
      };
    if (!id && rules.length >= maxRules)
      return { error: `You can save up to ${maxRules} link opening rules.` };
    if (
      rules.some(
        (rule) =>
          rule.id !== id &&
          rule.destination === draft.destination &&
          rule.source === draft.source &&
          rule.subdomains === draft.subdomains,
      )
    )
      return { error: "A rule for this combination of sites already exists." };
    const next: LinkRule = { ...draft, id: id ?? crypto.randomUUID() };
    await chrome.storage.local.set({
      [rulesKey]: id
        ? rules.map((rule) => (rule.id === id ? next : rule))
        : [...rules, next],
    });
    return { ok: true };
  }

  async function remove(id: string) {
    const { rules } = await readRouting();
    const next = rules.filter((rule) => rule.id !== id);
    if (next.length !== rules.length)
      await chrome.storage.local.set({ [rulesKey]: next });
    return { ok: true };
  }

  async function route(
    sender: chrome.runtime.MessageSender,
    clickedFrom: string,
    rawUrl: string,
  ) {
    const sourceTab = sender.tab;
    if (
      sender.frameId !== 0 ||
      sender.documentLifecycle !== "active" ||
      sourceTab?.id === undefined ||
      !sourceTab.active ||
      !sender.url
    )
      return false;
    const source = webUrl(clickedFrom);
    const target = webUrl(rawUrl);
    if (
      !source ||
      !target ||
      sender.origin !== source.origin ||
      webUrl(sender.url)?.origin !== source.origin
    )
      return false;

    const [{ rules, grants }, live] = await Promise.all([
      readRouting(),
      chrome.tabs.get(sourceTab.id),
    ]);
    const selected = selectRule(
      rulesForPage(rules, grants, source),
      source,
      gmailProtectedDestination(source, target) ?? target,
    );
    if (
      !selected ||
      !live.active ||
      live.url !== source.href ||
      live.pendingUrl ||
      live.incognito !== sourceTab.incognito ||
      live.windowId !== sourceTab.windowId
    )
      return false;
    if (
      !(await chrome.permissions.contains({
        origins: [sourcePattern(selected)],
      }))
    )
      return false;

    if (selected.mode === "current") {
      await chrome.tabs.update(sourceTab.id, { url: target.href });
    } else {
      await openRuleTab(live, target.href, selected);
    }
    return true;
  }

  chrome.runtime.onInstalled.addListener(() => {
    schedule(true);
  });
  chrome.runtime.onStartup.addListener(() => {
    schedule();
  });
  chrome.permissions.onAdded.addListener(({ origins }) => {
    if (origins?.length) schedule();
  });
  chrome.permissions.onRemoved.addListener(({ origins }) => {
    if (origins?.length) schedule();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && rulesKey in changes) schedule();
  });
  chrome.runtime.onMessage.addListener((raw: unknown, sender, send) => {
    if (
      !raw ||
      typeof raw !== "object" ||
      !("type" in raw) ||
      sender.id !== chrome.runtime.id
    )
      return false;
    if (
      raw.type === "mods.linkRules.route" &&
      "source" in raw &&
      typeof raw.source === "string" &&
      "url" in raw &&
      typeof raw.url === "string"
    ) {
      void route(sender, raw.source, raw.url).then(send, () => {
        send(false);
      });
      return true;
    }
    if (
      sender.url !== chrome.runtime.getURL("options.html") &&
      !sender.url?.startsWith(chrome.runtime.getURL("options.html") + "#") &&
      !sender.url?.startsWith(chrome.runtime.getURL("options.html") + "?")
    )
      return false;

    const failure = () => {
      send({ error: "Could not update link opening rules." });
    };
    if (
      raw.type === "mods.linkRules.save" &&
      "id" in raw &&
      "draft" in raw &&
      (raw.id === null || typeof raw.id === "string")
    ) {
      const { id, draft } = raw;
      void enqueue(() => save(id, draft)).then(send, failure);
      return true;
    }
    if (
      raw.type === "mods.linkRules.remove" &&
      "id" in raw &&
      typeof raw.id === "string"
    ) {
      const { id } = raw;
      void enqueue(() => remove(id)).then(send, failure);
      return true;
    }
    return false;
  });
}
