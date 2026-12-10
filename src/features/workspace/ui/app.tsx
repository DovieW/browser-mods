import { X } from "lucide-react";
import { useHotkeys } from "@tanstack/react-hotkeys";
import {
  isBookmarkScope,
  type BookmarkPlacement,
  type BookmarkScope,
} from "../../../contracts/quick-bookmark";
import {
  loadYouTubePicker,
  rankBookmarks,
  readBookmarkLibrary,
  watchBookmarkLibrary,
  youtubeVideoId,
} from "../../quick-bookmark/public-ui";
import { Input } from "../../../ui/input";
import { ModIcon } from "../../../ui/mod-icon";
import { shortCommandLabel } from "../../../ui/shortcut-labels";
import { commandErrorMessage } from "../../../core/actions/errors";
import { SettingsButtons } from "./settings-buttons";
import type { OptionsProps } from "./options";
import type { ComponentType } from "react";
import {
  featureRoutes,
  defaultOptionsPage,
  settings,
  settingsPage,
  workflow,
  type Result,
} from "./model";
import { createRoot } from "react-dom/client";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { commands, type CommandId } from "../../../core/actions/catalog";
import { commandIcons } from "./mod-icons";
import {
  actionSection,
  preferenceDefaults,
  type Preferences,
} from "../domain/preferences";
import { workspaceBrowser, type WorkspacePort } from "../adapters/browser";
import { useGroupPicker } from "./group-picker";

const YouTubePicker = lazy(async () => {
  const { YouTubePicker } = await loadYouTubePicker();
  return { default: YouTubePicker };
});

const message = (e: unknown) =>
  e instanceof Error ? e.message : "Could not complete this action.";
function App({
  port,
  mode,
  Settings,
  initialScope,
  backToToolbar,
}: {
  port: WorkspacePort;
  mode: "popup" | "options" | "launcher";
  Settings: ComponentType<OptionsProps> | undefined;
  initialScope: "" | BookmarkScope;
  backToToolbar: (() => void) | undefined;
}) {
  const [prefs, setPrefs] = useState<Preferences>({ ...preferenceDefaults });
  const [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [query, setQuery] = useState(""),
    [scope, setScope] = useState<string>(initialScope),
    [selected, setSelected] = useState(0);
  const [keys, setKeys] = useState<Record<string, string>>({}),
    [tabs, setTabs] = useState<Awaited<ReturnType<WorkspacePort["tabs"]>>>([]);
  const [bookmarks, setBookmarks] = useState<
    Awaited<ReturnType<WorkspacePort["bookmarks"]>>
  >([]);
  const [library, setLibrary] =
    useState<Awaited<ReturnType<typeof readBookmarkLibrary>>>();
  const [bookmarkLoading, setBookmarkLoading] = useState(false);
  const [showPlaylists, setShowPlaylists] = useState(false);
  const [libraryRevision, setLibraryRevision] = useState(0);
  const bookmarkScope = isBookmarkScope(scope) ? scope : undefined;
  const bookmarksEnabled = !prefs.disabled.includes("Bookmarks");
  const groupsEnabled = !prefs.disabled.includes("Tabs");
  const groupScope =
    scope === "groups" || scope === "saved groups" ? scope : "";
  const groupPicker = useGroupPicker(
    groupsEnabled ? groupScope : "",
    query,
    port,
  );
  const [busy, setBusy] = useState(false);
  const [current, setCurrent] = useState<
    Awaited<ReturnType<WorkspacePort["currentTab"]>>
  >({
    id: undefined,
    windowId: undefined,
    url: "",
    incognito: false,
  });
  const playlistSource =
    bookmarkScope === "folders" &&
    current.id !== undefined &&
    !current.incognito &&
    youtubeVideoId(current.url)
      ? { id: current.id, url: current.url }
      : undefined;
  const playlistView = !!playlistSource && showPlaylists && bookmarksEnabled;
  useEffect(() => {
    if (mode !== "popup" && mode !== "launcher") return;
    let active = true;
    void port
      .currentTab()
      .then((tab) => {
        if (active) setCurrent(tab);
      })
      .catch(fail);
    return () => {
      active = false;
    };
  }, [mode, port, bookmarkScope]);
  const palette = mode !== "options";
  const input = useRef<HTMLInputElement>(null),
    connection = useRef<MessagePort | null>(null);
  const close = () => {
    if (mode === "launcher") connection.current?.postMessage("close");
    else window.close();
  };
  const fail = (e: unknown) => {
    setError(message(e));
  };
  useEffect(() => {
    let alive = true;
    const refresh = () => {
      void port
        .readPreferences()
        .then((p) => {
          if (alive) {
            setPrefs(p);
            setReady(true);
          }
        })
        .catch(fail);
    };
    refresh();
    const unwatch = port.watchPreferences(refresh);
    void port
      .commands()
      .then((c) => {
        setKeys(
          Object.fromEntries(c.map((x) => [x.name ?? "", x.shortcut ?? ""])),
        );
      })
      .catch(fail);
    void port
      .error()
      .then((e) => {
        if (e) setError(`${e.command}: ${commandErrorMessage(e.code)}`);
      })
      .catch(fail);
    const focus = () => {
      void port
        .commands()
        .then((c) => {
          setKeys(
            Object.fromEntries(c.map((x) => [x.name ?? "", x.shortcut ?? ""])),
          );
        })
        .catch(fail);
    };
    window.addEventListener("focus", focus);
    return () => {
      alive = false;
      unwatch();
      window.removeEventListener("focus", focus);
    };
  }, [port]);
  useEffect(() => {
    const focusSearch = () => {
      if (document.activeElement === document.body) input.current?.focus();
    };
    const listener = (e: MessageEvent<unknown>) => {
      if (
        e.source === window.parent &&
        e.data === "mods.launcher.connect" &&
        e.ports[0] &&
        !connection.current
      ) {
        const channel = e.ports[0];
        connection.current = channel;
        channel.onmessage = (event) => {
          if (event.data === "focus") focusSearch();
        };
        channel.postMessage("connected");
      }
    };
    if (mode === "launcher") {
      window.addEventListener("message", listener);
      window.addEventListener("focus", focusSearch);
      window.parent.postMessage("mods.launcher.ready", "*");
    }
    return () => {
      window.removeEventListener("message", listener);
      window.removeEventListener("focus", focusSearch);
      connection.current?.close();
    };
  }, [mode]);
  useEffect(() => {
    if (ready && palette) input.current?.focus();
  }, [ready, palette]);
  useEffect(() => {
    let alive = true;
    if (
      (!scope && prefs.searchMode === "everything" && query) ||
      scope === "tabs"
    )
      void port
        .tabs()
        .then((t) => {
          if (alive) setTabs(t);
        })
        .catch(fail);
    return () => {
      alive = false;
    };
  }, [port, prefs.searchMode, scope, Boolean(query)]);
  useEffect(() => {
    let alive = true;
    if (
      !bookmarksEnabled ||
      scope ||
      prefs.searchMode !== "everything" ||
      !query
    )
      return;
    const timer = setTimeout(() => {
      void port
        .bookmarks(query)
        .then((items) => {
          if (alive) setBookmarks(items);
        })
        .catch(fail);
    }, 120);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [port, prefs.searchMode, query, scope, bookmarksEnabled]);

  useEffect(() => {
    let active = true;
    let revision = 0;
    setLibrary(undefined);
    if (!ready || !bookmarksEnabled || !bookmarkScope) return;
    setBookmarkLoading(true);
    const refresh = () => {
      const requested = ++revision;
      void readBookmarkLibrary()
        .then((data) => {
          if (active && revision === requested) {
            setLibrary(data);
            setBookmarkLoading(false);
          }
        })
        .catch((error: unknown) => {
          if (active && revision === requested) {
            setBookmarkLoading(false);
            fail(error);
          }
        });
    };
    refresh();
    const detach = watchBookmarkLibrary(refresh);
    return () => {
      active = false;
      detach();
    };
  }, [bookmarkScope, libraryRevision, bookmarksEnabled, ready]);

  const rankedBookmarks = useMemo(
    () =>
      bookmarkScope && library
        ? rankBookmarks(
            library.items,
            bookmarkScope,
            query,
            prefs.bookmarkSearchUrls,
            library.usage,
          )
        : [],
    [bookmarkScope, library, query, prefs.bookmarkSearchUrls],
  );

  function switchBookmarkScope(next: BookmarkScope) {
    setShowPlaylists(false);
    setScope(next);
    setQuery("");
    input.current?.focus();
  }

  async function allowBookmarks() {
    if (!(await port.requestBookmarks()))
      throw Error("Bookmark access declined.");
    setLibraryRevision((previous) => previous + 1);
  }
  useEffect(() => {
    setSelected(0);
  }, [query, scope]);
  useEffect(() => {
    document
      .getElementById(`result-${selected}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [selected]);
  async function save<K extends keyof Preferences>(
    key: K,
    value: Preferences[K],
  ) {
    setError("");
    setNotice("Saving…");
    try {
      await port.savePreference(key, value);
      setPrefs((p) => ({ ...p, [key]: value }));
      setNotice("Saved.");
    } catch (e) {
      fail(e);
      setNotice("Not saved. Try again.");
    }
  }
  async function openOptions(target: string) {
    await port.openOptions(encodeURIComponent(target), current.id);
    close();
  }
  const allActions: Result[] = Object.entries(commands).map(([id, c]) => ({
    id,
    label: shortCommandLabel({ name: id, description: c.description }),
    icon: commandIcons[id as CommandId],
    description: c.description,
    group: actionSection(id),
    setting:
      id === "open-assistant"
        ? "AI provider"
        : id === "page-scripts"
          ? "Page rules"
          : featureRoutes[actionSection(id)][1],
    key: keys[id] ?? "",
    stay: [
      "pin-tab",
      "toggle-collapse-groups",
      "save-bookmark",
      "open-bookmark",
    ].includes(id),
    run: async () => {
      if (id === "open-bookmark" || id === "save-bookmark") {
        switchBookmarkScope(id === "save-bookmark" ? "folders" : "bookmarks");
        return;
      }
      await port.run(id, current.windowId);
    },
  }));
  const enabled = allActions.filter(
    (r) => r.id !== "open-palette" && !prefs.disabled.includes(r.group),
  );
  const byOrder = (a: Result, b: Result) => {
    const rank = (id: string) => {
      const i = prefs.order.indexOf(id);
      return i < 0 ? 10000 : i;
    };
    return rank(a.id) - rank(b.id) || a.label.localeCompare(b.label);
  };
  let results: Result[] = enabled
    .filter((r) => !prefs.hidden.includes(r.id))
    .sort(byOrder);
  if (scope === "tabs") results = [];
  if (bookmarkScope) results = [];
  if (groupScope) results = groupsEnabled ? groupPicker.results : [];
  if (!scope && groupsEnabled)
    results.push({
      id: "find-tab-groups",
      label: "Find tab groups",
      icon: "tab-groups",
      description: "Search and open a Chrome tab group",
      group: "Tabs",
      stay: true,
      run: () => {
        setScope("groups");
        setQuery("");
        input.current?.focus();
        return Promise.resolve();
      },
    });
  if (!scope && groupsEnabled)
    results.push({
      id: "saved-tab-groups",
      label: "Saved tab groups",
      icon: "tab-groups",
      description:
        "Reopen and manage copies of tab groups saved on this device",
      group: "Tabs",
      stay: true,
      run: () => {
        setScope("saved groups");
        setQuery("");
        input.current?.focus();
        return Promise.resolve();
      },
    });
  if (!scope && prefs.searchMode !== "commands")
    results.push(
      ...settings.map((s) => ({
        id: `setting-${s.page}-${s.control}`,
        label: s.label,
        icon: settingsPage(s.page).icon,
        detail: `Options → ${s.page}`,
        group: "Settings",
        run: () => openOptions(s.page + "|" + s.control),
      })),
      {
        id: "find-tabs",
        label: "Find tab",
        icon: "find-tab",
        group: "Search",
        stay: true,
        run: () => {
          setScope("tabs");
          setQuery("");
          input.current?.focus();
          return Promise.resolve();
        },
      },
    );
  if (
    scope === "tabs" ||
    (!scope && prefs.searchMode === "everything" && query)
  )
    results.push(
      ...tabs.map<Result>((t) => ({
        id: `tab-${t.id}`,
        label: t.title,
        icon: "find-tab",
        group: "Tabs search",
        run: () => port.focus(t.id),
      })),
    );
  if (!scope && bookmarksEnabled && prefs.searchMode === "everything" && query)
    results.push(
      ...bookmarks.map<Result>((b) => ({
        id: `bookmark-${b.id}`,
        label: b.title,
        icon: "quick-bookmark",
        group: "Bookmarks",
        run: () => port.open(b.url),
      })),
    );
  if (bookmarkScope && bookmarksEnabled)
    results = rankedBookmarks.map((item) => ({
      id: `quick-bookmark-${item.id}`,
      label: item.title,
      icon: "quick-bookmark",
      detail: item.path,
      group: "Bookmarks",
      run: async (placement = "current") => {
        if (current.id === undefined)
          throw Error("No active tab is available.");
        await port.bookmark({
          source: { id: current.id, url: current.url },
          bookmarkId: item.id,
          placement: bookmarkScope === "folders" ? "save" : placement,
        });
      },
    }));
  if (prefs.includeDisabled && !scope && query)
    results.push(
      ...allActions
        .filter((r) => prefs.disabled.includes(r.group))
        .map((r) => ({
          ...r,
          label: `Enable ${r.group} to use: ${r.label}`,
          group: "Disabled",
          run: () => openOptions(r.setting ?? defaultOptionsPage),
        })),
    );
  const aliases: Record<string, string> = {
    "open-assistant": "chat ask agent openai tools sidebar side panel",
    "page-images": "gallery photos pictures copy images thumbnails clipboard",
    "copy-screenshot": "screenshot capture image clipboard with url",
    "copy-screenshot-plain": "screenshot capture image clipboard plain no url",
    "copy-url": "link address clipboard",
    "page-scripts":
      "inspect inline external javascript block explain scripts fingerprint",
    "pause-all-tabs": "audio video sound media",
    "open-bookmark": "find bookmark quick bookmark",
    "find-tab-groups": "open save snapshot tab group",
    "saved-tab-groups": "restore snapshot reopen saved tab group",
    "save-bookmark": "add bookmark folder quick bookmark",
  };
  const search = query.toLocaleLowerCase().trim();
  if (search && !bookmarkScope && !groupScope) {
    const terms = search.split(/\s+/);
    const matches: [Result[], Result[], Result[], Result[]] = [[], [], [], []];
    for (const result of results) {
      const label = result.label.toLocaleLowerCase();
      if (label === search) matches[0].push(result);
      else if (label.startsWith(search)) matches[1].push(result);
      else if (terms.every((term) => label.includes(term)))
        matches[2].push(result);
      else {
        const text =
          `${label} ${result.description ?? ""} ${result.detail ?? ""} ${result.id} ${workflow(result)} ${aliases[result.id] ?? ""}`.toLocaleLowerCase();
        if (terms.every((term) => text.includes(term))) matches[3].push(result);
      }
    }
    results = matches.flat();
  }
  results = results.slice(0, 100);
  async function activate(r: Result, placement?: BookmarkPlacement) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await r.run(placement);
      if (!r.stay) close();
      else setSelected(0);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  function moveSelection(offset: number) {
    setSelected((index) =>
      results.length ? (index + offset + results.length) % results.length : 0,
    );
  }
  function goBack() {
    if (playlistView) {
      switchBookmarkScope("folders");
    } else if (backToToolbar && (!scope || scope === initialScope)) {
      backToToolbar();
    } else if (scope) {
      setScope("");
      setQuery("");
      input.current?.focus();
    } else close();
  }
  const searchPlaceholder = playlistView
    ? "Search YouTube playlists…"
    : scope
      ? `Search ${scope}…`
      : prefs.searchMode === "everything"
        ? "Search actions, settings, tabs, and bookmarks…"
        : prefs.searchMode === "commands"
          ? "Search actions…"
          : "Search actions and settings…";
  useHotkeys(
    [
      {
        hotkey: "ArrowDown",
        callback: () => {
          moveSelection(1);
        },
      },
      {
        hotkey: "ArrowUp",
        callback: () => {
          moveSelection(-1);
        },
      },
      {
        hotkey: "Escape",
        callback: () => {
          if (query) setQuery("");
          else goBack();
        },
      },
    ],
    {
      target: input,
      enabled: ready && mode !== "options",
      ignoreInputs: false,
    },
  );
  return (
    <div
      className={`workspace ${mode === "options" ? "options-workspace" : "palette-workspace"}`}
    >
      {error && (
        <div role="alert" className="error">
          {error}
          <button
            onClick={() => {
              setError("");
            }}
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}
      {!ready ? (
        <p role="status">Loading your setup…</p>
      ) : mode === "options" && Settings ? (
        <Settings
          port={port}
          prefs={prefs}
          save={save}
          fail={fail}
          notice={notice}
          setNotice={setNotice}
          actions={allActions}
        />
      ) : (
        <>
          <header className="workspace-toolbar">
            {(scope || backToToolbar) && <button onClick={goBack}>Back</button>}
            <Input
              ref={input}
              id="search"
              type="search"
              role={playlistView ? "searchbox" : "combobox"}
              aria-label={
                playlistView
                  ? "Search YouTube playlists"
                  : scope
                    ? `Search ${scope}`
                    : "Search Browser Mods"
              }
              aria-expanded={playlistView ? undefined : results.length > 0}
              aria-controls={playlistView ? undefined : "results"}
              aria-activedescendant={
                !playlistView && results[selected]
                  ? `result-${selected}`
                  : undefined
              }
              placeholder={searchPlaceholder}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
              }}
              onKeyDown={(event) => {
                if (
                  playlistView ||
                  event.key !== "Enter" ||
                  event.nativeEvent.isComposing
                )
                  return;
                const result = results[selected];
                if (!result) return;
                event.preventDefault();
                void activate(
                  result,
                  event.ctrlKey || event.metaKey
                    ? event.shiftKey
                      ? "end"
                      : "near"
                    : "current",
                );
              }}
            />
            {mode === "launcher" && (
              <button
                type="button"
                onClick={close}
                aria-label="Close command palette"
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
            {mode === "popup" && (
              <SettingsButtons
                openOptions={() => {
                  const page = bookmarkScope ? featureRoutes.Bookmarks[1] : "";
                  void openOptions(page).catch(fail);
                }}
                openChromeDetails={() => {
                  void port
                    .openChromeDetails(current.id)
                    .then(close)
                    .catch(fail);
                }}
              />
            )}
          </header>
          {bookmarkScope && bookmarksEnabled && (
            <div className="bookmark-picker-controls">
              <button
                aria-pressed={bookmarkScope === "folders" && !playlistView}
                onClick={() => {
                  switchBookmarkScope("folders");
                }}
              >
                Save
              </button>
              <button
                aria-pressed={bookmarkScope === "bookmarks"}
                onClick={() => {
                  switchBookmarkScope("bookmarks");
                }}
              >
                Open
              </button>
              {playlistSource && (
                <button
                  aria-pressed={playlistView}
                  onClick={() => {
                    setShowPlaylists(true);
                    setQuery("");
                    input.current?.focus();
                  }}
                >
                  YouTube playlists
                </button>
              )}
              {!playlistView && !library && !bookmarkLoading && (
                <button onClick={() => void allowBookmarks().catch(fail)}>
                  Allow bookmarks access
                </button>
              )}
            </div>
          )}
          <main className="palette-layout">
            {playlistView ? (
              <Suspense fallback={<p role="status">Loading playlists…</p>}>
                <YouTubePicker
                  key={playlistSource.url}
                  source={playlistSource}
                  query={query}
                />
              </Suspense>
            ) : (
              <div className="action-pane">
                {groupScope && groupPicker.status && (
                  <p className="muted" role="status">
                    {groupPicker.status}
                  </p>
                )}
                <div id="results" role="listbox" aria-label="Available actions">
                  {results.map((r, index) => (
                    <button
                      key={r.id}
                      id={`result-${index}`}
                      role="option"
                      aria-selected={selected === index}
                      disabled={busy}
                      className={`shortcut-item result ${selected === index ? "selected" : ""}`}
                      onClick={(event) => {
                        void activate(
                          r,
                          event.ctrlKey || event.metaKey
                            ? event.shiftKey
                              ? "end"
                              : "near"
                            : "current",
                        );
                      }}
                    >
                      <span className="mod-label">
                        <ModIcon name={r.icon} lazy />
                        <span>
                          {r.label}
                          {r.detail && <small>{r.detail}</small>}
                        </span>
                      </span>
                      {r.key && <kbd>{r.key}</kbd>}
                    </button>
                  ))}
                </div>
                {!results.length && (
                  <p className="muted" role="status">
                    {groupScope
                      ? groupsEnabled
                        ? groupPicker.empty
                        : "Enable Tabs & windows to use tab groups."
                      : bookmarkScope
                        ? !bookmarksEnabled
                          ? "Quick Bookmark is disabled."
                          : bookmarkLoading
                            ? "Loading bookmarks…"
                            : library
                              ? "No matches."
                              : "Allow bookmarks access to use this picker."
                        : scope === "tabs"
                          ? "No matching tabs."
                          : "No matches. Try a shorter search."}
                  </p>
                )}
                {bookmarkScope === "bookmarks" && results.length > 0 && (
                  <p className="muted bookmark-key-hint">
                    Enter opens here · Ctrl/⌘+Enter opens nearby ·
                    Ctrl/⌘+Shift+Enter opens at the end
                  </p>
                )}
              </div>
            )}
          </main>
        </>
      )}
    </div>
  );
}

export function mountWorkspace({
  mode,
  Settings,
  initialScope = "",
  backToToolbar,
}: {
  mode: "popup" | "options" | "launcher";
  Settings?: ComponentType<OptionsProps>;
  initialScope?: "" | BookmarkScope;
  backToToolbar?: () => void;
}) {
  const port = workspaceBrowser();
  const container = document.getElementById("app");
  if (!container) throw Error("Missing app container");
  document.body.classList.add(mode === "popup" ? "toolbar-palette" : mode);
  const root = createRoot(container);
  root.render(
    <App
      port={port}
      mode={mode}
      Settings={Settings}
      initialScope={initialScope}
      backToToolbar={backToToolbar}
    />,
  );
  const dispose = () => {
    window.removeEventListener("pagehide", dispose);
    root.unmount();
  };
  window.addEventListener("pagehide", dispose, { once: true });
  return dispose;
}
