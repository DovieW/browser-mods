import { useEffect, useState } from "react";
import { Checkbox } from "../../../ui/checkbox";
import { Input } from "../../../ui/input";
import { Select } from "../../../ui/select";
import { linkRulesOptions as port } from "../adapters/options";
import {
  defaultTabPlacement,
  groupModes,
  modes,
  normalizeDraft,
  pinModes,
  placements,
  sourcePattern,
  webUrl,
  type LinkRule,
  type LinkRuleDraft,
} from "../domain/rules";

const blank: LinkRuleDraft = {
  destination: "",
  subdomains: false,
  source: "",
  mode: "background",
  ...defaultTabPlacement,
};

function displaySource(rule: LinkRuleDraft) {
  return rule.source.replace(/^\*:\/\//, "").replace(/\/$/, "");
}

export function LinkRulesSettings({
  newRuleUrl,
}: {
  newRuleUrl?: string | undefined;
}) {
  const [state, setState] = useState<Awaited<ReturnType<typeof port.read>>>();
  const [editor, setEditor] = useState<{
    id: string | null;
    draft: LinkRuleDraft;
  }>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const source = newRuleUrl && webUrl(newRuleUrl)?.origin;
    if (source)
      setEditor(
        (current) => current ?? { id: null, draft: { ...blank, source } },
      );
  }, [newRuleUrl]);

  useEffect(() => {
    let revision = 0;
    const load = () => {
      const expected = ++revision;
      void port.read().then(
        (value) => {
          if (expected === revision) setState(value);
        },
        () => {
          if (expected === revision)
            setError("Could not load link opening rules.");
        },
      );
    };
    const unwatch = port.watch(load);
    load();
    return () => {
      revision++;
      unwatch();
    };
  }, []);

  const update = (patch: Partial<LinkRuleDraft>) => {
    setEditor(
      (value) => value && { ...value, draft: { ...value.draft, ...patch } },
    );
  };

  function start(rule?: LinkRule) {
    setError("");
    setEditor(
      rule
        ? { id: rule.id, draft: { ...rule, source: displaySource(rule) } }
        : { id: null, draft: blank },
    );
  }

  async function run(task: () => Promise<void>) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      await task();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not update link opening rules.",
      );
    } finally {
      setPending(false);
    }
  }

  function save() {
    if (!editor) return;
    const { id } = editor;
    const rule = normalizeDraft(editor.draft);
    if (!rule) {
      setError(
        "Enter a destination domain such as example.com and an optional source such as github.com/notifications.",
      );
      return;
    }
    void run(async () => {
      const allowed =
        state?.grants.has(sourcePattern(rule)) ||
        (await port.requestAccess(rule).catch(() => false));
      await port.save(id, rule);
      setEditor(undefined);
      if (!allowed) setError("Rule saved. Allow site access to turn it on.");
    });
  }

  return (
    <section
      id="link-opening-rules"
      tabIndex={-1}
      aria-label="Manage link opening rules"
    >
      <p className="muted">
        Rules apply to ordinary link clicks. Ctrl-click and middle-click keep
        their usual behavior.
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {state && (
        <>
          {state.rules.length === 0 && !editor && <p>No rules yet.</p>}
          {state.rules.length > 0 && (
            <ul className="link-rule-list" aria-label="Saved rules">
              {state.rules.map((rule) => {
                const allowed = state.grants.has(sourcePattern(rule));
                return (
                  <li className="custom-row link-rule-row" key={rule.id}>
                    <div>
                      <strong>{rule.destination}</strong>
                      {rule.subdomains && <small> with subdomains</small>}
                      <div>{modes[rule.mode]}</div>
                      {rule.mode !== "current" && (
                        <div>
                          <small>
                            {placements[rule.placement]} · {pinModes[rule.pin]}
                            {rule.pin !== "pinned" && rule.group !== "chrome"
                              ? ` · ${groupModes[rule.group]}`
                              : ""}
                          </small>
                        </div>
                      )}
                      <small>From {displaySource(rule) || "any website"}</small>
                    </div>
                    <div className="settings-actions link-rule-actions">
                      {!allowed && (
                        <button
                          disabled={pending}
                          onClick={() =>
                            void run(async () => {
                              if (!(await port.requestAccess(rule)))
                                setError(
                                  "Site access was declined. The rule is still off.",
                                );
                            })
                          }
                        >
                          Allow site access
                        </button>
                      )}
                      <button
                        disabled={pending}
                        aria-label={`Edit rule for ${rule.destination}`}
                        onClick={() => {
                          start(rule);
                        }}
                      >
                        Edit
                      </button>
                      <button
                        disabled={pending}
                        aria-label={`Remove rule for ${rule.destination}`}
                        onClick={() =>
                          void run(async () => {
                            await port.remove(rule.id);
                            if (editor?.id === rule.id) setEditor(undefined);
                          })
                        }
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {editor ? (
            <form
              className="link-rule-editor"
              onSubmit={(event) => {
                event.preventDefault();
                save();
              }}
            >
              <h3>{editor.id ? "Edit rule" : "Add a rule"}</h3>
              <label className="field">
                Destination domain
                <Input
                  autoFocus
                  required
                  maxLength={253}
                  disabled={pending}
                  placeholder="example.com"
                  value={editor.draft.destination}
                  onInput={(event) => {
                    update({ destination: event.currentTarget.value });
                  }}
                />
              </label>
              <label className="check">
                <Checkbox
                  disabled={pending}
                  checked={editor.draft.subdomains}
                  onCheckedChange={(checked) => {
                    update({ subdomains: checked === true });
                  }}
                />
                Include destination subdomains
              </label>
              <label className="field">
                Clicked from
                <Input
                  maxLength={512}
                  disabled={pending}
                  placeholder="Any website"
                  value={editor.draft.source}
                  onInput={(event) => {
                    update({ source: event.currentTarget.value });
                  }}
                  aria-describedby="link-rule-source-hint"
                />
                <small id="link-rule-source-hint">
                  Use a domain or URL prefix, such as github.com/notifications.
                  Leaving this blank requests access to all websites.
                </small>
              </label>
              <label className="field">
                Open in
                <Select
                  aria-label="Open in"
                  disabled={pending}
                  value={editor.draft.mode}
                  options={Object.entries(modes)}
                  onValueChange={(value) => {
                    update({
                      mode: value as LinkRuleDraft["mode"],
                    });
                  }}
                />
              </label>
              {editor.draft.mode !== "current" && (
                <>
                  <label className="field">
                    Tab placement
                    <Select
                      aria-label="Tab placement"
                      disabled={pending}
                      value={editor.draft.placement}
                      options={Object.entries(placements)}
                      onValueChange={(value) => {
                        update({
                          placement: value as LinkRuleDraft["placement"],
                        });
                      }}
                      aria-describedby="link-rule-placement-hint"
                    />
                    <small id="link-rule-placement-hint">
                      Beginning and end refer to the pinned or unpinned section,
                      or the source group when selected. Pinned tabs open
                      outside groups.
                    </small>
                  </label>
                  <label className="field">
                    Pinning
                    <Select
                      aria-label="Pinning"
                      disabled={pending}
                      value={editor.draft.pin}
                      options={Object.entries(pinModes)}
                      onValueChange={(value) => {
                        update({ pin: value as LinkRuleDraft["pin"] });
                      }}
                    />
                  </label>
                  {editor.draft.pin !== "pinned" && (
                    <label className="field">
                      Tab group
                      <Select
                        aria-label="Tab group"
                        disabled={pending}
                        value={editor.draft.group}
                        options={Object.entries(groupModes)}
                        onValueChange={(value) => {
                          update({ group: value as LinkRuleDraft["group"] });
                        }}
                      />
                    </label>
                  )}
                </>
              )}
              <div className="settings-actions">
                <button disabled={pending}>Save rule</button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setEditor(undefined);
                    setError("");
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button
              disabled={pending}
              onClick={() => {
                start();
              }}
            >
              Add rule
            </button>
          )}
        </>
      )}
    </section>
  );
}
