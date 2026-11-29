import {
  isBookmarkScope,
  type BookmarkScope,
} from "../../contracts/quick-bookmark";

export async function consumePaletteRequest(): Promise<
  boolean | BookmarkScope
> {
  const value = await chrome.storage.session.get("mods.palette.open");
  await chrome.storage.session.remove("mods.palette.open");
  const request: unknown = value["mods.palette.open"];
  return isBookmarkScope(request) ? request : request === true;
}

export async function checkLauncher(): Promise<boolean> {
  const r: unknown = await chrome.runtime.sendMessage({
    type: "mods.launcher.authorize",
  });
  return !!r && typeof r === "object" && "ok" in r && r.ok === true;
}
