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
  logoCadence: [
    ["daily", "Once a day"],
    ["each-tab", "Each new tab"],
  ],
  dotSpacing: spacingChoices,
  dotContrast: [
    ["very-soft", "Very soft"],
    ["soft", "Soft"],
    ["medium", "Medium"],
    ["strong", "Strong"],
    ["very-strong", "Very strong"],
  ],
  color: [
    ["near-black", "Near black"],
    ["midnight", "Midnight"],
    ["dark-slate", "Dark slate"],
    ["github-dark", "GitHub Dark Default"],
    ["charcoal", "Charcoal"],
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
  rotateLogos: true,
  logoCadence: "daily",
  expandedLogos: false,
  dotSpacing: "balanced",
  dotContrast: "soft",
  color: "github-dark",
} as const;

const legacyPlainTones = [
  ["ink", "midnight"],
  ["graphite", "charcoal"],
  ["navy", "charcoal"],
  ["slate", "charcoal"],
] as const;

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

  function flag(
    key:
      | "repeat"
      | "logoHoverColor"
      | "logoLinks"
      | "rotateLogos"
      | "expandedLogos",
  ) {
    const value = values[key];
    return typeof value === "boolean" ? value : defaultBackground[key];
  }

  const type = option("type", backgroundChoices.type, defaultBackground.type);
  const legacyColor =
    type === "plain"
      ? legacyPlainTones.find(([tone]) => tone === values.tone)?.[1]
      : undefined;

  return {
    type,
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
    rotateLogos: flag("rotateLogos"),
    logoCadence: option(
      "logoCadence",
      backgroundChoices.logoCadence,
      defaultBackground.logoCadence,
    ),
    expandedLogos: flag("expandedLogos"),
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
    color: option(
      "color",
      backgroundChoices.color,
      legacyColor ?? defaultBackground.color,
    ),
  };
}

export type BackgroundSettings = ReturnType<typeof parseBackground>;
