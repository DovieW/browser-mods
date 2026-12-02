export function registerWebmcpPanel() {
  chrome.runtime.onMessage.addListener((message: unknown, sender, respond) => {
    if (
      sender.id !== chrome.runtime.id ||
      sender.frameId !== 0 ||
      sender.tab?.id === undefined ||
      sender.tab.incognito ||
      !/^https?:/.test(sender.url ?? "") ||
      !message ||
      typeof message !== "object" ||
      !("type" in message) ||
      message.type !== "mods.webmcp.openPanel"
    )
      return false;
    // Submit both calls in order while the notice click's gesture is active.
    const tabId = sender.tab.id;
    void Promise.all([
      chrome.sidePanel.setOptions({
        tabId,
        path: "webmcp-panel.html",
        enabled: true,
      }),
      chrome.sidePanel.open({ tabId }),
    ]).then(
      () => {
        respond({ ok: true });
      },
      () => {
        respond({ ok: false });
      },
    );
    return true;
  });
}
