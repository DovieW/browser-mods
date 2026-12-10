import { z } from "zod";
import {
  assistantBase,
  efforts,
  type AiProviderProfile,
} from "../../ai-provider/public";
import { sha256 } from "../../../platform/crypto/sha256";
import type { ScopeMode } from "./scope";

const chat = z.object({
  id: z.string().min(1).max(256),
  title: z.string().min(1).max(100),
  updated: z.number(),
});
export type Chat = z.infer<typeof chat>;
const serviceTier = z.enum(["inherit", "default", "flex", "priority"]);
export type AssistantServiceTier = z.infer<typeof serviceTier>;
const reasoningEffort = z.enum(["inherit", ...efforts]);
export type AssistantReasoningEffort = z.infer<typeof reasoningEffort>;

function readReasoningEffort(value: unknown): AssistantReasoningEffort {
  const parsed = reasoningEffort.safeParse(value);
  return parsed.success ? parsed.data : "inherit";
}

function readServiceTier(value: unknown): AssistantServiceTier {
  const parsed = serviceTier.safeParse(value);
  return parsed.success ? parsed.data : "inherit";
}

export async function chatStore(profile: AiProviderProfile) {
  const provider = await sha256(
    JSON.stringify([
      profile.id,
      profile.settings.provider,
      assistantBase(profile.settings),
    ]),
  );
  const indexKey = "mods.assistant.chats." + provider;
  const modeKey = "mods.assistant.mode." + profile.id;
  const modelKey =
    "mods.assistant.model." +
    (await sha256(
      JSON.stringify([
        profile.id,
        profile.settings.provider,
        profile.settings.base,
      ]),
    ));
  function readModel(value: unknown) {
    return typeof value === "string" && profile.settings.models.includes(value)
      ? value
      : null;
  }
  const tierKey = "mods.assistant.serviceTier." + profile.id;
  const effortKey = "mods.assistant.reasoningEffort." + profile.id;
  const compatibilityKey = "mods.assistant.provider." + provider;
  async function list() {
    const raw: unknown = (await chrome.storage.local.get(indexKey))[indexKey];
    return Array.isArray(raw)
      ? raw
          .flatMap((item: unknown) => {
            const value = chat.safeParse(item);
            return value.success ? [value.data] : [];
          })
          .sort((a, b) => b.updated - a.updated)
      : [];
  }
  async function update(id: string, next?: Chat) {
    await navigator.locks.request(indexKey, async () => {
      const remaining = (await list()).filter((item) => item.id !== id);
      await chrome.storage.local.set({
        [indexKey]: next ? [next, ...remaining] : remaining,
      });
    });
  }
  return {
    list,
    update,
    async compatibilityWasChecked(fingerprint: string) {
      return (
        (await chrome.storage.session.get(compatibilityKey))[
          compatibilityKey
        ] === fingerprint
      );
    },
    rememberCompatibility: (fingerprint: string) =>
      chrome.storage.session.set({ [compatibilityKey]: fingerprint }),
    async preferences(): Promise<{
      mode: ScopeMode;
      tier: AssistantServiceTier;
      effort: AssistantReasoningEffort;
      model: string | null;
    }> {
      const values = await chrome.storage.local.get([
        modeKey,
        tierKey,
        effortKey,
        modelKey,
      ]);
      return {
        mode: values[modeKey] === "all" ? "all" : "tab",
        tier: readServiceTier(values[tierKey]),
        effort: readReasoningEffort(values[effortKey]),
        model: readModel(values[modelKey]),
      };
    },
    saveMode: (mode: ScopeMode) =>
      chrome.storage.local.set({ [modeKey]: mode }),
    async saveServiceTier(value: string) {
      const tier = serviceTier.parse(value);
      if (tier === "inherit") await chrome.storage.local.remove(tierKey);
      else await chrome.storage.local.set({ [tierKey]: tier });
    },
    async saveModel(model: string | null) {
      if (model === null) await chrome.storage.local.remove(modelKey);
      else if (readModel(model) !== null)
        await chrome.storage.local.set({ [modelKey]: model });
    },
    watchModel(change: (model: string | null) => void) {
      function changed(changes: Record<string, chrome.storage.StorageChange>) {
        if (modelKey in changes) change(readModel(changes[modelKey]?.newValue));
      }
      chrome.storage.local.onChanged.addListener(changed);
      return () => {
        chrome.storage.local.onChanged.removeListener(changed);
      };
    },
    async saveReasoningEffort(value: string) {
      const effort = reasoningEffort.parse(value);
      if (effort === "inherit") await chrome.storage.local.remove(effortKey);
      else await chrome.storage.local.set({ [effortKey]: effort });
    },
    watchGenerationPreferences(change: {
      tier: (tier: AssistantServiceTier) => void;
      effort: (effort: AssistantReasoningEffort) => void;
    }) {
      function changed(changes: Record<string, chrome.storage.StorageChange>) {
        if (tierKey in changes)
          change.tier(readServiceTier(changes[tierKey]?.newValue));
        if (effortKey in changes)
          change.effort(readReasoningEffort(changes[effortKey]?.newValue));
      }
      chrome.storage.local.onChanged.addListener(changed);
      return () => {
        chrome.storage.local.onChanged.removeListener(changed);
      };
    },
  };
}

export function withConversation<T>(id: string, run: () => Promise<T>) {
  return navigator.locks.request(
    "mods.assistant.turn." + id,
    { ifAvailable: true },
    (lock) => {
      if (!lock) throw Error("This chat is in use in another window.");
      return run();
    },
  );
}
