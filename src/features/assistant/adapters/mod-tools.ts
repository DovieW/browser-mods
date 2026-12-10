import { z } from "zod";
import { commands } from "../../../core/actions/catalog";
import { createBrowserPort } from "../../../platform/chrome/browser";
import { sha256 } from "../../../platform/crypto/sha256";
import { openPageScripts } from "../../../platform/chrome/page-scripts";
import { writeProfileTarget } from "../../../platform/storage/settings-profiles";
import {
  automaticDarkReaderEnabled,
  saveAutomaticDarkSetting,
} from "../../dark-reader/public";
import { createPageImages } from "../../page-images/public";
import {
  normalizePattern,
  readPlaybackSettings,
  savePlaybackOptions,
} from "../../playback-speed/public";
import { loadUrlRules } from "../../url-rules/public";
import {
  readPreferences,
  savePreference,
  testUrl,
} from "../../workspace/public";
import {
  fail,
  noArguments,
  reference,
  succeed,
  type PreparedChange,
  type Tools,
} from "../domain/tools";
import { publicUrl, siteGrant, type Scope } from "./scope";

const group = "Browser Mods";
const sections = [
  "Playback Speed",
  "Dark mode",
  "Toolbar popup",
  "Command palette",
  "URL rules",
  "Page rules",
  "Screenshots",
  "Quick Bookmark",
  "AI provider",
] as const;
const rate = z.number().min(0.07).max(16);

async function profile() {
  return (await writeProfileTarget()) ?? "personal";
}

async function checkedChange<T>(
  preview: (before: T) => string,
  read: (target: string) => Promise<T>,
  apply: (target: string, before: T) => Promise<unknown>,
): Promise<PreparedChange> {
  const target = await profile();
  const before = await read(target);
  async function check() {
    if (
      (await profile()) !== target ||
      JSON.stringify(await read(target)) !== JSON.stringify(before)
    )
      throw Error(
        "This setting changed during review. Preview the change again.",
      );
  }
  return {
    preview: preview(before),
    version: await sha256(JSON.stringify(before)),
    check,
    async apply() {
      await check();
      return apply(target, before);
    },
  };
}

export function addModTools(tools: Tools, scope: Scope, windowId: number) {
  tools.add({
    group,
    name: "mods_find_settings",
    access: "read",
    schema: z.strictObject({ query: z.string().max(120).nullable() }),
    description:
      "Find settings sections the assistant can open. Use null for all sections.",
    run: ({ query }) =>
      Promise.resolve(
        succeed(
          sections.filter(
            (section) =>
              !query || section.toLowerCase().includes(query.toLowerCase()),
          ),
        ),
      ),
  });
  tools.add({
    group,
    name: "mods_read_settings",
    access: "read",
    schema: z.strictObject({
      section: z.enum([
        "Playback Speed",
        "Dark mode",
        "Toolbar popup",
        "Command palette",
        "URL rules",
      ]),
    }),
    description:
      "Read supported settings from the active Browser Mods profile.",
    async run({ section }) {
      const id = await profile();
      if (section === "Playback Speed") {
        const { settings, rules } = await readPlaybackSettings(id);
        return succeed({
          enabled: settings.enabled,
          rate: settings.rate,
          preferred: settings.preferred,
          mode: settings.mode,
          rules: rules.slice(0, 24),
          totalRules: rules.length,
        });
      }
      if (section === "Dark mode")
        return succeed({ automatic: await automaticDarkReaderEnabled(id) });
      if (section === "URL rules") {
        const rules = await loadUrlRules(id);
        return succeed(
          rules.slice(0, 24).map((rule) => ({
            kind: rule.kind,
            scope: rule.scope,
            enabled: rule.enabled,
            source:
              rule.scope === "domain" ? rule.source : publicUrl(rule.source),
          })),
        );
      }
      const prefs = await readPreferences(id);
      return succeed(
        section === "Toolbar popup"
          ? { width: prefs.popupWidth, items: prefs.popupItems }
          : {
              layout: prefs.layout,
              placement: prefs.placement,
              search: prefs.searchMode,
            },
      );
    },
  });
  tools.add({
    group,
    name: "mods_open_settings",
    access: "routine",
    schema: z.strictObject({ section: z.enum(sections) }),
    description:
      "Open a settings section in a new tab. Screenshots opens the screenshot settings and capture tools.",
    async run({ section }) {
      await chrome.tabs.create({
        windowId,
        url:
          chrome.runtime.getURL("options.html") +
          "#" +
          encodeURIComponent(section),
        active: false,
      });
      return succeed({ opened: section });
    },
  });
  tools.add({
    group,
    name: "mods_open_page_scripts",
    access: "routine",
    schema: z.strictObject({ tab: reference }),
    description:
      "Open the Page Scripts inspector for a particular tab. The inspector stays in Browser Mods.",
    async run({ tab }) {
      const source = await scope.resolve(tab, true);
      await openPageScripts(
        createBrowserPort(chrome),
        { ...source, url: source.url ?? "" },
        source,
      );
      return succeed({ opened: "Page Scripts" });
    },
  });
  tools.add({
    group,
    name: "mods_open_images",
    access: "routine",
    schema: z.strictObject({ tab: reference }),
    description:
      "Open the image gallery for the specified active tab. Focus that tab first if necessary.",
    async run({ tab }) {
      const source = await scope.resolve(tab, true);
      const api = createBrowserPort(chrome);
      const window = await api.windows.get(source.windowId);
      if (!source.active || window.incognito)
        return fail("Focus this tab before opening its gallery.");
      const active = { ...source, url: source.url ?? "" };
      await createPageImages(api)(
        { window, active, tabs: [active], selected: [active] },
        undefined,
        source,
      );
      return succeed({ opened: "Image gallery" });
    },
  });
  tools.add({
    group,
    name: "mods_preview_url_rules",
    access: "read",
    schema: z.strictObject({ url: z.string().max(2000) }),
    description: "Preview how existing Browser Mods rules treat a web address.",
    async run({ url }) {
      if (!publicUrl(url)) return fail("Enter an HTTP or HTTPS address.");
      const preview = await testUrl({
        address: url,
        source: "",
        gesture: "address",
        script: "",
      });
      return succeed({
        ...preview,
        address: publicUrl(preview.address),
        steps: preview.steps.map(({ href, label }) => ({
          url: publicUrl(href),
          label,
        })),
        missing: [...preview.missing],
      });
    },
  });
  tools.add({
    group,
    name: "mods_title_rule",
    access: "review",
    schema: z.strictObject({
      tab: reference,
      title: z.string().trim().min(1).max(180),
    }),
    description:
      "Create a Browser Mods tab-title rule for the exact current hostname of a tab.",
    async run({ tab, title }) {
      const source = await scope.resolve(tab, true);
      const host = URL.parse(source.url ?? "")?.hostname;
      const grant = siteGrant(source.url);
      if (!host || !grant || !(await chrome.permissions.contains(grant)))
        return fail("Grant access to this site first.");
      return checkedChange(
        () => `Set the tab title on ${host} to “${title}”.`,
        loadUrlRules,
        async (profile, before) => {
          await scope.resolve(tab, true);
          const reply: unknown = await chrome.runtime.sendMessage({
            type: "mods.assistant.urlTitleRule",
            existing: JSON.stringify(before),
            profile,
            value: {
              kind: "title",
              scope: "domain",
              source: host,
              subdomains: false,
              exceptions: [],
              enabled: true,
              title,
            },
          });
          if (
            !reply ||
            typeof reply !== "object" ||
            !("ok" in reply) ||
            reply.ok !== true
          )
            throw Error(
              reply &&
                typeof reply === "object" &&
                "error" in reply &&
                typeof reply.error === "string"
                ? reply.error
                : "Could not save the title rule.",
            );
          return { host, title };
        },
      );
    },
  });
  tools.add({
    group,
    name: "mods_playback_defaults",
    access: "review",
    schema: z.strictObject({
      speed: rate.nullable(),
      preferred: rate.nullable(),
    }),
    description:
      "Set saved default speed and/or preferred playback speed. Use null for values to leave unchanged.",
    async run({ speed, preferred }) {
      if (speed === null && preferred === null)
        return fail("Specify a playback speed.");
      return checkedChange(
        ({ settings }) =>
          [
            speed === null
              ? ""
              : `Default playback speed ${settings.rate}× → ${speed}×`,
            preferred === null
              ? ""
              : `Preferred speed ${settings.preferred}× → ${preferred}×`,
          ]
            .filter(Boolean)
            .join("; "),
        readPlaybackSettings,
        async (id, { settings }) => {
          const next = {
            ...settings,
            rate: speed ?? settings.rate,
            preferred: preferred ?? settings.preferred,
          };
          await savePlaybackOptions(next, undefined, id);
          return { speed: next.rate, preferred: next.preferred };
        },
      );
    },
  });
  tools.add({
    group,
    name: "mods_playback_site",
    access: "review",
    schema: z.strictObject({
      pattern: z.string().max(500),
      subdomains: z.boolean(),
      action: z.enum(["speed", "exclude", "allow", "remove"]),
      speed: rate.nullable(),
    }),
    description:
      "Add, replace, or remove a Playback Speed site rule. Supply a hostname or URL prefix and a speed only for speed rules.",
    async run({ pattern, subdomains, action, speed }) {
      const target = normalizePattern(pattern);
      if (!target || (action === "speed" && speed === null))
        return fail("Enter a valid hostname or URL prefix and speed.");
      return checkedChange(
        () =>
          `Playback Speed on ${target}${subdomains ? " and subdomains" : ""}: ${action}${speed === null ? "" : ` at ${speed}×`}.`,
        readPlaybackSettings,
        async (id, { rules }) => {
          const next = rules.filter(
            (rule) => rule.pattern !== target || rule.subdomains !== subdomains,
          );
          if (action !== "remove")
            next.push({
              pattern: target,
              subdomains,
              mode: action,
              ...(action === "speed" && speed !== null ? { rate: speed } : {}),
            });
          if (next.length > 128)
            throw Error(
              "Playback Speed already has the maximum number of rules.",
            );
          await savePlaybackOptions(undefined, next, id);
          return { pattern: target, action };
        },
      );
    },
  });
  tools.add({
    group,
    name: "mods_dark_mode",
    access: "review",
    schema: z.strictObject({ enabled: z.boolean() }),
    description:
      "Enable or disable automatic dark mode. Enabling requires all-sites access already granted.",
    run: ({ enabled }) =>
      checkedChange(
        () => (enabled ? "Enable" : "Disable") + " automatic dark mode.",
        automaticDarkReaderEnabled,
        async (id) => {
          await saveAutomaticDarkSetting(enabled, id);
          return { enabled };
        },
      ),
  });
  tools.add({
    group,
    name: "mods_popup_width",
    access: "review",
    schema: z.strictObject({ width: z.literal([400, 520, 640, 800]) }),
    description: "Set the saved toolbar popup width in pixels.",
    run: ({ width }) =>
      checkedChange<number>(
        (before) => `Toolbar popup width ${before} px → ${width} px.`,
        async (id) => (await readPreferences(id)).popupWidth,
        async (id) => {
          await savePreference("popupWidth", width, id);
          return { width };
        },
      ),
  });
  tools.add({
    group,
    name: "mods_popup_order",
    access: "review",
    schema: z.strictObject({ items: z.array(z.string().max(96)).max(60) }),
    description:
      "Reorder existing popup items. Pass each currently configured item ID exactly once.",
    run: ({ items }) =>
      checkedChange<string[]>(
        (current) => {
          if (
            items.length !== current.length ||
            new Set(items).size !== items.length ||
            !items.every((id) => current.includes(id))
          )
            throw Error("Include each existing item exactly once.");
          return (
            "Reorder toolbar items: " +
            items
              .map((id) =>
                Object.hasOwn(commands, id)
                  ? commands[id as keyof typeof commands].description
                  : id,
              )
              .join(" → ")
          );
        },
        async (id) => (await readPreferences(id)).popupItems,
        async (id) => {
          await savePreference("popupItems", items, id);
          return { items };
        },
      ),
  });
  tools.add({
    group,
    name: "mods_palette_placement",
    access: "review",
    schema: z.strictObject({ placement: z.enum(["centered", "toolbar"]) }),
    description: "Set where the Command palette opens.",
    run: ({ placement }) =>
      checkedChange<string>(
        (current) => `Command palette placement ${current} → ${placement}.`,
        async (id) => (await readPreferences(id)).placement,
        async (id) => {
          await savePreference("placement", placement, id);
          return { placement };
        },
      ),
  });
  tools.add({
    group,
    name: "mods_commands",
    access: "read",
    schema: noArguments,
    description: "List Browser Mods command IDs and labels for reference.",
    run: () =>
      Promise.resolve(
        succeed(
          Object.entries(commands).map(([id, command]) => ({
            id,
            label: command.description,
          })),
        ),
      ),
  });
}
