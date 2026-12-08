import { useEffect, useRef, useState } from "react";
import type { ScriptPage, ScriptScan } from "../adapters/inspect";
import {
  digest,
  explanationProfile,
  readExplanation,
  readProviderKey,
  recordExplanation,
} from "../adapters/explanation-vault";
import {
  readScriptSource,
  hasScriptAccess,
  requestScriptAccess,
  watchScriptPage,
  scriptOrigin,
  type ScriptRow,
} from "../adapters/script-source";

type Result = {
  facts?: string[];
  fingerprint?: string;
  length?: number;
  text?: string;
  cached?: boolean;
  error?: string;
  busy?: boolean;
};
type Profile = Awaited<ReturnType<typeof explanationProfile>>;
type Request = { rows: ScriptRow[]; ai: boolean; origins: string[] };

export function useScriptExplanations(
  source: ScriptPage,
  scan: ScriptScan | undefined,
  revision: number,
) {
  const [profile, setProfile] = useState<Profile>();
  const [results, setResults] = useState<Record<string, Result>>({});
  const [request, setRequest] = useState<Request>();
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState("");
  const active = useRef<AbortController | undefined>(undefined);
  const dialog = useRef<HTMLDialogElement>(null);
  const destination = profile ? new URL(profile.settings.base).host : "";
  const inlineRows: ScriptRow[] = (scan?.inline ?? []).map(
    ({ index, fingerprint }) => ({
      id: `inline-${index}`,
      type: "inline",
      index,
      fingerprint,
    }),
  );
  const externalRows: ScriptRow[] = (scan?.urls ?? []).map((url) => ({
    id: url,
    type: "external",
    url,
    fingerprint: "",
  }));
  const rows = [...inlineRows, ...externalRows];

  useEffect(() => {
    let live = true;
    void explanationProfile()
      .then((value) => {
        if (live) setProfile(value);
      })
      .catch(() => {
        if (live)
          setCompleted("Could not load the script explanation settings.");
      });
    return () => {
      live = false;
    };
  }, [revision]);

  useEffect(() => {
    setResults({});
    setCompleted("");
    setRequest(undefined);
    const invalidate = () => {
      active.current?.abort();
    };
    const stop = watchScriptPage(source, invalidate);
    return () => {
      invalidate();
      stop();
    };
  }, [source.id, scan?.documentId, revision]);

  async function run(selected: ScriptRow[], ai: boolean) {
    if (!scan || !profile || active.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setRunning(true);
    setCompleted("");
    let done = 0;
    let next = 0;
    const fresh = new Map<string, Promise<{ text: string; cached: boolean }>>();
    const update = (row: ScriptRow, value: Result) => {
      if (!signal.aborted)
        setResults((previous) => ({
          ...previous,
          [row.id]: { ...previous[row.id], ...value },
        }));
    };
    const { id, settings } = profile;
    try {
      const { scriptEvidence } = await import("../domain/script-evidence");
      const client = ai
        ? await import("../adapters/explanation-provider")
        : undefined;
      const one = async (row: ScriptRow) => {
        update(row, { busy: true, error: "" });
        try {
          const { text, fingerprint } = await readScriptSource(
            source,
            scan.documentId,
            row,
            signal,
          );
          const facts = scriptEvidence(text);
          update(row, { facts, fingerprint, length: text.length });
          const key = await digest(
            JSON.stringify([id, settings, row.type, fingerprint, 1]),
          );
          const saved = source.incognito
            ? undefined
            : await readExplanation(key);
          if (saved) {
            update(row, { text: saved.text, cached: true });
            return;
          }
          if (!client) return;
          const provider = client;
          const make = async () => {
            const recent = source.incognito
              ? undefined
              : await readExplanation(key);
            if (recent) return { text: recent.text, cached: true };
            signal.throwIfAborted();
            const credential = await readProviderKey(id, settings);
            if (
              (settings.provider === "openai" || credential.synced) &&
              !credential.key
            )
              throw Error(
                credential.synced
                  ? "Unlock the synced key in Script explanation settings."
                  : "Save an OpenAI API key in Script explanation settings.",
              );
            if (!(await hasScriptAccess(scriptOrigin(settings.base))))
              throw Error("Allow access to the configured provider.");
            const explanation = await provider.explainScript(
              settings,
              credential.key,
              text,
              row.type,
              signal,
            );
            signal.throwIfAborted();
            const result =
              new TextEncoder().encode(text).length > provider.sourceBudget
                ? "Based on a sample of the source.\n\n" + explanation
                : explanation;
            if (!source.incognito)
              await recordExplanation({
                id: key,
                profile: id,
                text: result,
                time: Date.now(),
              });
            return { text: result, cached: false };
          };
          let pending = fresh.get(key);
          if (!pending) {
            pending = navigator.locks.request(
              `mods-explanation-${key}`,
              { signal },
              make,
            );
            fresh.set(key, pending);
          }
          update(row, await pending);
        } catch (reason) {
          update(row, {
            error:
              reason instanceof Error
                ? reason.message
                : "Could not read or explain this script.",
          });
        } finally {
          done++;
          update(row, { busy: false });
          if (!signal.aborted)
            setCompleted(`${done} of ${selected.length} scripts processed`);
        }
      };
      const work = async () => {
        while (!signal.aborted && next < selected.length) {
          const row = selected[next++];
          if (row) await one(row);
        }
      };
      await Promise.all([work(), work()]);
    } catch {
      if (!signal.aborted) setCompleted("Could not start script analysis.");
    } finally {
      if (active.current === controller) {
        active.current = undefined;
        setRunning(false);
        if (signal.aborted) {
          setResults((previous) =>
            Object.fromEntries(
              Object.entries(previous).map(([id, value]) => [
                id,
                { ...value, busy: false },
              ]),
            ),
          );
          setCompleted("Script analysis stopped.");
        }
      }
    }
  }

  async function prepare(selected: ScriptRow[], ai: boolean) {
    if (!profile || running || !selected.length) return;
    const targets = new Set(
      selected.flatMap((row) =>
        row.type === "external" ? [scriptOrigin(row.url)] : [],
      ),
    );
    if (ai) targets.add(scriptOrigin(profile.settings.base));
    const origins = (
      await Promise.all(
        [...targets].map(async (origin) =>
          (await hasScriptAccess(origin)) ? "" : origin,
        ),
      )
    ).filter(Boolean);
    if (origins.length || (ai && selected.length > 1)) {
      setRequest({ rows: selected, ai, origins });
      dialog.current?.showModal();
    } else {
      await run(selected, ai);
    }
  }
  function start(selected: ScriptRow[], ai: boolean) {
    void prepare(selected, ai).catch(() => {
      setCompleted("Could not check script or provider access.");
    });
  }

  return {
    running,
    results,
    destination,
    start,
    controls: (
      <>
        <div className="settings-actions">
          <button
            type="button"
            disabled={running || !profile || !rows.length}
            onClick={() => {
              start(rows, true);
            }}
          >
            Explain all
          </button>
          {running && (
            <button type="button" onClick={() => active.current?.abort()}>
              Cancel analysis
            </button>
          )}
        </div>
        {destination && (
          <p className="muted">
            AI explanations send the selected script code to {destination}.
          </p>
        )}
        <p role="status">{completed}</p>
        <dialog ref={dialog} aria-label="Review script analysis">
          <p>
            {request?.ai
              ? `Send script code to ${destination}. This can make up to ${request.rows.length} AI requests.`
              : "Retrieve the script source for local analysis."}
          </p>
          {request?.origins.length ? (
            <p>Chrome will ask for access to {request.origins.join(", ")}.</p>
          ) : null}
          <div className="settings-actions">
            <button type="button" onClick={() => dialog.current?.close()}>
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (!request) return;
                const permission = request.origins.length
                  ? requestScriptAccess(request.origins)
                  : Promise.resolve(true);
                dialog.current?.close();
                void permission
                  .catch(() => false)
                  .then(() => run(request.rows, request.ai));
              }}
            >
              {request?.ai ? "Explain with AI" : "Get source"}
            </button>
          </div>
        </dialog>
      </>
    ),
  };
}

export function ScriptDetails({
  row,
  result,
  description,
  start,
  disabled,
}: {
  row: ScriptRow;
  result: Result | undefined;
  description: string;
  start: (rows: ScriptRow[], ai: boolean) => void;
  disabled: boolean;
}) {
  return (
    <details className="settings-disclosure" open={result ? true : undefined}>
      <summary>Details</summary>
      <small>{description}</small>
      {row.type === "external" && result?.facts && (
        <small>
          Fetched copy · {result.length?.toLocaleString()} characters · SHA-256{" "}
          {result.fingerprint}
        </small>
      )}
      {result?.facts && (
        <ul>
          {result.facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      )}
      <div className="settings-actions">
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            start([row], false);
          }}
        >
          Analyze locally
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            start([row], true);
          }}
        >
          Explain with AI
        </button>
      </div>
      {result?.busy && <small>Analyzing…</small>}
      {result?.error && (
        <p className="error" role="alert">
          {result.error}
        </p>
      )}
      {result?.text && (
        <p className="script-explanation-text">
          {result.cached ? "Saved AI explanation\n\n" : "AI explanation\n\n"}
          {result.text}
        </p>
      )}
    </details>
  );
}
