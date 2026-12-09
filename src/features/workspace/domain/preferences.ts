import {
  captureModes,
  captureOutputs,
  type CaptureMode,
  type CaptureOutput,
} from "../../../contracts/full-page-screenshot";
import {
  parseScreenshotLabel,
  screenshotLabelDefaults,
} from "../../../core/clipboard/screenshot-label";
import { commands } from "../../../core/actions/catalog";
import { chatgptMarkdownCommands } from "../../../contracts/chatgpt-markdown";
import {
  chatgptActivitySeconds,
  chatgptDefaults,
} from "../../../contracts/chatgpt-screenshot";

import { isPopupTool, type PopupModes } from "./popup-tools";

const sections = [
  "Tabs",
  "Clipboard",
  "Media",
  "Bookmarks",
  "Performance",
] as const;
export type Section = (typeof sections)[number];
export const popupWidths = [400, 520, 640, 800] as const;
type PopupWidth = (typeof popupWidths)[number];
export function parsePopupWidth(value: unknown): PopupWidth {
  return popupWidths.find((width) => width === value) ?? 520;
}

export const preferenceDefaults = {
  popupWidth: parsePopupWidth(undefined),
  layout: "favorites" as const,
  placement: "centered" as const,
  searchMode: "scoped" as const,
  includeDisabled: false,
  bookmarkSearchUrls: false,
  ...screenshotLabelDefaults,
  ...chatgptDefaults,
  fullPageMode: "fast" as CaptureMode,
  fullPageOutput: "actions" as CaptureOutput,
  pins: ["copy-url", "copy-screenshot", "switch-to-last-tab", "pause-all-tabs"],
  popupItems: [] as string[],
  popupModes: {} as PopupModes,
  hidden: [] as string[],
  order: [] as string[],
  sections: [...sections] as string[],
  disabled: [] as string[],
};
export type Preferences = Omit<
  typeof preferenceDefaults,
  "layout" | "placement" | "searchMode"
> & {
  layout: "favorites" | "commands" | "sections";
  placement: "toolbar" | "centered";
  searchMode: "scoped" | "everything" | "commands";
};
export function parsePreferences(value: unknown): Preferences {
  const p: Preferences = { ...preferenceDefaults };
  if (!value || typeof value !== "object" || Array.isArray(value)) return p;
  for (const key of ["layout", "placement", "searchMode"] as const) {
    const choices = {
      layout: ["favorites", "commands", "sections"],
      placement: ["toolbar", "centered"],
      searchMode: ["scoped", "everything", "commands"],
    }[key];
    if (key in value) {
      const v: unknown = Reflect.get(value, key);
      if (typeof v === "string" && choices.includes(v))
        Object.assign(p, { [key]: v });
    }
  }
  if ("popupWidth" in value) p.popupWidth = parsePopupWidth(value.popupWidth);
  if ("includeDisabled" in value && typeof value.includeDisabled === "boolean")
    p.includeDisabled = value.includeDisabled;
  if (
    "bookmarkSearchUrls" in value &&
    typeof value.bookmarkSearchUrls === "boolean"
  )
    p.bookmarkSearchUrls = value.bookmarkSearchUrls;
  Object.assign(p, parseScreenshotLabel(value));
  const mode =
    "fullPageMode" in value
      ? captureModes.find((entry) => entry === value.fullPageMode)
      : undefined;
  const output =
    "fullPageOutput" in value
      ? captureOutputs.find((entry) => entry === value.fullPageOutput)
      : undefined;
  if (mode) p.fullPageMode = mode;
  if (output) p.fullPageOutput = output;
  if (
    "chatgptCopyClipboard" in value &&
    typeof value.chatgptCopyClipboard === "boolean"
  )
    p.chatgptCopyClipboard = value.chatgptCopyClipboard;
  if (
    "chatgptActivitySeconds" in value &&
    chatgptActivitySeconds(value.chatgptActivitySeconds)
  )
    p.chatgptActivitySeconds = value.chatgptActivitySeconds;
  for (const key of [
    "pins",
    "popupItems",
    "hidden",
    "order",
    "sections",
    "disabled",
  ] as const) {
    if (key in value) {
      const v: unknown = Reflect.get(value, key);
      if (
        Array.isArray(v) &&
        v.length <= 200 &&
        v.every((x: unknown) => typeof x === "string" && x.length <= 100)
      )
        p[key] = [...new Set(v as string[])].filter(
          (id) =>
            key !== "popupItems" ||
            isPopupTool(id) ||
            (id !== "open-palette" && Object.hasOwn(commands, id)),
        );
    }
  }
  if (
    "popupModes" in value &&
    value.popupModes &&
    typeof value.popupModes === "object" &&
    !Array.isArray(value.popupModes)
  ) {
    p.popupModes = {};
    for (const [id, mode] of Object.entries(value.popupModes) as [
      string,
      unknown,
    ][]) {
      if (isPopupTool(id) && (mode === "compact" || mode === "expanded"))
        p.popupModes[id] = mode;
    }
  }
  return p;
}
export function actionSection(id: string): Section {
  if (id === "open-performance" || id === "profile-current-tab")
    return "Performance";
  if (
    id === "save-bookmark" ||
    id === "open-bookmark" ||
    id === "instant-bookmark"
  )
    return "Bookmarks";
  return id.startsWith("copy-") || id === chatgptMarkdownCommands.download
    ? "Clipboard"
    : id === "pause-all-tabs" ||
        id === "mute-all-tabs" ||
        id === "toggle-tab-mono"
      ? "Media"
      : "Tabs";
}
export function validatePreferences(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const normalized = parsePreferences(value);
  return (
    Object.keys(normalized).every(
      (k) =>
        ((k === "popupWidth" ||
          k === "popupItems" ||
          k === "popupModes" ||
          k === "bookmarkSearchUrls" ||
          k === "fullPageMode" ||
          k === "fullPageOutput" ||
          Object.hasOwn(chatgptDefaults, k) ||
          Object.hasOwn(screenshotLabelDefaults, k)) &&
          !Object.hasOwn(value, k)) ||
        (Object.hasOwn(value, k) &&
          JSON.stringify(Reflect.get(value, k)) ===
            JSON.stringify(Reflect.get(normalized, k))),
    ) &&
    Object.keys(value).every(
      (k) =>
        Object.hasOwn(normalized, k) ||
        (k === "showScreenshotUrl" &&
          typeof Reflect.get(value, k) === "boolean"),
    )
  );
}
