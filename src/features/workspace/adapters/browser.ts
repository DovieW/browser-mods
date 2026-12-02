import { allowTabMono } from "../../media/public-ui";
import type { BookmarkRequest } from "../../../contracts/quick-bookmark";
import { SPLIT_SCREENSHOT_ORIGINS } from "../../../contracts/clipboard";
import { succeeded } from "../../../contracts/action-messages";
import {
  actionLogKey,
  readActionLog,
  type ActionLogEntry,
} from "../../../core/actions/logs";
import { commandErrorMessage } from "../../../core/actions/errors";
import { MEDIA_ORIGINS } from "../../../contracts/media";
import { readBrowserCommands } from "../../../platform/chrome/commands";
import {
  readPreferences,
  savePreference,
  savePopupLayout,
  restorePreferences,
  watchPreferences,
} from "./preferences";
const lastOptionsPageKey = "mods.ui.lastOptionsPage";

export function workspaceBrowser() {
  async function openNearSource(
    getUrl: (sourceId: number | undefined) => string,
    sourceTabId?: number,
  ) {
    const requested =
      sourceTabId === undefined
        ? undefined
        : await chrome.tabs.get(sourceTabId).catch(() => undefined);
    const source =
      requested ??
      (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
    await chrome.tabs.create({
      url: getUrl(source?.id),
      windowId: source?.windowId,
      index: source ? source.index + 1 : undefined,
    });
  }
  return {
    lastOptionsPage() {
      try {
        return localStorage.getItem(lastOptionsPageKey);
      } catch {
        return null;
      }
    },
    rememberOptionsPage(page: string) {
      try {
        localStorage.setItem(lastOptionsPageKey, page);
      } catch {
        // Options remain available if the browser blocks local storage.
      }
    },
    readPreferences,
    savePreference,
    savePopupLayout,
    importInterfaceBackup: async (text: string) => {
      const { importInterfaceBackup } = await import("./interface-backup");
      await importInterfaceBackup(text);
    },
    restorePreferences,
    watchPreferences,
    watchLogs(update: (entries: ActionLogEntry[]) => void, fail: () => void) {
      let active = true;
      let changed = false;
      function onChange(
        changes: Record<string, chrome.storage.StorageChange>,
        area: string,
      ) {
        if (area !== "local" || !(actionLogKey in changes)) return;
        changed = true;
        update(readActionLog(changes[actionLogKey].newValue, Date.now()));
      }
      chrome.storage.onChanged.addListener(onChange);
      void chrome.storage.local.get(actionLogKey).then(
        (stored) => {
          if (active && !changed)
            update(readActionLog(stored[actionLogKey], Date.now()));
        },
        () => {
          if (active && !changed) fail();
        },
      );
      return () => {
        active = false;
        chrome.storage.onChanged.removeListener(onChange);
      };
    },
    commands: () => readBrowserCommands(chrome.commands),
    async run(command: string) {
      if (command === "toggle-tab-mono" && !(await allowTabMono()))
        throw Error("Tab audio access declined.");
      if (
        command === "pause-all-tabs" &&
        !(await chrome.permissions.request({ origins: MEDIA_ORIGINS }))
      )
        throw Error("Site access declined.");
      const result: unknown = await chrome.runtime.sendMessage({
        target: "background",
        type: "run-command",
        command,
      });
      if (!succeeded(result))
        throw Error(
          commandErrorMessage(
            result &&
              typeof result === "object" &&
              "code" in result &&
              typeof result.code === "string"
              ? result.code
              : "action_failed",
          ),
        );
    },
    async bookmark(request: BookmarkRequest) {
      const result: unknown = await chrome.runtime.sendMessage({
        target: "background",
        type: "bookmark",
        request,
      });
      if (!succeeded(result))
        throw Error(
          commandErrorMessage(
            result && typeof result === "object" && "code" in result
              ? result.code
              : undefined,
          ),
        );
    },
    async currentTab() {
      const [t] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      return {
        id: t?.id,
        url: t?.url ?? "",
      };
    },
    async sourceTab(id: number) {
      const [source, own] = await Promise.all([
        chrome.tabs.get(id).catch(() => undefined),
        chrome.tabs.getCurrent(),
      ]);
      if (
        !source?.url ||
        !own ||
        source.windowId !== own.windowId ||
        source.incognito !== own.incognito
      )
        return undefined;
      return { id, url: source.url };
    },
    async tabs() {
      return (await chrome.tabs.query({ currentWindow: true })).map((t) => ({
        id: t.id ?? -1,
        title: t.title ?? "Untitled tab",
        url: t.url ?? "",
      }));
    },
    async focus(id: number) {
      const result: unknown = await chrome.runtime.sendMessage({
        target: "background",
        type: "focus-tab",
        tabId: id,
      });
      if (!succeeded(result)) throw Error("This tab is no longer available.");
    },
    async groupAction(
      groupId: number,
      windowId: number,
      action: "jump" | "new-tab",
    ) {
      const result: unknown = await chrome.runtime.sendMessage({
        target: "background",
        type: "tab-group-action",
        groupId,
        windowId,
        action,
      });
      if (!succeeded(result))
        throw Error(
          "This tab group changed. Reopen the group picker and try again.",
        );
    },
    async bookmarks(query: string) {
      if (!(await chrome.permissions.contains({ permissions: ["bookmarks"] })))
        return [];
      return (await chrome.bookmarks.search(query))
        .filter((b) => b.url)
        .slice(0, 50)
        .map((b) => ({ id: b.id, title: b.title, url: b.url ?? "" }));
    },
    requestBookmarks: () =>
      chrome.permissions.request({ permissions: ["bookmarks"] }),
    open: (url: string) => chrome.tabs.create({ url }),
    openOptions(hash: string, sourceTabId?: number) {
      return openNearSource((sourceId) => {
        const url = new URL(chrome.runtime.getURL("options.html"));
        if (sourceId !== undefined)
          url.searchParams.set("sourceTab", String(sourceId));
        url.hash = hash;
        return url.href;
      }, sourceTabId);
    },
    openChromeDetails(sourceTabId?: number) {
      return openNearSource(
        () => `chrome://extensions/?id=${chrome.runtime.id}`,
        sourceTabId,
      );
    },
    editKeys: () =>
      chrome.tabs.create({ url: "chrome://extensions/shortcuts" }),
    error: async () =>
      (await chrome.storage.session.get("lastError")).lastError as
        { code: string; command: string } | undefined,
    hasSplitScreenshotAccess: () =>
      chrome.permissions.contains({ origins: SPLIT_SCREENSHOT_ORIGINS }),
    allowSplitScreenshots: () =>
      chrome.permissions.request({ origins: SPLIT_SCREENSHOT_ORIGINS }),
    permissions: () => chrome.permissions.getAll(),
    revoke: (origins: string[]) => chrome.permissions.remove({ origins }),
  };
}
export type WorkspacePort = ReturnType<typeof workspaceBrowser>;
