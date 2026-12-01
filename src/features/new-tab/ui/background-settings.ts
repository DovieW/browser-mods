import {
  defaultBackground,
  parseBackground,
  type BackgroundSettings,
} from "../domain/background";
import { animateLogos, drawLogos } from "./color-wave";

const preferenceKey = "new-tab-background";
const presets: Record<string, Partial<BackgroundSettings>> = {
  "soft-wave": {
    mode: "wave",
    speed: "normal",
    repeat: true,
    restart: 0.35,
    width: 21,
    logoSpacing: "balanced",
  },
  "quick-blink": {
    mode: "blink",
    speed: "fast",
    repeat: true,
    restart: 2,
    width: 21,
    logoSpacing: "balanced",
  },
  "quiet-logos": {
    mode: "still",
    speed: "normal",
    repeat: false,
    restart: 0.35,
    width: 21,
    logoSpacing: "sparse",
  },
};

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
  form: HTMLFormElement,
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

  function syncForm() {
    const style = form.querySelector<HTMLSelectElement>("[name=preset]");
    if (style) {
      const active = Object.entries(presets).find(([, preset]) =>
        Object.entries(preset).every(
          ([key, value]) => settings[key as keyof BackgroundSettings] === value,
        ),
      );
      style.value = active?.[0] ?? "custom";
    }
    for (const [key, value] of Object.entries(settings)) {
      const field = form.elements.namedItem(key);
      if (field instanceof HTMLInputElement && field.type === "checkbox")
        field.checked = value === true;
      else if (
        field instanceof HTMLInputElement ||
        field instanceof HTMLSelectElement
      )
        field.value = String(value);
    }
    for (const group of form.querySelectorAll<HTMLElement>(
      "[data-background-fields]",
    ))
      group.hidden = group.dataset.backgroundFields !== settings.type;
    const fields = form.querySelector<HTMLElement>("[data-motion-fields]");
    const wave = form.querySelector<HTMLElement>("[data-wave-field]");
    const restart = form.querySelector<HTMLElement>("[data-repeat-field]");
    if (fields) fields.hidden = settings.mode === "still";
    if (wave) wave.hidden = settings.mode !== "wave";
    if (restart) restart.hidden = !settings.repeat;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
  });
  form.addEventListener("change", (event) => {
    const data = new FormData(form);
    const values = Object.fromEntries(data);
    const preset = values.preset;
    settings = parseBackground({
      ...values,
      repeat: data.has("repeat"),
      ...(event.target instanceof HTMLSelectElement &&
      event.target.name === "preset" &&
      typeof preset === "string"
        ? presets[preset]
        : {}),
    });
    try {
      localStorage.setItem(preferenceKey, JSON.stringify(settings));
    } catch {
      // This tab can still apply the new settings.
    }
    syncForm();
    syncArtwork();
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
    syncForm();
    syncArtwork();
  });
  syncForm();
  syncArtwork();
}
