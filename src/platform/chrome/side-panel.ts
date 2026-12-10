type PanelView = "assistant" | "webmcp" | "meeting";

export function openModsSidebar(
  api: Pick<typeof chrome, "sidePanel">,
  destination: { windowId: number },
  view: PanelView = "assistant",
) {
  // Chrome requires both calls during the initiating user gesture.
  return Promise.all([
    api.sidePanel.setOptions({
      path:
        view === "assistant" ? "assistant.html" : "assistant.html?view=" + view,
      enabled: true,
    }),
    api.sidePanel.open(destination),
  ]).then(() => undefined);
}

export async function isAssistantPanel(sender?: chrome.runtime.MessageSender) {
  const path = chrome.runtime.getURL("assistant.html");
  if (
    sender &&
    (sender.id !== chrome.runtime.id ||
      !sender.documentId ||
      sender.url?.split("?", 1)[0] !== path ||
      sender.tab?.incognito)
  )
    return false;
  const contexts = await chrome.runtime.getContexts({
    ...(sender
      ? { documentIds: sender.documentId ? [sender.documentId] : [] }
      : { documentUrls: [location.href] }),
  });
  return contexts.some(
    (ctx) =>
      ctx.contextType === "SIDE_PANEL" &&
      !ctx.incognito &&
      ctx.documentUrl?.split("?", 1)[0] === path,
  );
}
