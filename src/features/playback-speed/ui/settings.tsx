import { useEffect, useRef, useState } from "react";
import { Checkbox } from "../../../ui/checkbox";
import { Input } from "../../../ui/input";
import { Select } from "../../../ui/select";
import {
  loadPlaybackOptions,
  playbackAccess,
  requestPlaybackAccess,
  savePlaybackOptions,
  watchPlaybackAccess,
} from "../adapters/options";
import {
  actionLabels,
  defaults,
  inRange,
  maxSiteRules,
  mergeRules,
  ruleId,
  validKey,
  validRate,
  type PlaybackSettings,
  type SiteRule,
} from "../domain/settings";
import { importedKeys, previewImport } from "../domain/import";
import { modeLabels, PlaybackSiteRules } from "./site-rules";

const fields = [
  ["rate", "Default speed (×)", 0.07, 16],
  ["preferred", "Preferred speed (×)", 0.07, 16],
  ["rateStep", "Speed step (×)", 0.01, 16],
  ["seekStep", "Seek step (seconds)", 0.1, 600],
] as const;

type NumericField = (typeof fields)[number][0];
type ImportPreview = ReturnType<typeof previewImport>;
const bindings = Object.keys(
  defaults.keys,
) as (keyof PlaybackSettings["keys"])[];

function speedPreview(settings: ImportPreview["settings"]) {
  return [
    ...fields.flatMap(([key, label]) =>
      settings[key] === undefined ? [] : [`${label} · ${settings[key]}`],
    ),
    ...(settings.remember === undefined
      ? []
      : [`Remember speed · ${settings.remember ? "On" : "Off"}`]),
    ...(settings.audio === undefined
      ? []
      : [`Audio controls · ${settings.audio ? "On" : "Off"}`]),
  ];
}

export function PlaybackSpeedSettings({
  mediaEnabled,
}: {
  mediaEnabled: boolean;
}) {
  const [draft, setDraft] = useState<PlaybackSettings>();
  const [numeric, setNumeric] = useState<Partial<Record<NumericField, string>>>(
    {},
  );
  const [presets, setPresets] = useState("");
  const [rules, setRules] = useState<SiteRule[]>([]);
  const [access, setAccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [imported, setImported] = useState<ImportPreview>();
  const [importBindings, setImportBindings] = useState(false);
  const [importSpeeds, setImportSpeeds] = useState(true);
  const fileRequest = useRef(0);
  const working = useRef(false);

  function receive(settings: PlaybackSettings) {
    setDraft(settings);
    setNumeric({});
    setPresets(settings.presets.join(", "));
  }

  useEffect(() => {
    let active = true;
    void loadPlaybackOptions()
      .then(({ settings, rules }) => {
        if (!active) return;
        receive(settings);
        setRules(rules);
      })
      .catch(() => {
        if (active) setError("Could not read Playback Speed settings.");
      });
    const readAccess = () => {
      void playbackAccess()
        .then((allowed) => {
          if (active) setAccess(allowed);
        })
        .catch(() => {});
    };
    const unwatch = watchPlaybackAccess(readAccess);
    readAccess();
    return () => {
      active = false;
      unwatch();
      ++fileRequest.current;
    };
  }, []);

  async function save(settings?: PlaybackSettings, next?: SiteRule[]) {
    if (working.current) return false;
    working.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await savePlaybackOptions(settings, next);
      if (settings) receive(settings);
      if (next) setRules(next);
      setNotice("Saved to this profile.");
      return true;
    } catch {
      setError("Could not save Playback Speed settings.");
      return false;
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  function validated() {
    if (!draft) return;
    const next = { ...draft };
    for (const [key, label, min, max] of fields) {
      const value =
        numeric[key] === undefined ? draft[key] : Number(numeric[key]);
      if (!inRange(value, min, max)) {
        setError(`${label} must be between ${min} and ${max}.`);
        return;
      }
      next[key] = value;
    }
    const speeds = presets.trim()
      ? presets.split(",").map((value) => Number(value.trim()))
      : [];
    if (speeds.length > 8 || !speeds.every(validRate)) {
      setError(
        "Enter up to eight presets from 0.07× to 16×, separated by commas.",
      );
      return;
    }
    next.presets = [...new Set(speeds)];
    const keys = Object.values(draft.keys).filter(Boolean);
    if (!keys.every(validKey) || new Set(keys).size !== keys.length) {
      setError("Give each action a different key, or leave the binding blank.");
      return;
    }
    return next;
  }

  async function loadFile(file: File | undefined) {
    const request = ++fileRequest.current;
    setImported(undefined);
    setImportBindings(false);
    setImportSpeeds(true);
    setError("");
    if (!file) return;
    try {
      if (file.size > 256_000)
        throw Error("Choose a Video Speed Controller export under 256 KB.");
      const text = await file.text();
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch {
        throw Error("Could not read this settings JSON.");
      }
      const preview = previewImport(raw);
      if (request === fileRequest.current) setImported(preview);
    } catch (failure) {
      if (request === fileRequest.current)
        setError(
          failure instanceof Error
            ? failure.message
            : "Could not read the export.",
        );
    }
  }

  async function applyImport() {
    const current = validated();
    if (!current || !imported) return;
    const next = mergeRules(rules, imported.rules);
    if (next.length > maxSiteRules) {
      setError(
        `Remove rules before importing. This profile can hold ${maxSiteRules} playback site rules.`,
      );
      return;
    }
    if (
      await save(
        {
          ...current,
          ...(importSpeeds && imported.settings),
          keys: importBindings
            ? importedKeys(imported.keys)
            : { ...defaults.keys },
        },
        next,
      )
    )
      setImported(undefined);
  }

  return (
    <section aria-label="Playback Speed settings" className="playback-settings">
      <p>
        Use ↑ and ↓ to change speed, and ← and → to seek. The toolbar shows
        controls for the current player.
      </p>
      {!mediaEnabled && (
        <p role="status">Media tools are turned off in Media controls.</p>
      )}
      {draft && (
        <>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const settings = validated();
              if (settings) void save(settings);
            }}
          >
            <fieldset disabled={busy}>
              <legend>Playback</legend>
              <label className="check">
                <Checkbox
                  checked={draft.enabled}
                  onCheckedChange={(checked) => {
                    setDraft({ ...draft, enabled: checked === true });
                  }}
                />{" "}
                Enable Playback Speed
              </label>
              <div className="playback-grid">
                <div className="field">
                  <label htmlFor="playback-site-mode">Site access mode</label>
                  <Select
                    id="playback-site-mode"
                    value={draft.mode}
                    options={[
                      ["blacklist", "Blacklist"],
                      ["whitelist", "Whitelist"],
                    ]}
                    onValueChange={(mode) => {
                      if (mode === "blacklist" || mode === "whitelist")
                        setDraft({ ...draft, mode });
                    }}
                  />
                </div>
                {fields.map(([key, label, min, max]) => (
                  <label className="field" key={key}>
                    {label}
                    <Input
                      type="number"
                      min={min}
                      max={max}
                      step="any"
                      required
                      value={numeric[key] ?? draft[key]}
                      onChange={(event) => {
                        setNumeric({ ...numeric, [key]: event.target.value });
                      }}
                    />
                  </label>
                ))}
                <label className="field">
                  Speed presets
                  <Input
                    value={presets}
                    placeholder="1, 1.5, 2"
                    maxLength={100}
                    onChange={(event) => {
                      setPresets(event.target.value);
                    }}
                  />
                </label>
              </div>
              <label className="check">
                <Checkbox
                  checked={draft.audio}
                  onCheckedChange={(checked) => {
                    setDraft({ ...draft, audio: checked === true });
                  }}
                />{" "}
                Control audio players
              </label>
              <label className="check">
                <Checkbox
                  checked={draft.remember}
                  onCheckedChange={(checked) => {
                    setDraft({ ...draft, remember: checked === true });
                  }}
                />{" "}
                Remember the last chosen speed on this device
              </label>
              <details id="playback-shortcuts">
                <summary>In-page shortcuts</summary>
                <p className="muted">
                  Focus a field and press a key. Backspace clears it. Chrome’s
                  Keyboard shortcuts page can assign modifier shortcuts to the
                  same actions.
                </p>
                <div className="playback-grid">
                  {bindings.map((action) => (
                    <label key={action} className="field">
                      {actionLabels[action]}
                      <Input
                        readOnly
                        value={draft.keys[action].replace(
                          /^(?:Key|Digit|Arrow)/,
                          "",
                        )}
                        placeholder="Unassigned"
                        onKeyDown={(event) => {
                          if (
                            event.metaKey ||
                            event.altKey ||
                            event.ctrlKey ||
                            event.shiftKey ||
                            event.key === "Tab" ||
                            event.key === "Escape"
                          )
                            return;
                          if (
                            event.key === "Backspace" ||
                            event.key === "Delete" ||
                            validKey(event.code)
                          ) {
                            event.preventDefault();
                            setDraft({
                              ...draft,
                              keys: {
                                ...draft.keys,
                                [action]:
                                  event.key === "Backspace" ||
                                  event.key === "Delete"
                                    ? ""
                                    : event.code,
                              },
                            });
                          }
                        }}
                      />
                    </label>
                  ))}
                </div>
              </details>
              <button type="submit">Save playback settings</button>
            </fieldset>
          </form>
          {draft.enabled && !access && draft.mode === "blacklist" && (
            <div className="playback-buttons">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setError("");
                  void requestPlaybackAccess()
                    .then((allowed) => {
                      if (!allowed) setError("Website access was declined.");
                    })
                    .catch(() => {
                      setError("Could not grant website access.");
                    });
                }}
              >
                Allow on all websites
              </button>
              <span className="muted">
                You can also grant access to individual sites below.
              </span>
            </div>
          )}
          <PlaybackSiteRules
            rules={rules}
            busy={busy}
            save={(next) => save(undefined, next)}
          />
          <details id="playback-import">
            <summary>Import Video Speed Controller settings</summary>
            <label className="field">
              Video Speed Controller export
              <Input
                type="file"
                accept=".json,application/json"
                disabled={busy}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  void loadFile(file);
                }}
              />
            </label>
            {imported && (
              <div className="playback-import-preview">
                <p>Review changes to the selected profile.</p>
                {imported.rules.length > 0 && (
                  <details>
                    <summary>{imported.rules.length} site rules</summary>
                    <ul>
                      {imported.rules.map((rule) => (
                        <li key={ruleId(rule)}>
                          {rule.pattern} · {modeLabels[rule.mode]}
                          {rule.rate === undefined ? "" : ` · ${rule.rate}×`}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                {speedPreview(imported.settings).length > 0 && (
                  <>
                    <label className="check">
                      <Checkbox
                        checked={importSpeeds}
                        onCheckedChange={(checked) => {
                          setImportSpeeds(checked === true);
                        }}
                      />{" "}
                      Import playback preferences
                    </label>
                    <ul>
                      {speedPreview(imported.settings).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </>
                )}
                <label className="check">
                  <Checkbox
                    disabled={!Object.keys(imported.keys).length}
                    checked={importBindings}
                    onCheckedChange={(checked) => {
                      setImportBindings(checked === true);
                    }}
                  />{" "}
                  Replace the arrow defaults with imported bindings
                </label>
                {Object.keys(imported.keys).length > 0 && (
                  <ul>
                    {bindings.flatMap((action) =>
                      imported.keys[action]
                        ? [
                            <li key={action}>
                              {actionLabels[action]} · {imported.keys[action]}
                            </li>,
                          ]
                        : [],
                    )}
                  </ul>
                )}
                {imported.skipped.length > 0 && (
                  <details>
                    <summary>Skipped items ({imported.skipped.length})</summary>
                    <ul>
                      {imported.skipped.map((item, index) => (
                        <li key={`${index}:${item}`}>{item}</li>
                      ))}
                    </ul>
                  </details>
                )}
                <div className="playback-buttons">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      void applyImport();
                    }}
                  >
                    Apply import
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setImported(undefined);
                    }}
                  >
                    Cancel import
                  </button>
                </div>
              </div>
            )}
          </details>
        </>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
