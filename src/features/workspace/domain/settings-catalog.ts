import type { ModIconName } from "../../../ui/mod-icon-names";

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
    icon: "voice-notes",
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
      ["pause-restored-tabs", "Pause restored tabs at Chrome startup"],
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
  "Website time": {
    icon: "website-time",
    section: "Features",
    search: [
      [
        "website-time",
        "Record website time and hostnames in local ActivityWatch",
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
        "URL redirects, query cleanup, running rules on open tabs, load immediately on restore",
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
      ["ai-provider-conversations", "Conversations base URL for AI Assistant"],
      ["ai-provider-key", "AI provider API key and encrypted key sync"],
      ["ai-provider-model", "AI task model and model list"],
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
export const settingsPages = Object.keys(settingsCatalog) as SettingsPage[];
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
      settingsPages.filter((page) => settingsPage(page).section === section),
    ] as const,
);

export const settings = settingsPages.flatMap((page) => {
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

export const settingsHelp = {
  "Tab switching":
    "Controls how last-tab and recent-tab shortcuts traverse tabs and windows. Empty New Tabs can be cleaned up within the window or group.",
  Screenshots:
    "Capture the visible tab or an entire page. Fast capture uses the browser; scroll and stitch visits the page in sections. Choose URL labeling, output, and ChatGPT attachment behavior here.",
  "Quick Bookmark":
    "Save and find bookmarks through the palette. Instant Bookmark uses a preselected folder. Chrome bookmark access is required.",
  "Media controls":
    "Mute tabs without pausing them, pause media, and control whether YouTube starts playing in background tabs.",
  "Playback Speed":
    "Set a default and preferred speed, change speed or seek with shortcuts, and override or disable the controller by site.",
  "Video saving":
    "Save eligible direct video files or HLS streams from the page's video menu. Availability depends on the source and stream format.",
  "Voice note transcripts":
    "Transcribes voice notes in the open WhatsApp Web or Google Messages conversation. Each site has separate settings. New incoming notes can be transcribed automatically when enabled; saved transcripts stay on this device.",
  "Meeting notes":
    "Record and transcribe meeting audio through the side panel and desktop helper. Use the recording controls to choose sources, stop recording, and generate summaries.",
  "RDP download helper":
    "Can download an RDP file after the configured portal flow reaches its desktop page. Automatic downloads and foreground-only behavior are configurable.",
  Performance:
    "The dashboard shows browser events, tab inventory, recording status, and the tab profiler. Tab-load protection queues loads when the configured limit is reached. Page alerts can flag slow tabs.",
  "Website time":
    "Opt in per Chrome profile on Kubuntu to record hostname-only time in local ActivityWatch. Test the connection and disable the ActivityWatch Web Watcher before enabling. See the Browser view in ActivityWatch.",
  "Tab Discarder":
    "Unload a tab's contents while keeping its tab open. Filter the inventory and review selected targets. Active, pinned, and audible tabs are protected by default.",
  Rules:
    "Test a URL to see how current link-opening, navigation, pin, and Page rules would apply. The preview uses current grants and does not navigate.",
  "Link opening rules":
    "Choose how links open by destination and source, including the current tab, foreground, or background. More specific source rules win within a profile.",
  "URL rules":
    "Redirect navigation, remove query parameters, set tab titles, and replace favicons. A rule can also run on open tabs or when a matching tab becomes active.",
  "Pin rules":
    "Pin matching tabs by hostname or URL. Rules can apply on navigation, on activation, or manually to open tabs.",
  "Page rules":
    "Block sites, images, or exact external script URLs, style selected elements, and protect key combinations. Page Scripts inspects the source tab and can prefill an exact script block.",
  "Copy root domain":
    "Use the link context menu to copy the registrable domain. Handles public and private suffixes.",
  "Dark mode":
    "Uses a site's own theme when available, with optional AI discovery and Dark Reader for bright sites. Site access and feature settings control what runs.",
  "B&H search":
    "Find a product on B&H from selected product text or a model number through Chrome's context menu.",
  "WebMCP inspector":
    "Inspect WebMCP tools declared by the current website. The site supplies tool descriptions and input schemas; inspect them in the WebMCP panel.",
  "Virtual desktops":
    "Move the active tab to a browser window on an adjacent virtual desktop. Requires the desktop helper and a matching destination window.",
  "Selection highlighting":
    "Highlight occurrences of selected text on allowed websites. The feature can be turned off or scoped by site.",
  "ChatGPT tabs":
    "Shows a responding indicator for ChatGPT conversations and clears it when generation ends or the observer is disabled.",
  "Middle-click search":
    "Search selected text with middle-click using a configured search engine. Site rules can preserve the site's normal behavior.",
  "Unicode domain warning":
    "Warns about potentially confusing Unicode hostnames. There are session exceptions and exact-host exceptions.",
  "Keyboard shortcuts":
    "View assigned keys and open Chrome's shortcut editor. Chrome owns assignment; Browser Mods can track desired keys.",
  "Assignment history":
    "Review previous shortcut assignments and recover a desired assignment from device history.",
  "Toolbar popup":
    "Choose the popup width, add or reorder commands and mini views, and control whether a view starts expanded.",
  "Command palette":
    "Choose whether it opens centered on the page or in the toolbar. Configure its search and command visibility.",
  "Chrome theme":
    "Install the companion Chrome theme through its settings page.",
  "AI provider":
    "Add model IDs for the provider and choose the task model for Page Scripts. The AI Assistant sidebar can remember a separate model. Set the task model’s default service tier and reasoning effort here. The sidebar also has separate controls for these defaults. Compatible gateways can use a separate Conversations base URL for the sidebar on this device. The sidebar uses Responses, Conversations, and Programmatic Tool Calling.",
  "Extension manager":
    "Search installed extensions and manage presets and profiles. The manager provides undo for supported operations.",
  "Extension ZIP export":
    "Export an installed extension as an archive or from a supported store source. Use the export screen to review available formats.",
  Profiles:
    "Rules and eligible preferences are profile-scoped. This browser chooses enabled profiles and an optional override. Profiles are device-only until shared.",
  Backups:
    "Export or restore settings and shortcut backups from the maintenance screen. Profile recovery snapshots are separate from assignment history.",
  "Site access":
    "Review host grants, see which mods use them, and revoke access. Saved rules are preserved when access is revoked.",
  Logs: "Review recent Browser Mods command outcomes and errors. The device log keeps up to 200 events for seven days.",
} satisfies Record<SettingsPage, string>;
