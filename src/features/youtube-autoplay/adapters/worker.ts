import { youtubeAutoplay } from "./settings";

export function registerYouTubeAutoplay() {
  youtubeAutoplay.register();
  chrome.runtime.onConnect.addListener((port) => {
    const sender = port.sender;
    const tabId = sender?.tab?.id;
    if (
      port.name !== "mods.youtubePlayback" ||
      sender?.id !== chrome.runtime.id ||
      sender.frameId !== 0 ||
      tabId === undefined ||
      !/^https?:/.test(sender.url ?? "")
    )
      return;
    const send = (active: boolean, initial: boolean) => {
      try {
        port.postMessage({ active, initial });
      } catch {
        /* The page or gate already closed. */
      }
    };
    const select = ({ tabId: selected }: { tabId: number }) => {
      if (selected === tabId) send(true, false);
    };
    chrome.tabs.onActivated.addListener(select);
    port.onDisconnect.addListener(() => {
      chrome.tabs.onActivated.removeListener(select);
    });
    send(sender.tab?.active === true, true);
  });
}
