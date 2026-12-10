import { z } from "zod";
export type ScopeMode = "tab" | "all";
export const allSites = { origins: ["http://*/*", "https://*/*"] };

export function publicUrl(value: string | undefined) {
  const url = URL.parse(value ?? "");
  if (
    !url ||
    !["http:", "https:"].includes(url.protocol) ||
    ["chromewebstore.google.com", "chrome.google.com"].includes(url.hostname) ||
    url.username ||
    url.password
  )
    return;
  url.search = "";
  url.hash = "";
  return url.href;
}

export function siteGrant(address: string | undefined) {
  const url = URL.parse(publicUrl(address) ?? "");
  return url
    ? { origins: [url.protocol + "//" + url.hostname + "/*"] }
    : undefined;
}

export async function activeTab(windowId: number) {
  const [tab] = await chrome.tabs.query({
    windowId,
    active: true,
    windowType: "normal",
  });
  return tab?.incognito === false ? tab : undefined;
}

export async function previousWebTab(windowId: number, activeId?: number) {
  const tabs = await chrome.tabs.query({ windowId, windowType: "normal" });
  return tabs
    .filter(
      (tab) =>
        tab.id !== activeId &&
        !tab.active &&
        !tab.incognito &&
        !tab.discarded &&
        !tab.frozen &&
        !tab.pendingUrl &&
        publicUrl(tab.url),
    )
    .sort((a, b) => b.lastAccessed - a.lastAccessed)[0];
}

const tabTarget = z.object({
  id: z.number().int(),
  windowId: z.number().int(),
  url: z.string().optional(),
});
export const scopeSnapshot = z.object({
  current: z.string().optional(),
  previous: z.string().optional(),
  tabs: z.array(z.tuple([z.string(), tabTarget])).max(2000),
});
type ScopeSnapshot = z.infer<typeof scopeSnapshot>;

export function createScope(
  mode: ScopeMode,
  initial: chrome.tabs.Tab | undefined,
  signal: AbortSignal,
  restored?: ScopeSnapshot,
  previousTab?: chrome.tabs.Tab,
) {
  const handles = new Map(restored?.tabs ?? []);
  const names = new Map(
    Array.from(handles, ([name, tab]) => [tab.id, name] as const),
  );
  function remember(tab: chrome.tabs.Tab) {
    if (tab.incognito || tab.id === undefined) return;
    const id = tab.id;
    if (!names.has(id) && names.size >= 2000) return;
    const name = names.get(id) ?? `tab-${names.size + 1}`;
    names.set(id, name);
    // Keep the snapshot stable within a turn. A later turn can target a new document.
    if (!handles.has(name))
      handles.set(name, { id, windowId: tab.windowId, url: tab.url });
    return name;
  }
  const current = restored ? restored.current : initial && remember(initial);
  const previous =
    mode === "all" &&
    (restored ? restored.previous : previousTab && remember(previousTab));
  async function list() {
    signal.throwIfAborted();
    const tabs =
      mode === "all"
        ? await chrome.tabs.query({ windowType: "normal" })
        : current
          ? [await resolve(current)]
          : [];
    return tabs.filter((tab) => !tab.incognito && tab.id !== undefined);
  }
  async function resolve(ref: string, page = false) {
    signal.throwIfAborted();
    const name =
      ref === "current" ? current : ref === "previous" ? previous : ref;
    const remembered = name ? handles.get(name) : undefined;
    if (remembered?.id === undefined)
      throw Error("Tab is outside this turn’s access. List tabs first.");
    const tab = await chrome.tabs.get(remembered.id).catch(() => undefined);
    signal.throwIfAborted();
    if (
      !tab ||
      tab.incognito ||
      tab.id === undefined ||
      tab.pendingUrl ||
      tab.url !== remembered.url ||
      tab.windowId !== remembered.windowId
    )
      throw Error(
        "Tab changed or closed. Start a new turn to use its current page.",
      );
    if (page && !publicUrl(tab.url))
      throw Error(
        mode === "all" && previous
          ? "Chrome protects this tab. Use tab=previous for the previous web tab, or list tabs to choose another."
          : "Chrome protects this tab. Select an ordinary web tab to inspect its page.",
      );
    if (page && (tab.discarded || tab.frozen))
      throw Error("This tab is unloaded or frozen. Its page is unavailable.");
    return { ...tab, id: tab.id };
  }
  function snapshot() {
    return { current, ...(previous ? { previous } : {}), tabs: [...handles] };
  }
  return {
    mode,
    hasCurrent: Boolean(current),
    hasPrevious: Boolean(previous),
    currentIsWeb: Boolean(publicUrl(initial?.url)),
    list,
    remember,
    resolve,
    snapshot,
  };
}

export type Scope = ReturnType<typeof createScope>;
