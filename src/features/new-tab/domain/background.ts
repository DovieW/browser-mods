export const defaultBackground = {
  type: "logos",
  mode: "wave",
  speed: "normal",
  repeat: true,
  restart: 0.35,
  width: 21,
  logoSpacing: "balanced",
  dotSpacing: "balanced",
  dotContrast: "soft",
  tone: "midnight",
} as const;

export function parseBackground(values: Record<string, unknown>) {
  function option<T extends string>(
    key: keyof typeof defaultBackground,
    choices: readonly T[],
    fallback: T,
  ): T {
    return choices.find((choice) => choice === values[key]) ?? fallback;
  }

  function number(key: "width" | "restart", min: number, max: number) {
    const raw = values[key];
    const value = typeof raw === "string" && raw.trim() ? Number(raw) : raw;
    return typeof value === "number" && Number.isFinite(value)
      ? Math.min(max, Math.max(min, value))
      : defaultBackground[key];
  }

  return {
    type: option("type", ["logos", "dots", "plain"], defaultBackground.type),
    mode: option("mode", ["wave", "blink", "still"], defaultBackground.mode),
    speed: option("speed", ["slow", "normal", "fast"], defaultBackground.speed),
    repeat:
      typeof values.repeat === "boolean"
        ? values.repeat
        : defaultBackground.repeat,
    restart: number("restart", 0, 20),
    width: number("width", 8, 50),
    logoSpacing: option(
      "logoSpacing",
      ["dense", "balanced", "sparse"],
      defaultBackground.logoSpacing,
    ),
    dotSpacing: option(
      "dotSpacing",
      ["dense", "balanced", "sparse"],
      defaultBackground.dotSpacing,
    ),
    dotContrast: option(
      "dotContrast",
      ["soft", "strong"],
      defaultBackground.dotContrast,
    ),
    tone: option(
      "tone",
      ["midnight", "graphite", "navy"],
      defaultBackground.tone,
    ),
  };
}

export type BackgroundSettings = ReturnType<typeof parseBackground>;
