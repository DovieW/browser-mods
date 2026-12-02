import {
  cyclicRules,
  maxNavigationRules,
  networkRule,
  normaliseRule,
  orderedRules,
  originPattern,
  type NavigationRule,
} from "../domain/rules";
import {
  allowedPatterns,
  firstRuleId,
  loadUrlRules,
  ownedRule,
  urlRulesKey,
} from "./storage";

async function apply(rules: NavigationRule[]) {
  const [already, grants] = await Promise.all([
    chrome.declarativeNetRequest.getDynamicRules(),
    allowedPatterns(rules),
  ]);
  const current = already.filter(({ id }) => ownedRule(id));
  const ordered = orderedRules(rules);
  const addRules = ordered.flatMap((rule, index) => {
    if (!grants.has(originPattern(rule))) return [];
    const compiled = networkRule(
      rule,
      firstRuleId + index,
      300 + ordered.length - index,
    );
    return compiled ? [compiled] : [];
  });
  if (!current.length && !addRules.length) return;
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: current.map(({ id }) => id),
    addRules,
  });
}

export function registerUrlRules() {
  let pending = Promise.resolve<unknown>(undefined);
  function queue<T>(task: () => Promise<T>) {
    const job = pending.then(task);
    pending = job.catch(() => undefined);
    return job;
  }
  function reconcile() {
    void queue(async () => {
      const rules = await loadUrlRules();
      await apply(cyclicRules(rules) ? [] : rules);
    }).catch(() => {
      console.error("Browser Mods: Could not apply automatic URL rules.");
    });
  }
  async function save(id: string | null, value: unknown) {
    const before = await loadUrlRules();
    const rule = normaliseRule(value);
    if (!rule || (id && !before.some((record) => record.id === id)))
      throw Error("Enter a valid HTTP or HTTPS rule and check all fields.");
    if (!id && before.length >= maxNavigationRules)
      throw Error(`You can save up to ${maxNavigationRules} URL rules.`);
    if (!networkRule(rule, firstRuleId, 1))
      throw Error(
        "This exact address has none of the query parameters the rule removes.",
      );
    const next = id
      ? before.map((record) => (record.id === id ? { ...rule, id } : record))
      : [...before, { ...rule, id: crypto.randomUUID() }];
    if (cyclicRules(next))
      throw Error(
        "These redirects could loop. Choose a destination outside the matching rules.",
      );
    await write(before, next);
  }

  async function write(before: NavigationRule[], next: NavigationRule[]) {
    await chrome.storage.local.set({ [urlRulesKey]: next });
    try {
      await apply(next);
    } catch {
      await chrome.storage.local.set({ [urlRulesKey]: before });
      throw Error(
        "Chrome could not apply the URL rules. Your previous rules were kept.",
      );
    }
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
      !("type" in raw)
    )
      return false;
    let task: (() => Promise<void>) | undefined;
    if (
      raw.type === "mods.urlRules.save" &&
      "id" in raw &&
      (raw.id === null || typeof raw.id === "string") &&
      "value" in raw
    ) {
      const { id, value } = raw;
      task = () => save(id, value);
    }
    if (
      raw.type === "mods.urlRules.remove" &&
      "id" in raw &&
      typeof raw.id === "string"
    ) {
      const { id } = raw;
      task = async () => {
        const before = await loadUrlRules();
        const next = before.filter((rule) => rule.id !== id);
        if (next.length !== before.length) await write(before, next);
      };
    }
    if (!task) return false;
    void queue(task).then(
      () => {
        send({ ok: true });
      },
      (reason: unknown) => {
        send({
          error:
            reason instanceof Error
              ? reason.message
              : "Could not save this URL rule.",
        });
      },
    );
    return true;
  });
}
