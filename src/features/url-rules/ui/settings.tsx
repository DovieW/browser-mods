import { useEffect, useState } from "react";
import { Checkbox } from "../../../ui/checkbox";
import { Input } from "../../../ui/input";
import { Select } from "../../../ui/select";
import { urlRulesOptions as port } from "../adapters/options";
import {
  normaliseRule,
  originPattern,
  previewNavigation,
  scopes,
  type NavigationRule,
  type NavigationRuleDraft,
  type UrlScope,
} from "../domain/rules";

type Draft = {
  kind: "redirect" | "strip";
  scope: UrlScope;
  source: string;
  subdomains: boolean;
  exceptions: string;
  destination: string;
  query: "names" | "all";
  names: string;
  keep: string;
  enabled: boolean;
};
const empty: Draft = {
  kind: "redirect",
  scope: "prefix",
  source: "",
  subdomains: false,
  exceptions: "",
  destination: "",
  query: "names",
  names: "",
  keep: "",
  enabled: true,
};
const tokens = (text: string) => text.split(/[\s,]+/).filter(Boolean);

function asDraft(rule: NavigationRule): Draft {
  return {
    ...empty,
    ...rule,
    exceptions: rule.exceptions.join(", "),
    names: rule.kind === "strip" ? rule.names.join(", ") : "",
    keep: rule.kind === "strip" ? rule.keep.join(", ") : "",
  };
}

function validate(draft: Draft) {
  return normaliseRule({
    ...draft,
    exceptions: tokens(draft.exceptions),
    names: tokens(draft.names),
    keep: tokens(draft.keep),
  });
}

export function UrlRulesSettings() {
  const [state, setState] = useState<Awaited<ReturnType<typeof port.read>>>();
  const [editor, setEditor] = useState<{ id: string | null; draft: Draft }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [sample, setSample] = useState("");
  const [preview, setPreview] = useState<{ before: string; after: string }>();
  useEffect(() => {
    let mounted = true;
    void port.read().then(
      (value) => {
        if (mounted) setState(value);
      },
      () => {
        if (mounted) setError("Could not load URL rules.");
      },
    );
    return () => {
      mounted = false;
    };
  }, []);

  async function change(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    setPreview(undefined);
    try {
      await task();
      setState(await port.read());
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not update URL rules.",
      );
    } finally {
      setBusy(false);
    }
  }

  function field<K extends keyof Draft>(key: K, value: Draft[K]) {
    setEditor(
      (current) =>
        current && { ...current, draft: { ...current.draft, [key]: value } },
    );
    setError("");
    setPreview(undefined);
  }

  function edit(next?: { id: string | null; draft: Draft }) {
    setEditor(next);
    setError("");
    setNotice("");
    setPreview(undefined);
  }

  async function save(id: string | null, rule: NavigationRuleDraft) {
    const granted =
      !rule.enabled ||
      state?.grants.has(originPattern(rule)) ||
      (await port.allow(rule).catch(() => false));
    await port.save(id, rule);
    setNotice(
      granted
        ? "URL rule saved."
        : "Rule saved. Allow site access to activate it.",
    );
  }

  function testExample() {
    setError("");
    setPreview(undefined);
    const rules: NavigationRuleDraft[] = (state?.rules ?? []).filter(
      (rule) =>
        rule.id !== editor?.id && state?.grants.has(originPattern(rule)),
    );
    if (editor) {
      const rule = validate(editor.draft);
      if (!rule) {
        setError("Complete the draft before previewing it.");
        return;
      }
      rules.push(rule);
    }
    const result = previewNavigation(rules, sample);
    if (!result || result.loop) {
      setError(
        result?.loop
          ? "This address would enter a redirect loop."
          : "Enter a full HTTP or HTTPS address to preview.",
      );
      return;
    }
    setPreview({ before: sample.trim(), after: result.href });
  }

  const draft = editor?.draft;
  const scopeOptions = Object.entries(scopes).filter(
    ([key]) => key !== "any" || draft?.kind === "strip",
  );
  return (
    <section
      aria-label="Manage automatic URL rules"
      id="url-rules"
      tabIndex={-1}
    >
      <p>
        Redirect matching site addresses or remove query parameters when a page
        opens. Each rule runs after you grant access to its site.
      </p>
      <div className="settings-actions">
        <button
          type="button"
          disabled={busy || !state}
          onClick={() => {
            edit({ id: null, draft: empty });
          }}
        >
          Add redirect
        </button>
        <button
          type="button"
          disabled={busy || !state}
          onClick={() => {
            edit({
              id: null,
              draft: { ...empty, kind: "strip", scope: "domain" },
            });
          }}
        >
          Add query cleanup
        </button>
      </div>
      {editor && draft && (
        <form
          aria-label={
            draft.kind === "redirect" ? "Redirect rule" : "Query cleanup rule"
          }
          onSubmit={(event) => {
            event.preventDefault();
            const rule = validate(draft);
            if (!rule) {
              setError(
                "Check the site, URL and parameter names. Use a full URL for an exact or prefix match.",
              );
              return;
            }
            void change(async () => {
              await save(editor.id, rule);
              setEditor(undefined);
            });
          }}
        >
          <fieldset disabled={busy}>
            <legend>
              {editor.id ? "Edit" : "New"}{" "}
              {draft.kind === "redirect" ? "redirect" : "query cleanup"}
            </legend>
            <label className="field">
              Match type
              <Select
                aria-label="URL rule match type"
                value={draft.scope}
                options={scopeOptions}
                disabled={busy}
                onValueChange={(value) => {
                  field("scope", value as UrlScope);
                }}
              />
            </label>
            {draft.scope !== "any" && (
              <label className="field">
                {draft.scope === "domain" ? "Matching domain" : "Matching URL"}
                <Input
                  name="source"
                  required
                  maxLength={1024}
                  type={draft.scope === "domain" ? "text" : "url"}
                  value={draft.source}
                  onChange={(event) => {
                    field("source", event.target.value);
                  }}
                />
              </label>
            )}
            {draft.scope === "domain" && (
              <label className="check">
                <Checkbox
                  checked={draft.subdomains}
                  disabled={busy}
                  onCheckedChange={(value) => {
                    field("subdomains", value === true);
                  }}
                />
                Include subdomains
              </label>
            )}
            <label className="field">
              Excluded domains and their subdomains
              <Input
                name="exceptions"
                placeholder="example.com, accounts.example.org"
                value={draft.exceptions}
                onChange={(event) => {
                  field("exceptions", event.target.value);
                }}
              />
            </label>
            {draft.kind === "redirect" ? (
              <label className="field">
                Destination URL
                <Input
                  name="destination"
                  type="url"
                  required
                  maxLength={2048}
                  value={draft.destination}
                  onChange={(event) => {
                    field("destination", event.target.value);
                  }}
                />
              </label>
            ) : (
              <>
                <label className="field">
                  Remove
                  <Select
                    aria-label="Query cleanup mode"
                    value={draft.query}
                    options={[
                      ["names", "Named parameters"],
                      ["all", "Entire query string"],
                    ]}
                    disabled={busy}
                    onValueChange={(value) => {
                      field("query", value === "all" ? "all" : "names");
                    }}
                  />
                </label>
                {draft.query === "names" && (
                  <>
                    <label className="field">
                      Parameter names to remove
                      <Input
                        name="parameters"
                        required
                        placeholder="utm_source, utm_campaign"
                        value={draft.names}
                        onChange={(event) => {
                          field("names", event.target.value);
                        }}
                      />
                    </label>
                    <label className="field">
                      Parameter names to keep
                      <Input
                        name="keep"
                        value={draft.keep}
                        onChange={(event) => {
                          field("keep", event.target.value);
                        }}
                      />
                    </label>
                  </>
                )}
              </>
            )}
            <label className="check">
              <Checkbox
                disabled={busy}
                checked={draft.enabled}
                onCheckedChange={(value) => {
                  field("enabled", value === true);
                }}
              />
              Enable this rule
            </label>
            <div className="settings-actions">
              <button type="submit">Save URL rule</button>
              <button
                type="button"
                onClick={() => {
                  edit();
                }}
              >
                Cancel
              </button>
            </div>
          </fieldset>
        </form>
      )}
      <form
        aria-label="Preview a URL rule"
        onSubmit={(event) => {
          event.preventDefault();
          testExample();
        }}
      >
        <label className="field">
          Example URL
          <Input
            name="preview"
            type="url"
            maxLength={16000}
            value={sample}
            required
            onChange={(event) => {
              setSample(event.target.value);
              setPreview(undefined);
            }}
          />
        </label>
        <button type="submit">Preview URL result</button>
      </form>
      {preview && (
        <dl className="url-rule-preview" aria-live="polite">
          <dt>Before</dt>
          <dd>{preview.before}</dd>
          <dt>After</dt>
          <dd>{preview.after}</dd>
        </dl>
      )}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {state && !state.rules.length && (
        <p className="muted">No URL rules yet.</p>
      )}
      <ul className="custom-list">
        {state?.rules.map((rule) => {
          const active = rule.enabled && state.grants.has(originPattern(rule));
          const label = rule.source || "All websites";
          return (
            <li className="custom-row url-rule-row" key={rule.id}>
              <span>
                <strong>{label}</strong>
                <small>
                  {rule.kind === "redirect"
                    ? `Redirect to ${rule.destination}`
                    : rule.query === "all"
                      ? "Remove the entire query"
                      : `Remove ${rule.names.filter((name) => !rule.keep.includes(name)).join(", ")}`}
                </small>
                <small>
                  {active
                    ? "Active"
                    : rule.enabled
                      ? "Site access needed"
                      : "Disabled"}
                </small>
              </span>
              <div className="settings-actions">
                {rule.enabled && !active && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void change(async () => {
                        if (!(await port.allow(rule)))
                          throw Error("Site access was declined.");
                      })
                    }
                  >
                    Allow site access
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`Edit ${label}`}
                  onClick={() => {
                    edit({ id: rule.id, draft: asDraft(rule) });
                  }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`${rule.enabled ? "Disable" : "Enable"} ${label}`}
                  onClick={() =>
                    void change(() =>
                      save(rule.id, { ...rule, enabled: !rule.enabled }),
                    )
                  }
                >
                  {rule.enabled ? "Disable" : "Enable"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`Remove ${label}`}
                  onClick={() => void change(() => port.remove(rule.id))}
                >
                  Remove
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
