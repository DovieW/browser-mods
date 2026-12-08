import { useEffect, useMemo, useRef, useState } from "react";
import { matchesScope } from "../../../core/rules/scope";
import { ChevronRight, CodeXml, FileCode2, Search } from "lucide-react";
import { explanationSections, scriptInventory } from "./script-inventory";
import { Input } from "../../../ui/input";
import {
  inspectScripts,
  reloadScriptPage,
  type ScriptPage,
  type ScriptScan,
} from "../adapters/inspect";
import { pageRulesOptions } from "../adapters/options";
import type { PageRule } from "../domain/rules";

import { ScriptDetails, useScriptExplanations } from "./script-explanations";

type Inspection =
  | { state: "access-needed" }
  | { state: "ready"; scan: ScriptScan }
  | { state: "failed"; message: string };

async function readScripts(
  source: ScriptPage,
  grant = false,
): Promise<Inspection> {
  try {
    const scan = await inspectScripts(source, grant);
    return scan ? { state: "ready", scan } : { state: "access-needed" };
  } catch (error) {
    return {
      state: "failed",
      message:
        error instanceof Error ? error.message : "Could not scan the tab.",
    };
  }
}

export function ScriptInspector({
  source,
  activeRules,
  cacheRevision,
}: {
  source: ScriptPage;
  activeRules: PageRule[] | undefined;
  cacheRevision: number;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [inspection, setInspection] = useState<Inspection>();
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const page = new URL(source.url);
  const blocked = new Set(
    activeRules
      ?.filter(
        (rule) => rule.action === "block-script" && matchesScope(rule, page),
      )
      .map((rule) => rule.detail),
  );
  const filter = query.trim().toLowerCase();
  const scan = inspection?.state === "ready" ? inspection.scan : undefined;
  const [kind, setKind] = useState<"All" | "Inline" | "External">("All");
  const [selected, setSelected] = useState("");
  const [pageIndex, setPageIndex] = useState(0);
  const inventory = useMemo(
    () => (scan ? scriptInventory(scan, page.origin) : []),
    [scan, page.origin],
  );
  const explanations = useScriptExplanations(source, scan, cacheRevision);
  const matches = inventory.filter(({ row, name, origin, description }) => {
    if (kind !== "All" && row.type !== kind.toLowerCase()) return false;
    if (!filter) return true;
    const result = explanations.results[row.id];
    return [
      name,
      origin,
      description,
      row.id,
      row.fingerprint,
      result?.text,
      result?.fingerprint,
      result?.error && `Failed ${result.error}`,
      blocked.has(row.id) ? "Blocked" : "",
      ...(result?.facts ?? []),
    ].some((value) => value?.toLowerCase().includes(filter));
  });
  const pageSize = 12;
  const lastPage = Math.max(0, Math.ceil(matches.length / pageSize) - 1);
  const offset = Math.min(pageIndex, lastPage) * pageSize;
  const needsAccess = inspection?.state === "access-needed";

  useEffect(() => {
    let live = true;
    heading.current?.focus();
    void readScripts(source).then((result) => {
      if (live) setInspection(result);
    });
    return () => {
      live = false;
    };
  }, [source]);

  async function act(task: () => Promise<void>) {
    if (busy) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await task();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not complete this action.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="script-inspector" aria-labelledby="page-scripts">
      <header className="script-heading">
        <div>
          <h2 id="page-scripts" ref={heading} tabIndex={-1}>
            Page scripts
          </h2>
          <span className="muted">{page.host}</span>
        </div>
        {inspection && (
          <div className="settings-actions">
            <button
              type="button"
              disabled={busy || explanations.running}
              onClick={() =>
                void act(async () => {
                  setInspection(await readScripts(source, needsAccess));
                })
              }
            >
              {needsAccess ? "Allow access and scan" : "Scan again"}
            </button>
            {scan && (
              <button
                type="button"
                disabled={busy || explanations.running}
                onClick={() =>
                  void act(async () => {
                    await reloadScriptPage(source);
                    setNotice("Reload requested in the original tab.");
                  })
                }
              >
                Reload tab
              </button>
            )}
          </div>
        )}
      </header>
      {!inspection && <p role="status">Scanning the original tab…</p>}
      {needsAccess && <p>Allow site access to see the scripts on this page.</p>}
      {scan && (
        <>
          <div className="script-tools">
            <div className="script-kinds" role="group" aria-label="Script type">
              {(["All", "Inline", "External"] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={kind === type}
                  onClick={() => {
                    setKind(type);
                    setPageIndex(0);
                  }}
                >
                  {type}{" "}
                  <span>
                    {type === "All"
                      ? inventory.length
                      : type === "Inline"
                        ? scan.inline.length
                        : scan.urls.length}
                  </span>
                </button>
              ))}
            </div>
            <label className="script-search">
              <Search size={15} aria-hidden="true" />
              <Input
                type="search"
                aria-label="Filter scripts"
                placeholder="Find a script or explanation…"
                value={query}
                onChange={(event) => {
                  setQuery(event.currentTarget.value);
                  setPageIndex(0);
                }}
              />
            </label>
          </div>
          <div className="script-batch">
            <button
              type="button"
              disabled={
                !explanations.ready || !inventory.length || explanations.running
              }
              onClick={() => {
                explanations.start(
                  inventory.map((item) => item.row),
                  true,
                );
              }}
            >
              Explain all
            </button>
            {explanations.running && (
              <button type="button" onClick={explanations.cancel}>
                Cancel analysis
              </button>
            )}
            {explanations.destination && (
              <small className="muted">
                AI sends script code to{" "}
                <a href="#AI%20provider" title="AI provider settings">
                  {explanations.destination}
                </a>
              </small>
            )}
            <span role="status">{explanations.completed}</span>
          </div>
          {explanations.review}
          {matches.length > 0 ? (
            <ul className="script-list" aria-label="Scripts">
              {matches
                .slice(offset, offset + pageSize)
                .map(({ row, name, description, origin }) => {
                  const result = explanations.results[row.id];
                  const open = row.id === selected;
                  const isBlocked =
                    row.type === "external" && blocked.has(row.url);
                  const status = result?.busy
                    ? "Analyzing…"
                    : result?.error
                      ? "Failed"
                      : result?.text
                        ? "Explained"
                        : result?.facts
                          ? "Analyzed"
                          : "";
                  const sections = result?.text
                    ? explanationSections(result.text)
                    : [];
                  const preview =
                    sections.find((section) => section.label === "Purpose")
                      ?.text || sections[0]?.text;
                  const fingerprint = result?.fingerprint || row.fingerprint;
                  return (
                    <li
                      key={row.id}
                      className={open ? "script-item is-open" : "script-item"}
                    >
                      <button
                        className="script-toggle"
                        type="button"
                        aria-expanded={open}
                        onClick={() => {
                          setSelected(open ? "" : row.id);
                        }}
                      >
                        {row.type === "inline" ? (
                          <CodeXml size={17} aria-hidden="true" />
                        ) : (
                          <FileCode2 size={17} aria-hidden="true" />
                        )}
                        <span className="script-identity">
                          <strong>{name}</strong>
                          <small>{open ? origin : preview || origin}</small>
                        </span>
                        <span
                          className={
                            result?.error
                              ? "error script-state"
                              : "script-state"
                          }
                        >
                          {[isBlocked && "Blocked", status]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                        <ChevronRight
                          size={15}
                          className="script-chevron"
                          aria-hidden="true"
                        />
                      </button>
                      {open && (
                        <div className="script-body">
                          <p className="script-origin">{description}</p>
                          <ScriptDetails
                            row={row}
                            result={result}
                            start={explanations.start}
                            disabled={
                              !explanations.ready || explanations.running
                            }
                          />
                          <details className="script-source">
                            <summary>Source details</summary>
                            {row.type === "external" && <p>{row.url}</p>}
                            {row.type === "external" &&
                              result?.length !== undefined && (
                                <p>
                                  Fetched copy ·{" "}
                                  {result.length.toLocaleString()} characters
                                </p>
                              )}
                            <p>
                              {fingerprint
                                ? `SHA-256 ${fingerprint}`
                                : "Fingerprint unavailable"}
                            </p>
                          </details>
                          {row.type === "external" && (
                            <div className="script-block">
                              <button
                                type="button"
                                aria-label={`${isBlocked ? "Blocked" : "Block"} ${row.url}`}
                                disabled={busy || !activeRules || isBlocked}
                                onClick={() =>
                                  void act(async () => {
                                    await pageRulesOptions.blockScript(
                                      source,
                                      row.url,
                                      name,
                                    );
                                    setNotice(
                                      `Blocked ${name}. Reload the tab to apply.`,
                                    );
                                  })
                                }
                              >
                                {isBlocked ? "Blocked" : "Block script"}
                              </button>
                              <small className="muted">
                                On {page.hostname} and its subdomains
                              </small>
                            </div>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
            </ul>
          ) : (
            <p role="status">
              {inventory.length
                ? "No scripts match these filters."
                : "No scripts found on this page."}
            </p>
          )}
          {lastPage > 0 && (
            <nav className="script-pages" aria-label="Script list pages">
              <button
                type="button"
                disabled={!offset}
                onClick={() => {
                  setPageIndex(offset / pageSize - 1);
                }}
              >
                Previous
              </button>
              <span>
                {offset + 1}–{Math.min(offset + pageSize, matches.length)} of{" "}
                {matches.length}
              </span>
              <button
                type="button"
                disabled={offset / pageSize >= lastPage}
                onClick={() => {
                  setPageIndex(offset / pageSize + 1);
                }}
              >
                Next
              </button>
            </nav>
          )}
          {scan.inlineCount > scan.inline.length && (
            <p className="muted">
              Showing the first {scan.inline.length} of {scan.inlineCount}{" "}
              inline scripts.
            </p>
          )}
          {scan.externalTruncated && (
            <p className="muted">
              Showing the first {scan.urls.length} external script URLs.
            </p>
          )}
        </>
      )}
      <div role="status">{notice}</div>
      {(error || inspection?.state === "failed") && (
        <p className="error" role="alert">
          {error || (inspection?.state === "failed" ? inspection.message : "")}
        </p>
      )}
    </section>
  );
}
