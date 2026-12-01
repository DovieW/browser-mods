import type { BackgroundSettings } from "../domain/background";

const sheetWidth = 2560;
const sheetHeight = 1440;
const spacing = {
  "very-dense": 94,
  dense: 118,
  balanced: 155,
  sparse: 220,
  "very-sparse": 285,
};
const speeds = {
  "very-slow": 2.15,
  slow: 1.45,
  normal: 1,
  fast: 0.68,
  "very-fast": 0.46,
};
const sizes = {
  tiny: 0.5,
  small: 0.67,
  medium: 0.85,
  large: 1.04,
  "very-large": 1.25,
};

// The rectangles identify individual transparent logo sprites in color-wave.png.
const patches = [
  [693, 612, 36, 36],
  [2034, 1085, 38, 38],
  [821, 363, 40, 40],
  [2064, 885, 38, 38],
  [862, 564, 34, 34],
  [2052, 648, 38, 38],
  [892, 1047, 36, 36],
  [1992, 390, 38, 38],
  [865, 852, 32, 32],
  [1757, 333, 38, 38],
  [1221, 872, 36, 36],
  [603, 292, 38, 38],
  [1662, 743, 40, 40],
  [466, 522, 36, 36],
  [1642, 483, 32, 32],
  [639, 1059, 34, 34],
  [1460, 455, 32, 32],
  [513, 723, 38, 38],
  [1494, 721, 38, 38],
  [1014, 480, 40, 40],
  [1101, 709, 34, 34],
  [1865, 741, 36, 36],
  [1490, 304, 36, 36],
  [1584, 1066, 36, 36],
] as const;

function scatter(index: number) {
  const hash = Math.imul(index + 1, 0x9e3779b1);
  return ((hash ^ (hash >>> 16)) >>> 0) / 0x100000000;
}

export function drawLogos(sheet: HTMLElement, settings: BackgroundSettings) {
  const fragment = document.createDocumentFragment();
  const { clientWidth: width, clientHeight: height } = document.documentElement;
  const gap = Math.max(
    spacing[settings.logoSpacing],
    Math.sqrt((width * height) / 96),
  );
  const columns = Math.max(1, Math.floor(width / gap));
  const rows = Math.max(1, Math.floor(height / gap));
  const marks: { element: HTMLElement; position: number; order: number }[] = [];
  const foreground = [
    ...document.querySelectorAll("main h1 img, .composer, #quote-source"),
  ].flatMap((element) => [...element.getClientRects()]);

  for (let index = 0; index < columns * rows; index++) {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const order = scatter(index);
    const [left, top, patchWidth, patchHeight] =
      patches[(index * 11) % patches.length] ?? patches[0];
    const markWidth = patchWidth * sizes[settings.logoSize];
    const markHeight = patchHeight * sizes[settings.logoSize];
    const insetX = markWidth / 2;
    const insetY = markHeight / 2;
    if (width < markWidth || height < markHeight) continue;
    let position: { x: number; y: number } | undefined;
    for (let attempt = 0; attempt < 5; attempt++) {
      // Keep enough jitter to break up the grid while maintaining space between cells.
      const seed = index + attempt * 137;
      const x = Math.max(
        insetX,
        Math.min(
          width - insetX,
          ((column + 0.28 + scatter(seed) * 0.44) / columns) * width,
        ),
      );
      const y = Math.max(
        insetY,
        Math.min(
          height - insetY,
          ((row + 0.28 + scatter(seed + 37) * 0.44) / rows) * height,
        ),
      );
      if (
        foreground.some(
          ({ left, top, right, bottom }) =>
            x + insetX > left - 8 &&
            x - insetX < right + 8 &&
            y + insetY > top - 8 &&
            y - insetY < bottom + 8,
        ) ||
        (x > width - 92 && (y < 70 || y > height - 70))
      )
        continue;
      position = { x, y };
      break;
    }
    if (!position) continue;
    const { x, y } = position;

    const mark = document.createElement("span");
    mark.className = "background-mark";
    mark.style.left = `${x}px`;
    mark.style.top = `${y}px`;
    mark.style.width = `${markWidth}px`;
    mark.style.height = `${markHeight}px`;
    mark.style.backgroundSize = `${(100 * sheetWidth) / patchWidth}% ${(100 * sheetHeight) / patchHeight}%`;
    mark.style.backgroundPosition = `${(100 * left) / (sheetWidth - patchWidth)}% ${(100 * top) / (sheetHeight - patchHeight)}%`;
    marks.push({ element: mark, position: x / width, order });
    fragment.append(mark);
  }
  sheet.replaceChildren(fragment);
  return marks;
}

export function animateLogos(
  marks: ReturnType<typeof drawLogos>,
  settings: BackgroundSettings,
) {
  const speed = speeds[settings.speed];
  const wave = settings.mode === "wave";
  const travel = 3600 * speed;
  const blink = 780 * speed;
  const pulse = wave ? (settings.width / 100) * travel : blink * 0.82;
  const duration =
    (wave ? travel + pulse : blink * marks.length) +
    (settings.repeat ? 1000 * settings.restart : 0);
  if (!wave) marks.sort((a, b) => a.order - b.order);

  return marks.map(({ element, position }, index) => {
    const highlight = element.cloneNode() as HTMLElement;
    highlight.className = "logo-highlight";
    element.after(highlight);
    const active = pulse / duration;
    return highlight.animate(
      [
        { opacity: 0, offset: 0, easing: "ease-out" },
        { opacity: 1, offset: active * 0.3 },
        { opacity: 1, offset: active * 0.65, easing: "ease-in" },
        { opacity: 0, offset: active },
        { opacity: 0, offset: 1 },
      ],
      {
        delay: 500 + (wave ? position * travel : index * blink),
        duration,
        iterations: settings.repeat ? Infinity : 1,
      },
    );
  });
}
