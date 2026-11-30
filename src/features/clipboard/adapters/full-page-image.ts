import { limits, type CropBox } from "../../../contracts/full-page-screenshot";
import type { FullPageImage } from "./full-page-store";

export function canvas(width: number, height: number) {
  const target = new OffscreenCanvas(width, height);
  const context = target.getContext("2d", { alpha: false });
  if (!context) throw Error("Screenshot canvas unavailable.");
  context.fillStyle = "white";
  context.fillRect(0, 0, width, height);
  return { target, context };
}

export async function composeImage(image: FullPageImage, box: CropBox) {
  const { x, y, width, height } = box;
  if (
    x + width > image.width ||
    y + height > image.height ||
    width > limits.canvasSide ||
    height > limits.canvasSide ||
    width * height > limits.clipboardPixels
  )
    throw Error("Choose a smaller crop.");
  const { target, context } = canvas(width, height);
  for (const tile of image.tiles) {
    const left = Math.max(x, tile.x);
    const top = Math.max(y, tile.y);
    const right = Math.min(x + width, tile.x + tile.width);
    const bottom = Math.min(y + height, tile.y + tile.height);
    if (left >= right || top >= bottom) continue;
    const bitmap = await createImageBitmap(tile.blob);
    try {
      context.drawImage(
        bitmap,
        left - tile.x,
        top - tile.y,
        right - left,
        bottom - top,
        left - x,
        top - y,
        right - left,
        bottom - top,
      );
    } finally {
      bitmap.close();
    }
  }
  return target.convertToBlob({ type: "image/png" });
}

export async function decodeCapture(base64: string) {
  const data = await fetch("data:image/png;base64," + base64);
  return data.blob();
}
