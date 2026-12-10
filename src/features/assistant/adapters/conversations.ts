import { z } from "zod";
import {
  assistantBase,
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
    async mode(): Promise<ScopeMode> {
      return (await chrome.storage.local.get(modeKey))[modeKey] === "all"
        ? "all"
        : "tab";
    },
    saveMode: (mode: ScopeMode) =>
      chrome.storage.local.set({ [modeKey]: mode }),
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
