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
import { Logs } from "./logs";
import { PopupItems } from "./popup-items";
import { WorkspaceBrand } from "./workspace-brand";
import { PERFORMANCE_PAGE } from "../../../contracts/performance";
import { Input } from "../../../ui/input";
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
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { parsePreferences, type Preferences } from "../domain/preferences";
import type { WorkspacePort } from "../adapters/browser";
import {
  defaultOptionsPage,
  featureRoutes,
  optionsRoute,
  optionsHash,
  optionsSections,
  settings,
  workflow,
  workflows,
  type Result,
} from "./model";
const sectionIcons = {
  Features: Blocks,
  Shortcuts: Keyboard,
  "Appearance & controls": SlidersHorizontal,
  Maintenance: Wrench,
};

const TabDiscardPanel = lazy(async () => {
  const { TabDiscardPanel } = await import("../../tabs/public-options");
  return { default: TabDiscardPanel };
});
const LinkRulesSettings = lazy(async () => {
  const { LinkRulesSettings } = await import("../../link-rules/public-options");
  return { default: LinkRulesSettings };
});
const InstantBookmarkSettings = lazy(async () => {
  const { InstantBookmarkSettings } =
    await import("../../quick-bookmark/public-options");
  return { default: InstantBookmarkSettings };
});
const UrlRulesSettings = lazy(async () => {
  const { UrlRulesSettings } = await import("../../url-rules/public-options");
  return { default: UrlRulesSettings };
});
const ExtensionManagerSettings = lazy(async () => {
  const { ExtensionManagerSettings } =
    await import("../../extension-manager/public-options");
  return { default: ExtensionManagerSettings };
});
const ExtensionArchiveSettings = lazy(async () => {
  const { ExtensionArchiveSettings } =
    await import("../../extension-archive/public-options");
  return { default: ExtensionArchiveSettings };
});
const YoutubeAutoplaySettings = lazy(async () => {
  const { YoutubeAutoplaySettings } =
    await import("../../youtube-autoplay/public-options");
  return { default: YoutubeAutoplaySettings };
});
const PageAlertSettings = lazy(async () => {
  const { PageAlertSettings } =
    await import("../../performance/public-options");
  return { default: PageAlertSettings };
});
const WebmcpSettings = lazy(async () => {
  const { WebmcpSettings } = await import("../../webmcp/public-options");
  return { default: WebmcpSettings };
});
const DesktopMoveSettings = lazy(async () => {
  const { DesktopMoveSettings } =
    await import("../../virtual-desktop/public-options");
  return { default: DesktopMoveSettings };
});
const RootDomainSettings = lazy(async () => {
  const { RootDomainSettings } =
    await import("../../domain-copy/public-options");
  return { default: RootDomainSettings };
});
const PageRulesSettings = lazy(async () => {
  const { PageRulesSettings } = await import("../../page-rules/public-options");
  return { default: PageRulesSettings };
});
const SelectionHighlightSettings = lazy(async () => {
  const { SelectionHighlightSettings } =
    await import("../../selection-highlight/public-options");
  return { default: SelectionHighlightSettings };
});
const ChatgptActivitySettings = lazy(async () => {
  const { ChatgptActivitySettings } =
    await import("../../chatgpt-activity/public-options");
  return { default: ChatgptActivitySettings };
});

export function Options({
  port,
  prefs,
  save,
  fail,
  notice,
  setNotice,
  actions: allActions,
}: OptionsProps) {
  const [route, setRoute] = useState(() =>
    optionsRoute(
      location.hash ||
        optionsHash(port.lastOptionsPage() ?? defaultOptionsPage),
    ),
  );
  const { page, control } = route;
  const [shortcutQuery, setShortcutQuery] = useState("");
  const [compactNavigationOpen, setCompactNavigationOpen] = useState(false);
  const pageHeading = useRef<HTMLHeadingElement>(null);
  const [muting, setMuting] = useState(false);
  const sectionFor = (target: string) =>
    Object.entries(optionsSections).find(([, leaves]) =>
      leaves.some((leaf) => leaf === target),
    )?.[0];
  const activeSection = sectionFor(page);
  const [expanded, setExpanded] = useState<string[]>(() =>
    activeSection ? [activeSection] : [],
  );
  const [sourceTab, setSourceTab] = useState<{ id: number; url: string }>();
  const paletteShortcut = allActions.find(
    ({ id }) => id === "open-palette",
  )?.key;
  const [query, setQuery] = useState("");
  const [origins, setOrigins] = useState<string[]>([]);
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
      const group = sectionFor(next.page);
      if (group)
        setExpanded((previous) =>
          previous.includes(group) ? previous : [...previous, group],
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
    if (!control || query) return;
    const element = document.getElementById(control);
    element?.focus();
    element?.scrollIntoView({ block: "nearest" });
  }, [page, control, query]);
  useEffect(() => {
    if (page !== featureRoutes.RDP[1] && control !== "new-link-rule") {
      setSourceTab(undefined);
      return;
    }
    const id = Number(new URLSearchParams(location.search).get("sourceTab"));
    if (!Number.isSafeInteger(id) || id <= 0) return;
    let active = true;
    void port
      .sourceTab(id)
      .then((tab) => {
        if (active) setSourceTab(tab);
      })
      .catch(fail);
    return () => {
      active = false;
    };
  }, [page, control, port]);
  function navigate(target: string, id = "") {
    setQuery("");
    location.hash = optionsHash(target, id);
  }
  useEffect(() => {
    if (page === "Site access")
      void port
        .permissions()
        .then((p) => {
          setOrigins(p.origins ?? []);
        })
        .catch(fail);
  }, [page, port]);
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
  function reorder(id: string, delta: number) {
    const ids = [...enabled].sort(byOrder).map((a) => a.id);
    const index = ids.indexOf(id),
      next = index + delta;
    if (index < 0 || next < 0 || next >= ids.length) return;
    ids.splice(index, 1);
    ids.splice(next, 0, id);
    void save("order", ids);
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
  const feature = Object.entries(featureRoutes).find(
    ([, [, name]]) => name === page,
  );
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
          }}
        />
      </header>
      <div className="settings-layout">
        <button
          type="button"
          className="settings-nav-toggle"
          aria-controls="options-navigation"
          aria-expanded={compactNavigationOpen}
          onClick={() => {
            setCompactNavigationOpen((open) => !open);
          }}
        >
          Browse settings
        </button>
        <nav
          id="options-navigation"
          aria-label="Options sections"
          className="navigation"
          data-compact-open={compactNavigationOpen}
        >
          {Object.entries(optionsSections).map(([section, children], index) => {
            const open = expanded.includes(section);
            const id = `settings-group-${index}`;
            const SectionIcon =
              sectionIcons[section as keyof typeof sectionIcons];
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
                <ul id={id} hidden={!open}>
                  {children.map((child) => (
                    <li key={child}>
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
                        {child}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>
        <main>
          {query.trim() ? (
            <section aria-label="Settings results">
              {matchingSettings.map((entry) => (
                <button
                  className="feature-link"
                  key={entry.control}
                  onClick={() => {
                    navigate(entry.page, entry.control);
                  }}
                >
                  {entry.label}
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
              <h2
                ref={pageHeading}
                id={
                  {
                    "Keyboard shortcuts": "shortcut-settings",
                    "Assignment history": "shortcut-history",
                    "Tab switching": "mod-settings",
                    "Quick Bookmark": "quick-bookmark-settings",
                    "Tab Discarder": "tab-discarder-settings",
                    "Chrome theme": "chrome-theme",
                    "Site access": "site-settings",
                    Logs: "action-logs",
                    "Middle-click search": "middle-click-search",
                    "Unicode domain warning": "domain-warning-settings",
                  }[page]
                }
                tabIndex={-1}
              >
                {page}
              </h2>
              {page === "Toolbar popup" && (
                <PopupItems
                  actions={allActions}
                  prefs={prefs}
                  save={(items, modes) => port.savePopupLayout(items, modes)}
                  fail={fail}
                />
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
                  {enabled.sort(byOrder).map((r) => (
                    <div className="custom-row" key={r.id}>
                      <span>{r.label}</span>
                      <button
                        aria-pressed={prefs.hidden.includes(r.id)}
                        onClick={() => {
                          toggleVisibility(r.id);
                        }}
                      >
                        Hide
                      </button>
                      <button
                        aria-label={`Move ${r.label} up`}
                        onClick={() => {
                          reorder(r.id, -1);
                        }}
                      >
                        ↑
                      </button>
                      <button
                        aria-label={`Move ${r.label} down`}
                        onClick={() => {
                          reorder(r.id, 1);
                        }}
                      >
                        ↓
                      </button>
                    </div>
                  ))}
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
                            <span>{action.label}</span>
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
              {feature &&
                feature[0] !== "RDP" &&
                feature[0] !== "Performance" && (
                  <label className="check">
                    <Checkbox
                      aria-describedby={
                        page === "Media controls"
                          ? "media-tools-help"
                          : undefined
                      }
                      checked={!prefs.disabled.includes(feature[0])}
                      onCheckedChange={(checked) => {
                        const key = feature[0];
                        void save(
                          "disabled",
                          checked === true
                            ? prefs.disabled.filter((value) => value !== key)
                            : [...prefs.disabled, key],
                        );
                      }}
                    />
                    Enable{" "}
                    {feature[0] === "Media" ? "media tools" : feature[1][0]}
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
                  <Suspense fallback={null}>
                    <YoutubeAutoplaySettings />
                  </Suspense>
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
                  <Suspense
                    fallback={<p role="status">Loading Instant Bookmark…</p>}
                  >
                    <InstantBookmarkSettings />
                  </Suspense>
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
              {page === "Tab Discarder" &&
                (prefs.disabled.includes("Tabs") ? (
                  <p>
                    Enable Tabs &amp; windows under{" "}
                    <a href={optionsHash("Tab switching")}>Tab switching</a> to
                    use Tab Discarder.
                  </p>
                ) : (
                  <Suspense fallback={<p role="status">Loading tabs…</p>}>
                    <TabDiscardPanel
                      reviewSource={control === "slow-tab"}
                      initialMode={
                        control === "tab-refresh-schedules" ||
                        control === "tab-reload-actions"
                          ? "reload"
                          : control === "duplicate-tabs"
                            ? "duplicates"
                            : "discard"
                      }
                      sourceId={
                        Number(
                          new URLSearchParams(location.search).get("sourceTab"),
                        ) || undefined
                      }
                    />
                  </Suspense>
                ))}
              {page === "Link opening rules" && (
                <Suspense fallback={<p role="status">Loading rules…</p>}>
                  <LinkRulesSettings
                    newRuleUrl={
                      control === "new-link-rule" ? sourceTab?.url : undefined
                    }
                  />
                </Suspense>
              )}
              {page === "Middle-click search" && <MiddleClickSearchSettings />}
              {page === "URL rules" && (
                <Suspense fallback={<p role="status">Loading URL rules…</p>}>
                  <UrlRulesSettings />
                </Suspense>
              )}
              {page === "Performance" && (
                <Suspense fallback={null}>
                  <PageAlertSettings />
                </Suspense>
              )}
              {page === "WebMCP inspector" && (
                <Suspense fallback={null}>
                  <WebmcpSettings />
                </Suspense>
              )}
              {page === "Virtual desktops" && (
                <Suspense fallback={null}>
                  <DesktopMoveSettings />
                </Suspense>
              )}
              {page === "Copy root domain" && (
                <Suspense
                  fallback={<p role="status">Loading context menu settings…</p>}
                >
                  <RootDomainSettings />
                </Suspense>
              )}
              {page === "Page rules" && (
                <Suspense fallback={<p role="status">Loading page rules…</p>}>
                  <PageRulesSettings source={sourceTab} />
                </Suspense>
              )}
              {page === "Selection highlighting" && (
                <Suspense
                  fallback={
                    <p role="status">Loading selection highlighting…</p>
                  }
                >
                  <SelectionHighlightSettings />
                </Suspense>
              )}
              {page === "ChatGPT tabs" && (
                <Suspense
                  fallback={<p role="status">Loading ChatGPT tab settings…</p>}
                >
                  <ChatgptActivitySettings />
                </Suspense>
              )}
              {page === "Unicode domain warning" && <DomainWarningSettings />}
              {page === "RDP download helper" && (
                <div id="rdp-settings" tabIndex={-1}>
                  <RdpSettings
                    url={sourceTab?.url ?? ""}
                    tabId={sourceTab?.id}
                  />
                </div>
              )}
              {page === "Extension manager" && (
                <Suspense
                  fallback={<p role="status">Loading extension manager…</p>}
                >
                  <ExtensionManagerSettings />
                </Suspense>
              )}
              {page === "Extension ZIP export" && (
                <Suspense
                  fallback={<p role="status">Loading extension ZIP export…</p>}
                >
                  <ExtensionArchiveSettings />
                </Suspense>
              )}
              {page === "Logs" && <Logs port={port} />}
              {page === "Site access" && (
                <>
                  <p>
                    Access is requested when a tool needs it. Removing access
                    can prevent that tool from running.
                  </p>
                  {origins.length ? (
                    origins.map((o) => (
                      <div className="custom-row" key={o}>
                        <span>{o}</span>
                        <button
                          onClick={() => {
                            void port
                              .revoke([o])
                              .then(() => {
                                setOrigins(origins.filter((x) => x !== o));
                                setNotice(`Revoked site access for ${o}.`);
                              })
                              .catch(fail);
                          }}
                        >
                          Revoke
                        </button>
                      </div>
                    ))
                  ) : (
                    <p>No optional site access granted.</p>
                  )}
                </>
              )}
              {page === "Backups" && (
                <>
                  <h3 id="backup-settings" tabIndex={-1}>
                    Interface settings
                  </h3>
                  <p className="muted">
                    Export or import your Browser Mods preferences. Chrome also
                    syncs these preferences across your signed-in browsers.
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
