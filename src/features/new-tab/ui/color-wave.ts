const sheetWidth = 2560;
const sheetHeight = 1440;
const sweepDuration = 2450;
const startDelay = 850;

// Transparent color overlays in color-wave.png align to the monochrome logos.png.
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

export function playColorWave(sheet: HTMLElement) {
  if (
    document.hidden ||
    !matchMedia("(prefers-reduced-motion: no-preference)").matches
  )
    return;

  const { left, top, width, height } = sheet.getBoundingClientRect();
  const { clientWidth, clientHeight } = document.documentElement;
  for (const [x, y, patchWidth, patchHeight] of patches) {
    const screenX = left + (x / sheetWidth) * width;
    const screenY = top + (y / sheetHeight) * height;
    const screenWidth = (patchWidth / sheetWidth) * width;
    const screenHeight = (patchHeight / sheetHeight) * height;
    if (
      screenX < 0 ||
      screenY < 0 ||
      screenX + screenWidth > clientWidth ||
      screenY + screenHeight > clientHeight
    )
      continue;

    const patch = document.createElement("span");
    patch.className = "logo-highlight";
    patch.style.left = `${(100 * x) / sheetWidth}%`;
    patch.style.top = `${(100 * y) / sheetHeight}%`;
    patch.style.width = `${(100 * patchWidth) / sheetWidth}%`;
    patch.style.height = `${(100 * patchHeight) / sheetHeight}%`;
    patch.style.backgroundSize = `${(100 * sheetWidth) / patchWidth}% ${(100 * sheetHeight) / patchHeight}%`;
    patch.style.backgroundPosition = `${(100 * x) / (sheetWidth - patchWidth)}% ${(100 * y) / (sheetHeight - patchHeight)}%`;
    const position = (screenX + screenWidth / 2) / clientWidth;
    patch.style.animationDelay = `${startDelay + Math.round(position * sweepDuration)}ms`;
    sheet.append(patch);
  }
}
