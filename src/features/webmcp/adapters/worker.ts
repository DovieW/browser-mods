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
    // Preserve the user gesture from the notice button across runtime messaging.
    void chrome.sidePanel.open({ tabId: sender.tab.id }).then(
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
