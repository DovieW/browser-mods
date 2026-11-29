import { useEffect, useState } from "react";
import { Checkbox } from "../../../ui/checkbox";
import { Input } from "../../../ui/input";
import {
  chatgptActivityLimits,
  chatgptActivitySeconds,
  type ChatgptScreenshotSettings,
} from "../../../contracts/chatgpt-screenshot";
import { canAttach, setChatgptAccess } from "../adapters/access";

export function ChatgptScreenshotOptions({
  settings,
  save,
  fail,
}: {
  settings: ChatgptScreenshotSettings;
  save: <K extends keyof ChatgptScreenshotSettings>(
    key: K,
    value: ChatgptScreenshotSettings[K],
  ) => Promise<void>;
  fail: (reason: unknown) => void;
}) {
  const [allowed, setAllowed] = useState<boolean>();
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(
    String(settings.chatgptActivitySeconds),
  );

  useEffect(() => {
    let alive = true;
    void canAttach()
      .then((value) => {
        if (alive) setAllowed(value);
      })
      .catch(fail);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    setSeconds(String(settings.chatgptActivitySeconds));
  }, [settings.chatgptActivitySeconds]);

  async function updateAccess(enabled: boolean) {
    setBusy(true);
    try {
      await setChatgptAccess(enabled);
      setAllowed(enabled);
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy(false);
    }
  }

  function saveActivityWindow() {
    const value = Number(seconds);
    if (chatgptActivitySeconds(value)) {
      if (value !== settings.chatgptActivitySeconds)
        void save("chatgptActivitySeconds", value);
      setSeconds(String(value));
    } else setSeconds(String(settings.chatgptActivitySeconds));
  }

  return (
    <section
      id="chatgpt-screenshot"
      aria-label="ChatGPT attachment"
      tabIndex={-1}
    >
      <h3>Attach screenshot to ChatGPT</h3>
      <p>
        Use this command from the toolbar or assign a keyboard shortcut.
        Attaching a screenshot can upload it to ChatGPT before you send the
        draft.
      </p>
      {allowed !== undefined && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void updateAccess(!allowed)}
        >
          {allowed
            ? "Turn off ChatGPT attachment"
            : "Enable ChatGPT attachment"}
        </button>
      )}
      <label className="check">
        <Checkbox
          checked={settings.chatgptCopyClipboard}
          onCheckedChange={(checked) => {
            void save("chatgptCopyClipboard", checked === true);
          }}
        />
        Also copy to clipboard
      </label>
      <p className="muted">
        If attachment cannot be confirmed, the shortcut copies the screenshot to
        the clipboard.
      </p>
      <label className="field">
        Recent ChatGPT activity window (seconds)
        <Input
          type="number"
          min={chatgptActivityLimits.min}
          max={chatgptActivityLimits.max}
          inputMode="numeric"
          value={seconds}
          onChange={(event) => {
            setSeconds(event.currentTarget.value);
          }}
          onBlur={saveActivityWindow}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
      </label>
    </section>
  );
}
