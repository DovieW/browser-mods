import { ReorderList } from "./reorder-list";
import { PlaybackSpeedSettings } from "../../playback-speed/public-options";
import {
  Blocks,
  ChevronDown,
  ChevronRight,
  Keyboard,
  SlidersHorizontal,
  Wrench,
} from "lucide-react";
import { isAssignableCommand } from "../../../core/actions/catalog";
import { TabSettingsPanel } from "../../tabs/public-ui";
import { MiddleClickSearchSettings } from "../../middle-click-search/public-options";
import { DomainWarningSettings } from "../../domain-warning/public-options";
import {
  ProfileEditorNotice,
  ProfilesSettings,
  useEditingProfile,
} from "../../settings-profiles/public-options";
import { Logs } from "./logs";
import { PopupItems } from "./popup-items";
import { WorkspaceBrand } from "./workspace-brand";
import { PERFORMANCE_PAGE } from "../../../contracts/performance";
import type { OptionsSourceTab } from "../../../contracts/options-source";
import { Input } from "../../../ui/input";
import { ModIcon } from "../../../ui/mod-icon";
import { Checkbox } from "../../../ui/checkbox";
import { Select } from "../../../ui/select";
import { RdpSettings } from "../../rdp-download/public-ui";
import {
  FullPageSettings,
  ScreenshotLabelSettings,
} from "../../clipboard/public-ui";
import { ChatgptScreenshotOptions } from "../../chatgpt-screenshot/public-options";
export type OptionsProps = {
  port: WorkspacePort;
  prefs: Preferences;
  save: <K extends keyof Preferences>(
    key: K,
    value: Preferences[K],
  ) => Promise<void>;
  fail: (e: unknown) => void;
  notice: string;
  setNotice: (s: string) => void;
  actions: Result[];
};
import { useEffect, useRef, useState } from "react";
import { SettingsPanel } from "./settings-panels";
import {
  parsePopupWidth,
  parsePreferences,
  popupWidths,
  type Preferences,
} from "../domain/preferences";
import type { WorkspacePort } from "../adapters/browser";
import {
  defaultOptionsPage,
  featureRoutes,
  optionsRoute,
  optionsHash,
  optionsSections,
  settings,
  settingsPage,
  type SettingsPage,
  workflow,
  workflows,
  type Result,
} from "./model";
const popupWidthLabels = {
  400: "Narrow",
  520: "Standard (default)",
  640: "Wide",
  800: "Extra wide",
};
const popupWidthChoices = popupWidths.map(
  (width) =>
    [String(width), `${popupWidthLabels[width]} · ${width} px`] as const,
);

const devicePages = new Set<SettingsPage>([
  "Rules",
  "Keyboard shortcuts",
  "Assignment history",
  "Extension manager",
  "Extension ZIP export",
  "Chrome theme",
  "Site access",
  "Logs",
  "Virtual desktops",
]);

const sectionIcons = {
  Features: Blocks,
  Shortcuts: Keyboard,
  "Appearance & controls": SlidersHorizontal,
  Maintenance: Wrench,
};

export function Options({
  port,
  prefs,
  save,
  fail,
  notice,
  setNotice,
  actions: allActions,
}: OptionsProps) {
  const editing = useEditingProfile();
  const [route, setRoute] = useState(() =>
    optionsRoute(
      location.hash ||
        optionsHash(port.lastOptionsPage() ?? defaultOptionsPage),
    ),
  );
  const { page, control } = route;
  const details = settingsPage(page);
  const [shortcutQuery, setShortcutQuery] = useState("");
  const [actionQuery, setActionQuery] = useState("");
  const [actionOrderSaving, setActionOrderSaving] = useState(false);
  const actionOrderWriting = useRef(false);
  const [compactNavigationOpen, setCompactNavigationOpen] = useState(false);
  const navigationToggle = useRef<HTMLButtonElement>(null);
  const pageHeading = useRef<HTMLHeadingElement>(null);
  const content = useRef<HTMLElement>(null);
  const [muting, setMuting] = useState(false);
  const [expanded, setExpanded] = useState([details.section]);
  const [sourceTab, setSourceTab] = useState<OptionsSourceTab>();
  const paletteShortcut = allActions.find(
    ({ id }) => id === "open-palette",
  )?.key;
  const [query, setQuery] = useState("");
  const [splitAccess, setSplitAccess] = useState(false);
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
  useEffect(() => {
    const readRoute = () => {
      const next = optionsRoute(
        location.hash ||
          optionsHash(port.lastOptionsPage() ?? defaultOptionsPage),
      );
      if (!location.hash)
        history.replaceState(history.state, "", optionsHash(next.page));
      port.rememberOptionsPage(next.page);
      setRoute(next);
      setCompactNavigationOpen(false);
      const section = settingsPage(next.page).section;
      setExpanded((previous) =>
        previous.includes(section) ? previous : [...previous, section],
      );
      setQuery("");
      setNotice("");
    };
    window.addEventListener("hashchange", readRoute);
    readRoute();
    return () => {
      window.removeEventListener("hashchange", readRoute);
    };
  }, [port, setNotice]);
  useEffect(() => {
    const main = content.current;
    if (!main || !control || query) return;
    function focusControl() {
      const target = document.getElementById(control);
      if (
        !target ||
        !main?.contains(target) ||
        target.matches(":disabled, [aria-disabled=true]")
      )
        return false;
      target.focus({ preventScroll: true });
      if (
        document.activeElement !== target &&
        !target.hasAttribute("tabindex")
      ) {
        target.tabIndex = -1;
        target.focus({ preventScroll: true });
      }
      target.scrollIntoView({ block: "nearest" });
      return true;
    }
    if (focusControl()) return;
    const stop = () => {
      observer.disconnect();
      clearTimeout(timeout);
      interaction.abort();
    };
    const observer = new MutationObserver(() => {
      if (focusControl()) stop();
    });
    const timeout = window.setTimeout(stop, 5000);
    const interaction = new AbortController();
    window.addEventListener("pointerdown", stop, {
      signal: interaction.signal,
    });
    window.addEventListener("keydown", stop, { signal: interaction.signal });
    observer.observe(main, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled", "aria-disabled"],
    });
    return stop;
  }, [page, control, query]);
  const needsSource = details.source === true || details.source === control;
  useEffect(() => {
    if (!needsSource) {
      setSourceTab(undefined);
      return;
    }
    const params = new URLSearchParams(location.search);
    const id = Number(params.get("sourceTab"));
    if (!Number.isSafeInteger(id) || id <= 0) return;
    let active = true;
    void port
      .sourceTab(id, params.get("pageSource") ?? undefined)
      .then((tab) => {
        if (active) setSourceTab(tab);
      })
      .catch(fail);
    return () => {
      active = false;
    };
  }, [needsSource, port]);
  function navigate(target: SettingsPage, id = "") {
    setQuery("");
    location.hash = optionsHash(target, id);
  }
  useEffect(() => {
    if (page !== "Screenshots") return;
    let active = true;
    void port
      .hasSplitScreenshotAccess()
      .then((granted) => {
        if (active) setSplitAccess(granted);
      })
      .catch(fail);
    return () => {
      active = false;
    };
  }, [page, port]);
  function toggleVisibility(id: string) {
    const key = "hidden";
    void save(
      key,
      prefs[key].includes(id)
        ? prefs[key].filter((x) => x !== id)
        : [...prefs[key], id],
    );
  }
  const select = (
    label: string,
    key: "placement" | "searchMode",
    choices: readonly (readonly [string, string])[],
    descriptionId?: string,
  ) => (
    <label className="field">
      {label}
      <Select
        aria-label={label}
        aria-describedby={descriptionId}
        id={key}
        value={prefs[key]}
        options={choices}
        onValueChange={(value) => {
          const p = parsePreferences({ [key]: value });
          void save(key, p[key]);
        }}
      />
    </label>
  );
  const feature = details.feature;
  const searchTerms = query
    .toLowerCase()
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean);
  const matchingSettings = searchTerms.length
    ? settings.filter(({ label, page }) => {
        const text = `${label} ${page}`.toLowerCase();
        return searchTerms.every((term) => text.includes(term));
      })
    : [];
  const actionSearch = actionQuery.trim().toLowerCase();
  const matchingActions =
    page === "Command palette"
      ? enabled
          .filter((action) =>
            `${action.label} ${workflow(action)} ${action.description ?? ""}`
              .toLowerCase()
              .includes(actionSearch),
          )
          .sort(byOrder)
      : [];

  return (
    <>
      <header className="settings-header">
        <WorkspaceBrand />
        <Input
          className="settings-search"
          type="search"
          aria-label="Search settings"
          placeholder="Search settings…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            if (event.target.value.trim()) setCompactNavigationOpen(false);
          }}
        />
      </header>
      <div className="settings-layout">
        <button
          type="button"
          className="settings-nav-toggle"
          ref={navigationToggle}
          aria-controls="options-navigation"
          aria-expanded={compactNavigationOpen}
          onClick={() => {
            setCompactNavigationOpen((open) => !open);
          }}
        >
          Browse settings
          <ChevronDown aria-hidden="true" size={14} />
        </button>
        <nav
          id="options-navigation"
          aria-label="Options sections"
          className="navigation"
          data-compact-open={compactNavigationOpen}
          onKeyDown={(event) => {
            if (event.key !== "Escape" || !compactNavigationOpen) return;
            setCompactNavigationOpen(false);
            navigationToggle.current?.focus();
          }}
        >
          {optionsSections.map(([section, children], index) => {
            const open = expanded.includes(section);
            const id = `settings-group-${index}`;
            const SectionIcon = sectionIcons[section];
            const Chevron = open ? ChevronDown : ChevronRight;
            return (
              <div key={section} className="settings-nav-group">
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={id}
                  onClick={() => {
                    setExpanded((previous) =>
                      open
                        ? previous.filter((name) => name !== section)
                        : [...previous, section],
                    );
                  }}
                >
                  <Chevron
                    aria-hidden="true"
                    className="settings-chevron"
                    size={14}
                  />
                  <SectionIcon aria-hidden="true" size={16} />
                  {section}
                </button>
                <ul id={id} hidden={!open && details.section !== section}>
                  {children.map((child) => (
                    <li key={child} hidden={!open && page !== child}>
                      <a
                        href={optionsHash(child)}
                        aria-current={page === child ? "page" : undefined}
                        onClick={() => {
                          setQuery("");
                          if (compactNavigationOpen) {
                            setCompactNavigationOpen(false);
                            requestAnimationFrame(() =>
                              pageHeading.current?.focus(),
                            );
                          }
                        }}
                      >
                        <span className="mod-label">
                          <ModIcon name={settingsPage(child).icon} lazy />
                          {child}
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>
        <main key={editing?.id} ref={content}>
          {query.trim() ? (
            <section aria-label="Settings results">
              {matchingSettings.map((entry) => (
                <button
                  className="feature-link"
                  key={`${entry.page}-${entry.control}`}
                  onClick={() => {
                    navigate(entry.page, entry.control);
                  }}
                >
                  <span className="mod-label">
                    <ModIcon name={settingsPage(entry.page).icon} lazy />
                    {entry.label}
                  </span>
                  <small>{entry.page}</small>
                </button>
              ))}
              {!matchingSettings.length && (
                <p className="muted" role="status">
                  No matching settings.
                </p>
              )}
            </section>
          ) : (
            <>
              <h2 ref={pageHeading} id={details.heading} tabIndex={-1}>
                <span className="mod-label">
                  <ModIcon name={details.icon} size={24} />
                  {page}
                </span>
              </h2>
              {page === "Profiles" ? (
                <ProfilesSettings />
              ) : (
                !devicePages.has(page) && (
                  <ProfileEditorNotice profile={editing} />
                )
              )}
              {page === "Toolbar popup" && (
                <>
                  <label className="field">
                    Popup width
                    <Select
                      id="popup-width"
                      aria-label="Popup width"
                      value={String(prefs.popupWidth)}
                      options={popupWidthChoices}
                      onValueChange={(value) =>
                        void save("popupWidth", parsePopupWidth(Number(value)))
                      }
                    />
                  </label>
                  <PopupItems
                    actions={allActions}
                    prefs={prefs}
                    save={(items, modes) => port.savePopupLayout(items, modes)}
                    fail={fail}
                  />
                </>
              )}
              {page === "Chrome theme" && (
                <>
                  <h3>Dovie’s Theme</h3>
                  <p>
                    GitHub Dark Default colors, a subtle pattern behind vertical
                    tabs, and an AI logo wallpaper for New Tab.
                  </p>
                  <p>
                    Download and extract the ZIP. In Chrome Extensions, turn on
                    Developer mode, choose Load unpacked, and select the folder
                    containing <code>manifest.json</code>.
                  </p>
                  <div className="settings-actions chrome-theme-actions">
                    <a href="themes/dovies-theme.zip" download>
                      Download theme ZIP
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        void port.open("chrome://extensions/").catch(fail)
                      }
                    >
                      Open Chrome Extensions
                    </button>
                  </div>
                  <p className="muted">
                    To remove the theme, use Reset to default in Chrome’s
                    Appearance settings.
                  </p>
                </>
              )}
              {page === "Command palette" && (
                <>
                  <div className="settings-actions">
                    <button
                      id="launch-palette"
                      onClick={() => void port.run("open-palette").catch(fail)}
                    >
                      Open command palette
                    </button>
                    <button onClick={() => void port.editKeys().catch(fail)}>
                      {paletteShortcut
                        ? "Change shortcut"
                        : "Set keyboard shortcut"}
                    </button>
                  </div>
                  {paletteShortcut && (
                    <p>
                      Keyboard shortcut <kbd>{paletteShortcut}</kbd>
                    </p>
                  )}
                  {select("Command palette location", "placement", [
                    ["toolbar", "Toolbar popup"],
                    ["centered", "Centered page launcher"],
                  ])}
                  {select(
                    "Palette search",
                    "searchMode",
                    [
                      ["scoped", "Actions + separate searches"],
                      ["everything", "Search everything together"],
                      ["commands", "Actions only"],
                    ],
                    "palette-search-help",
                  )}
                  <p className="muted" id="palette-search-help">
                    {
                      {
                        scoped:
                          "Search actions and settings. Choose Find tab or Open bookmark to search those separately.",
                        everything:
                          "Search actions, settings, open tabs, and bookmarks together. Bookmark access is required for bookmark results.",
                        commands:
                          "Search only things you can run, like Copy links or Move left.",
                      }[prefs.searchMode]
                    }
                  </p>
                  <label className="check">
                    <Checkbox
                      id="includeDisabled"
                      checked={prefs.includeDisabled}
                      onCheckedChange={(checked) => {
                        void save("includeDisabled", checked === true);
                      }}
                    />
                    Include disabled features in search
                  </label>
                  <h3 id="action-order" tabIndex={-1}>
                    Actions
                  </h3>
                  <label className="field">
                    Find a palette action
                    <Input
                      type="search"
                      value={actionQuery}
                      onChange={(event) => {
                        setActionQuery(event.target.value);
                      }}
                    />
                  </label>
                  {matchingActions.length === 0 && (
                    <p className="muted" role="status">
                      No matching actions.
                    </p>
                  )}
                  <ReorderList
                    items={matchingActions}
                    label="Palette action order"
                    rowClass="palette-order-row"
                    disabled={actionOrderSaving}
                    move={async (id, position) => {
                      if (actionOrderWriting.current) return false;
                      const visible = matchingActions.map(
                        (action) => action.id,
                      );
                      const matched = new Set(visible);
                      visible.splice(visible.indexOf(id), 1);
                      visible.splice(position, 0, id);
                      const order = allActions
                        .filter((action) => action.id !== "open-palette")
                        .sort(byOrder)
                        .map((action) =>
                          matched.has(action.id)
                            ? (visible.shift() ?? action.id)
                            : action.id,
                        );
                      actionOrderWriting.current = true;
                      setActionOrderSaving(true);
                      try {
                        await port.savePreference("order", order);
                        return true;
                      } catch (cause) {
                        fail(cause);
                        return false;
                      } finally {
                        actionOrderWriting.current = false;
                        setActionOrderSaving(false);
                      }
                    }}
                    render={(action, { grip, arrows }) => (
                      <>
                        <div className="popup-editor-item">
                          {grip}
                          <span className="mod-label">
                            <ModIcon name={action.icon} lazy />
                            {action.label}
                          </span>
                        </div>
                        <div className="popup-editor-controls">
                          <button
                            type="button"
                            aria-label={`Hide ${action.label}`}
                            aria-pressed={prefs.hidden.includes(action.id)}
                            onClick={() => {
                              toggleVisibility(action.id);
                            }}
                          >
                            {prefs.hidden.includes(action.id)
                              ? "Hidden"
                              : "Hide"}
                          </button>
                          {arrows}
                        </div>
                      </>
                    )}
                  />
                </>
              )}
              {page === "Keyboard shortcuts" && (
                <>
                  <div className="settings-actions">
                    <button
                      onClick={() => {
                        void port.editKeys().catch(fail);
                      }}
                    >
                      Edit in Chrome
                    </button>
                  </div>
                  <label className="field">
                    Search shortcuts
                    <Input
                      type="search"
                      value={shortcutQuery}
                      onChange={(event) => {
                        setShortcutQuery(event.target.value);
                      }}
                    />
                  </label>
                  {[...workflows, "Shortcuts"].map((name) => {
                    const matches = allActions.filter(
                      (action) =>
                        isAssignableCommand(action.id) &&
                        (action.id === "open-palette"
                          ? "Shortcuts"
                          : workflow(action)) === name &&
                        `${action.label} ${action.description ?? ""} ${action.key ?? ""}`
                          .toLowerCase()
                          .includes(shortcutQuery.trim().toLowerCase()),
                    );
                    if (!matches.length) return null;
                    return (
                      <section key={name}>
                        <h3>{name}</h3>
                        {matches.map((action) => (
                          <div className="custom-row" key={action.id}>
                            <span className="mod-label">
                              <ModIcon name={action.icon} lazy />
                              {action.label}
                            </span>
                            {action.key ? (
                              <kbd>{action.key}</kbd>
                            ) : (
                              <small>Unassigned</small>
                            )}
                          </div>
                        ))}
                      </section>
                    );
                  })}
                </>
              )}
              {page === "Assignment history" && (
                <iframe
                  className="settings-frame"
                  title="Shortcut setup and history"
                  src="history.html?view=options"
                />
              )}
              {feature && feature !== "RDP" && feature !== "Performance" && (
                <label className="check">
                  <Checkbox
                    aria-describedby={
                      page === "Media controls" ? "media-tools-help" : undefined
                    }
                    checked={!prefs.disabled.includes(feature)}
                    onCheckedChange={(checked) => {
                      const key = feature;
                      void save(
                        "disabled",
                        checked === true
                          ? prefs.disabled.filter((value) => value !== key)
                          : [...prefs.disabled, key],
                      );
                    }}
                  />
                  Enable{" "}
                  {feature === "Media"
                    ? "media tools"
                    : featureRoutes[feature][0]}
                </label>
              )}
              {page === "Media controls" && (
                <>
                  <p className="muted" id="media-tools-help">
                    Mute tabs, pause playback, and check YouTube playlist
                    duration.
                  </p>
                  <button
                    type="button"
                    id="mute-all-tabs"
                    disabled={muting || prefs.disabled.includes("Media")}
                    onClick={() => {
                      setMuting(true);
                      setNotice("");
                      void port
                        .run("mute-all-tabs")
                        .then(() => {
                          setNotice("All tabs muted.");
                        })
                        .catch(fail)
                        .finally(() => {
                          setMuting(false);
                        });
                    }}
                  >
                    {muting ? "Muting tabs…" : "Mute all tabs"}
                  </button>
                  <p className="muted">
                    Open the toolbar’s media controls on a tab to play its audio
                    in mono.
                  </p>
                </>
              )}
              {page === "Quick Bookmark" && (
                <>
                  <label className="check">
                    <Checkbox
                      checked={prefs.bookmarkSearchUrls}
                      onCheckedChange={(checked) => {
                        void save("bookmarkSearchUrls", checked === true);
                      }}
                    />
                    Include URLs and domains in bookmark search
                  </label>
                  <p>
                    Use Save bookmark or Open bookmark from the command palette.
                    Assign their keys under{" "}
                    <a href={optionsHash("Keyboard shortcuts")}>
                      Keyboard shortcuts
                    </a>
                    .
                  </p>
                </>
              )}
              {page === "Screenshots" && (
                <>
                  <FullPageSettings
                    mode={prefs.fullPageMode}
                    output={prefs.fullPageOutput}
                    setMode={(mode) =>
                      void save("fullPageMode", mode).catch(fail)
                    }
                    setOutput={(output) =>
                      void save("fullPageOutput", output).catch(fail)
                    }
                    shortcut={
                      allActions.find(
                        ({ id }) => id === "copy-full-page-screenshot",
                      )?.key ?? ""
                    }
                    editShortcut={() => {
                      void port.editKeys().catch(fail);
                    }}
                  />
                  <ScreenshotLabelSettings
                    style={prefs}
                    save={(key, value) =>
                      save(key, value as Preferences[typeof key])
                    }
                  />
                  {splitAccess ? (
                    <p id="split-screenshots" tabIndex={-1}>
                      Split screenshot access enabled.{" "}
                      <a href={optionsHash("Site access")}>Manage access</a>
                    </p>
                  ) : (
                    <button
                      id="split-screenshots"
                      onClick={() => {
                        void port
                          .allowSplitScreenshots()
                          .then((granted) => {
                            if (granted) setSplitAccess(true);
                            else
                              fail(
                                Error("Split screenshot access was declined."),
                              );
                          })
                          .catch(fail);
                      }}
                    >
                      Allow split screenshots
                    </button>
                  )}
                  <ChatgptScreenshotOptions
                    settings={prefs}
                    save={(key, value) =>
                      save(key, value as Preferences[typeof key])
                    }
                    fail={fail}
                  />
                </>
              )}
              {page === "Tab switching" && <TabSettingsPanel />}
              {page === "Performance" && (
                <>
                  <p>
                    View browser and system activity, configure desktop alerts,
                    and review tab profiles.
                  </p>
                  <a id="performance-dashboard" href={PERFORMANCE_PAGE}>
                    Open performance dashboard
                  </a>
                </>
              )}
              {page === "Playback Speed" && (
                <PlaybackSpeedSettings
                  mediaEnabled={!prefs.disabled.includes("Media")}
                />
              )}
              {page === "Middle-click search" && <MiddleClickSearchSettings />}
              <SettingsPanel
                key={page}
                page={page}
                control={control}
                source={sourceTab}
                disabled={prefs.disabled}
                sourceId={
                  Number(
                    new URLSearchParams(location.search).get("sourceTab"),
                  ) || undefined
                }
                openInspector={() => {
                  navigate("Page rules", "page-scripts");
                }}
              />
              {page === "Unicode domain warning" && <DomainWarningSettings />}
              {page === "RDP download helper" && (
                <div id="rdp-settings" tabIndex={-1}>
                  <RdpSettings
                    url={sourceTab?.url ?? ""}
                    tabId={sourceTab?.id}
                  />
                </div>
              )}
              {page === "Logs" && <Logs port={port} />}
              {page === "Backups" && (
                <>
                  <h3 id="backup-settings" tabIndex={-1}>
                    Interface settings
                  </h3>
                  <p className="muted">
                    Export or import the interface preferences shown here.
                    Manage profile sync in Profiles.
                  </p>
                  <button
                    onClick={() => {
                      const blob = new Blob(
                        [
                          JSON.stringify(
                            { version: 1, preferences: prefs },
                            null,
                            2,
                          ),
                        ],
                        { type: "application/json" },
                      );
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = "browser-mods-settings-v1.json";
                      a.click();
                      setTimeout(() => {
                        URL.revokeObjectURL(url);
                      }, 1000);
                    }}
                  >
                    Export interface settings
                  </button>
                  <label className="field">
                    Import interface settings
                    <input
                      type="file"
                      accept="application/json"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 65536) {
                          fail(Error("Settings file is too large."));
                          return;
                        }
                        void file
                          .text()
                          .then(async (text) => {
                            await port.importInterfaceBackup(text);
                            setNotice("Imported settings.");
                          })
                          .catch(fail);
                      }}
                    />
                  </label>
                  <button
                    onClick={() => {
                      void port
                        .restorePreferences()
                        .then(() => {
                          setNotice(
                            "Restored settings from before the last import.",
                          );
                        })
                        .catch(fail);
                    }}
                  >
                    Undo last settings import
                  </button>
                  <h3 id="shortcut-backup" tabIndex={-1}>
                    Keyboard shortcuts
                  </h3>
                  <iframe
                    className="settings-frame"
                    title="Shortcut backup and recovery"
                    src="legacy.html?view=shortcut-backup"
                  />
                </>
              )}
            </>
          )}
          <p role="status" className="muted">
            {notice}
          </p>
        </main>
      </div>
    </>
  );
}
