import type { BookmarkRequest } from "../../../contracts/quick-bookmark";
import type { BrowserPort } from "../../../platform/chrome/browser";
import { commandError } from "../../../core/actions/errors";
import { permission, recordFolder } from "./library";
import { openableBookmark } from "../domain/search";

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
    if (
      node.url ||
      node.unmodifiable ||
      node.parentId === undefined ||
      !openableBookmark(request.source.url)
    )
      throw commandError("bookmark_unavailable");
    const existing = await chrome.bookmarks.getChildren(node.id);
    if (!existing.some((child) => child.url === request.source.url)) {
      const tab = await source();
      await chrome.bookmarks.create({
        parentId: node.id,
        title: tab.title || tab.url,
        url: tab.url,
      });
      await recordFolder(node.id).catch(() => {});
    }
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
