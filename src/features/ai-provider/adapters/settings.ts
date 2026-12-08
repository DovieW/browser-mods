import { profileStateKey } from "../../../core/settings-profiles/model";
import { sha256 } from "../../../platform/crypto/sha256";
import { aiDataTransaction } from "../../../platform/storage/ai-data";
import {
  defaults,
  aiProviderSettingsKey,
  parseAiProviderSettings,
  type AiProviderSettings,
} from "../domain/settings";
import {
  readEditingProfile,
  readSettings,
  writeSettings,
} from "../../../platform/storage/settings-profiles";

const encoder = new TextEncoder();
const prefix = "mods.scriptExplanationKey.";
export async function readAiProviderProfile() {
  const profile = await readEditingProfile();
  let settings = defaults;
  try {
    settings = parseAiProviderSettings(
      profile
        ? profile.values[aiProviderSettingsKey]
        : (await readSettings("local", aiProviderSettingsKey))[
            aiProviderSettingsKey
          ],
    );
  } catch {
    /* Recover via the settings form. */
  }
  return {
    id: profile?.id ?? "personal",
    shared: profile?.shared ?? false,
    settings,
  };
}

export async function saveAiProviderSettings(
  id: string,
  settings: AiProviderSettings,
) {
  await writeSettings(
    "local",
    { [aiProviderSettingsKey]: parseAiProviderSettings(settings) },
    id,
  );
}

async function slot(profile: string, settings: AiProviderSettings) {
  return (
    prefix +
    (await sha256(JSON.stringify([profile, settings.provider, settings.base])))
  );
}

type Envelope = { cipher: string; salt: string; iv: string };
function envelope(value: unknown): Envelope | undefined {
  if (!value || typeof value !== "object") return;
  const { cipher, salt, iv } = value as Partial<Envelope>;
  if (
    typeof cipher === "string" &&
    /^[\w+/=]{24,4096}$/.test(cipher) &&
    typeof salt === "string" &&
    /^[\w+/=]{24}$/.test(salt) &&
    typeof iv === "string" &&
    /^[\w+/=]{16}$/.test(iv)
  )
    return { cipher, salt, iv };
}
const decode = (value: string) =>
  Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
const encode = (value: Uint8Array) => btoa(String.fromCharCode(...value));
async function derive(passphrase: string, salt: Uint8Array<ArrayBuffer>) {
  const secret = await crypto.subtle.importKey(
    "raw",
    encoder.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    secret,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function readProviderKey(
  profile: string,
  settings: AiProviderSettings,
) {
  const id = await slot(profile, settings);
  const remote = envelope((await chrome.storage.sync.get(id))[id]);
  if (remote) {
    const unlocked = (await chrome.storage.session.get(id))[id] as
      { version?: unknown; key?: unknown } | undefined;
    const key =
      unlocked?.version === remote.cipher && typeof unlocked.key === "string"
        ? unlocked.key
        : "";
    return { key, synced: true };
  }
  const value: unknown = await aiDataTransaction("keys", "readonly", (table) =>
    table.get(id),
  );
  return { key: typeof value === "string" ? value : "", synced: false };
}

export async function saveProviderKey(
  profile: string,
  settings: AiProviderSettings,
  key: string,
  passphrase?: string,
) {
  if (!key || key.length > 1024 || /\s/.test(key))
    throw Error("Enter a valid API key.");
  const id = await slot(profile, settings);
  await navigator.locks.request(id, async () => {
    if (passphrase !== undefined) {
      if (passphrase.length < 12)
        throw Error("Use a sync passphrase with at least 12 characters.");
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const encrypted = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv, additionalData: encoder.encode(id) },
        await derive(passphrase, salt),
        encoder.encode(key),
      );
      const cipher = encode(new Uint8Array(encrypted));
      await chrome.storage.sync.set({
        [id]: { cipher, salt: encode(salt), iv: encode(iv) },
      });
      await chrome.storage.session.set({ [id]: { version: cipher, key } });
      await aiDataTransaction("keys", "readwrite", (table) => table.delete(id));
    } else {
      await aiDataTransaction("keys", "readwrite", (table) =>
        table.put(key, id),
      );
      await chrome.storage.sync.remove(id);
      await chrome.storage.session.remove(id);
    }
  });
}

export async function unlockProviderKey(
  profile: string,
  settings: AiProviderSettings,
  passphrase: string,
) {
  const id = await slot(profile, settings);
  const remote = envelope((await chrome.storage.sync.get(id))[id]);
  if (!remote) throw Error("There is no synced key for this provider.");
  const { cipher, salt, iv } = remote;
  const key = await crypto.subtle
    .decrypt(
      { name: "AES-GCM", iv: decode(iv), additionalData: encoder.encode(id) },
      await derive(passphrase, decode(salt)),
      decode(cipher),
    )
    .catch(() => {
      throw Error("The passphrase couldn’t unlock the synced key.");
    });
  await chrome.storage.session.set({
    [id]: { version: cipher, key: new TextDecoder().decode(key) },
  });
}
export async function removeProviderKey(
  profile: string,
  settings: AiProviderSettings,
) {
  const id = await slot(profile, settings);
  await navigator.locks.request(id, async () => {
    await aiDataTransaction("keys", "readwrite", (table) => table.delete(id));
    await chrome.storage.sync.remove(id);
    await chrome.storage.session.remove(id);
  });
}

export function watchAiProviderProfile(refresh: () => void) {
  const changed = (changes: Record<string, chrome.storage.StorageChange>) => {
    if (aiProviderSettingsKey in changes || profileStateKey in changes)
      refresh();
  };
  chrome.storage.local.onChanged.addListener(changed);
  return () => {
    chrome.storage.local.onChanged.removeListener(changed);
  };
}
