import {
  parseScreenshotLabel,
  type ScreenshotLabelStyle,
} from "../../../core/clipboard/screenshot-label";
import { stampScreenshot, stitchScreenshots } from "./screenshot-stamp";
import { present } from "../../../core/present";
import {
  MAX_SCREENSHOT_MESSAGE,
  PNG_DATA_PREFIX,
} from "../../../contracts/clipboard";

let releaseCopiedImage: (() => void) | undefined;
let imageCleanupTimer: ReturnType<typeof setTimeout> | undefined;

function clearCopiedImage() {
  clearTimeout(imageCleanupTimer);
  releaseCopiedImage?.();
  releaseCopiedImage = undefined;
}

export function registerOffscreen() {
  chrome.runtime.onMessage.addListener((raw: unknown, sender, respond) => {
    if (!raw || typeof raw !== "object" || sender.tab) return false;
    const message = raw as {
      target?: unknown;
      type?: unknown;
      dataUrl?: unknown;
      secondDataUrl?: unknown;
      secondUrl?: unknown;
      text?: unknown;
      url?: unknown;
      labelStyle?: unknown;
    };
    if (message.target !== "offscreen" || sender.id !== chrome.runtime.id)
      return;
    if (message.type === "copy-image" || message.type === "prepare-image") {
      if (
        typeof message.dataUrl !== "string" ||
        !message.dataUrl.startsWith(PNG_DATA_PREFIX) ||
        (message.secondDataUrl !== undefined &&
          (typeof message.secondDataUrl !== "string" ||
            !message.secondDataUrl.startsWith(PNG_DATA_PREFIX) ||
            message.dataUrl.length + message.secondDataUrl.length >
              MAX_SCREENSHOT_MESSAGE))
      ) {
        respond({ ok: false });
        return;
      }
      const labelStyle = parseScreenshotLabel(message.labelStyle);
      const limit = labelStyle.screenshotLabelMaxLength;
      const url =
        typeof message.url === "string" ? message.url.slice(0, limit) : "";
      const secondUrl =
        typeof message.secondUrl === "string"
          ? message.secondUrl.slice(0, limit)
          : "";
      const image = screenshotBlob(
        message.dataUrl,
        url,
        message.secondDataUrl,
        secondUrl,
        labelStyle,
      );
      void (
        message.type === "prepare-image"
          ? image.then(encodeImage).then((dataUrl) => ({ ok: true, dataUrl }))
          : image.then(copyImage).then((ok) => ({ ok }))
      ).then(
        (result) => {
          respond(result);
        },
        () => {
          respond({ ok: false });
        },
      );
      return true;
    }
    if (message.type !== "copy-url" || typeof message.text !== "string") return;
    clearCopiedImage();
    // Offscreen documents cannot be focused. Chrome's documented clipboard pattern
    // uses execCommand here because navigator.clipboard requires document focus.
    const field = document.getElementById("clipboard") as HTMLTextAreaElement;
    let ok = false;
    try {
      field.value = message.text;
      field.select();
      // Offscreen clipboard copying requires Chrome's unfocused-document fallback.
      // eslint-disable-next-line @typescript-eslint/no-deprecated
      ok = document.execCommand("copy");
    } catch {
      /* The caller surfaces clipboard failures. */
    } finally {
      field.value = "";
      field.blur();
    }
    respond({ ok });
  });
}

async function screenshotBlob(
  dataUrl: string,
  url: string,
  secondDataUrl: string | undefined,
  secondUrl: string,
  labelStyle: ScreenshotLabelStyle,
) {
  const blob = await (await fetch(dataUrl)).blob();
  if (secondDataUrl)
    return stitchScreenshots(
      blob,
      await (await fetch(secondDataUrl)).blob(),
      url,
      secondUrl,
      labelStyle,
    );
  return url ? stampScreenshot(blob, url, labelStyle) : blob;
}

function encodeImage(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === "string" && result.length <= MAX_SCREENSHOT_MESSAGE)
        resolve(result);
      else reject(Error("Image exceeds the message limit."));
    };
    reader.onerror = () => {
      reject(Error("Image encoding failed."));
    };
    reader.readAsDataURL(blob);
  });
}

async function copyImage(image: Blob) {
  clearCopiedImage();
  let frame: HTMLIFrameElement | undefined;
  let objectUrl: string | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let copied = false;
  const release = () => {
    frame?.remove();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  };
  try {
    objectUrl = URL.createObjectURL(image);
    frame = document.createElement("iframe");
    const loaded = new Promise((resolve, reject) => {
      present(frame).onload = resolve;
      present(frame).onerror = () => {
        reject(new Error("Image load failed"));
      };
      timer = setTimeout(() => {
        reject(new Error("Image load timed out"));
      }, 5000);
    });
    frame.src = objectUrl;
    document.body.append(frame);
    await loaded;
    const imageDocument = frame.contentDocument;
    if (
      imageDocument?.contentType !== "image/png" ||
      !imageDocument.querySelector("img")?.naturalWidth
    )
      return false;
    frame.contentWindow?.focus();
    imageDocument.getSelection()?.removeAllRanges();
    // Chromium's Copy command on an image document writes the actual bitmap.
    // A same-origin blob iframe lets it run here without stealing page focus.
    // Chromium bitmap copy needs the image-document clipboard path.
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    copied = imageDocument.execCommand("copy");
    if (copied) {
      // The browser commits bitmap writes asynchronously. Retain the source
      // frame until the next copy or idle cleanup, rather than racing its IPC.
      releaseCopiedImage = release;
      imageCleanupTimer = setTimeout(clearCopiedImage, 30000);
    }
    return copied;
  } finally {
    clearTimeout(timer);
    if (!copied) release();
  }
}
