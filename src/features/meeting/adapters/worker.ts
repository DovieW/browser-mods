import {
  maxMeetingTranscript,
  meetingKey,
  meetingNotes,
  type MeetingState,
} from "../../../contracts/meeting";
import {
  AiHelperError,
  aiError,
  aiHost,
  aiPermission,
  aiRequest,
} from "../../../platform/chrome/ai-helper";
import type { BrowserPort } from "../../../platform/chrome/browser";
import type { OffscreenClient } from "../../../platform/chrome/offscreen";
import { meetingTabMenu } from "./menu";
import { readMeeting } from "./storage";

const encoder = new TextEncoder();

export function registerMeeting(api: BrowserPort, offscreen: OffscreenClient) {
  const page = api.runtime.getURL("meeting.html");
  const audioPage = api.runtime.getURL("offscreen.html");
  let pending = Promise.resolve<unknown>(undefined);
  let desktop: chrome.runtime.Port | undefined;
  let startedFrame: MeetingState["owner"];
  let checkedOwner = false;
  let summarizing = false;

  function queue<T>(task: () => Promise<T>) {
    const next = pending.then(task);
    pending = next.catch(() => undefined);
    return next;
  }
  async function write(value: MeetingState) {
    await api.storage.session.set({ [meetingKey]: value });
    startedFrame = value.phase === "complete" ? undefined : value.owner;
    checkedOwner = true;
  }
  async function change(
    id: string,
    modify: (state: MeetingState) => MeetingState,
  ) {
    return queue(async () => {
      const current = await readMeeting();
      if (current?.id !== id) return;
      const next = modify(current);
      await write(next);
      return next;
    });
  }
  async function finish(id: string, failure?: string) {
    await change(id, (state) => ({
      ...state,
      phase: "complete",
      ...(failure ? { failure } : {}),
    }));
  }
  async function append(id: string, text: string) {
    if (!text.trim()) return;
    const limit = aiError("transcript_limit");
    const next = await change(id, (state) => {
      const transcript = state.transcript
        ? state.transcript + "\n" + text
        : text;
      return encoder.encode(transcript).length > maxMeetingTranscript
        ? { ...state, failure: limit }
        : { ...state, transcript };
    });
    if (next?.failure === limit) await stop(id, false);
  }
  async function begin(
    source: MeetingState["source"],
    owner?: MeetingState["owner"],
  ) {
    if (!(await api.permissions.contains(aiPermission)))
      throw Error("Allow access to the desktop helper.");
    const ready = await aiRequest({ action: "ai-status" });
    if (source === "desktop" && !("desktop" in ready && ready.desktop === true))
      throw Error(
        "Desktop audio capture is available with the Kubuntu helper.",
      );
    return queue(async () => {
      if (await readMeeting())
        throw Error(
          "Copy and clear the current meeting before starting another.",
        );
      const state: MeetingState = {
        id: crypto.randomUUID(),
        source,
        phase: "starting",
        started: Date.now(),
        transcript: "",
        ...(owner ? { owner } : {}),
      };
      await api.storage.session.remove("mods.meeting.issue");
      await write(state);
      return state;
    });
  }
  async function stop(id: string, flush: boolean, failure?: string) {
    const state = await queue(async () => {
      const current = await readMeeting();
      if (
        current?.id !== id ||
        current.phase === "complete" ||
        current.phase === "finishing"
      )
        return;
      await write({
        ...current,
        phase: "finishing",
        ...(failure ? { failure } : {}),
      });
      return current;
    });
    if (!state) return;
    if (state.source === "desktop" && desktop) {
      try {
        desktop.postMessage({ action: "stop" });
        return;
      } catch {
        /* The helper already closed. */
      }
    }
    if (
      state.source === "tab" &&
      (await offscreen
        .send("meeting-stop", { id, flush }, false)
        .catch(() => undefined))
    )
      return;
    await finish(id, failure);
  }

  async function openPage(windowId: number) {
    await api.tabs.create({ url: page, windowId });
  }

  meetingTabMenu.register(async (_info, source) => {
    if (
      !source?.active ||
      source.incognito ||
      source.id === undefined ||
      !source.url ||
      source.pendingUrl
    )
      return;
    const owner = { id: source.id, url: source.url };
    let id: string | undefined;
    try {
      const current = await readMeeting();
      if (current) {
        await openPage(source.windowId);
        return;
      }
      const live = await api.tabs.get(owner.id);
      if (
        !live.active ||
        live.url !== owner.url ||
        live.incognito ||
        live.pendingUrl
      )
        return;
      const session = await begin("tab", owner);
      id = session.id;
      const streamId = await api.tabCapture.getMediaStreamId({
        targetTabId: owner.id,
      });
      const capture = await offscreen.send("meeting-start", { id, streamId });
      if (
        !capture ||
        typeof capture !== "object" ||
        !("ok" in capture) ||
        capture.ok !== true
      )
        throw new AiHelperError("capture_failed");
      const next = await change(id, (current) =>
        current.phase === "starting"
          ? { ...current, phase: "recording" }
          : current,
      );
      if (next?.phase !== "recording")
        await offscreen.send("meeting-stop", { id, flush: false }, false);
      await openPage(source.windowId);
    } catch (failure) {
      if (id) {
        await offscreen
          .send("meeting-stop", { id, flush: false }, false)
          .catch(() => undefined);
        await finish(
          id,
          failure instanceof AiHelperError
            ? failure.message
            : aiError("capture_failed"),
        );
      }
      if (!id && !(await readMeeting())) {
        const detail =
          failure instanceof AiHelperError
            ? failure.message
            : aiError("capture_failed");
        await api.storage.session.set({ "mods.meeting.issue": detail });
      }
      await openPage(source.windowId).catch(() => {});
    }
  });

  async function startDesktop() {
    const state = await begin("desktop");
    const id = state.id;
    try {
      const port = api.runtime.connectNative(aiHost);
      desktop = port;
      port.onMessage.addListener((message: unknown) => {
        if (!message || typeof message !== "object" || !("event" in message))
          return;
        switch (message.event) {
          case "started":
            void change(id, (current) =>
              current.phase === "starting"
                ? { ...current, phase: "recording" }
                : current,
            ).catch(() => {});
            break;
          case "transcript":
            if (
              "text" in message &&
              typeof message.text === "string" &&
              message.text.length <= 8000
            )
              void append(id, message.text).catch(() => {});
            break;
          case "error":
            void finish(
              id,
              aiError("code" in message ? message.code : undefined),
            ).catch(() => {});
            break;
          case "done":
            void finish(id).catch(() => {});
            break;
        }
      });
      port.onDisconnect.addListener(() => {
        const failure = api.runtime.lastError
          ? aiError("desktop_audio_unavailable")
          : undefined;
        if (desktop === port) desktop = undefined;
        void change(id, (current) =>
          current.phase === "complete"
            ? current
            : {
                ...current,
                phase: "complete",
                ...(failure ? { failure } : {}),
              },
        ).catch(() => {});
      });
      port.postMessage({ action: "meeting-desktop", protocol: 1 });
    } catch (failure) {
      await finish(id, aiError("helper_missing"));
      throw failure;
    }
  }

  async function transcribe(id: string, pcm: string) {
    const state = await readMeeting();
    if (
      !state ||
      state.id !== id ||
      state.source !== "tab" ||
      state.phase === "complete" ||
      !state.owner
    )
      return false;
    const live = await api.tabs.get(state.owner.id).catch(() => undefined);
    if (
      !live ||
      live.incognito ||
      live.pendingUrl ||
      live.url !== state.owner.url
    )
      return false;
    const response = await aiRequest({ action: "meeting-transcribe", pcm });
    if (
      "text" in response &&
      typeof response.text === "string" &&
      response.text.length <= 8000
    )
      await append(id, response.text);
    return true;
  }

  async function summarize() {
    const state = await readMeeting();
    if (summarizing || state?.phase !== "complete" || !state.transcript.trim())
      return;
    summarizing = true;
    try {
      const response = await aiRequest({
        action: "meeting-summarize",
        transcript: state.transcript,
      });
      const notes = meetingNotes.parse(
        "notes" in response ? response.notes : undefined,
      );
      await change(state.id, (current) => ({ ...current, notes }));
    } finally {
      summarizing = false;
    }
  }

  function checkOwner(id: number, source?: string) {
    if (checkedOwner && startedFrame?.id !== id) return;
    const operation = async () => {
      const state = await readMeeting();
      startedFrame = state?.phase === "complete" ? undefined : state?.owner;
      checkedOwner = true;
      if (state && startedFrame?.id === id && source !== startedFrame.url)
        await stop(state.id, false, aiError("capture_changed"));
    };
    void operation().catch(() => {});
  }
  api.tabs.onRemoved.addListener((id) => {
    checkOwner(id);
  });
  api.tabs.onUpdated.addListener((id, change, tab) => {
    if (change.url || change.status === "loading")
      checkOwner(id, change.url ?? tab.pendingUrl ?? tab.url);
  });

  api.runtime.onMessage.addListener((message: unknown, sender, respond) => {
    if (
      sender.id !== api.runtime.id ||
      sender.tab?.incognito ||
      !message ||
      typeof message !== "object" ||
      !("type" in message) ||
      typeof message.type !== "string" ||
      !message.type.startsWith("mods.meeting.")
    )
      return;
    const type = message.type;
    const request = message;
    async function action() {
      if (
        sender.url === audioPage &&
        !sender.tab &&
        "id" in request &&
        typeof request.id === "string"
      ) {
        if (
          type === "mods.meeting.chunk" &&
          "pcm" in request &&
          typeof request.pcm === "string" &&
          request.pcm.length <= 350_000
        )
          return { ok: await transcribe(request.id, request.pcm) };
        if (type === "mods.meeting.finished") {
          const code =
            "failure" in request && typeof request.failure === "string"
              ? request.failure
              : undefined;
          await finish(request.id, code);
          return { ok: true };
        }
      }
      if (sender.url?.split(/[?#]/, 1)[0] !== page || sender.frameId !== 0)
        return { error: "Open Meeting notes in a regular Chrome window." };
      if (type === "mods.meeting.status") {
        await aiRequest({ action: "ai-status" });
      } else if (type === "mods.meeting.desktop") {
        await startDesktop();
      } else if (type === "mods.meeting.stop") {
        const state = await readMeeting();
        if (state) await stop(state.id, true);
      } else if (type === "mods.meeting.summarize") {
        await summarize();
      } else if (type === "mods.meeting.clear") {
        await queue(async () => {
          if ((await readMeeting())?.phase === "complete")
            await api.storage.session.remove([
              meetingKey,
              "mods.meeting.issue",
            ]);
        });
      } else {
        return { error: "This meeting action is unavailable." };
      }
      return { ok: true };
    }
    void action().then(respond, (failure: unknown) => {
      respond({
        error:
          failure instanceof Error && failure.name === "Error"
            ? failure.message
            : aiError(undefined),
      });
    });
    return true;
  });
}
