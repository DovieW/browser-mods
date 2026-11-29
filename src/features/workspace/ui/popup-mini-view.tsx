import { useEffect, useId, useState } from "react";
import type { CommandId } from "../../../core/actions/catalog";
import type { ScreenshotLabelStyle } from "../../../core/clipboard/screenshot-label";
import type { PopupDiscardSource } from "../../../contracts/tab-discard";
import type { BookmarkScope } from "../../../contracts/quick-bookmark";
import { PlaylistDurationCard } from "../../playlist-duration/public-ui";
import type { PopupData, PopupDiscardPreview } from "../adapters/popup-data";
import {
  popupTools,
  type PopupPresentation,
  type PopupTool,
} from "../domain/popup-tools";

type Actions = {
  command: (id: CommandId) => Promise<void>;
  options: (page: string) => Promise<void>;
  bookmarks: (scope: BookmarkScope) => void;
  media: (type: "focus-tab" | "mute-tab", id: number) => Promise<void>;
  loadDiscard: (
    scope: PopupDiscardSource["scope"],
  ) => Promise<PopupDiscardPreview>;
  confirmDiscard: (preview: PopupDiscardPreview) => Promise<string>;
  setRdp: (enabled: boolean) => Promise<void>;
  open: (url: string) => Promise<unknown>;
};

function ScreenshotExample({ style }: { style: ScreenshotLabelStyle }) {
  const [vertical, horizontal] = style.screenshotLabelCorner.split("-");
  const placement = { [vertical ?? "bottom"]: 5, [horizontal ?? "right"]: 5 };
  const label = "example.com/article";
  return (
    <div className="mini-screenshot" aria-label="Screenshot label preview">
      <span>Sample screenshot</span>
      <code
        style={{
          ...placement,
          color: style.screenshotLabelTextColor,
          backgroundColor: style.screenshotLabelBackgroundColor,
          fontSize: Math.round((style.screenshotLabelFontSize || 20) * 0.55),
          padding: Math.round((style.screenshotLabelPadding || 8) * 0.55),
        }}
      >
        {label.length > style.screenshotLabelMaxLength
          ? label.slice(0, style.screenshotLabelMaxLength - 1) + "…"
          : label}
      </code>
    </div>
  );
}

const sampleDiscard: PopupDiscardPreview = {
  source: { id: 0, windowId: 0, scope: "window", url: "https://example.com/" },
  tabs: [
    {
      id: 1,
      windowId: 0,
      url: "https://example.com/notes",
      title: "Project notes",
    },
    {
      id: 2,
      windowId: 0,
      url: "https://example.com/news",
      title: "Weekly digest",
    },
  ],
};

export function PopupMiniView({
  id,
  data,
  mode,
  style,
  actions,
  tabId,
  sample = false,
  legacy = false,
}: {
  id: PopupTool;
  data: PopupData | undefined;
  mode: PopupPresentation;
  style: ScreenshotLabelStyle;
  actions?: Actions;
  tabId?: number | undefined;
  sample?: boolean;
  legacy?: boolean;
}) {
  const tool = popupTools[id];
  const body = useId();
  const [expanded, setExpanded] = useState(mode === "expanded");
  useEffect(() => {
    setExpanded(mode === "expanded");
  }, [mode]);
  const open = (page = tool.page) =>
    actions?.options(page) ?? Promise.resolve();
  const run = (command: CommandId) =>
    actions?.command(command) ?? Promise.resolve();
  if (legacy && (id === "rdp-tools" || id === "tab-discarder"))
    return (
      <button className="feature-link" onClick={() => void open()}>
        {id === "rdp-tools" ? "RDP download helper settings" : "Tab Discarder"}
      </button>
    );
  if (legacy && id === "playlist-duration" && data?.playlist)
    return (
      <PlaylistDurationCard
        target={data.playlist}
        tabId={tabId ?? -1}
        openPlaylist={actions?.open ?? (() => Promise.resolve())}
        example={sample}
      />
    );
  const action = (label: string, call: () => unknown) => (
    <button
      type="button"
      onClick={() => {
        call();
      }}
    >
      {label}
    </button>
  );

  const controls = (() => {
    switch (id) {
      case "tab-switching":
        return (
          <>
            {action("Last active tab", () => run("switch-to-last-tab"))}
            {expanded && (
              <>
                {action("Older recent tab", () => run("walk-recent-tabs"))}
                {action("Newer recent tab", () =>
                  run("walk-recent-tabs-forward"),
                )}
              </>
            )}
          </>
        );
      case "screenshot-tools":
        return (
          <>
            {action("Copy with URL", () => run("copy-screenshot"))}
            {action("Copy without URL", () => run("copy-screenshot-plain"))}
          </>
        );
      case "quick-bookmark":
        return (
          <>
            {action("Save bookmark", () => actions?.bookmarks("folders"))}
            {action("Open bookmark", () => actions?.bookmarks("bookmarks"))}
          </>
        );
      case "media-controls":
        return action("Pause all media", () => run("pause-all-tabs"));
      case "tab-discarder":
        return <>{action("Open Tab Discarder", () => open())}</>;
      case "performance-monitor":
        return (
          <>
            {action("Open dashboard", () => run("open-performance"))}
            {expanded &&
              action("Profile current tab", () => run("profile-current-tab"))}
          </>
        );
      case "link-opening-rules":
        return action("Edit rules", () => open());
      case "middle-click-search":
        return action("Search settings", () => open());
      case "unicode-domain-warning":
        return action("Warning settings", () => open());
      case "rdp-tools":
        return (
          <>
            {action("RDP download helper settings", () => open())}
            {expanded &&
              data?.rdpEnabled !== undefined &&
              action(
                data.rdpEnabled
                  ? "Turn off automatic download"
                  : "Turn on automatic download",
                () => actions?.setRdp(!data.rdpEnabled),
              )}
          </>
        );
      case "playlist-duration":
        return null;
    }
  })();

  return (
    <section
      className="popup-mini"
      aria-label={tool.label}
      data-popup-item={id}
    >
      <h2>
        <button
          className="popup-mini-toggle"
          type="button"
          aria-expanded={expanded}
          aria-controls={body}
          onClick={() => {
            setExpanded(!expanded);
          }}
        >
          {tool.label}
          <span aria-hidden="true">{expanded ? "▴" : "▾"}</span>
        </button>
      </h2>
      {data?.summary && (
        <p className="popup-mini-summary">
          <bdi>{data.summary}</bdi>
        </p>
      )}
      {!data && (
        <p className="muted" role="status">
          Loading…
        </p>
      )}
      <div id={body}>
        {expanded && !!data?.details?.length && (
          <ul className="popup-mini-details">
            {data.details.map((detail, index) => (
              <li key={index}>
                <bdi>{detail}</bdi>
              </li>
            ))}
          </ul>
        )}
        {id === "screenshot-tools" && expanded && (
          <ScreenshotExample style={style} />
        )}
        {id === "media-controls" && (
          <ul className="popup-mini-details">
            {data?.media?.slice(0, expanded ? undefined : 1).map((tab) => (
              <li className="popup-mini-audio" key={tab.id}>
                {action(tab.title, () => actions?.media("focus-tab", tab.id))}
                <button
                  type="button"
                  aria-label={`${tab.muted ? "Unmute" : "Mute"} ${tab.title}`}
                  onClick={() => void actions?.media("mute-tab", tab.id)}
                >
                  {tab.muted ? "Unmute" : "Mute"}
                </button>
              </li>
            ))}
          </ul>
        )}
        {id === "tab-discarder" && data && (
          <DiscardPreview
            actions={actions}
            host={data.host}
            expanded={expanded}
            sample={sample}
          />
        )}
        {id === "playlist-duration" && data?.playlist && (
          <PlaylistDurationCard
            target={data.playlist}
            tabId={tabId ?? -1}
            openPlaylist={actions?.open ?? (() => Promise.resolve())}
            showTitle={false}
            example={sample}
            expanded={expanded}
          />
        )}
      </div>
      {controls && <div className="popup-mini-actions">{controls}</div>}
    </section>
  );
}

function DiscardPreview({
  actions,
  host,
  expanded,
  sample,
}: {
  actions: Actions | undefined;
  host: string | undefined;
  expanded: boolean;
  sample: boolean;
}) {
  const [preview, setPreview] = useState<PopupDiscardPreview | undefined>(
    sample && expanded ? sampleDiscard : undefined,
  );
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [page, setPage] = useState(0);
  const step = 12;
  async function load(scope: PopupDiscardSource["scope"]) {
    if (!actions) return;
    setBusy(true);
    setPreview(undefined);
    setResult("");
    setError("");
    setPage(0);
    try {
      setPreview(await actions.loadDiscard(scope));
    } catch {
      setError("Couldn’t preview these tabs. Try again.");
    } finally {
      setBusy(false);
    }
  }
  async function confirm() {
    if (!preview?.tabs.length || !actions) return;
    setBusy(true);
    setError("");
    try {
      setResult(await actions.confirmDiscard(preview));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Couldn’t unload tabs.",
      );
    } finally {
      setBusy(false);
      setPreview(undefined);
    }
  }
  return (
    <>
      <div className="popup-mini-actions">
        <button
          type="button"
          disabled={busy}
          onClick={() => void load("window")}
        >
          Preview this window
        </button>
        {host && expanded && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void load("domain")}
          >
            Preview {host}
          </button>
        )}
      </div>
      {preview && (
        <div className="popup-mini-confirm">
          <p>
            {preview.tabs.length
              ? `${preview.tabs.length} eligible tabs in ${preview.source.scope === "window" ? "this window" : "this domain"}`
              : "No eligible tabs"}
          </p>
          {preview.tabs.length > 0 && (
            <>
              <ul className="popup-mini-details">
                {preview.tabs
                  .slice(page * step, (page + 1) * step)
                  .map((tab) => (
                    <li key={tab.id}>{tab.title}</li>
                  ))}
              </ul>
              {preview.tabs.length > step && (
                <div className="popup-mini-actions">
                  <button
                    type="button"
                    disabled={page === 0 || busy}
                    onClick={() => {
                      setPage(page - 1);
                    }}
                  >
                    Previous tabs
                  </button>
                  <button
                    type="button"
                    disabled={(page + 1) * step >= preview.tabs.length || busy}
                    onClick={() => {
                      setPage(page + 1);
                    }}
                  >
                    Next tabs
                  </button>
                </div>
              )}
            </>
          )}
          <div className="popup-mini-actions">
            {preview.tabs.length > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void confirm()}
              >
                Unload {preview.tabs.length}{" "}
                {preview.tabs.length === 1 ? "tab" : "tabs"}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setPreview(undefined);
              }}
            >
              Cancel preview
            </button>
          </div>
        </div>
      )}
      {result && <p role="status">{result}</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </>
  );
}
