import type { BookmarkPlacement } from "../../../contracts/quick-bookmark";

export type Result = {
  id: string;
  label: string;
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

export const optionsSections = {
  Features: [
    ...Object.values(featureRoutes).map(([, page]) => page),
    "Tab Discarder",
    "Link opening rules",
    "URL rules",
    "Page rules",
    "Copy root domain",
    "WebMCP inspector",
    "Virtual desktops",
    "Selection highlighting",
    "ChatGPT tabs",
    "Middle-click search",
    "Unicode domain warning",
  ],
  Shortcuts: ["Keyboard shortcuts", "Assignment history"],
  "Appearance & controls": ["Toolbar popup", "Command palette", "Chrome theme"],
  Maintenance: [
    "Extension manager",
    "Extension ZIP export",
    "Backups",
    "Site access",
    "Logs",
  ],
} as const;
export const defaultOptionsPage = featureRoutes.Tabs[1];

export function optionsHash(page: string, control = "") {
  return "#" + encodeURIComponent(page + (control ? "|" + control : ""));
}

export function workflow(action: Result) {
  if (action.id === "go-home") return "Web tools";
  if (action.group === "Bookmarks") return "Bookmarks & reading";
  if (action.group === "Clipboard") return "Clipboard & capture";
  if (action.group === "Media") return "Media";
  if (action.group === "Tabs") return "Tabs & windows";
  return action.group;
}

export const settings = [
  {
    label: "Move tabs to the left or right virtual desktop",
    page: "Virtual desktops",
    control: "virtual-desktop-moves",
  },
  {
    label: "YouTube background autoplay",
    page: "Media controls",
    control: "youtube-background-autoplay",
  },
  {
    label: "In-page alerts for long tasks and slow tabs",
    page: "Performance",
    control: "page-performance-alerts",
  },
  {
    label: "WebMCP tool notices, descriptions and inputs",
    page: "WebMCP inspector",
    control: "webmcp-settings",
  },
  {
    label: "Copy Root Domain from the link context menu",
    page: "Copy root domain",
    control: "copy-root-domain",
  },
  {
    label: "Search extensions, profiles, always-on and undo",
    page: "Extension manager",
    control: "extension-manager",
  },
  {
    label: "Export a versioned archive, CRX or Web Store listing",
    page: "Extension ZIP export",
    control: "extension-archive",
  },
  {
    label: "Site blocker, block images, external scripts and element rules",
    page: "Page rules",
    control: "page-rules",
  },
  {
    label: "Mute all tabs",
    page: "Media controls",
    control: "mute-all-tabs",
  },
  {
    label: "Performance dashboard, desktop alerts and tab profiler",
    page: "Performance",
    control: "performance-dashboard",
  },
  {
    label: "Unicode domain warning, allowed hostnames, and ignored characters",
    page: "Unicode domain warning",
    control: "domain-warning-settings",
  },
  {
    label: "Quick Bookmark search settings",
    page: "Quick Bookmark",
    control: "quick-bookmark-settings",
  },
  {
    label: "Instant Bookmark folder",
    page: "Quick Bookmark",
    control: "instant-bookmark-settings",
  },
  {
    label: "Tab Discarder",
    page: "Tab Discarder",
    control: "tab-discarder-settings",
  },
  {
    label: "Reload or activate tabs",
    page: "Tab Discarder",
    control: "tab-reload-actions",
  },
  {
    label: "Scheduled tab refresh",
    page: "Tab Discarder",
    control: "tab-refresh-schedules",
  },
  {
    label: "Review duplicate tabs",
    page: "Tab Discarder",
    control: "duplicate-tabs",
  },
  {
    label: "Middle-click search and search engines",
    page: "Middle-click search",
    control: "middle-click-search",
  },
  {
    label: "Open command palette",
    page: "Command palette",
    control: "launch-palette",
  },
  {
    label: "Command palette location",
    page: "Command palette",
    control: "placement",
  },
  {
    label: "Palette search mode",
    page: "Command palette",
    control: "searchMode",
  },
  {
    label: "Show disabled features in search",
    page: "Command palette",
    control: "includeDisabled",
  },
  {
    label: "Command palette action visibility and ordering",
    page: "Command palette",
    control: "action-order",
  },
  {
    label: "Choose and reorder toolbar popup items",
    page: "Toolbar popup",
    control: "popup-items",
  },
  {
    label: "Dovie’s Theme — GitHub Dark Default Chrome theme",
    page: "Chrome theme",
    control: "chrome-theme",
  },
  {
    label: "Keyboard shortcuts",
    page: "Keyboard shortcuts",
    control: "shortcut-settings",
  },
  {
    label: "Shortcut assignment history and recovery",
    page: "Assignment history",
    control: "shortcut-history",
  },
  {
    label: "Full-page capture shortcut",
    page: "Screenshots",
    control: "full-page-capture-method",
  },
  {
    label: "Screenshot URL label",
    page: "Screenshots",
    control: "screenshotLabelCorner",
  },
  ...(
    [
      ["screenshotLabelTextColor", "Screenshot URL text color"],
      ["screenshotLabelBackgroundColor", "Screenshot URL background color"],
      ["screenshotLabelFontSize", "Screenshot URL font size"],
      ["screenshotLabelPadding", "Screenshot URL padding"],
      ["screenshotLabelMaxLength", "Screenshot maximum URL length"],
    ] as const
  ).map(([control, label]) => ({ control, label, page: "Screenshots" })),
  {
    label: "Allow split screenshots",
    page: "Screenshots",
    control: "split-screenshots",
  },
  {
    label: "ChatGPT screenshot attachment, clipboard and activity window",
    page: "Screenshots",
    control: "chatgpt-screenshot",
  },
  {
    label: "Tab-switching behavior",
    page: "Tab switching",
    control: "tab-switching",
  },
  {
    label: "Choose where links open by domain and source page",
    page: "Link opening rules",
    control: "link-opening-rules",
  },
  {
    label: "Open new tabs in the background",
    page: "Link opening rules",
    control: "background-opening-settings",
  },
  {
    label: "Automatic URL redirects and query stripping",
    page: "URL rules",
    control: "url-rules",
  },
  {
    label: "Highlight selected text on websites",
    page: "Selection highlighting",
    control: "selection-highlight-settings",
  },
  {
    label: "ChatGPT responding indicator",
    page: "ChatGPT tabs",
    control: "chatgpt-activity-settings",
  },
  {
    label: "Desktop helper and RDP settings",
    page: "RDP download helper",
    control: "rdp-settings",
  },
  {
    label: "Enable or disable features",
    page: "Tab switching",
    control: "mod-settings",
  },
  {
    label: "Site permissions and access",
    page: "Site access",
    control: "site-settings",
  },
  {
    label: "Logs and errors",
    page: "Logs",
    control: "action-logs",
  },
  {
    label: "Sync, import and export",
    page: "Backups",
    control: "backup-settings",
  },
  {
    label: "Shortcut backup and recovery",
    page: "Backups",
    control: "shortcut-backup",
  },
];

export function optionsRoute(hash: string) {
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
  if (target === "Features") target = defaultOptionsPage;
  const valid = Object.values(optionsSections).some((children) =>
    children.some((page) => page === target),
  );
  return {
    page: valid ? target : defaultOptionsPage,
    control: valid ? control : "",
  };
}
