import {
  activityKey,
  activeKey,
  activityOptions,
  siteAccess,
} from "./settings";

const id = "browser-mods-chatgpt-activity";
const file = "chatgpt-activity.js";

async function synchronize(enabled: boolean, injectExisting: boolean) {
  const active = enabled && (await chrome.permissions.contains(siteAccess));
  const [script] = await chrome.scripting.getRegisteredContentScripts({
    ids: [id],
  });
  if (active && !script)
    await chrome.scripting.registerContentScripts([
      { id, matches: siteAccess.origins, js: [file], runAt: "document_idle" },
    ]);
  if (!active && script)
    await chrome.scripting.unregisterContentScripts({ ids: [id] });
  const previous = await activityOptions.read();
  if (previous.enabled !== enabled || previous.active !== active)
    await chrome.storage.local.set({
      [activityKey]: enabled,
      [activeKey]: active,
    });
  if (!active || (!injectExisting && script)) return;
  const candidate = (
    await chrome.tabs.query({ url: siteAccess.origins })
  ).flatMap(({ id, discarded, frozen }) =>
    id === undefined || discarded || frozen ? [] : [id],
  );
  for (let i = 0; i < candidate.length; i += 16) {
    await Promise.allSettled(
      candidate
        .slice(i, i + 16)
        .map((tabId) =>
          chrome.scripting.executeScript({ target: { tabId }, files: [file] }),
        ),
    );
  }
}

export function registerChatgptActivity() {
  let pending = Promise.resolve<unknown>(undefined);
  function queue<T>(task: () => Promise<T>) {
    const work = pending.then(task);
    pending = work.catch(() => undefined);
    return work;
  }
  function reconcile(injectExisting = false) {
    void queue(async () =>
      synchronize((await activityOptions.read()).enabled, injectExisting),
    ).catch(() => {
      console.error(
        "Browser Mods: Could not update the ChatGPT activity indicator.",
      );
    });
  }
  chrome.runtime.onInstalled.addListener(({ reason }) => {
    if (reason !== "install") reconcile(true);
  });
  chrome.runtime.onStartup.addListener(() => {
    reconcile();
  });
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
      !("type" in raw) ||
      raw.type !== "mods.chatgptActivity.save" ||
      !("enabled" in raw) ||
      typeof raw.enabled !== "boolean"
    )
      return false;
    const { enabled } = raw;
    void queue(() => synchronize(enabled, enabled)).then(
      () => {
        send({ ok: true });
      },
      () => {
        send(false);
      },
    );
    return true;
  });
}
