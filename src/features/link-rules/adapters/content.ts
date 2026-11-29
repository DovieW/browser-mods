import { rulesForPage, selectRule, webUrl } from "../domain/rules";
import { grantsKey, readRouting, rulesKey } from "./storage";

const installed = Symbol.for("dovies-browser-mods.link-rules");
type PageContext = typeof globalThis & {
  [installed]?: (() => void) | undefined;
};

export function startLinkRules() {
  const initial = webUrl(location.href);
  if (!initial) return;
  const page = initial;
  const context = globalThis as PageContext;
  context[installed]?.();
  let revision = 0;
  let choices: ReturnType<typeof rulesForPage> = [];

  function dispose() {
    revision++;
    choices = [];
    window.removeEventListener("click", route);
    chrome.storage.onChanged.removeListener(changes);
    window.removeEventListener("pagehide", close);
    window.removeEventListener("pageshow", resume);
    if (context[installed] === dispose) context[installed] = undefined;
  }

  function close(event: PageTransitionEvent) {
    if (!event.persisted) dispose();
  }

  function resume(event: PageTransitionEvent) {
    if (event.persisted) void refresh().catch(dispose);
  }

  async function refresh() {
    const requested = ++revision;
    const { rules, grants } = await readRouting();
    if (requested !== revision) return;
    choices = rulesForPage(rules, grants, page);
    if (!choices.length) {
      dispose();
      return;
    }
    window.addEventListener("click", route);
  }

  function changes(
    changed: Record<string, chrome.storage.StorageChange>,
    area: string,
  ) {
    if (area === "local" && (rulesKey in changed || grantsKey in changed))
      void refresh().catch(dispose);
  }

  function route(event: MouseEvent) {
    if (
      !event.isTrusted ||
      !chrome.runtime.id ||
      event.defaultPrevented ||
      !event.cancelable ||
      event.button !== 0 ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    const anchor = event
      .composedPath()
      .find((node) => node instanceof HTMLAnchorElement);
    if (
      !anchor?.hasAttribute("href") ||
      anchor.hasAttribute("download") ||
      anchor.isContentEditable
    )
      return;
    const source = webUrl(location.href);
    const target = webUrl(anchor.href);
    if (!source || !target) return;
    if (
      (target.hash || anchor.getAttribute("href")?.startsWith("#")) &&
      source.origin === target.origin &&
      source.pathname === target.pathname &&
      source.search === target.search
    )
      return;
    const choice = selectRule(choices, source, target);
    if (!choice) return;
    const originalTarget =
      anchor.getAttribute("target") ??
      document.querySelector("base[target]")?.getAttribute("target") ??
      "";
    if (
      choice.mode === "current" &&
      /^(?:_self|_parent|_top)?$/i.test(originalTarget)
    )
      return;

    let request: Promise<unknown>;
    try {
      request = chrome.runtime.sendMessage<
        { type: string; source: string; url: string },
        unknown
      >({
        type: "mods.linkRules.route",
        source: source.href,
        url: target.href,
      });
    } catch {
      return;
    }
    event.preventDefault();
    void request
      .catch(() => false)
      .then((handled) => {
        // Restore the link if a rule or permission changed during the click.
        if (
          handled !== true &&
          location.href === source.href &&
          !document.hidden
        ) {
          const retry = document.createElement("a");
          retry.href = target.href;
          retry.target = originalTarget;
          retry.rel = anchor.rel;
          retry.referrerPolicy = anchor.referrerPolicy;
          retry.click();
        }
      });
  }

  context[installed] = dispose;
  window.addEventListener("pagehide", close);
  window.addEventListener("pageshow", resume);
  chrome.storage.onChanged.addListener(changes);
  void refresh().catch(dispose);
}
