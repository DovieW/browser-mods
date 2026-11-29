import type { Tab } from "../../../contracts/browser";
import type {
  DiscardPlan,
  DiscardSummary,
} from "../../../contracts/tab-discard";
import type { BrowserPort } from "../../../platform/chrome/browser";
import { createContextService } from "../../../platform/chrome/context";
import { discardProtection } from "../domain/discard";

type Port = Pick<BrowserPort, "tabs" | "windows" | "tabGroups">;

export async function parkActiveTab(
  chrome: Port,
  windowId: number,
  tabs: Tab[],
  targets: ReadonlySet<number>,
) {
  const collapsed = new Set(
    (await chrome.tabGroups.query({ windowId }))
      .filter((group) => group.collapsed)
      .map((group) => group.id),
  );
  // Avoid waking a discarded tab or expanding a collapsed group.
  const fallback = tabs.find(
    (tab) =>
      !targets.has(tab.id) && !tab.discarded && !collapsed.has(tab.groupId),
  );
  if (fallback) await chrome.tabs.update(fallback.id, { active: true });
  else
    await chrome.tabs.create({
      windowId,
      url: "chrome://newtab/",
      active: true,
    });
}

export function createBatchDiscard(chrome: Port) {
  const { normalWindows, safeGetTab } = createContextService(chrome);

  return async (
    plan: DiscardPlan,
    incognito: boolean,
  ): Promise<DiscardSummary> => {
    const allowed = new Set(
      (await normalWindows())
        .filter((window) => window.incognito === incognito)
        .map((window) => window.id),
    );
    const requested = new Map(plan.tabs.map((tab) => [tab.id, tab]));
    const targets = new Set(requested.keys());
    const skipped: Record<string, number> = {};
    const skip = (reason: string) => {
      skipped[reason] = (skipped[reason] ?? 0) + 1;
    };
    const byWindow = new Map<number, Tab[]>();
    for (const tab of await chrome.tabs.query({ windowType: "normal" })) {
      if (tab.incognito !== incognito || !allowed.has(tab.windowId)) continue;
      const group = byWindow.get(tab.windowId) ?? [];
      group.push(tab);
      byWindow.set(tab.windowId, group);
    }

    const accepted = new Map<number, { windowId: number; url: string }>();
    for (const [windowId, tabs] of byWindow) {
      const eligible = tabs.filter((tab) => {
        const expected = requested.get(tab.id);
        if (!expected) return false;
        requested.delete(tab.id);
        if (expected.url !== tab.url || expected.windowId !== windowId) {
          skip("Changed or moved");
          return false;
        }
        const reason = discardProtection(tab, plan);
        if (reason) skip(reason);
        return !reason;
      });
      if (eligible.some((tab) => tab.active)) {
        try {
          const live = await chrome.tabs.query({ windowId });
          const active = live.find((tab) => tab.active);
          if (
            active &&
            active.incognito === incognito &&
            eligible.some(
              ({ id, url }) => id === active.id && url === active.url,
            ) &&
            !discardProtection(active, plan)
          )
            await parkActiveTab(chrome, windowId, live, targets);
        } catch {
          // Retry no focus changes. Inactive targets in this window can still unload.
        }
      }
      for (let index = 0; index < eligible.length; index += 4) {
        await Promise.all(
          eligible.slice(index, index + 4).map(async (expected) => {
            const tab = await safeGetTab(expected.id);
            if (
              !tab ||
              tab.url !== expected.url ||
              tab.windowId !== windowId ||
              tab.incognito !== incognito
            ) {
              skip("Closed, changed, or moved");
              return;
            }
            const reason =
              discardProtection(tab, plan) ||
              (tab.active ? "Still active" : "");
            if (reason) {
              skip(reason);
              return;
            }
            try {
              const result = await chrome.tabs.discard(tab.id);
              if (result?.discarded && result.url === tab.url) {
                accepted.set(result.id, { windowId, url: tab.url });
                return;
              }
            } catch {
              // Chrome may decline even if the tab appears eligible.
            }
            skip("Chrome declined");
          }),
        );
      }
    }
    if (requested.size)
      skipped["Closed or moved out of scope"] = requested.size;

    let discarded = 0;
    if (accepted.size) {
      const actual = await chrome.tabs.query({
        windowType: "normal",
        discarded: true,
      });
      for (const tab of actual) {
        const expected = accepted.get(tab.id);
        if (
          expected?.url === tab.url &&
          expected.windowId === tab.windowId &&
          tab.incognito === incognito
        )
          discarded++;
      }
      const changed = accepted.size - discarded;
      if (changed) skipped["Reloaded, changed, or closed"] = changed;
    }
    return { discarded, skipped };
  };
}
