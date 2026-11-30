import { useEffect, useState } from "react";
import {
  allowScreenshotDownloads,
  hasScreenshotDownloads,
} from "../adapters/full-page-ui";
import {
  captureModes,
  captureOutputs,
  type CaptureMode,
  type CaptureOutput,
} from "../../../contracts/full-page-screenshot";

export function FullPageSettings({
  mode,
  output,
  setMode,
  setOutput,
  shortcutsLink,
}: {
  mode: CaptureMode;
  output: CaptureOutput;
  setMode: (mode: CaptureMode) => void;
  setOutput: (output: CaptureOutput) => void;
  shortcutsLink: string;
}) {
  const [downloadAccess, setDownloadAccess] = useState<boolean>();
  const [accessError, setAccessError] = useState("");
  useEffect(() => {
    let active = true;
    void hasScreenshotDownloads()
      .then((granted) => {
        if (active) setDownloadAccess(granted);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return (
    <fieldset>
      <legend>Full-page screenshot shortcut</legend>
      <label>
        Capture method
        <select
          value={mode}
          onChange={(event) => {
            const value = captureModes.find(
              (entry) => entry === event.currentTarget.value,
            );
            if (value) setMode(value);
          }}
        >
          <option value="fast">Fast</option>
          <option value="scroll">Scroll and stitch</option>
        </select>
      </label>
      <label>
        After capture
        <select
          value={output}
          onChange={(event) => {
            const value = captureOutputs.find(
              (entry) => entry === event.currentTarget.value,
            );
            if (value) setOutput(value);
          }}
        >
          <option value="actions">Copy and show actions</option>
          <option value="quiet">Copy quietly</option>
          <option value="editor">Open crop editor</option>
        </select>
      </label>
      <p>
        <a href={shortcutsLink}>Assign the Capture full page shortcut</a>
      </p>
      {downloadAccess === false && (
        <button
          type="button"
          onClick={() => {
            setAccessError("");
            void allowScreenshotDownloads()
              .then((granted) => {
                setDownloadAccess(granted);
                if (!granted) setAccessError("Download access was declined.");
              })
              .catch(() => {
                setAccessError("Download access could not be requested.");
              });
          }}
        >
          Allow PDF and PNG downloads
        </button>
      )}
      {accessError && <p role="alert">{accessError}</p>}
      <p className="muted">
        Fast capture briefly uses Chrome’s debugger on the current tab. Scroll
        and stitch can load more of a lazy-loading page.
      </p>
    </fieldset>
  );
}
