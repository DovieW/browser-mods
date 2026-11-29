import {
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table";
import { defaultRangeExtractor, useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useMemo, useRef, useState } from "react";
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

type DiscardRow = {
  tab: Awaited<ReturnType<typeof loadDiscardTabs>>["tabs"][number];
  reason: ReturnType<typeof discardProtection>;
};
const columns: ColumnDef<DiscardRow>[] = [
  { id: "title", accessorFn: ({ tab }) => tab.title || tab.url },
  { id: "window", accessorFn: ({ tab }) => tab.windowId },
  {
    id: "state",
    accessorFn: ({ tab, reason }) =>
      reason || (tab.active ? "Active" : "Loaded"),
  },
];
const getRows = getCoreRowModel<DiscardRow>();
const getSortedRows = getSortedRowModel<DiscardRow>();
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
  const [checked, setChecked] = useState<RowSelectionState>({});
  const [sorting, setSorting] = useState<SortingState>([]);
  const [focused, setFocused] = useState<string>();
  const viewport = useRef<HTMLDivElement>(null);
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
    return (snapshot?.tabs ?? []).flatMap<DiscardRow>((tab) => {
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

  const table = useReactTable<DiscardRow>({
    data: rows,
    columns,
    getRowId: ({ tab }) => String(tab.id),
    getCoreRowModel: getRows,
    getSortedRowModel: getSortedRows,
    enableRowSelection: ({ original }) => !original.reason,
    onSortingChange: setSorting,
    onRowSelectionChange: setChecked,
    state: { sorting, rowSelection: checked },
  });
  const sortedRows = table.getRowModel().rows;
  const eligible = sortedRows.filter((row) => row.getCanSelect());
  const selected = table
    .getSelectedRowModel()
    .rows.filter((row) => row.getCanSelect())
    .map((row) => row.original);
  const discarded = rows.filter(({ tab }) => tab.discarded).length;
  const focusedIndex =
    focused === undefined
      ? -1
      : sortedRows.findIndex((row) => row.id === focused);
  const virtualizer = useVirtualizer({
    count: sortedRows.length,
    getScrollElement: () => viewport.current,
    estimateSize: () => 54,
    getItemKey: (index) => sortedRows[index]?.id ?? index,
    overscan: 4,
    useFlushSync: false,
    rangeExtractor: (range) => {
      const indexes = defaultRangeExtractor(range);
      if (focusedIndex >= 0 && !indexes.includes(focusedIndex))
        indexes.push(focusedIndex);
      return indexes.sort((a, b) => a - b);
    },
  });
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
    setChecked({});
    virtualizer.scrollToOffset(0);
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
      setChecked({});
      virtualizer.scrollToOffset(0);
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
                setChecked({});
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
      <label className="field discard-sort">
        Sort by
        <Select
          aria-label="Sort by"
          value={sorting[0]?.id ?? "browser"}
          options={[
            ["browser", "Chrome order"],
            ["title", "Tab title"],
            ["window", "Window"],
            ["state", "Tab state"],
          ]}
          onValueChange={(id) => {
            table.setSorting(id === "browser" ? [] : [{ id, desc: false }]);
            virtualizer.scrollToOffset(0);
          }}
        />
      </label>
      <div className="settings-actions">
        <button
          disabled={busy || !eligible.length}
          onClick={() => {
            setChecked(
              Object.fromEntries(
                eligible.slice(0, maxDiscardBatch).map(({ id }) => [id, true]),
              ),
            );
          }}
        >
          Select all eligible
        </button>
        <button
          disabled={busy || !selected.length}
          onClick={() => {
            setChecked({});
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
      <div className="discard-viewport" ref={viewport}>
        <ul
          className="discard-list"
          aria-label="Matching tabs"
          style={{ height: virtualizer.getTotalSize() }}
        >
          {virtualizer.getVirtualItems().map((item) => {
            const row = sortedRows[item.index];
            if (!row) return null;
            const { tab, reason } = row.original;
            return (
              <li
                className="custom-row discard-tab"
                key={row.id}
                aria-posinset={item.index + 1}
                aria-setsize={sortedRows.length}
                style={{ transform: `translateY(${item.start}px)` }}
                onFocus={() => {
                  setFocused(row.id);
                }}
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget))
                    setFocused((id) => (id === row.id ? undefined : id));
                }}
              >
                <Checkbox
                  aria-label={`Select ${tab.title || tab.url}`}
                  checked={row.getIsSelected() && !reason}
                  disabled={
                    busy ||
                    !!reason ||
                    (!row.getIsSelected() && selected.length >= maxDiscardBatch)
                  }
                  onCheckedChange={(value) => {
                    row.toggleSelected(value === true);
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
            );
          })}
        </ul>
      </div>
    </section>
  );
}
