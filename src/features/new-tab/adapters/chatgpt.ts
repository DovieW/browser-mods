import {
  CHATGPT_ORIGIN,
  CHATGPT_ORIGINS,
} from "../../../contracts/chatgpt-screenshot";
import { sendInComposer, type Prompt, type SendResult } from "./composer";

const access = { origins: CHATGPT_ORIGINS };
const chatgptHome = CHATGPT_ORIGIN + "/";
export function requestChatAccess() {
  return chrome.permissions.request(access);
}

function waitForChat(tabId: number) {
  return new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => {
      finish(false);
    }, 15000);
    function finish(ready: boolean) {
      clearTimeout(timer);
      chrome.tabs.onUpdated.removeListener(updated);
      chrome.tabs.onRemoved.removeListener(removed);
      resolve(ready);
    }
    function inspect(tab: chrome.tabs.Tab) {
      if (tab.status !== "complete" || tab.pendingUrl) return;
      if (tab.url === "about:blank" || !tab.url) return;
      finish(tab.url === chatgptHome);
    }
    function updated(id: number, _: unknown, tab: chrome.tabs.Tab) {
      if (id === tabId) inspect(tab);
    }
    function removed(id: number) {
      if (id === tabId) finish(false);
    }
    chrome.tabs.onUpdated.addListener(updated);
    chrome.tabs.onRemoved.addListener(removed);
    void chrome.tabs.get(tabId).then(inspect, () => {
      finish(false);
    });
  });
}

export async function handoff(
  prompt: Prompt,
): Promise<{ result: SendResult; tabId?: number }> {
  const source = await chrome.tabs.getCurrent();
  if (source?.id === undefined) return { result: "unavailable" };
  const target = await chrome.tabs.create({
    url: "about:blank",
    windowId: source.windowId,
    index: source.index + 1,
    active: true,
  });
  const tabId = target.id;
  if (tabId === undefined) return { result: "unavailable" };
  let result: SendResult = "unavailable";
  await chrome.tabs.update(tabId, { url: chatgptHome });
  if (await waitForChat(tabId)) {
    try {
      const [execution] = await chrome.scripting.executeScript({
        target: { tabId },
        func: sendInComposer,
        args: [prompt],
      });
      result = execution?.result ?? "uncertain";
    } catch {
      result = "uncertain";
    }
  }
  if (result !== "sent") {
    const current = await chrome.tabs.get(tabId).catch(() => undefined);
    if (current?.active) {
      await chrome.tabs
        .update(source.id, { active: true })
        .catch(() => undefined);
    }
  }
  return { result, tabId };
}

export async function openChat(tabId?: number) {
  if (tabId !== undefined) {
    const tab = await chrome.tabs.get(tabId).catch(() => undefined);
    if (tab?.url?.startsWith(chatgptHome)) {
      await chrome.tabs.update(tabId, { active: true });
      return;
    }
  }
  await chrome.tabs.create({ url: chatgptHome });
}
