import {
  defaultBackground,
  parseBackground,
  type BackgroundSettings,
} from "../domain/background";
import { localDayNumber } from "../domain/quote";
import { animateLogos, drawLogos, type LogoAtlas } from "./color-wave";
import { mountLogoCaption } from "./logo-caption";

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
  settingsButton: HTMLButtonElement,
) {
  const parent = sheet.parentElement;
  if (!parent) return;
  const artwork = parent;
  const hideLogoCaption = mountLogoCaption(sheet);
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  const tabSeed = Math.floor(Math.random() * 0x100000000);
  let settings = readSettings();
  let displayedDay: number | undefined;
  let expandedAtlas: LogoAtlas | undefined;
  let requestedExpandedAtlas = false;
  let paused = false;
  let marks: ReturnType<typeof drawLogos> = [];
  let animations: Animation[] = [];
  let frame = 0;
  let loading = false;
  let panelReady = false;
  let openOnReady = false;
  let renderPanel: ((value: BackgroundSettings) => void) | undefined;

  function syncMotion() {
    for (const animation of animations) animation.cancel();
    animations = [];
    for (const highlight of sheet.querySelectorAll(".logo-highlight"))
      highlight.remove();
    const showMotion =
      settings.type === "logos" && settings.mode !== "still" && motion.matches;
    toggle.hidden = !showMotion;
    if (showMotion && !paused && !document.hidden)
      animations = animateLogos(marks, settings);
  }

  function syncArtwork() {
    hideLogoCaption();
    document.documentElement.dataset.backgroundColor = settings.color;
    artwork.dataset.background = settings.type;
    artwork.dataset.dotSpacing = settings.dotSpacing;
    artwork.dataset.dotContrast = settings.dotContrast;
    artwork.toggleAttribute("data-color-on-hover", settings.logoHoverColor);
    if (settings.type === "logos") {
      const day = localDayNumber(new Date());
      displayedDay = day;
      const seed = settings.logoCadence === "daily" ? day : tabSeed;
      marks = drawLogos(
        sheet,
        settings,
        settings.rotateLogos ? seed : undefined,
        settings.expandedLogos ? expandedAtlas : undefined,
      );
      if (settings.expandedLogos && !requestedExpandedAtlas) {
        requestedExpandedAtlas = true;
        void import("./expanded-logos")
          .then(async ({ expandedLogos }) => {
            const image = new Image();
            image.src = expandedLogos.image;
            await image.decode();
            expandedAtlas = expandedLogos;
            if (settings.type === "logos" && settings.expandedLogos)
              syncArtwork();
          })
          .catch(() => {
            // The regular catalog is already visible if the optional artwork fails.
          });
      }
    } else {
      marks = [];
      sheet.replaceChildren();
    }
    syncMotion();
  }

  function showPreparedPanel() {
    panelReady = true;
    settingsButton.removeAttribute("aria-busy");
    if (openOnReady && document.activeElement === settingsButton)
      settingsButton.click();
  }

  settingsButton.addEventListener("click", (event) => {
    if (panelReady) return;
    event.preventDefault();
    openOnReady = !openOnReady;
    if (loading) return;
    const container = panel.querySelector<HTMLElement>("#background-settings");
    if (!container) return;
    loading = true;
    settingsButton.setAttribute("aria-busy", "true");
    void import("./background-controls")
      .then(
        ({ mountBackgroundControls }) => {
          renderPanel = mountBackgroundControls(
            container,
            panel,
            showPreparedPanel,
            (patch) => {
              settings = parseBackground({ ...settings, ...patch });
              try {
                localStorage.setItem(preferenceKey, JSON.stringify(settings));
              } catch {
                // The panel can still apply preferences to this tab.
              }
              renderPanel?.(settings);
              syncArtwork();
            },
          );
          renderPanel(settings);
        },
        () => {
          container.textContent =
            "Background settings couldn’t load. Reopen this tab to try again.";
          container.classList.add("background-load-error");
          showPreparedPanel();
        },
      )
      .finally(() => {
        loading = false;
      });
  });
  settingsButton.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panelReady) openOnReady = false;
  });

  toggle.addEventListener("click", () => {
    paused = !paused;
    toggle.toggleAttribute("data-paused", paused);
    const label = paused
      ? "Play background animation"
      : "Pause background animation";
    toggle.setAttribute("aria-label", label);
    toggle.title = label;
    syncMotion();
  });
  motion.addEventListener("change", syncMotion);
  document.addEventListener("visibilitychange", syncMotion);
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
  return (now: Date) => {
    if (
      !document.hidden &&
      settings.type === "logos" &&
      settings.rotateLogos &&
      settings.logoCadence === "daily" &&
      localDayNumber(now) !== displayedDay
    )
      syncArtwork();
  };
}
