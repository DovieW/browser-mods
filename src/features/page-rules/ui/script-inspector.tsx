import { useEffect, useRef, useState } from "react";
import { matchesScope } from "../../../core/rules/scope";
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
  const scripts = scan?.urls ?? [];
  const explanations = useScriptExplanations(source, scan, cacheRevision);
  const results = scripts.filter((url) => url.toLowerCase().includes(filter));
  const needsAccess = inspection?.state === "access-needed";
  let summary = "";
  if (!inspection) summary = "Scanning the original tab…";
  else if (needsAccess) summary = "Allow site access to scan the original tab.";
  else if (inspection.state === "ready") {
    if (!scripts.length)
      summary =
        "No external script URLs found. Reload the original tab and scan again.";
    else if (filter)
      summary = `${results.length} of ${scripts.length} scripts match`;
    else
      summary = `${scripts.length} ${scripts.length === 1 ? "script" : "scripts"} found`;
  }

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
      <h2 id="page-scripts" ref={heading} tabIndex={-1}>
        Page scripts
      </h2>
      <p className="muted">
        Block an exact script URL on <strong>{page.hostname}</strong> and its
        subdomains. The list shows external scripts and script preloads from the
        page.
      </p>
      {inspection && (
        <div className="settings-actions">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void act(async () => {
                setInspection(await readScripts(source, needsAccess));
              })
            }
          >
            {needsAccess ? "Allow access and scan" : "Scan again"}
          </button>
          {inspection.state === "ready" && (
            <button
              type="button"
              disabled={busy}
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
      {scan && explanations.controls}
      {scan && (
        <details className="settings-disclosure">
          <summary>Inline scripts ({scan.inlineCount})</summary>
          <p className="muted">
            Positions are counted among script tags in the live document.
            Fingerprints identify identical script text.
          </p>
          {scan.inlineCount > scan.inline.length && (
            <p className="muted">
              Showing the first {scan.inline.length} inline scripts.
            </p>
          )}
          {scan.inline.length > 0 && (
            <ul
              className="custom-list script-results"
              aria-label="Inline scripts"
            >
              {scan.inline.map(
                ({ index, type, length, fingerprint, location }) => (
                  <li className="custom-row" key={index}>
                    <div>
                      <strong>Script {index}</strong>
                      <small>
                        {type} · {length.toLocaleString()} characters
                      </small>
                      <small>
                        {fingerprint
                          ? `SHA-256 ${fingerprint}`
                          : "Fingerprint unavailable"}
                      </small>
                    </div>
                    <ScriptDetails
                      row={{
                        id: `inline-${index}`,
                        type: "inline",
                        index,
                        fingerprint,
                      }}
                      result={explanations.results[`inline-${index}`]}
                      description={location}
                      start={explanations.start}
                      disabled={explanations.running}
                    />
                  </li>
                ),
              )}
            </ul>
          )}
        </details>
      )}
      {scripts.length > 0 && (
        <search>
          <label className="field">
            Filter scripts
            <Input
              type="search"
              value={query}
              placeholder="Filter by name or URL"
              onChange={(event) => {
                setQuery(event.currentTarget.value);
              }}
            />
          </label>
        </search>
      )}
      <p className="muted" role="status">
        {summary}
      </p>
      {scan?.externalTruncated && (
        <p className="muted">
          Showing the first {scripts.length} external script URLs.
        </p>
      )}
      <div role="status">{notice}</div>
      {(error || inspection?.state === "failed") && (
        <p className="error" role="alert">
          {error || (inspection?.state === "failed" ? inspection.message : "")}
        </p>
      )}
      {results.length > 0 && (
        <ul
          className="custom-list script-results"
          aria-label="External scripts"
        >
          {results.map((url) => {
            const name =
              new URL(url).pathname.split("/").filter(Boolean).at(-1) ??
              "External script";
            const isBlocked = blocked.has(url);
            const unavailable = busy || !activeRules || isBlocked;
            return (
              <li className="custom-row" key={url}>
                <div>
                  <strong>{name}</strong>
                  <small>{url}</small>
                  <ScriptDetails
                    row={{ id: url, type: "external", url, fingerprint: "" }}
                    result={explanations.results[url]}
                    description={`${new URL(url).origin === page.origin ? "Same origin" : "Cross origin"} · ${scan?.discovery[url]?.join(", ") ?? ""}`}
                    start={explanations.start}
                    disabled={explanations.running}
                  />
                </div>
                <button
                  type="button"
                  aria-label={`${isBlocked ? "Blocked" : "Block"} ${url}`}
                  aria-disabled={unavailable}
                  onClick={() => {
                    if (unavailable) return;
                    void act(async () => {
                      await pageRulesOptions.blockScript(source, url, name);
                      setNotice(`Blocked ${name}. Reload the tab to apply.`);
                    });
                  }}
                >
                  {isBlocked ? "Blocked" : "Block"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
