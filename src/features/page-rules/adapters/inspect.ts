import { httpUrl } from "../../../core/rules/scope";

function externalUrls() {
  const urls = new Set<string>();
  for (const script of document.scripts) {
    if (script.src) urls.add(script.src);
    if (urls.size >= 64) break;
  }
  for (const resource of performance.getEntriesByType("resource")) {
    if (urls.size >= 64) break;
    if (
      resource instanceof PerformanceResourceTiming &&
      resource.initiatorType === "script"
    )
      urls.add(resource.name);
  }
  return [...urls];
}

export async function inspectScripts(source: { id: number; url: string }) {
  const parsed = httpUrl(source.url);
  if (!parsed) throw Error("Select an HTTP or HTTPS page.");
  const access = { origins: [`${parsed.protocol}//${parsed.hostname}/*`] };
  if (
    !(await chrome.permissions.contains(access)) &&
    !(await chrome.permissions.request(access))
  )
    throw Error("Allow access to inspect the selected page.");
  const [tab, options] = await Promise.all([
    chrome.tabs.get(source.id),
    chrome.tabs.getCurrent(),
  ]);
  if (
    !options ||
    tab.url !== source.url ||
    tab.pendingUrl ||
    tab.windowId !== options.windowId ||
    tab.incognito !== options.incognito
  )
    throw Error(
      "The selected page changed. Reopen Page rules from its toolbar.",
    );
  const [result] = await chrome.scripting.executeScript({
    target: { tabId: source.id },
    func: externalUrls,
  });
  const current = await chrome.tabs.get(source.id);
  if (
    current.url !== source.url ||
    current.pendingUrl ||
    current.windowId !== options.windowId
  )
    throw Error("The page changed while inspecting its scripts.");
  return (result?.result ?? []).flatMap((value) => {
    const url = httpUrl(value);
    if (!url || url.href.length > 1024) return [];
    url.hash = "";
    return [url.href];
  });
}
