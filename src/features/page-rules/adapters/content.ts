import { httpUrl, matchesScope } from "../../../core/rules/scope";
import {
  isStyleRelevant,
  matchingPageRules,
  orderedPageRules,
  type PageRule,
} from "../domain/rules";
import {
  activePageRulesKey,
  markedLinksKey,
  readRuleSettings,
} from "./storage";

export function startPageRules() {
  const sheet = new CSSStyleSheet();
  const marker = "data-browser-mods-blocked-link";
  let rules: PageRule[] = [];
  let siteRules: PageRule[] = [];
  let running = true;
  let revision = 0;
  const observer = new MutationObserver((changes) => {
    for (const change of changes) {
      if (change.type === "attributes") inspect(change.target);
      else for (const node of change.addedNodes) inspect(node);
    }
  });
  function label(link: HTMLAnchorElement) {
    const target = httpUrl(link.href);
    const blocked = Boolean(
      target && siteRules.some((rule) => matchesScope(rule, target)),
    );
    link.toggleAttribute(marker, blocked);
  }
  function inspect(node: Node) {
    if (node instanceof HTMLAnchorElement) label(node);
    if (node instanceof Element)
      node.querySelectorAll<HTMLAnchorElement>("a[href]").forEach(label);
  }
  function clearMarkers() {
    observer.disconnect();
    document.querySelectorAll(`[${marker}]`).forEach((element) => {
      element.removeAttribute(marker);
    });
  }
  function render() {
    const page = httpUrl(location.href);
    const matched = page ? matchingPageRules(rules, page) : [];
    sheet.replaceSync("");
    if (siteRules.length)
      sheet.insertRule(
        `a[${marker}]::after { content: " [Blocked]"; opacity: 0.7; font-size: 0.85em; }`,
      );
    for (const rule of matched) {
      const selector =
        rule.action === "hide-images"
          ? 'img, picture, svg image, input[type="image"]'
          : rule.action === "hide-element"
            ? rule.detail
            : "";
      if (!selector) continue;
      try {
        sheet.insertRule(`${selector} { display: none !important; }`);
      } catch {
        // A selector that Chrome does not support cannot change the page.
      }
    }
    const adopted = document.adoptedStyleSheets;
    if (sheet.cssRules.length && !adopted.includes(sheet))
      document.adoptedStyleSheets = [...adopted, sheet];
    if (!sheet.cssRules.length && adopted.includes(sheet))
      document.adoptedStyleSheets = adopted.filter((value) => sheet !== value);
  }
  async function refresh() {
    const load = ++revision;
    const settings = await readRuleSettings();
    if (!running || load !== revision) return;
    rules = settings.active;
    siteRules = settings.markLinks
      ? orderedPageRules(rules).filter((rule) => rule.action === "block-site")
      : [];
    const page = httpUrl(location.href);
    if (
      !siteRules.length &&
      (!page || !rules.some((rule) => isStyleRelevant(rule, page)))
    ) {
      dispose();
      return;
    }
    if (siteRules.length) {
      observer.observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["href"],
      });
      document.querySelectorAll<HTMLAnchorElement>("a[href]").forEach(label);
    } else clearMarkers();
    render();
  }
  function update() {
    void refresh().catch(dispose);
  }
  function changed(values: Record<string, chrome.storage.StorageChange>) {
    if (activePageRulesKey in values || markedLinksKey in values) update();
  }
  function dispose() {
    running = false;
    chrome.storage.local.onChanged.removeListener(changed);
    navigation.removeEventListener("currententrychange", render);
    clearMarkers();
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
      (value) => sheet !== value,
    );
  }
  chrome.storage.local.onChanged.addListener(changed);
  navigation.addEventListener("currententrychange", render);
  window.addEventListener("pagehide", (event) => {
    if (!event.persisted) dispose();
  });
  update();
}
