import { permission, readBookmarkLibrary } from "./library";

const key = "mods.instantBookmark.folder.v1";

export async function readInstantFolder() {
  const value: unknown = (await chrome.storage.local.get(key))[key];
  return typeof value === "string" && value.length <= 100 ? value : "";
}

export const instantFolder = {
  async read() {
    const [library, id] = await Promise.all([
      readBookmarkLibrary(),
      readInstantFolder(),
    ]);
    return { folders: library?.items.filter((item) => !item.url), id };
  },
  allow: () => chrome.permissions.request(permission),
  async save(id: string) {
    if (id === "") {
      await chrome.storage.local.remove(key);
      return;
    }
    if (!(await chrome.permissions.contains(permission)))
      throw Error("Allow bookmarks access to choose a folder.");
    const [folder] = await chrome.bookmarks.get(id).catch(() => []);
    if (
      !folder ||
      folder.url ||
      folder.unmodifiable ||
      folder.parentId === undefined
    )
      throw Error("This folder is unavailable. Choose another folder.");
    await chrome.storage.local.set({ [key]: id });
  },
};
