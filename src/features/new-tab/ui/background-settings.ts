import {
  defaultBackground,
  parseBackground,
  type BackgroundSettings,
} from "../domain/background";
import { animateLogos, drawLogos } from "./color-wave";

const preferenceKey = "new-tab-background";
function readSettings(): BackgroundSettings {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem(preferenceKey) ?? "null",
    );
    if (saved && typeof saved === "object")
      return parseBackground(Object.fromEntries(Object.entries(saved)));
  } catch {
    // The controls still work for this tab if local preferences are unavailable.
  }
  return defaultBackground;
}

export function mountBackground(
  sheet: HTMLElement,
  panel: HTMLElement,
  toggle: HTMLButtonElement,
) {
  const parent = sheet.parentElement;
  if (!parent) return;
  const artwork = parent;
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  let settings = readSettings();
  let paused = false;
  let animations: Animation[] = [];
  let frame = 0;
  let loading = false;
  let renderPanel: ((value: BackgroundSettings) => void) | undefined;

  function syncArtwork() {
    for (const animation of animations) animation.cancel();
    animations = [];
    const showMotion =
      settings.type === "logos" && settings.mode !== "still" && motion.matches;
    toggle.hidden = !showMotion;
    artwork.dataset.background = settings.type;
    artwork.dataset.dotSpacing = settings.dotSpacing;
    artwork.dataset.dotContrast = settings.dotContrast;
    artwork.dataset.tone = settings.tone;
    if (settings.type !== "logos") {
      sheet.replaceChildren();
      return;
    }
    const marks = drawLogos(sheet, settings);
    if (showMotion && !paused && !document.hidden)
      animations = animateLogos(marks, settings);
  }

  panel.addEventListener("toggle", () => {
    if (!panel.matches(":popover-open") || loading || renderPanel) return;
    const container = panel.querySelector<HTMLElement>("#background-settings");
    if (!container) return;
    loading = true;
    void import("./background-controls")
      .then(
        ({ mountBackgroundControls }) => {
          renderPanel = mountBackgroundControls(container, panel, (patch) => {
            settings = parseBackground({ ...settings, ...patch });
            try {
              localStorage.setItem(preferenceKey, JSON.stringify(settings));
            } catch {
              // The panel can still apply preferences to this tab.
            }
            renderPanel?.(settings);
            syncArtwork();
          });
          renderPanel(settings);
        },
        () => {
          container.textContent = "Background settings couldn’t load.";
        },
      )
      .finally(() => {
        loading = false;
      });
  });

  toggle.addEventListener("click", () => {
    paused = !paused;
    toggle.toggleAttribute("data-paused", paused);
    const label = paused
      ? "Play background animation"
      : "Pause background animation";
    toggle.setAttribute("aria-label", label);
    toggle.title = label;
    syncArtwork();
  });
  motion.addEventListener("change", syncArtwork);
  document.addEventListener("visibilitychange", syncArtwork);
  window.addEventListener("resize", () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(syncArtwork);
  });
  window.addEventListener("storage", (event) => {
    if (event.key !== preferenceKey) return;
    settings = readSettings();
    renderPanel?.(settings);
    syncArtwork();
  });
  syncArtwork();
}
