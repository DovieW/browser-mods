// Preserve the storage key used by 0.12.6, including shared profiles.
export const aiProviderSettingsKey = "mods.scriptExplanations.v1";
export const efforts = [
  "provider",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
  "none",
  "minimal",
] as const;
export const tiers = [
  "provider",
  "default",
  "auto",
  "flex",
  "priority",
  "ultrafast",
] as const;
export const defaults = {
  provider: "openai" as "openai" | "custom",
  base: "https://api.openai.com/v1",
  api: "responses" as "responses" | "chat",
  model: "gpt-6.2-sol",
  effort: "low" as (typeof efforts)[number],
  tier: "default" as (typeof tiers)[number],
};
export type AiProviderSettings = typeof defaults;

export function parseAiProviderSettings(value: unknown): AiProviderSettings {
  if (!value || typeof value !== "object") return defaults;
  const raw = value as Partial<AiProviderSettings>;
  const custom = raw.provider === "custom";
  const base = typeof raw.base === "string" ? URL.parse(raw.base.trim()) : null;
  if (
    custom &&
    (!base ||
      base.username ||
      base.password ||
      base.search ||
      base.hash ||
      !(
        base.protocol === "https:" ||
        (base.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname))
      ))
  ) {
    throw Error("Enter an HTTPS API base URL or an HTTP loopback URL.");
  }
  const model =
    typeof raw.model === "string" ? raw.model.trim() : defaults.model;
  if (!model || model.length > 180) throw Error("Enter a valid model ID.");
  return {
    provider: custom ? "custom" : "openai",
    base: custom && base ? base.href.replace(/\/+$/, "") : defaults.base,
    api: custom && raw.api === "chat" ? "chat" : "responses",
    model,
    effort: efforts.includes(raw.effort ?? "provider")
      ? (raw.effort ?? "provider")
      : "provider",
    tier: tiers.includes(raw.tier ?? "provider")
      ? (raw.tier ?? "provider")
      : "provider",
  };
}
