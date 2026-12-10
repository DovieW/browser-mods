import { useEffect, useState } from "react";
import { Checkbox } from "../../../ui/checkbox";
import { Select } from "../../../ui/select";
import { Input } from "../../../ui/input";
import {
  readAiProviderProfile,
  readProviderKey,
  removeProviderKey,
  saveAiProviderSettings,
  saveProviderKey,
  unlockProviderKey,
} from "../adapters/settings";
import {
  defaults,
  efforts,
  tiers,
  type AiProviderSettings,
} from "../domain/settings";

const modelPresets = ["gpt-6.2-sol", "gpt-6.2-astra"];

export function AiProviderPreferences() {
  const [profile, setProfile] =
    useState<Awaited<ReturnType<typeof readAiProviderProfile>>>();
  const [settings, setSettings] = useState<AiProviderSettings>(defaults);
  const [secret, setSecret] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [sync, setSync] = useState(false);
  const [keyStatus, setKeyStatus] = useState("");
  const [customModel, setCustomModel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function status(id: string, configured: AiProviderSettings) {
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
    void readAiProviderProfile()
      .then((result) => {
        if (!live) return;
        setProfile(result);
        setSettings(result.settings);
        setCustomModel(!modelPresets.includes(result.settings.model));
        return status(result.id, result.settings);
      })
      .catch(() => {
        if (live) setError("Could not load AI provider settings.");
      });
    return () => {
      live = false;
    };
  }, []);

  async function act(task: () => Promise<void>, success: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await task();
      setNotice(success);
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
    <section
      className="workflow-settings"
      id="ai-provider"
      tabIndex={-1}
      aria-label="AI provider settings"
    >
      <p>
        Choose the AI provider and model that Browser Mods features can use in
        this profile.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!profile) return;
          void act(async () => {
            await saveAiProviderSettings(profile.id, settings);
            const saved = await readAiProviderProfile();
            setSettings(saved.settings);
            setProfile(saved);
            await status(saved.id, saved.settings);
          }, "Provider settings saved.");
        }}
      >
        <label className="field">
          Provider
          <Select
            aria-label="Provider"
            value={settings.provider}
            onValueChange={(value) => {
              const provider = value === "custom" ? "custom" : "openai";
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

            options={[
              ["openai", "OpenAI"],
              ["custom", "OpenAI-compatible provider"],
            ]}
            disabled={busy}
          />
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
              Conversations base URL (optional)
              <Input
                id="ai-provider-conversations"
                value={settings.conversationBase ?? ""}
                placeholder="Use API base URL"
                aria-describedby="ai-provider-conversations-help"
                onChange={(event) => {
                  setSettings({
                    ...settings,
                    conversationBase: event.currentTarget.value,
                  });
                }}
              />
            </label>
            <p className="muted" id="ai-provider-conversations-help">
              On this device, AI Assistant sends its saved API key, chats, and
              replies to this URL. Leave it blank to use the API base URL.
            </p>
            <label className="field">
              API format
              <Select
                aria-label="API format"
                value={settings.api}
                onValueChange={(value) => {
                  setSettings({
                    ...settings,
                    api: value === "chat" ? "chat" : "responses",
                  });
                }}

                options={[
                  ["chat", "Chat Completions"],
                  ["responses", "Responses"],
                ]}
                disabled={busy}
              />
            </label>
          </>
        )}
        <label className="field">
          Model
          <Select
            aria-label="Model"
            id="ai-provider-model"
            value={customModel ? "custom" : settings.model}
            onValueChange={(value) => {
              const selected = value;
              setCustomModel(selected === "custom");
              if (selected !== "custom")
                setSettings({
                  ...settings,
                  model: selected,
                  effort:
                    settings.provider === "openai" ? "low" : settings.effort,
                });
            }}

            options={[
              ...modelPresets.map((name) => [name, name] as const),
              ["custom", "Custom model ID"],
            ]}
            disabled={busy}
          />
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
          <Select
            aria-label="Service tier"
            id="ai-provider-tier"
            value={settings.tier}
            onValueChange={(value) => {
              setSettings({
                ...settings,
                tier: tiers.find((item) => item === value) ?? "provider",
              });
            }}

            options={tiers.map((tier) => [
              tier,
              tier === "provider"
                ? "Provider default"
                : tier === "default"
                  ? "Standard"
                  : tier === "priority"
                    ? "Fast"
                    : tier,
            ])}
            disabled={busy}
          />
        </label>
        <label className="field">
          Reasoning effort
          <Select
            aria-label="Reasoning effort"
            id="ai-provider-effort"
            value={settings.effort}
            onValueChange={(value) => {
              setSettings({
                ...settings,
                effort: efforts.find((item) => item === value) ?? "provider",
              });
            }}

            options={efforts
              .filter(
                (effort) =>
                  settings.provider !== "openai" ||
                  customModel ||
                  (effort !== "none" && effort !== "minimal"),
              )
              .map((effort) => [
                effort,
                effort === "provider" ? "Provider default" : effort,
              ])}
            disabled={busy}
          />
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
              id="ai-provider-key"
              type="password"
              autoComplete="new-password"
              value={secret}
              onChange={(event) => {
                setSecret(event.currentTarget.value);
              }}
            />
          </label>
          <label className="check">
            <Checkbox
              aria-label="Sync this key with a passphrase"
              checked={sync}
              disabled={!profile.shared && !sync}
              onCheckedChange={(checked) => {
                setSync(checked === true);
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
          </div>
        </form>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  );
}
