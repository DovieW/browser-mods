import { useEffect, useState } from "react";
import { Checkbox } from "../../../ui/checkbox";
import { Input } from "../../../ui/input";
import {
  configurePortal,
  enableRdp,
  loadRdpPreferences,
  readRdpRun,
  setAutoSubmitF5,
  setNativeAutofill,
  setPolicyAcceptance,
  setPreferSecurityKey,
} from "../adapters/storage";
import { hasDesktopAccess, requestDesktopAccess } from "../adapters/native";
import {
  isMicrosoftSignIn,
  makePortal,
  portalAddress,
  type Preferences,
  type Run,
} from "../domain/portal";

const microsoftStatusText = {
  "looking-for-form": "Waiting for a recognized Microsoft sign-in form.",
  "waiting-for-focus": "Return to the Microsoft sign-in tab to continue.",
  "sending-shortcut": "Sending Ctrl+Shift+P to Bitwarden.",
  "helper-failed": "The desktop helper could not send Ctrl+Shift+P.",
  "waiting-for-fill": "Shortcut sent. Waiting for Bitwarden to fill the form.",
  "no-fill": "Browser Mods did not see Bitwarden fill the Microsoft form.",
  submitting:
    "Submitting the filled Microsoft form. Complete verification when prompted.",
} satisfies Record<NonNullable<Run["microsoftStatus"]>, string>;

export function RdpSettings({
  url,
  tabId,
}: {
  url: string;
  tabId: number | undefined;
}) {
  const [prefs, setPrefs] = useState<Preferences>();
  const [run, setRun] = useState<Run>();
  const [label, setLabel] = useState("");
  const [account, setAccount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [desktopAccess, setDesktopAccess] = useState<boolean>();
  useEffect(() => {
    let active = true;
    void hasDesktopAccess()
      .then((allowed) => {
        if (active) setDesktopAccess(allowed);
      })
      .catch(() => {});
    void loadRdpPreferences()
      .then((value) => {
        if (active) {
          setPrefs(value);
          setLabel(value.portal?.desktop ?? "");
          setAccount(value.portal?.account ?? "");
        }
      })
      .catch(() => {
        if (active) setError("Could not read RDP settings.");
      });
    if (tabId !== undefined)
      void readRdpRun(tabId)
        .then((value) => {
          if (active) setRun(value);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [tabId]);

  async function save(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
      setPrefs(await loadRdpPreferences());
      setDesktopAccess(await hasDesktopAccess());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the helper.");
    } finally {
      setBusy(false);
    }
  }

  const portal = makePortal(url, label, account);
  const canConfigure = makePortal(url, "placeholder") !== null;
  const address = portalAddress(url);
  const policyOrigin =
    address?.pathname === "/my.policy" ? address.origin : prefs?.policyOrigin;
  const microsoft =
    run?.phase === "waiting" && address && isMicrosoftSignIn(address);
  return (
    <section aria-label="RDP settings">
      <label className="check">
        <Checkbox
          checked={prefs?.enabled ?? true}
          disabled={!prefs || busy}
          onCheckedChange={(checked) => {
            void save(() => enableRdp(checked === true));
          }}
        />
        Enable automatic RDP downloads
      </label>
      {prefs?.enabled && policyOrigin && (
        <label className="check">
          <Checkbox
            checked={prefs.policyOrigin === policyOrigin}
            disabled={busy}
            onCheckedChange={(checked) => {
              void save(() =>
                setPolicyAcceptance(policyOrigin, checked === true),
              );
            }}
          />
          Automatically accept the F5 monitoring notice
        </label>
      )}
      {prefs?.enabled &&
        prefs.policyOrigin &&
        prefs.policyOrigin === prefs.portal?.origin && (
          <label className="check">
            <Checkbox
              checked={prefs.autoSubmitF5 === true}
              disabled={busy}
              onCheckedChange={(checked) => {
                void save(() => setAutoSubmitF5(checked === true));
              }}
            />
            Submit the filled F5 login form
          </label>
        )}
      {prefs?.enabled && microsoft && (
        <p role="status">
          {prefs.nativeAutofill && run.microsoftStatus
            ? microsoftStatusText[run.microsoftStatus]
            : "Press Ctrl+Shift+P to fill the Microsoft form with Bitwarden. Complete verification to continue."}
        </p>
      )}
      {prefs?.enabled && prefs.portal?.account && (
        <>
          <label className="check">
            <Checkbox
              checked={prefs.nativeAutofill === true}
              disabled={busy}
              onCheckedChange={(checked) => {
                void save(() => setNativeAutofill(checked === true));
              }}
            />
            Use the desktop helper for Bitwarden autofill
          </label>
          <label className="check">
            <Checkbox
              checked={prefs.preferSecurityKey === true}
              disabled={busy}
              onCheckedChange={(checked) => {
                void save(() => setPreferSecurityKey(checked === true));
              }}
            />
            Prefer a security key for Microsoft sign-in
          </label>
        </>
      )}
      {prefs?.enabled && prefs.portal && desktopAccess === false && (
        <button disabled={busy} onClick={() => void save(requestDesktopAccess)}>
          Allow desktop session checks
        </button>
      )}
      {prefs?.enabled && canConfigure && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (portal) void save(() => configurePortal(portal));
          }}
        >
          <label className="field">
            Desktop link text
            <Input
              type="text"
              value={label}
              placeholder={prefs.portal?.desktop}
              maxLength={160}
              onChange={(event) => {
                setLabel(event.target.value);
              }}
            />
          </label>
          <label className="field">
            Microsoft work email (optional)
            <Input
              type="email"
              value={account}
              maxLength={254}
              onChange={(event) => {
                setAccount(event.target.value);
              }}
            />
          </label>
          <button disabled={!portal || busy}>Save this portal</button>
        </form>
      )}
      {prefs?.enabled && run?.phase === "downloaded" && (
        <p role="status">RDP file downloaded.</p>
      )}
      {prefs?.enabled && run?.phase === "connected" && (
        <p role="status">Remote Desktop is already connected.</p>
      )}
      {prefs?.enabled && run?.phase === "requested" && (
        <p role="status">
          {Date.now() - (run.started ?? 0) > 60_000
            ? "RDP download could not be confirmed."
            : "Checking the RDP download…"}
        </p>
      )}
      {prefs?.enabled && run?.phase === "stopped" && (
        <p role="status">
          RDP helper stopped. Check the portal or start a fresh visit.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
