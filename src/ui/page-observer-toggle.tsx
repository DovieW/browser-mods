import { useEffect, useState } from "react";
import { Checkbox } from "./checkbox";

export function PageObserverToggle({
  label,
  description,
  read,
  enable,
}: {
  label: string;
  description: string;
  read: () => Promise<{ enabled: boolean; allowed: boolean }>;
  enable: (enabled: boolean) => Promise<void>;
}) {
  const [checked, setChecked] = useState<boolean>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    void read().then(
      ({ enabled, allowed }) => {
        if (active) setChecked(enabled && allowed);
      },
      () => {
        if (active) setMessage("Could not load the setting.");
      },
    );
    return () => {
      active = false;
    };
  }, [read]);

  return (
    <>
      <label className="check">
        <Checkbox
          checked={checked ?? false}
          disabled={busy || checked === undefined}
          onCheckedChange={(value) => {
            const enabled = value === true;
            setBusy(true);
            setMessage("");
            void enable(enabled)
              .then(
                () => {
                  setChecked(enabled);
                  setMessage(
                    enabled ? "Enabled for newly loaded pages." : "Disabled.",
                  );
                },
                (reason: unknown) => {
                  setMessage(
                    reason instanceof Error
                      ? reason.message
                      : "Could not update the setting.",
                  );
                },
              )
              .finally(() => {
                setBusy(false);
              });
          }}
        />
        {label}
      </label>
      <p className="muted">{description}</p>
      {message && <p role="status">{message}</p>}
    </>
  );
}
