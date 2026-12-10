import type { BookmarkPlacement } from "../../../contracts/quick-bookmark";
import type { ModIconName } from "../../../ui/mod-icon-names";

export type Result = {
  id: string;
  label: string;
  icon: ModIconName;
  description?: string;
  detail?: string;
  group: string;
  key?: string;
  setting?: string;
  run: (placement?: BookmarkPlacement) => Promise<unknown>;
  stay?: boolean;
};

export const workflows = [
  "Tabs & windows",
  "Bookmarks & reading",
  "Clipboard & capture",
  "Media",
  "Web tools",
  "Performance",
] as const;

export const featureRoutes = {
  Tabs: ["Tabs & windows", "Tab switching"],
  Clipboard: ["Clipboard & capture", "Screenshots"],
  Bookmarks: ["Bookmarks & reading", "Quick Bookmark"],
  Media: ["Media", "Media controls"],
  RDP: ["Web tools", "RDP download helper"],
  Performance: ["Performance", "Performance"],
} as const;

const sections = [
  "Features",
  "Shortcuts",
  "Appearance & controls",
  "Maintenance",
] as const;
type SettingsSection = (typeof sections)[number];

type SettingsPageDetails = {
  section: SettingsSection;
  icon: ModIconName;
  feature?: keyof typeof featureRoutes;
  heading?: string;
  source?: true | string;
  search: readonly (readonly [control: string, label: string])[];
};

// These keys are the stable names used by saved routes and existing links.
const settingsCatalog = {
  "Tab switching": {
    icon: "tab-switching",
    section: "Features",
    feature: "Tabs",
    heading: "mod-settings",
    search: [
      ["tab-switching", "Tab-switching behavior"],
      ["close-other-new-tabs", "Close other empty New Tabs in this window"],
      [
        "close-new-tabs-in-other-groups",
        "Also close empty New Tabs in other groups",
      ],
      ["mod-settings", "Enable or disable features"],
    ],
  },
  Screenshots: {
    icon: "screenshots",
    section: "Features",
    feature: "Clipboard",
    search: [
      ["full-page-capture-method", "Full-page capture shortcut"],
      ["screenshotLabelCorner", "Screenshot URL label"],
      ["screenshotLabelTextColor", "Screenshot URL text color"],
      ["screenshotLabelBackgroundColor", "Screenshot URL background color"],
      ["screenshotLabelFontSize", "Screenshot URL font size"],
      ["screenshotLabelPadding", "Screenshot URL padding"],
      ["screenshotLabelMaxLength", "Screenshot maximum URL length"],
      ["split-screenshots", "Allow split screenshots"],
      [
        "chatgpt-screenshot",
        "ChatGPT screenshot attachment, clipboard and activity window",
      ],
    ],
  },
  "Quick Bookmark": {
    icon: "quick-bookmark",
    section: "Features",
    feature: "Bookmarks",
    heading: "quick-bookmark-settings",
    search: [
      ["quick-bookmark-settings", "Quick Bookmark search settings"],
      ["instant-bookmark-settings", "Instant Bookmark folder"],
    ],
  },
  "Media controls": {
    icon: "media-controls",
    section: "Features",
    feature: "Media",
    search: [
      ["youtube-background-autoplay", "YouTube background autoplay"],
      ["mute-all-tabs", "Mute all tabs"],
    ],
  },
  "Playback Speed": {
    icon: "media-controls",
    section: "Features",
    search: [
      ["playback-shortcuts", "Playback speed and seek shortcuts"],
      ["playback-site-rules", "Playback Speed site rules and exclusions"],
      ["playback-import", "Import Video Speed Controller settings"],
    ],
  },
  "Video saving": {
    icon: "video-saving",
    section: "Features",
    search: [["video-saving", "Save direct videos and HLS streams"]],
  },
  "Voice note transcripts": {
    icon: "meeting-notes",
    section: "Features",
    search: [
      ["voice-notes", "Transcribe voice notes in WhatsApp and Google Messages"],
    ],
  },
  "Meeting notes": {
    icon: "meeting-notes",
    section: "Features",
    heading: "meeting-notes-settings",
    search: [
      [
        "meeting-tab-capture",
        "Meeting transcription, summary and action items",
      ],
    ],
  },
  "RDP download helper": {
    icon: "rdp",
    section: "Features",
    feature: "RDP",
    source: true,
    search: [
      ["rdp-settings", "Desktop helper and RDP settings"],
      ["rdp-auto-download", "Automatically download the RDP file"],
      [
        "rdp-after-flow",
        "Only download after reaching the desktop page through the F5 flow",
      ],
      [
        "rdp-pause-inactive",
        "Wait until the portal tab is active before downloading",
      ],
    ],
  },
  Performance: {
    icon: "performance",
    section: "Features",
    feature: "Performance",
    search: [
      ["tab-load-protection", "Tab-load protection and loading limits"],
      [
        "page-performance-alerts",
        "In-page alerts for long tasks and slow tabs",
      ],
      [
        "performance-dashboard",
        "Performance dashboard, desktop alerts and tab profiler",
      ],
    ],
  },
  "Tab Discarder": {
    icon: "tab-discarder",
    section: "Features",
    heading: "tab-discarder-settings",
    search: [
      ["tab-discarder-settings", "Tab Discarder"],
      ["tab-reload-actions", "Reload or activate tabs"],
      ["tab-refresh-schedules", "Scheduled tab refresh"],
      ["duplicate-tabs", "Review duplicate tabs"],
    ],
  },
  Rules: {
    icon: "rules",
    section: "Features",
    search: [["test-url", "Test a URL across link, navigation and page rules"]],
  },
  "Link opening rules": {
    icon: "link-opening",
    section: "Features",
    source: "new-link-rule",
    search: [
      [
        "link-opening-rules",
        "Choose where links open by domain and source page",
      ],
      ["background-opening-settings", "Open new tabs in the background"],
    ],
  },
  "URL rules": {
    icon: "url-rules",
    section: "Features",
    search: [
      [
        "url-rules",
        "URL redirects, query cleanup and running rules on open tabs",
      ],
    ],
  },
  "Pin rules": {
    icon: "pin-rules",
    section: "Features",
    search: [["pin-rules", "Automatically pin tabs by domain or URL"]],
  },
  "Page rules": {
    icon: "page-rules",
    section: "Features",
    source: true,
    search: [
      [
        "page-rules",
        "Site blocker, block images, external scripts, element rules and shortcut protection",
      ],
      ["dark-element-picker", "Pick an element to darken"],
    ],
  },
  "Copy root domain": {
    icon: "root-domain",
    section: "Features",
    search: [
      ["copy-root-domain", "Copy Root Domain from the link context menu"],
    ],
  },
  "Dark mode": {
    icon: "dark-mode",
    section: "Features",
    search: [
      ["native-dark-mode", "Native site dark themes"],
      ["native-dark-assistance", "AI dark-mode discovery"],
      ["dark-reader-menu", "Dark Reader and bright pages"],
    ],
  },
  "B&H search": {
    icon: "bh-search",
    section: "Features",
    search: [
      [
        "bh-search",
        "Right-click product names and model numbers to search B&H",
      ],
    ],
  },
  "WebMCP inspector": {
    icon: "webmcp",
    section: "Features",
    search: [
      ["webmcp-settings", "WebMCP tool notices, descriptions and inputs"],
    ],
  },
  "Virtual desktops": {
    icon: "virtual-desktops",
    section: "Features",
    search: [
      [
        "virtual-desktop-moves",
        "Move tabs to the left or right virtual desktop",
      ],
    ],
  },
  "Selection highlighting": {
    icon: "selection-highlighting",
    section: "Features",
    search: [
      ["selection-highlight-settings", "Highlight selected text on websites"],
    ],
  },
  "ChatGPT tabs": {
    icon: "chatgpt-tabs",
    section: "Features",
    search: [["chatgpt-activity-settings", "ChatGPT responding indicator"]],
  },
  "Middle-click search": {
    icon: "middle-click-search",
    section: "Features",
    heading: "middle-click-search",
    search: [
      ["middle-click-search", "Middle-click search and search engines"],
      ["middle-click-site-rules", "Middle-click search site rules"],
    ],
  },
  "Unicode domain warning": {
    icon: "unicode-warning",
    section: "Features",
    heading: "domain-warning-settings",
    search: [
      [
        "domain-warning-settings",
        "Unicode domain warning, allowed hostnames, and ignored characters",
      ],
    ],
  },
  "Keyboard shortcuts": {
    icon: "keyboard-shortcuts",
    section: "Shortcuts",
    heading: "shortcut-settings",
    search: [["shortcut-settings", "Keyboard shortcuts"]],
  },
  "Assignment history": {
    icon: "assignment-history",
    section: "Shortcuts",
    heading: "shortcut-history",
    search: [["shortcut-history", "Shortcut assignment history and recovery"]],
  },
  "Toolbar popup": {
    icon: "toolbar-popup",
    section: "Appearance & controls",
    search: [
      ["popup-width", "Popup width"],
      ["popup-items", "Choose and reorder toolbar popup items"],
    ],
  },
  "Command palette": {
    icon: "command-palette",
    section: "Appearance & controls",
    search: [
      ["launch-palette", "Open command palette"],
      ["placement", "Command palette location"],
      ["searchMode", "Palette search mode"],
      ["includeDisabled", "Show disabled features in search"],
      ["action-order", "Command palette action visibility and ordering"],
    ],
  },
  "Chrome theme": {
    icon: "chrome-theme",
    section: "Appearance & controls",
    heading: "chrome-theme",
    search: [
      ["chrome-theme", "Dovie’s Theme — GitHub Dark Default Chrome theme"],
    ],
  },
  "AI provider": {
    icon: "ai-provider",
    section: "Maintenance",
    search: [
      ["ai-provider", "AI provider setup for OpenAI and compatible providers"],
      ["ai-provider-key", "AI provider API key and encrypted key sync"],
      ["ai-provider-model", "AI model"],
      ["ai-provider-tier", "AI service tier"],
      ["ai-provider-effort", "AI reasoning effort"],
    ],
  },
  "Extension manager": {
    icon: "extension-manager",
    section: "Maintenance",
    search: [
      ["extension-manager", "Search extensions, profiles, always-on and undo"],
    ],
  },
  "Extension ZIP export": {
    icon: "zip-export",
    section: "Maintenance",
    search: [
      [
        "extension-archive",
        "Export a versioned archive, CRX or Web Store listing",
      ],
    ],
  },
  Profiles: {
    icon: "profiles",
    section: "Maintenance",
    search: [
      [
        "settings-profiles",
        "Settings profiles, sharing, active profiles and override priority",
      ],
    ],
  },
  Backups: {
    icon: "backups",
    section: "Maintenance",
    search: [
      ["backup-settings", "Sync, import and export"],
      ["shortcut-backup", "Shortcut backup and recovery"],
    ],
  },
  "Site access": {
    icon: "site-access",
    section: "Maintenance",
    heading: "site-settings",
    search: [
      ["site-settings", "Site permissions and access"],
      ["page-markdown-access", "Allow multi-tab Markdown copy"],
    ],
  },
  Logs: {
    icon: "logs",
    section: "Maintenance",
    heading: "action-logs",
    search: [["action-logs", "Logs and errors"]],
  },
} as const satisfies Record<string, SettingsPageDetails>;

export type SettingsPage = keyof typeof settingsCatalog;
const pages = Object.keys(settingsCatalog) as SettingsPage[];
export const defaultOptionsPage = "Tab switching";

function isSettingsPage(page: string): page is SettingsPage {
  return Object.hasOwn(settingsCatalog, page);
}

export function settingsPage(page: SettingsPage): SettingsPageDetails {
  return settingsCatalog[page];
}

export const optionsSections = sections.map(
  (section) =>
    [
      section,
      pages.filter((page) => settingsPage(page).section === section),
    ] as const,
);

export const settings = pages.flatMap((page) => {
  const entries = settingsPage(page).search.map(([control, label]) => ({
    page,
    control,
    label,
  }));
  if (!entries.some(({ label }) => label === page))
    entries.unshift({ page, control: "", label: page });
  return entries;
});

export function optionsHash(page: string, control = "") {
  return "#" + encodeURIComponent(page + (control ? "|" + control : ""));
}

export function workflow(action: Result) {
  if (action.id === "go-home" || action.id === "page-scripts")
    return "Web tools";
  if (action.group === "Bookmarks") return "Bookmarks & reading";
  if (action.group === "Clipboard") return "Clipboard & capture";
  if (action.group === "Media") return "Media";
  if (action.group === "Tabs") return "Tabs & windows";
  return action.group;
}

export function optionsRoute(hash: string): {
  page: SettingsPage;
  control: string;
} {
  let target = "";
  let control = "";
  try {
    [target = "", control = ""] = decodeURIComponent(hash.slice(1)).split("|");
  } catch {
    return { page: defaultOptionsPage, control };
  }
  if (target === "Mods")
    target = control.startsWith("screenshot") ? "Screenshots" : "Features";
  if (target === "Appearance & navigation") target = "Appearance & controls";
  if (target === "Appearance & controls" && control === "layout")
    control = "action-order";
  if (target === "Appearance & controls")
    target = control === "popup-items" ? "Toolbar popup" : "Command palette";
  if (target === "Shortcuts")
    target =
      control === "shortcut-history"
        ? "Assignment history"
        : "Keyboard shortcuts";
  if (target === "Shortcut backup") {
    target = "Backups";
    control ||= "shortcut-backup";
  }
  if (target === "Interface backup" || target === "Sync & backup") {
    target = "Backups";
    control ||= "backup-settings";
  }
  if (target === "Page rules" && control === "script-explanations")
    return { page: "AI provider", control: "ai-provider" };
  if (target === "Features") target = defaultOptionsPage;
  return isSettingsPage(target)
    ? { page: target, control }
    : { page: defaultOptionsPage, control: "" };
}
