import { useEffect, useState } from "react";
import { Input } from "../../../ui/input";
import {
  clearExplanations,
  explanationProfile,
  readProviderKey,
  removeProviderKey,
  saveExplanationSettings,
  saveProviderKey,
  unlockProviderKey,
} from "../adapters/explanation-vault";
import {
  defaults,
  efforts,
  tiers,
  type ExplanationSettings,
} from "../domain/explanation";

const modelPresets = ["gpt-6.2-sol", "gpt-6.2-astra"];

export function ExplanationPreferences({
  onChange,
  initiallyOpen,
}: {
  onChange?: () => void;
  initiallyOpen: boolean;
}) {
  const [profile, setProfile] =
    useState<Awaited<ReturnType<typeof explanationProfile>>>();
  const [settings, setSettings] = useState(defaults);
  const [secret, setSecret] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [sync, setSync] = useState(false);
  const [keyStatus, setKeyStatus] = useState("");
  const [customModel, setCustomModel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function status(id: string, configured: ExplanationSettings) {
    const key = await readProviderKey(id, configured);
    setKeyStatus(
      key.synced
        ? key.key
          ? "Synced key unlocked"
          : "Synced key locked"
        : key.key
          ? "Key saved on this device"
          : "No key saved",
    );
    setSync(key.synced);
  }

  useEffect(() => {
    let live = true;
    void explanationProfile()
      .then((result) => {
        if (!live) return;
        setProfile(result);
        setSettings(result.settings);
        setCustomModel(!modelPresets.includes(result.settings.model));
        return status(result.id, result.settings);
      })
      .catch(() => {
        if (live) setError("Could not load script explanation settings.");
      });
    return () => {
      live = false;
    };
  }, []);

  async function act(
    task: () => Promise<void>,
    success: string,
    changed = true,
  ) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await task();
      setNotice(success);
      if (changed) onChange?.();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not save the setting.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <details
      className="settings-disclosure script-inspector"
      id="script-explanations"
      open={initiallyOpen || undefined}
      tabIndex={-1}
    >
      <summary>Script explanation settings</summary>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!profile) return;
          void act(async () => {
            await saveExplanationSettings(profile.id, settings);
            const saved = await explanationProfile();
            setSettings(saved.settings);
            setProfile(saved);
            await status(saved.id, saved.settings);
          }, "Provider settings saved.");
        }}
      >
        <label className="field">
          Provider
          <select
            aria-label="Provider"
            value={settings.provider}
            onChange={(event) => {
              const provider =
                event.currentTarget.value === "custom" ? "custom" : "openai";
              setSettings(
                provider === "custom"
                  ? {
                      ...defaults,
                      provider,
                      base: "",
                      api: "chat",
                      tier: "provider",
                      effort: "provider",
                    }
                  : defaults,
              );
              setCustomModel(provider === "custom");
            }}
          >
            <option value="openai">OpenAI</option>
            <option value="custom">OpenAI-compatible provider</option>
          </select>
        </label>
        {settings.provider === "custom" && (
          <>
            <label className="field">
              API base URL
              <Input
                value={settings.base}
                placeholder="https://example.com/v1"
                onChange={(event) => {
                  setSettings({ ...settings, base: event.currentTarget.value });
                }}
              />
            </label>
            <label className="field">
              API format
              <select
                aria-label="API format"
                value={settings.api}
                onChange={(event) => {
                  setSettings({
                    ...settings,
                    api:
                      event.currentTarget.value === "chat"
                        ? "chat"
                        : "responses",
                  });
                }}
              >
                <option value="chat">Chat Completions</option>
                <option value="responses">Responses</option>
              </select>
            </label>
          </>
        )}
        <label className="field">
          Model
          <select
            aria-label="Model"
            value={customModel ? "custom" : settings.model}
            onChange={(event) => {
              const selected = event.currentTarget.value;
              setCustomModel(selected === "custom");
              if (selected !== "custom")
                setSettings({
                  ...settings,
                  model: selected,
                  effort:
                    settings.provider === "openai" ? "low" : settings.effort,
                });
            }}
          >
            {modelPresets.map((name) => (
              <option key={name}>{name}</option>
            ))}
            <option value="custom">Custom model ID</option>
          </select>
        </label>
        {customModel && (
          <label className="field">
            Custom model ID
            <Input
              value={settings.model}
              onChange={(event) => {
                setSettings({ ...settings, model: event.currentTarget.value });
              }}
            />
          </label>
        )}
        <label className="field">
          Service tier
          <select
            aria-label="Service tier"
            value={settings.tier}
            onChange={(event) => {
              setSettings({
                ...settings,
                tier:
                  tiers.find((item) => item === event.currentTarget.value) ??
                  "provider",
              });
            }}
          >
            {tiers.map((tier) => (
              <option key={tier} value={tier}>
                {tier === "provider"
                  ? "Provider default"
                  : tier === "default"
                    ? "Standard"
                    : tier === "priority"
                      ? "Fast"
                      : tier}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Reasoning effort
          <select
            aria-label="Reasoning effort"
            value={settings.effort}
            onChange={(event) => {
              setSettings({
                ...settings,
                effort:
                  efforts.find((item) => item === event.currentTarget.value) ??
                  "provider",
              });
            }}
          >
            {efforts
              .filter(
                (effort) =>
                  settings.provider !== "openai" ||
                  customModel ||
                  (effort !== "none" && effort !== "minimal"),
              )
              .map((effort) => (
                <option key={effort} value={effort}>
                  {effort === "provider" ? "Provider default" : effort}
                </option>
              ))}
          </select>
        </label>
        <button type="submit" disabled={busy || !profile}>
          Save provider
        </button>
      </form>
      {profile && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void act(
              async () => {
                if (secret.trim())
                  await saveProviderKey(
                    profile.id,
                    profile.settings,
                    secret.trim(),
                    sync ? passphrase : undefined,
                  );
                else if (sync && passphrase)
                  await unlockProviderKey(
                    profile.id,
                    profile.settings,
                    passphrase,
                  );
                else throw Error("Enter an API key or unlock the synced key.");
                setSecret("");
                setPassphrase("");
                await status(profile.id, profile.settings);
              },
              secret ? "API key saved." : "Synced key unlocked.",
            );
          }}
        >
          <p className="muted">
            {keyStatus} for {new URL(profile.settings.base).host}.
          </p>
          <label className="field">
            API key
            <Input
              type="password"
              autoComplete="new-password"
              value={secret}
              onChange={(event) => {
                setSecret(event.currentTarget.value);
              }}
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={sync}
              disabled={!profile.shared && !sync}
              onChange={(event) => {
                setSync(event.currentTarget.checked);
              }}
            />
            Sync this key with a passphrase
          </label>
          {!profile.shared && (
            <p className="muted">
              Key sync is available for profiles with Chrome Sync enabled.
            </p>
          )}
          {sync && (
            <label className="field">
              Sync passphrase
              <Input
                type="password"
                autoComplete={secret ? "new-password" : "current-password"}
                value={passphrase}
                onChange={(event) => {
                  setPassphrase(event.currentTarget.value);
                }}
              />
            </label>
          )}
          <div className="settings-actions">
            <button
              type="submit"
              disabled={busy || (!secret && !(sync && passphrase))}
            >
              {!secret && sync ? "Unlock synced key" : "Save API key"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void act(async () => {
                  await removeProviderKey(profile.id, profile.settings);
                  setSecret("");
                  setPassphrase("");
                  await status(profile.id, profile.settings);
                }, "API key removed.")
              }
            >
              Remove key
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void act(
                  () => clearExplanations(profile.id),
                  "Saved explanations cleared.",
                )
              }
            >
              Clear saved explanations
            </button>
          </div>
        </form>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </details>
  );
}
