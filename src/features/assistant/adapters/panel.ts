import { isAssistantPanel } from "../../../platform/chrome/side-panel";

export async function panelWindow() {
  const window = await chrome.windows.getCurrent();
  if (
    window.id === undefined ||
    window.incognito ||
    (await chrome.tabs.getCurrent()) ||
    !(await isAssistantPanel())
  )
    return;
  return window.id;
}

export function watchPanel(
  windowId: number,
  updateTab: () => void,
  grantAdded: () => void,
  grantRemoved: () => void,
) {
  function activated(event: { windowId: number }) {
    if (event.windowId === windowId) updateTab();
  }
  function changed(
    _id: number,
    change: chrome.tabs.OnUpdatedInfo,
    tab: chrome.tabs.Tab,
  ) {
    if (
      tab.windowId === windowId &&
      tab.active &&
      (change.url !== undefined || change.status === "complete")
    )
      updateTab();
  }
  chrome.tabs.onActivated.addListener(activated);
  chrome.tabs.onUpdated.addListener(changed);
  chrome.permissions.onAdded.addListener(grantAdded);
  chrome.permissions.onRemoved.addListener(grantRemoved);
  return () => {
    chrome.tabs.onActivated.removeListener(activated);
    chrome.tabs.onUpdated.removeListener(changed);
    chrome.permissions.onAdded.removeListener(grantAdded);
    chrome.permissions.onRemoved.removeListener(grantRemoved);
  };
}

export function hasAccess(permissions: chrome.permissions.Permissions) {
  return chrome.permissions.contains(permissions);
}

export function allowAccess(permissions: chrome.permissions.Permissions) {
  return chrome.permissions.request(permissions);
}
