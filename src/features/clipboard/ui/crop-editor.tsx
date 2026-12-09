import { ModIcon } from "../../../ui/mod-icon";
import { captureId } from "../../../contracts/full-page-messages";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createRoot } from "react-dom/client";
import { Copy, Download, RotateCcw } from "lucide-react";
import type { CropBox } from "../../../contracts/full-page-screenshot";
import { readCapture, type FullPageImage } from "../adapters/full-page-store";
import { screenshotAction } from "../adapters/full-page-ui";

type Preview = Pick<FullPageImage, "width" | "height"> & {
  tiles: { x: number; y: number; width: number; height: number; url: string }[];
};
type Point = { x: number; y: number };
const all = (image: Preview): CropBox => ({
  x: 0,
  y: 0,
  width: image.width,
  height: image.height,
});

function CropEditor({ id }: { id: string }) {
  const [image, setImage] = useState<Preview>();
  const [box, setBox] = useState<CropBox>();
  const [feedback, setFeedback] = useState("");
  const [copyPath, setCopyPath] = useState(false);
  const [busy, setBusy] = useState(false);
  const start = useRef<Point | undefined>(undefined);
  useEffect(() => {
    let mounted = true;
    const urls: string[] = [];
    void readCapture(id).then(
      (capture) => {
        if (!mounted) return;
        if (!capture) {
          setFeedback("This screenshot expired.");
          return;
        }
        const preview: Preview = {
          width: capture.width,
          height: capture.height,
          tiles: capture.tiles.map(({ blob, ...tile }) => {
            const url = URL.createObjectURL(blob);
            urls.push(url);
            return { ...tile, url };
          }),
        };
        setImage(preview);
        setBox(all(preview));
      },
      () => {
        if (mounted) setFeedback("Could not open this screenshot.");
      },
    );
    return () => {
      mounted = false;
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [id]);
  if (!image || !box)
    return (
      <main style={{ padding: 22 }}>
        <h1>
          <span className="mod-label">
            <ModIcon name="screenshots" size={24} />
            Crop screenshot
          </span>
        </h1>
        <p role="status">{feedback || "Loading capture…"}</p>
      </main>
    );
  const preview = image;
  const crop = box;
  function position(event: PointerEvent<HTMLDivElement>): Point {
    const bounds = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(
        0,
        Math.min(
          preview.width,
          Math.round(
            ((event.clientX - bounds.left) / bounds.width) * preview.width,
          ),
        ),
      ),
      y: Math.max(
        0,
        Math.min(
          preview.height,
          Math.round(
            ((event.clientY - bounds.top) / bounds.height) * preview.height,
          ),
        ),
      ),
    };
  }
  function drag(event: PointerEvent<HTMLDivElement>) {
    const first = start.current;
    if (!first) return;
    const to = position(event);
    const x = Math.min(first.x, to.x, preview.width - 1);
    const y = Math.min(first.y, to.y, preview.height - 1);
    setBox({
      x,
      y,
      width: Math.max(1, Math.abs(first.x - to.x)),
      height: Math.max(1, Math.abs(first.y - to.y)),
    });
  }
  function send(action: string) {
    setBusy(true);
    void screenshotAction(
      id,
      action,
      action.endsWith("-crop") ? crop : undefined,
    )
      .then(
        ({ status, copyPath }) => {
          setFeedback(status);
          setCopyPath(copyPath ?? false);
        },
        () => {
          setFeedback("Could not export this crop.");
        },
      )
      .finally(() => {
        setBusy(false);
      });
  }
  function geometry(rect: CropBox) {
    return {
      position: "absolute" as const,
      left: `${(rect.x / preview.width) * 100}%`,
      top: `${(rect.y / preview.height) * 100}%`,
      width: `${(rect.width / preview.width) * 100}%`,
      height: `${(rect.height / preview.height) * 100}%`,
    };
  }
  function update(key: keyof CropBox, value: number) {
    if (!Number.isFinite(value)) return;
    const next = { ...crop, [key]: Math.round(value) };
    next.x = Math.max(0, Math.min(next.x, preview.width - 1));
    next.y = Math.max(0, Math.min(next.y, preview.height - 1));
    next.width = Math.max(1, Math.min(next.width, preview.width - next.x));
    next.height = Math.max(1, Math.min(next.height, preview.height - next.y));
    setBox(next);
  }
  return (
    <main style={{ padding: 22, maxWidth: 1440, margin: "auto" }}>
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 1,
          background: "var(--bg, #151a21)",
          paddingBlock: 10,
        }}
      >
        <h1>
          <span className="mod-label">
            <ModIcon name="screenshots" size={24} />
            Crop screenshot
          </span>
        </h1>
        <p className="muted">
          {preview.width} × {preview.height} px · Drag on the preview or enter
          crop bounds.
        </p>
        <div className="crop-fields" role="group" aria-label="Crop bounds">
          {(["x", "y", "width", "height"] as const).map((key) => (
            <label key={key}>
              {key === "x"
                ? "Left"
                : key === "y"
                  ? "Top"
                  : key === "width"
                    ? "Width"
                    : "Height"}
              <input
                type="number"
                min={key === "x" || key === "y" ? 0 : 1}
                value={crop[key]}
                onChange={(event) => {
                  update(key, event.currentTarget.valueAsNumber);
                }}
              />
            </label>
          ))}
          <button
            onClick={() => {
              setBox(all(preview));
            }}
          >
            <RotateCcw size={16} /> Reset
          </button>
        </div>
        <div className="settings-actions crop-actions">
          <button
            disabled={busy}
            onClick={() => {
              send("copy-crop");
            }}
          >
            <Copy size={16} /> Copy crop
          </button>
          <button
            disabled={busy}
            onClick={() => {
              send("save-crop");
            }}
          >
            <Download size={16} /> Save PNG
          </button>
          <button
            disabled={busy}
            onClick={() => {
              send("screenshot-pdf");
            }}
          >
            <Download size={16} /> Save full screenshot PDF
          </button>
          {copyPath && (
            <button
              disabled={busy}
              onClick={() => {
                send("copy-path");
              }}
            >
              Copy saved path
            </button>
          )}
        </div>
        {feedback && <p role="status">{feedback}</p>}
      </header>
      <div
        aria-label="Screenshot preview"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          start.current = position(event);
        }}
        onPointerMove={drag}
        onPointerUp={(event) => {
          drag(event);
          start.current = undefined;
        }}
        onPointerCancel={() => {
          start.current = undefined;
        }}
        style={{
          position: "relative",
          width: `min(100%, ${preview.width}px)`,
          aspectRatio: `${preview.width} / ${preview.height}`,
          overflow: "hidden",
          cursor: "crosshair",
          touchAction: "none",
          background: "white",
        }}
      >
        {preview.tiles.map(({ url, ...tile }) => (
          <img
            alt=""
            loading="lazy"
            draggable={false}
            key={url}
            src={url}
            style={{ ...geometry(tile), pointerEvents: "none" }}
          />
        ))}
        <div
          aria-hidden="true"
          style={{
            ...geometry(crop),
            pointerEvents: "none",
            outline: "2px solid #57aaff",
            boxShadow: "0 0 0 200vmax #0008",
          }}
        />
      </div>
    </main>
  );
}

export function mountCropEditor() {
  const app = document.getElementById("app");
  const id = captureId.safeParse(location.hash.slice(1));
  if (!app) return;
  const root = createRoot(app);
  root.render(
    id.success ? (
      <CropEditor id={id.data} />
    ) : (
      <main style={{ padding: 22 }}>
        <h1>
          <span className="mod-label">
            <ModIcon name="screenshots" size={24} />
            Crop screenshot
          </span>
        </h1>
        <p role="status">No screenshot selected.</p>
        <p>
          Capture a full page, then choose Open crop editor from the screenshot
          actions.
        </p>
      </main>
    ),
  );
  window.addEventListener(
    "pagehide",
    () => {
      root.unmount();
    },
    { once: true },
  );
}
