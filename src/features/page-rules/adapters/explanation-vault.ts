import {
  defaults,
  explanationSettingsKey,
  parseExplanationSettings,
  type ExplanationSettings,
} from "../domain/explanation";
import {
  readEditingProfile,
  readSettings,
  writeSettings,
} from "../../../platform/storage/settings-profiles";

const encoder = new TextEncoder();
const prefix = "mods.scriptExplanationKey.";
const bytesToHex = (bytes: ArrayBuffer) =>
  Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
export async function digest(text: string) {
  return bytesToHex(
    await crypto.subtle.digest("SHA-256", encoder.encode(text)),
  );
}

export async function explanationProfile() {
  const profile = await readEditingProfile();
  let settings = defaults;
  try {
    settings = parseExplanationSettings(
      profile
        ? profile.values[explanationSettingsKey]
        : (await readSettings("local", explanationSettingsKey))[
            explanationSettingsKey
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

export async function saveExplanationSettings(
  id: string,
  settings: ExplanationSettings,
) {
  await writeSettings(
    "local",
    { [explanationSettingsKey]: parseExplanationSettings(settings) },
    id,
  );
}

function db() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("mods-script-explanations", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("keys");
      request.result
        .createObjectStore("results", { keyPath: "id" })
        .createIndex("time", "time");
    };
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(Error("Script explanation storage is unavailable."));
    };
  });
}

async function transaction<T>(
  store: string,
  mode: IDBTransactionMode,
  run: (table: IDBObjectStore) => IDBRequest<T>,
) {
  const connection = await db();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = connection.transaction(store, mode);
      const request = run(tx.objectStore(store));
      tx.oncomplete = () => {
        resolve(request.result);
      };
      tx.onabort = () => {
        reject(Error("Script explanation storage could not be updated."));
      };
    });
  } finally {
    connection.close();
  }
}

export type SavedExplanation = {
  id: string;
  profile: string;
  text: string;
  time: number;
};
export async function readExplanation(id: string) {
  return await transaction(
    "results",
    "readonly",
    (table): IDBRequest<SavedExplanation | undefined> =>
      table.get(id) as IDBRequest<SavedExplanation | undefined>,
  );
}
export async function recordExplanation(entry: SavedExplanation) {
  await navigator.locks.request("mods-script-explanations", async () => {
    await transaction("results", "readwrite", (table) => table.put(entry));
    const keys = await transaction("results", "readonly", (table) =>
      table.index("time").getAllKeys(),
    );
    for (const key of keys.slice(0, Math.max(0, keys.length - 500))) {
      await transaction("results", "readwrite", (table) => table.delete(key));
    }
  });
}
export async function clearExplanations(profile: string) {
  await navigator.locks.request("mods-script-explanations", async () => {
    const rows = await transaction(
      "results",
      "readonly",
      (table): IDBRequest<SavedExplanation[]> =>
        table.getAll() as IDBRequest<SavedExplanation[]>,
    );
    for (const { id } of rows.filter((row) => row.profile === profile)) {
      await transaction("results", "readwrite", (table) => table.delete(id));
    }
  });
}

async function slot(profile: string, settings: ExplanationSettings) {
  return (
    prefix +
    (await digest(JSON.stringify([profile, settings.provider, settings.base])))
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
  settings: ExplanationSettings,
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
  const value: unknown = await transaction("keys", "readonly", (table) =>
    table.get(id),
  );
  return { key: typeof value === "string" ? value : "", synced: false };
}

export async function saveProviderKey(
  profile: string,
  settings: ExplanationSettings,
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
      await transaction("keys", "readwrite", (table) => table.delete(id));
    } else {
      await transaction("keys", "readwrite", (table) => table.put(key, id));
      await chrome.storage.sync.remove(id);
      await chrome.storage.session.remove(id);
    }
  });
}

export async function unlockProviderKey(
  profile: string,
  settings: ExplanationSettings,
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
  settings: ExplanationSettings,
) {
  const id = await slot(profile, settings);
  await navigator.locks.request(id, async () => {
    await transaction("keys", "readwrite", (table) => table.delete(id));
    await chrome.storage.sync.remove(id);
    await chrome.storage.session.remove(id);
  });
}
