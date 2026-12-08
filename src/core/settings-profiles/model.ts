export const personalId = "personal";
export const profilesActiveKey = "mods.settingsProfiles.active.v1";
export const profileStateKey = "mods.settingsProfiles.v1";
export const sharedProfilePrefix = "mods.sharedProfile.v1.";
export const effectiveSyncPrefix = "mods.effectiveSync.v1.";
export const editorParameter = "settingsProfile";

export const maxEffectiveRules = 256;
export const newTabBackgroundKey = "mods.newTab.background.v1";
export const newTabLegacyKey = "new-tab-background";
const privateKeys = new Set([
  "mods.rdp.preferences",
  "mods.instantBookmark.folder.v1",
]);

export function isDeviceSetting(key: string) {
  return privateKeys.has(key);
}

export type ProfileRank = { profilePriority?: number };

export function profileRank(raw: object): ProfileRank {
  const value = Reflect.get(raw, "profilePriority") as unknown;
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0
    ? { profilePriority: value }
    : {};
}

export function compareProfileRank(left: ProfileRank, right: ProfileRank) {
  return (right.profilePriority ?? 0) - (left.profilePriority ?? 0);
}

export function ruleListLimit(list: unknown[], limit: number) {
  const first = list[0];
  return first &&
    typeof first === "object" &&
    profileRank(first).profilePriority
    ? maxEffectiveRules
    : limit;
}

export type SettingValues = Record<string, unknown>;
export type Profile = {
  id: string;
  name: string;
  shared: boolean;
  values: SettingValues;
};
export type ProfileState = {
  profiles: Profile[];
  enabled: string[];
  override: string | null;
};

// Only portable, user-authored configuration belongs in a profile. Runtime
// state, grants, device-specific references, and credentials have other owners.
const localKeys = new Set([
  "mods.urlRules.v1",
  "mods.pinRules.v1",
  "mods.pageRules.v1",
  "mods.pageRules.markLinks.v1",
  "mods.linkRules.v1",
  "mods.linkRules.background.v1",
  "mods.middleClickSearch.v1",
  "mods.selectionHighlight.v1",
  "mods.nativeDark.v1",
  "mods.autoDark.enabled",
  "mods.autoDark.excluded",
  "mods.chatgptActivity.v1",
  "mods.chatgptScreenshot.enabled",
  "mods.tabLoad.v1",
  "mods.copyRootDomain.v1",
  "mods.meeting.preferences",
  "mods.performance.trackTabs",
  "mods.performance.duration",
  "mods.bhSearch.v1",
  "mods.darkReaderMenu.v1",
  "mods.nativeDarkMenu.v1",
  "mods.darkAssistMenu.v1",
  "mods.meeting.menu",
  "mods.videoMenu.v1",
  newTabBackgroundKey,
]);
export function isProfileKey(area: "local" | "sync", key: string) {
  return area === "sync"
    ? key.startsWith("mods.ui.v1.") ||
        key.startsWith("tabSwitchingV1-") ||
        key === "mods.domainWarning.v1"
    : localKeys.has(key) || privateKeys.has(key);
}
function profileValues(value: unknown): SettingValues {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      ([key]) => isProfileKey("local", key) || isProfileKey("sync", key),
    ),
  );
}
export function shareableValues(values: SettingValues) {
  return Object.fromEntries(
    Object.entries(values).filter(([key]) => !isDeviceSetting(key)),
  );
}

export function profileId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    (value === personalId ||
      /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value))
  );
}
export function readProfile(value: unknown): Profile | undefined {
  if (!value || typeof value !== "object") return;
  const entry = value as Partial<Profile>;
  if (
    !profileId(entry.id) ||
    typeof entry.name !== "string" ||
    !entry.name.trim() ||
    entry.name.length > 60 ||
    typeof entry.shared !== "boolean"
  )
    return;
  return {
    id: entry.id,
    name: entry.name,
    shared: entry.shared,
    values: profileValues(entry.values),
  };
}
export function readProfileState(value: unknown): ProfileState | undefined {
  if (!value || typeof value !== "object") return;
  const stored = value as Partial<ProfileState>;
  if (!Array.isArray(stored.profiles) || !Array.isArray(stored.enabled)) return;
  const profiles = new Map<string, Profile>();
  for (const raw of stored.profiles as unknown[]) {
    const profile = readProfile(raw);
    if (profile) profiles.set(profile.id, profile);
  }
  if (!profiles.size) return;
  const enabled = [
    ...new Set(
      (stored.enabled as unknown[]).filter(
        (id): id is string => profileId(id) && profiles.has(id),
      ),
    ),
  ];
  return {
    profiles: [...profiles.values()],
    enabled,
    override:
      stored.override && enabled.includes(stored.override)
        ? stored.override
        : null,
  };
}

const additive = new Set([
  "mods.urlRules.v1",
  "mods.pinRules.v1",
  "mods.pageRules.v1",
  "mods.linkRules.v1",
]);
export function isRuleList(key: string) {
  return additive.has(key);
}

const mergedObjects = new Set([
  "mods.linkRules.background.v1",
  "mods.middleClickSearch.v1",
  "mods.tabLoad.v1",
  "mods.meeting.preferences",
  "mods.domainWarning.v1",
]);
export function mergeSetting(key: string, lower: unknown, upper: unknown) {
  if (
    !mergedObjects.has(key) ||
    !lower ||
    typeof lower !== "object" ||
    !upper ||
    typeof upper !== "object"
  )
    return upper;
  return { ...lower, ...upper };
}

function activeProfiles(state: ProfileState) {
  const enabled = state.override
    ? [state.override, ...state.enabled.filter((id) => id !== state.override)]
    : state.enabled;
  const profiles = new Map(
    state.profiles.map((profile) => [profile.id, profile]),
  );
  return enabled.flatMap((id) => profiles.get(id) ?? []);
}

export function resolveProfiles(state: ProfileState) {
  const ordered = activeProfiles(state);
  const values: SettingValues = {};
  const sources: Record<string, string[]> = {};
  for (const [index, profile] of ordered.entries()) {
    for (const [key, value] of Object.entries(profile.values)) {
      if (additive.has(key) && Array.isArray(value)) {
        const previous = Array.isArray(values[key])
          ? (values[key] as unknown[])
          : [];
        const list = (value as unknown[]).flatMap((item) => {
          if (!item || typeof item !== "object") return [];
          return [{ ...item, profilePriority: ordered.length - index }];
        });
        values[key] = [...previous, ...list];
        (sources[key] ??= []).push(profile.name);
      } else if (
        mergedObjects.has(key) &&
        value &&
        typeof value === "object" &&
        !Array.isArray(value)
      ) {
        const before = values[key];
        values[key] = {
          ...value,
          ...(before && typeof before === "object" ? before : {}),
        };
        (sources[key] ??= []).push(profile.name);
      } else if (!Object.hasOwn(values, key)) {
        values[key] = value;
        sources[key] = [profile.name];
      }
    }
  }
  return { values, sources };
}

export function initialProfiles(
  id: string,
  values: SettingValues,
): ProfileState {
  return {
    profiles: [{ id, name: "Personal", shared: false, values }],
    enabled: [id],
    override: id,
  };
}
