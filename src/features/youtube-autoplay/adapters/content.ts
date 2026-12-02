import { createPlaybackGate } from "../domain/gate";
import { youtubeAutoplay } from "./settings";

const control =
  ".ytp-play-button, .ytp-large-play-button, .ytp-cued-thumbnail-overlay, .html5-video-player video";

export function startYouTubeAutoplay() {
  const events = new AbortController();
  const { signal } = events;
  function watchId() {
    return location.pathname === "/watch"
      ? new URLSearchParams(location.search).get("v")
      : null;
  }

  let key = watchId();
  let gate = createPlaybackGate(0, true);
  let blocked: HTMLVideoElement | undefined;
  let port: chrome.runtime.Port | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;

  function closeGateConnection() {
    clearTimeout(deadline);
    deadline = undefined;
    const previous = port;
    port = undefined;
    previous?.disconnect();
  }
  function connect(startedAt: number) {
    closeGateConnection();
    gate = createPlaybackGate(startedAt, true);
    const connection = chrome.runtime.connect({ name: "mods.youtubePlayback" });
    const startedHidden = document.hidden;
    port = connection;
    connection.onMessage.addListener((report: unknown) => {
      if (
        port !== connection ||
        !report ||
        typeof report !== "object" ||
        !("active" in report) ||
        typeof report.active !== "boolean"
      )
        return;
      if (report.active) {
        if ("initial" in report && report.initial === true && !startedHidden)
          gate.deliberatePlay();
        if (gate.select(performance.now())) resume();
        closeGateConnection();
      } else {
        deadline ??= setTimeout(
          closeGateConnection,
          Math.max(0, 3000 - (performance.now() - startedAt)),
        );
      }
    });
    connection.onDisconnect.addListener(() => {
      if (port !== connection) return;
      port = undefined;
      clearTimeout(deadline);
      deadline = undefined;
      if (
        !document.hidden &&
        (!startedHidden || gate.select(performance.now()))
      ) {
        gate.deliberatePlay();
        resume();
      }
    });
  }

  function route() {
    const next = watchId();
    if (key === next) return;
    const continuing = key !== null && gate.continuesInBackground();
    key = next;
    blocked = undefined;
    if (key && !continuing) connect(performance.now());
    else closeGateConnection();
  }

  function capture(event: Event) {
    route();
    if (!key || !(event.target instanceof HTMLVideoElement)) return;
    if (gate.shouldPlay()) gate.startedPlaying();
    else {
      blocked = event.target;
      event.target.pause();
    }
  }
  function resume() {
    const media = blocked;
    blocked = undefined;
    if (media?.isConnected) void media.play().catch(() => {});
  }
  function user(event: Event) {
    if (!event.isTrusted || document.hidden) return;
    route();
    if (!key) return;
    const target = event.target instanceof Element ? event.target : undefined;
    if (target?.closest("input, textarea, [contenteditable], select")) return;
    const valid =
      event.type === "click"
        ? target?.closest(control)
        : event instanceof KeyboardEvent &&
          !event.altKey &&
          !event.ctrlKey &&
          !event.metaKey &&
          (event.key.toLowerCase() === "k" ||
            ((event.key === " " || event.key === "Enter") &&
              target?.closest(".html5-video-player")));
    if (valid) {
      gate.deliberatePlay();
      blocked = undefined;
      closeGateConnection();
    }
  }
  function dispose() {
    if (!document.hidden) resume();
    closeGateConnection();
    unwatch();
    events.abort();
  }
  const unwatch = youtubeAutoplay.onDisabled(dispose);
  document.addEventListener("play", capture, { capture: true, signal });
  document.addEventListener("playing", capture, { capture: true, signal });
  document.addEventListener("click", user, { capture: true, signal });
  document.addEventListener("keydown", user, { capture: true, signal });
  document.addEventListener("yt-navigate-finish", route, { signal });
  navigation.addEventListener("currententrychange", route, { signal });
  window.addEventListener(
    "pagehide",
    (event) => {
      if (!event.persisted) dispose();
    },
    { signal },
  );
  if (key) connect(0);
}
