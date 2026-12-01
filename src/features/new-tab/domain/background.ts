const spacingChoices = [
  ["very-dense", "Very close"],
  ["dense", "Close"],
  ["balanced", "Balanced"],
  ["sparse", "Wide"],
  ["very-sparse", "Very wide"],
] as const;

export const backgroundChoices = {
  type: [
    ["logos", "Logos"],
    ["dots", "Dotted"],
    ["plain", "Plain"],
  ],
  mode: [
    ["wave", "Wave"],
    ["blink", "Blink"],
    ["still", "Still"],
  ],
  speed: [
    ["very-slow", "Very slow"],
    ["slow", "Slow"],
    ["normal", "Normal"],
    ["fast", "Fast"],
    ["very-fast", "Very fast"],
  ],
  logoSize: [
    ["tiny", "Tiny"],
    ["small", "Small"],
    ["medium", "Medium"],
    ["large", "Large"],
    ["very-large", "Very large"],
  ],
  logoSpacing: spacingChoices,
  dotSpacing: spacingChoices,
  dotContrast: [
    ["very-soft", "Very soft"],
    ["soft", "Soft"],
    ["medium", "Medium"],
    ["strong", "Strong"],
    ["very-strong", "Very strong"],
  ],
  tone: [
    ["midnight", "Midnight"],
    ["graphite", "Graphite"],
    ["navy", "Navy"],
    ["slate", "Slate"],
    ["ink", "Ink"],
  ],
} as const;

export const defaultBackground = {
  type: "logos",
  mode: "blink",
  speed: "very-slow",
  repeat: true,
  restart: 0.35,
  width: 21,
  logoSize: "very-large",
  logoSpacing: "sparse",
  logoHoverColor: true,
  logoLinks: true,
  dotSpacing: "balanced",
  dotContrast: "soft",
  tone: "midnight",
} as const;

export function parseBackground(values: Record<string, unknown>) {
  function option<T extends string>(
    key: keyof typeof backgroundChoices,
    choices: readonly (readonly [T, string])[],
    fallback: T,
  ): T {
    return choices.find(([choice]) => choice === values[key])?.[0] ?? fallback;
  }

  function number(key: "width" | "restart", min: number, max: number) {
    const raw = values[key];
    const value = typeof raw === "string" && raw.trim() ? Number(raw) : raw;
    return typeof value === "number" && Number.isFinite(value)
      ? Math.min(max, Math.max(min, value))
      : defaultBackground[key];
  }

  function flag(key: "repeat" | "logoHoverColor" | "logoLinks") {
    const value = values[key];
    return typeof value === "boolean" ? value : defaultBackground[key];
  }

  return {
    type: option("type", backgroundChoices.type, defaultBackground.type),
    mode: option("mode", backgroundChoices.mode, defaultBackground.mode),
    speed: option("speed", backgroundChoices.speed, defaultBackground.speed),
    repeat: flag("repeat"),
    restart: number("restart", 0, 20),
    width: number("width", 8, 50),
    logoSize: option(
      "logoSize",
      backgroundChoices.logoSize,
      defaultBackground.logoSize,
    ),
    logoSpacing: option(
      "logoSpacing",
      backgroundChoices.logoSpacing,
      defaultBackground.logoSpacing,
    ),
    logoHoverColor: flag("logoHoverColor"),
    logoLinks: flag("logoLinks"),
    dotSpacing: option(
      "dotSpacing",
      backgroundChoices.dotSpacing,
      defaultBackground.dotSpacing,
    ),
    dotContrast: option(
      "dotContrast",
      backgroundChoices.dotContrast,
      defaultBackground.dotContrast,
    ),
    tone: option("tone", backgroundChoices.tone, defaultBackground.tone),
  };
}

export type BackgroundSettings = ReturnType<typeof parseBackground>;
