import type { BookmarkRequest } from "../../../contracts/quick-bookmark";
import type { CommandHandler, Tab } from "../../../contracts/browser";
import type { BrowserPort } from "../../../platform/chrome/browser";
import { commandError } from "../../../core/actions/errors";
import { permission, recordFolder } from "./library";
import { openableBookmark } from "../domain/search";
import { readInstantFolder } from "./instant-folder";

async function saveInFolder(
  api: BrowserPort,
  folder: chrome.bookmarks.BookmarkTreeNode | undefined,
  url: string,
  source: () => Promise<Tab>,
) {
  if (
    !folder ||
    folder.url ||
    folder.unmodifiable ||
    folder.parentId === undefined
  )
    throw commandError("bookmark_unavailable");
  if (!openableBookmark(url)) throw commandError("no_web_url");
  const existing = await api.bookmarks.getChildren(folder.id);
  const tab = await source();
  if (existing.some((child) => child.url === url)) return;
  await api.bookmarks.create({
    parentId: folder.id,
    title: tab.title || url,
    url,
  });
  await recordFolder(folder.id).catch(() => {});
}

export function createInstantBookmark(api: BrowserPort): CommandHandler {
  return async ({ active }, _granted, invokedTab) => {
    if (!active || active.incognito) throw commandError("no_web_url");
    const target = invokedTab ?? active;
    const source = async () => {
      const live = await api.tabs.get(active.id);
      if (
        target.id !== live.id ||
        target.url !== live.url ||
        target.windowId !== live.windowId ||
        !live.active ||
        live.incognito ||
        live.pendingUrl
      )
        throw commandError("bookmark_source_changed");
      return live;
    };
    if (!(await api.permissions.contains(permission)))
      throw commandError("bookmark_permission");
    const folderId = await readInstantFolder();
    if (!folderId) throw commandError("instant_bookmark_folder");
    const [folder] = await api.bookmarks.get(folderId).catch(() => []);
    if (!folder) throw commandError("instant_bookmark_folder");
    await saveInFolder(api, folder, active.url, source);
  };
}

export async function performBookmark(
  chrome: BrowserPort,
  request: BookmarkRequest,
  sender: chrome.runtime.MessageSender,
  windowId: number,
) {
  if (!(await chrome.permissions.contains(permission)))
    throw commandError("bookmark_permission");
  const source = async () => {
    const tab = await chrome.tabs.get(request.source.id);
    if (
      !tab.active ||
      tab.url !== request.source.url ||
      tab.windowId !== windowId ||
      (sender.tab && sender.tab.incognito !== tab.incognito)
    )
      throw commandError("bookmark_source_changed");
    return tab;
  };
  await source();

  const [node] = await chrome.bookmarks.get(request.bookmarkId).catch(() => []);
  if (!node) throw commandError("bookmark_unavailable");
  if (request.placement === "save") {
    if (!openableBookmark(request.source.url))
      throw commandError("bookmark_unavailable");
    await saveInFolder(chrome, node, request.source.url, source);
    return;
  }
  if (!node.url || !openableBookmark(node.url))
    throw commandError("bookmark_unavailable");
  const tab = await source();
  if (request.placement === "current") {
    await chrome.tabs.update(tab.id, { url: node.url });
    return;
  }
  const near = request.placement === "near";
  const opened = await chrome.tabs.create({
    windowId: tab.windowId,
    url: node.url,
    ...(near ? { index: tab.index + 1 } : {}),
  });
  if (near && tab.groupId >= 0 && opened.groupId !== tab.groupId)
    await chrome.tabs
      .group({ tabIds: opened.id, groupId: tab.groupId })
      .catch(() => {});
}
