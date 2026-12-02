import * as z from "zod/mini";
import { parseBookmarkRequest, type BookmarkRequest } from "./quick-bookmark";
import { parseDiscardPlan, type DiscardPlan } from "./tab-discard";
import {
  youtubeBookmarkRequest,
  type YouTubeBookmarkRequest,
} from "./youtube-bookmark";

type WorkerMessage =
  | { target: "background"; type: "bookmark"; request: BookmarkRequest }
  | {
      target: "background";
      type: "youtube-bookmark";
      request: YouTubeBookmarkRequest;
    }
  | { target: "background"; type: "discard-tabs"; plan: DiscardPlan }
  | { target: "background"; type: "run-command"; command: string }
  | {
      target: "background";
      type: "tab-group-action";
      groupId: number;
      windowId: number;
      action: "jump" | "new-tab";
    }
  | {
      target: "background";
      type: "focus-tab" | "mute-tab" | "pause-tab";
      tabId: number;
    };
const runCommandMessage = z.object({
  target: z.literal("background"),
  type: z.literal("run-command"),
  command: z.string().check(z.maxLength(100)),
});
const groupMessage = z.object({
  target: z.literal("background"),
  type: z.literal("tab-group-action"),
  groupId: z.int().check(z.minimum(0)),
  windowId: z.int().check(z.minimum(0)),
  action: z.literal(["jump", "new-tab"]),
});

export function parseWorkerMessage(value: unknown): WorkerMessage | null {
  if (
    !value ||
    typeof value !== "object" ||
    !("target" in value) ||
    value.target !== "background" ||
    !("type" in value)
  )
    return null;
  if (value.type === "bookmark" && "request" in value) {
    const request = parseBookmarkRequest(value.request);
    return request ? { target: "background", type: "bookmark", request } : null;
  }
  if (value.type === "youtube-bookmark" && "request" in value) {
    const parsed = youtubeBookmarkRequest.safeParse(value.request);
    return parsed.success
      ? { target: "background", type: "youtube-bookmark", request: parsed.data }
      : null;
  }
  if (value.type === "discard-tabs" && "plan" in value) {
    const plan = parseDiscardPlan(value.plan);
    return plan ? { target: "background", type: "discard-tabs", plan } : null;
  }
  if (value.type === "run-command") {
    const parsed = runCommandMessage.safeParse(value);
    return parsed.success ? parsed.data : null;
  }
  if (value.type === "tab-group-action") {
    const parsed = groupMessage.safeParse(value);
    return parsed.success ? parsed.data : null;
  }
  if (
    (value.type === "focus-tab" ||
      value.type === "mute-tab" ||
      value.type === "pause-tab") &&
    "tabId" in value &&
    typeof value.tabId === "number" &&
    Number.isSafeInteger(value.tabId) &&
    value.tabId >= 0
  )
    return { target: "background", type: value.type, tabId: value.tabId };
  return null;
}
