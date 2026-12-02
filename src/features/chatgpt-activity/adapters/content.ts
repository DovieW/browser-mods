import { CHATGPT_ORIGIN } from "../../../contracts/chatgpt-screenshot";
import { activeKey, activityKey, activityOptions } from "./settings";

const marker = "◌ ";
const slot = Symbol.for("dovies-browser-mods.chatgpt-activity");
const stop =
  'button[data-testid="stop-button"], button[data-testid="stop-generating-button"], button[aria-label="Stop generating"]';
const composerElements = `#prompt-textarea, #composer-background, ${stop}`;

export function startChatgptActivity() {
  if (location.origin !== CHATGPT_ORIGIN) return;
  const context = globalThis as typeof globalThis & {
    [slot]?: (() => void) | undefined;
  };
  context[slot]?.();
  context[slot] = dispose;
  let composer: Element | undefined;
  let owned: { original: string; marked: string } | undefined;
  let enabled = false;
  let queued = false;
  let revision = 0;

  const dom = new MutationObserver(schedule);
  const title = new MutationObserver(schedule);

  function clearTitle() {
    if (owned && document.title === owned.marked)
      document.title = owned.original;
    owned = undefined;
  }

  function observeComposer() {
    dom.disconnect();
    const found = document.querySelector(composerElements);
    composer =
      found?.closest("form") ??
      found?.closest("#composer-background") ??
      undefined;
    if (!composer) {
      dom.observe(document.body, { childList: true, subtree: true });
      return;
    }
    dom.observe(composer, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-testid", "aria-label", "hidden"],
    });
    for (
      let ancestor = composer.parentElement;
      ancestor;
      ancestor = ancestor.parentElement
    )
      dom.observe(ancestor, { childList: true });
  }

  function update() {
    queued = false;
    if (!enabled) return;
    if (!composer?.isConnected) observeComposer();
    const control = composer?.querySelector(stop);
    if (!control || control.closest("[hidden]")) {
      clearTitle();
      return;
    }
    if (owned?.marked === document.title || document.title.startsWith(marker))
      return;
    owned = { original: document.title, marked: marker + document.title };
    document.title = owned.marked;
  }

  function schedule() {
    if (queued || !enabled) return;
    queued = true;
    queueMicrotask(update);
  }

  function stopObserving() {
    enabled = false;
    dom.disconnect();
    title.disconnect();
    composer = undefined;
    clearTitle();
  }

  async function reconcile() {
    const latest = ++revision;
    const value = await activityOptions.read();
    if (latest !== revision) return;
    if (!value.active || !value.enabled) {
      dispose();
      return;
    }
    if (!enabled) {
      enabled = true;
      title.observe(document.head, {
        childList: true,
        subtree: true,
        characterData: true,
      });
      schedule();
    }
  }

  function settings(
    changes: Record<string, chrome.storage.StorageChange>,
    area: string,
  ) {
    if (area === "local" && (activeKey in changes || activityKey in changes))
      void reconcile().catch(dispose);
  }

  function hide(event: PageTransitionEvent) {
    if (!event.persisted) dispose();
    else {
      revision++;
      stopObserving();
    }
  }
  function show(event: PageTransitionEvent) {
    if (event.persisted) void reconcile().catch(dispose);
  }
  function dispose() {
    revision++;
    stopObserving();
    chrome.storage.onChanged.removeListener(settings);
    window.removeEventListener("pagehide", hide);
    window.removeEventListener("pageshow", show);
    if (context[slot] === dispose) context[slot] = undefined;
  }

  chrome.storage.onChanged.addListener(settings);
  window.addEventListener("pagehide", hide);
  window.addEventListener("pageshow", show);
  void reconcile().catch(dispose);
}
