import type { CommandContext } from "../../../contracts/browser";
import { commandError } from "../../../core/actions/errors";
import type { BrowserPort } from "../../../platform/chrome/browser";
import { destinationId, neighborSnapshot } from "../domain/destination";
import { desktopHelperHost } from "./settings";

export async function moveTabToDesktop(
  chrome: BrowserPort,
  { active, window }: CommandContext,
  direction: "left" | "right",
  source?: chrome.tabs.Tab,
) {
  if (
    !active ||
    active.pendingUrl ||
    (source && (source.id !== active.id || source.url !== active.url))
  )
    throw commandError("desktop_source");
  if (
    !(await chrome.permissions.contains({ permissions: ["nativeMessaging"] }))
  )
    throw commandError("desktop_permission");
  if (active.splitViewId !== undefined && active.splitViewId >= 0)
    throw commandError("desktop_split_view");
  const [raw, currentWindows, tabs] = await Promise.all([
    chrome.runtime
      .sendNativeMessage(desktopHelperHost, {
        action: "chrome-desktop-neighbor",
        direction,
      })
      .catch(() => undefined) as Promise<unknown>,
    chrome.windows.getAll({ windowTypes: ["normal"] }),
    chrome.tabs.query({ windowType: "normal", active: true }),
  ]);
  const snapshot = neighborSnapshot.safeParse(raw);
  if (!snapshot.success) {
    const code =
      raw && typeof raw === "object" && "code" in raw ? raw.code : undefined;
    throw commandError(
      code === "desktop_edge" ||
        code === "desktop_ambiguous" ||
        code === "desktop_source"
        ? code
        : "desktop_unavailable",
    );
  }
  const available = currentWindows
    .filter((candidate) => candidate.incognito === window.incognito)
    .flatMap((candidate) => {
      const front = tabs.find(
        (tab) =>
          tab.windowId === candidate.id && tab.incognito === window.incognito,
      );
      if (!front?.title) return [];
      return [{ ...candidate, title: front.title }];
    });
  const destination = destinationId(snapshot.data, available, window.id);
  if ("error" in destination) throw commandError(destination.error);
  const [live, target, focused, currentTargetTabs] = await Promise.all([
    chrome.tabs.get(active.id),
    chrome.windows.get(destination.id),
    chrome.windows.getLastFocused({ windowTypes: ["normal"] }),
    chrome.tabs.query({ active: true, windowId: destination.id }),
  ]);
  if (
    !live.active ||
    live.pendingUrl ||
    live.url !== active.url ||
    live.windowId !== window.id ||
    live.incognito !== target.incognito ||
    target.type !== "normal" ||
    focused.id !== window.id ||
    currentTargetTabs[0]?.title !==
      available.find(({ id }) => id === destination.id)?.title
  )
    throw commandError("desktop_source");
  await chrome.tabs.move(live.id, { windowId: target.id, index: -1 });
}
