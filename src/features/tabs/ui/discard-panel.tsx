import { useEffect, useMemo, useState } from "react";
import { Checkbox } from "../../../ui/checkbox";
import { Input } from "../../../ui/input";
import { Select } from "../../../ui/select";
import {
  maxDiscardBatch,
  type DiscardOptions,
  type DiscardSummary,
} from "../../../contracts/tab-discard";
import {
  discardSelectedTabs,
  loadDiscardTabs,
  showDiscardTab,
} from "../adapters/discard-options";
import {
  discardHostname,
  discardProtection,
  matchesDiscardHostname,
} from "../domain/discard";

const pageSize = 40;
const initialFilters = {
  host: "",
  subdomains: false,
  url: "",
  urlMode: "contains",
  title: "",
  window: "all",
  group: "all",
  state: "all",
};

const protectionLabels = {
  includeActive: "Include current and active tabs",
  includePinned: "Include pinned tabs",
  includeAudible: "Include tabs playing audio",
} as const;

export function TabDiscardPanel({
  sourceId,
}: {
  sourceId: number | undefined;
}) {
  const [snapshot, setSnapshot] =
    useState<Awaited<ReturnType<typeof loadDiscardTabs>>>();
  const [filters, setFilters] = useState(initialFilters);
  const [options, setOptions] = useState<DiscardOptions>({
    includeActive: false,
    includePinned: false,
    includeAudible: false,
  });
  const [checked, setChecked] = useState<ReadonlySet<number>>(() => new Set());
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<DiscardSummary>();
  useEffect(() => {
    let mounted = true;
    void loadDiscardTabs(sourceId)
      .then((value) => {
        if (mounted) setSnapshot(value);
      })
      .catch(() => {
        if (mounted) setError("Could not load your tabs.");
      });
    return () => {
      mounted = false;
    };
  }, [sourceId]);
  const scope = useMemo(
    () => ({
      ...options,
      ...(snapshot?.sourceTabId === undefined
        ? {}
        : { sourceTabId: snapshot.sourceTabId }),
    }),
    [options, snapshot?.sourceTabId],
  );
  const rows = useMemo(() => {
    const domain = filters.host
      .trim()
      .toLowerCase()
      .replace(/^\.+|\.+$/g, "");
    const url = filters.url.trim();
    const title = filters.title.trim().toLowerCase();
    return (snapshot?.tabs ?? []).flatMap((tab) => {
      if (
        (filters.window === "current" && tab.windowId !== snapshot?.windowId) ||
        (!["all", "current"].includes(filters.window) &&
          String(tab.windowId) !== filters.window) ||
        (filters.group !== "all" && String(tab.groupId) !== filters.group) ||
        (filters.state === "loaded" && tab.discarded) ||
        (filters.state === "discarded" && !tab.discarded) ||
        (filters.state === "pinned" && !tab.pinned) ||
        (filters.state === "audible" && !tab.audible) ||
        (filters.state === "highlighted" && !tab.highlighted) ||
        (title && !tab.title?.toLowerCase().includes(title))
      )
        return [];
      const hostname = discardHostname(tab.url);
      if (
        domain &&
        !matchesDiscardHostname(hostname, domain, filters.subdomains)
      )
        return [];
      if (
        url &&
        !(filters.urlMode === "exact"
          ? tab.url === url
          : filters.urlMode === "prefix"
            ? tab.url.startsWith(url)
            : tab.url.toLowerCase().includes(url.toLowerCase()))
      )
        return [];
      return [{ tab, reason: discardProtection(tab, scope) }];
    });
  }, [snapshot, filters, scope]);

  const eligible = rows.filter(({ reason }) => !reason);
  const selected = eligible.filter(({ tab }) => checked.has(tab.id));
  const discarded = rows.filter(({ tab }) => tab.discarded).length;
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const activePage = Math.min(page, pages - 1);
  const pageRows = rows.slice(
    activePage * pageSize,
    (activePage + 1) * pageSize,
  );
  const failure = (value: unknown) => {
    setError(
      value instanceof Error
        ? value.message
        : "Tab Discarder could not finish.",
    );
  };
  function updateFilter<K extends keyof typeof filters>(
    key: K,
    value: (typeof filters)[K],
  ) {
    setFilters((previous) => ({ ...previous, [key]: value }));
    setChecked(new Set());
    setPage(0);
  }
  async function refresh(discard = false) {
    if (busy) return;
    setBusy(true);
    setResult(undefined);
    setError("");
    try {
      if (discard)
        setResult(
          await discardSelectedTabs({
            ...scope,
            tabs: selected.map(({ tab: { id, windowId, url } }) => ({
              id,
              windowId,
              url,
            })),
          }),
        );
      setSnapshot(await loadDiscardTabs(sourceId));
      setChecked(new Set());
      setPage(0);
    } catch (value) {
      failure(value);
    } finally {
      setBusy(false);
    }
  }
  const field = (
    label: string,
    key: "host" | "title" | "url",
    placeholder?: string,
  ) => (
    <label className="field">
      {label}
      <Input
        type="search"
        value={filters[key]}
        placeholder={placeholder}
        onChange={(event) => {
          updateFilter(key, event.target.value);
        }}
      />
    </label>
  );
  const select = (
    label: string,
    key: "window" | "group" | "state" | "urlMode",
    choices: readonly (readonly [string, string])[],
  ) => (
    <label className="field">
      {label}
      <Select
        aria-label={label}
        value={filters[key]}
        options={choices}
        onValueChange={(value) => {
          updateFilter(key, value);
        }}
      />
    </label>
  );
  return (
    <section aria-label="Tab Discarder">
      <p className="muted">
        Unload web pages from memory while keeping their tabs open. Unsaved work
        can be lost when a discarded tab reloads.
      </p>
      <fieldset className="discard-filters" disabled={busy}>
        <legend>Filter tabs</legend>
        {select("Window", "window", [
          ["all", "All windows"],
          ["current", "This window"],
          ...[...(snapshot?.windows ?? [])]
            .filter(([id]) => id !== snapshot?.windowId)
            .map(([id, name]) => [String(id), name] as const),
        ])}
        {select("Tab group", "group", [
          ["all", "All groups"],
          ["-1", "Ungrouped"],
          ...(snapshot?.groups ?? []).map(
            ({ id, title }) =>
              [String(id), title || `Unnamed group ${id}`] as const,
          ),
        ])}
        {select("Tab state", "state", [
          ["all", "Any state"],
          ["loaded", "Loaded"],
          ["discarded", "Discarded"],
          ["pinned", "Pinned"],
          ["audible", "Playing audio"],
          ["highlighted", "Highlighted in Chrome"],
        ])}
        <div>
          {field("Domain", "host", "example.com")}
          <label className="check">
            <Checkbox
              checked={filters.subdomains}
              disabled={busy}
              onCheckedChange={(checked) => {
                updateFilter("subdomains", checked === true);
              }}
            />
            Include subdomains
          </label>
        </div>
        {field("Title contains", "title")}
        <div className="discard-url-filter">
          {field("URL", "url")}
          {select("URL match", "urlMode", [
            ["contains", "Contains"],
            ["prefix", "Starts with"],
            ["exact", "Exact URL"],
          ])}
        </div>
      </fieldset>
      <fieldset className="discard-protections" disabled={busy}>
        <legend>Allow discarding</legend>
        {Object.entries(protectionLabels).map(([key, label]) => (
          <label className="check" key={key}>
            <Checkbox
              checked={options[key as keyof typeof protectionLabels]}
              disabled={busy}
              onCheckedChange={(checked) => {
                setOptions((previous) => ({
                  ...previous,
                  [key]: checked === true,
                }));
                setChecked(new Set());
              }}
            />
            {label}
          </label>
        ))}
        {options.includeActive && (
          <p className="muted">
            Chrome keeps one active tab per window. If needed, Browser Mods
            switches to another loaded tab or opens a blank tab.
          </p>
        )}
      </fieldset>
      <div className="settings-actions">
        <button
          disabled={busy || !eligible.length}
          onClick={() => {
            setChecked(
              new Set(
                eligible.slice(0, maxDiscardBatch).map(({ tab }) => tab.id),
              ),
            );
          }}
        >
          Select all eligible
        </button>
        <button
          disabled={busy || !checked.size}
          onClick={() => {
            setChecked(new Set());
          }}
        >
          Clear selection
        </button>
        <button
          disabled={busy || !selected.length}
          onClick={() => void refresh(true)}
        >
          {busy ? "Working…" : `Discard selected (${selected.length})`}
        </button>
        <button disabled={busy} onClick={() => void refresh()}>
          Refresh tab list
        </button>
      </div>
      <p role="status">
        {rows.length} matching · {rows.length - discarded} loaded · {discarded}{" "}
        discarded · {eligible.length} eligible
      </p>
      {eligible.length > maxDiscardBatch && (
        <p className="muted">Select up to {maxDiscardBatch} tabs per batch.</p>
      )}
      {result && (
        <div role="status">
          <p>
            Discarded {result.discarded}{" "}
            {result.discarded === 1 ? "tab" : "tabs"}.
          </p>
          {Object.keys(result.skipped).length > 0 && (
            <ul>
              {Object.entries(result.skipped).map(([reason, count]) => (
                <li key={reason}>
                  {reason} ({count})
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <ul className="discard-list" aria-label="Matching tabs">
        {pageRows.map(({ tab, reason }) => (
          <li className="custom-row discard-tab" key={tab.id}>
            <Checkbox
              aria-label={`Select ${tab.title || tab.url}`}
              checked={checked.has(tab.id) && !reason}
              disabled={
                busy ||
                !!reason ||
                (!checked.has(tab.id) && checked.size >= maxDiscardBatch)
              }
              onCheckedChange={(value) => {
                setChecked((previous) => {
                  const next = new Set(previous);
                  if (value) next.add(tab.id);
                  else next.delete(tab.id);
                  return next;
                });
              }}
            />
            <button
              className="discard-tab-title"
              title={tab.url}
              disabled={busy}
              onClick={() => void showDiscardTab(tab).catch(failure)}
            >
              {tab.title || tab.url}
              <small>{tab.url}</small>
            </button>
            <small className="discard-tab-state">
              {tab.id === snapshot?.sourceTabId
                ? "Starting tab"
                : tab.windowId === snapshot?.windowId
                  ? "This window"
                  : snapshot?.windows.get(tab.windowId)?.split(" — ")[0]}
              {" · "}
              {reason || (tab.active ? "Active" : "Loaded")}
            </small>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <div className="settings-actions">
          <button
            disabled={busy || activePage === 0}
            onClick={() => {
              setPage(activePage - 1);
            }}
          >
            Previous page
          </button>
          <span>
            Page {activePage + 1} of {pages}
          </span>
          <button
            disabled={busy || activePage + 1 === pages}
            onClick={() => {
              setPage(activePage + 1);
            }}
          >
            Next page
          </button>
        </div>
      )}
    </section>
  );
}
