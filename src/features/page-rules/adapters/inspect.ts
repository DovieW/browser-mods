import { httpUrl } from "../../../core/rules/scope";
import type { OptionsSourceTab } from "../../../contracts/options-source";

export type ScriptPage = OptionsSourceTab;

function externalUrls(expectedUrl: string) {
  if (location.href !== expectedUrl) return null;
  const limit = 128;
  const urls = new Set<string>();
  function add(value: string) {
    if (!/^https?:\/\//i.test(value)) return;
    try {
      const url = new URL(value);
      url.hash = "";
      if (!url.username && !url.password && url.href.length <= 1024)
        urls.add(url.href);
    } catch {
      // A script element can contain an invalid URL.
    }
  }
  for (const script of document.scripts) {
    add(script.src);
    if (urls.size >= limit) return [...urls];
  }
  for (const link of document.querySelectorAll<HTMLLinkElement>(
    'link[rel~="preload" i][as="script" i], link[rel~="modulepreload" i]:not([as]), link[rel~="modulepreload" i][as="script" i]',
  )) {
    add(link.href);
    if (urls.size >= limit) return [...urls];
  }
  for (const resource of performance.getEntriesByType("resource")) {
    if (urls.size >= limit) break;
    if (!(resource instanceof PerformanceResourceTiming)) continue;
    if (resource.initiatorType === "script") {
      add(resource.name);
    } else if (
      (resource.initiatorType === "link" ||
        resource.initiatorType === "early-hint") &&
      /\.(?:mjs|js)$/i.test(URL.parse(resource.name)?.pathname ?? "")
    ) {
      add(resource.name);
    }
  }
  return [...urls];
}

export async function verifyScriptPage(source: ScriptPage) {
  const [tab, options] = await Promise.all([
    chrome.tabs.get(source.id).catch(() => undefined),
    chrome.tabs.getCurrent(),
  ]);
  if (
    !options ||
    tab?.url !== source.url ||
    tab.pendingUrl ||
    tab.windowId !== source.windowId ||
    tab.incognito !== source.incognito ||
    options.windowId !== source.windowId ||
    options.incognito !== source.incognito
  )
    throw Error(
      "The original tab changed or closed. Open Page scripts again from that tab.",
    );
}

export async function inspectScripts(
  source: ScriptPage,
  requestAccess = false,
) {
  const parsed = httpUrl(source.url);
  if (!parsed) throw Error("Select an HTTP or HTTPS page.");
  await verifyScriptPage(source);
  const access = { origins: [`${parsed.protocol}//${parsed.hostname}/*`] };
  if (requestAccess && !(await chrome.permissions.request(access))) return;
  const result = await chrome.scripting
    .executeScript({
      target: { tabId: source.id },
      func: externalUrls,
      args: [source.url],
    })
    .catch(() => undefined);
  await verifyScriptPage(source);
  if (result?.[0]?.result) return result[0].result;
  if (!requestAccess && !(await chrome.permissions.contains(access))) return;
  throw Error(
    "Chrome could not scan this page. Try again after it finishes loading.",
  );
}

export async function reloadScriptPage(source: ScriptPage) {
  await verifyScriptPage(source);
  await chrome.tabs.reload(source.id);
}
