import type { BookmarkScope } from "../../../contracts/quick-bookmark";
import { useEffect, useState } from "react";
import { commands, type CommandId } from "../../../core/actions/catalog";
import { shortCommandLabel } from "../../../ui/shortcut-labels";
import type { Tab } from "../../../contracts/browser";
import type { PopupData } from "../adapters/popup-data";
import {
  isPopupTool,
  isContextualTool,
  popupPresentation,
  popupToolSection,
  type PopupTool,
} from "../domain/popup-tools";
import type { WorkspacePort } from "../adapters/browser";
import { actionSection, type Preferences } from "../domain/preferences";
import { defaultOptionsPage, optionsHash } from "./model";
import { WorkspaceBrand } from "./workspace-brand";

type LiveModule = typeof import("../adapters/popup-data");
type MiniViewModule = typeof import("./popup-mini-view");
const emptyViews: PopupTool[] = [];

export function ToolbarPopup({
  port,
  showPalette,
}: {
  port: WorkspacePort;
  showPalette: (scope?: BookmarkScope) => void;
}) {
  const [prefs, setPrefs] = useState<Preferences>();
  const [context, setContext] = useState<{ source: Tab | undefined }>();
  const source = context?.source;
  const [module, setModule] = useState<LiveModule>();
  const [miniView, setMiniView] = useState<MiniViewModule>();
  const MiniView = miniView?.PopupMiniView;
  const [views, setViews] = useState<
    Partial<Record<PopupTool, PopupData | null>>
  >({});
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const help = (error: unknown) => {
    setError(
      error instanceof Error
        ? error.message
        : "Could not complete this action.",
    );
  };

  useEffect(() => {
    let active = true;
    const load = () =>
      void port
        .readPreferences()
        .then((value) => {
          if (active) setPrefs(value);
        })
        .catch((error: unknown) => {
          if (active) help(error);
        });
    load();
    const unwatch = port.watchPreferences(load);
    return () => {
      active = false;
      unwatch();
    };
  }, [port]);

  const activeViews =
    prefs?.popupItems
      .filter(isPopupTool)
      .filter((id) => !prefs.disabled.includes(popupToolSection(id) ?? "")) ??
    emptyViews;
  const signature = activeViews.join(",");
  const hasViews = Boolean(signature);
  const contextReady = Boolean(context);
  useEffect(() => {
    if (!hasViews) {
      setContext(undefined);
      return;
    }
    let active = true;
    let dispose: (() => void) | undefined;
    async function connect() {
      const [client, view] = await Promise.all([
        import("../adapters/popup-data"),
        import("./popup-mini-view"),
      ]);
      if (!active) return;
      setModule(client);
      setMiniView(view);
      let generation = 0;
      const read = () => {
        const current = ++generation;
        void client
          .popupSource()
          .then((tab) => {
            if (active && current === generation) setContext({ source: tab });
          })
          .catch(() => {
            if (active && current === generation)
              setContext({ source: undefined });
          });
      };
      dispose = client.watchPopupSource(read);
      read();
    }
    void connect().catch((error: unknown) => {
      if (active) help(error);
    });
    return () => {
      active = false;
      dispose?.();
    };
  }, [hasViews]);
  const sourceKey = source
    ? JSON.stringify([
        source.id,
        source.windowId,
        source.url,
        source.pendingUrl ?? "",
      ])
    : "";
  useEffect(() => {
    if (!module || !signature || !contextReady) {
      setViews({});
      return;
    }
    const controller = new AbortController();
    setViews({});
    const ids = signature.split(",").filter(isPopupTool);
    const load = (id: PopupTool) => {
      void module
        .loadPopupData(id, source, controller.signal)
        .then((view) => {
          if (!controller.signal.aborted)
            setViews((previous) => ({ ...previous, [id]: view ?? null }));
        })
        .catch(() => {
          if (!controller.signal.aborted)
            setViews((previous) => ({
              ...previous,
              [id]: { summary: "This view could not load" },
            }));
        });
    };
    ids.forEach(load);
    const unwatch = ids.includes("media-controls")
      ? module.watchPopupAudio(() => {
          load("media-controls");
        })
      : undefined;
    return () => {
      unwatch?.();
      controller.abort();
    };
  }, [module, signature, sourceKey, refresh, contextReady]);

  const items =
    prefs?.popupItems.filter((id) =>
      isPopupTool(id)
        ? !prefs.disabled.includes(popupToolSection(id) ?? "") &&
          views[id] !== null
        : !prefs.disabled.includes(actionSection(id)),
    ) ?? [];
  const ready = Boolean(prefs);
  const contextPending = activeViews.some(
    (id) => isContextualTool(id) && views[id] === undefined,
  );
  const hasVisibleItem = items.some(
    (id) => !isPopupTool(id) || !isContextualTool(id) || views[id],
  );
  function withSource() {
    if (!module || !source) throw Error("Open a regular browser tab first.");
    return { client: module, tab: source };
  }
  async function openOptions(page: string) {
    const original = source ?? (await port.currentTab());
    const query = original.id === undefined ? "" : `?sourceTab=${original.id}`;
    await port.open(port.url(`options.html${query}${optionsHash(page)}`));
    window.close();
  }
  async function activate(id: CommandId) {
    if (id === "save-bookmark" || id === "open-bookmark") {
      showPalette(id === "save-bookmark" ? "folders" : "bookmarks");
      return;
    }
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await port.run(id);
      if (id !== "pin-tab" && id !== "toggle-collapse-groups") window.close();
    } catch (error) {
      help(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="popup-workspace">
      <header className="workspace-toolbar popup-toolbar">
        <WorkspaceBrand />
        <div className="popup-header-actions">
          <button
            onClick={() => {
              showPalette();
            }}
          >
            Command palette
          </button>
          {ready && (hasVisibleItem || !contextPending) && (
            <button
              onClick={() =>
                void openOptions(
                  items.length ? defaultOptionsPage : "Toolbar popup",
                ).catch(help)
              }
            >
              {items.length ? "Options" : "Customize popup"}
            </button>
          )}
        </div>
      </header>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {ready && (
        <main
          className="action-pane curated-popup"
          aria-label="Toolbar popup items"
        >
          {items.map((id) => {
            if (prefs && isPopupTool(id)) {
              if (!MiniView || (isContextualTool(id) && !views[id]))
                return null;
              const legacy = prefs.popupModes[id] === undefined;
              return (
                <MiniView
                  key={`${id}:${sourceKey}`}
                  id={id}
                  data={views[id] ?? undefined}
                  style={prefs}
                  mode={popupPresentation(id, prefs.popupModes)}
                  legacy={legacy}
                  tabId={source?.id}
                  actions={{
                    command: activate,
                    options: (page) => openOptions(page).catch(help),
                    bookmarks: showPalette,
                    open: port.open,
                    media: async (type, id) => {
                      try {
                        const { client, tab } = withSource();
                        await client.mediaAction(tab, type, id);
                        if (type === "focus-tab") window.close();
                      } catch (error) {
                        help(error);
                      }
                    },
                    loadDiscard: async (scope) => {
                      const { client, tab } = withSource();
                      return client.previewDiscard(tab, scope);
                    },
                    confirmDiscard: async (preview) => {
                      const { client } = withSource();
                      const result = await client.confirmDiscard(preview);
                      const next = await client
                        .loadPopupData(
                          "tab-discarder",
                          source,
                          new AbortController().signal,
                        )
                        .catch(() => undefined);
                      if (next)
                        setViews((previous) => ({
                          ...previous,
                          "tab-discarder": next,
                        }));
                      return result;
                    },
                    setRdp: async (enabled) => {
                      try {
                        const { client, tab } = withSource();
                        await client.updateRdp(tab, enabled);
                        setRefresh((value) => value + 1);
                      } catch (error) {
                        help(error);
                      }
                    },
                  }}
                />
              );
            }
            const command = id as CommandId;
            return (
              <button
                className="shortcut-item result"
                key={id}
                disabled={busy}
                onClick={() => void activate(command)}
              >
                {shortCommandLabel({
                  name: id,
                  description: commands[command].description,
                })}
              </button>
            );
          })}
        </main>
      )}
    </div>
  );
}
