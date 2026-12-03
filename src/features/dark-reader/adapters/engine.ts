import { disable, enable, setFetchMethod } from "darkreader";
import { inspectPageBrightness } from "../../../platform/chrome/page-brightness";
import { pageNotice } from "../../../ui/page-notice";
import {
  autoDarkExcludedKey,
  autoDarkKey,
  autoDarkPermissionKey,
  readExcludedSites,
} from "./automatic-settings";

export async function applyAutomaticDarkReader() {
  if (
    chrome.extension.inIncognitoContext ||
    inspectPageBrightness() !== "bright"
  )
    return;
  let removeNotice: (() => void) | undefined;
  const lifecycle = new AbortController();
  const stop = () => {
    if (lifecycle.signal.aborted) return;
    lifecycle.abort();
    chrome.storage.onChanged.removeListener(settingsChanged);
    removeNotice?.();
    disable();
  };
  function settingsChanged(
    changes: Record<string, chrome.storage.StorageChange>,
    area: string,
  ) {
    if (area !== "local") return;
    if (
      changes[autoDarkKey]?.newValue === false ||
      readExcludedSites(changes[autoDarkExcludedKey]?.newValue).includes(
        location.hostname,
      )
    )
      stop();
    else if (changes[autoDarkKey] || changes[autoDarkPermissionKey])
      void chrome.runtime
        .sendMessage({ type: "mods.auto-dark.allowed" })
        .then((allowed: unknown) => {
          if (allowed !== true) stop();
        }, stop);
  }
  chrome.storage.onChanged.addListener(settingsChanged);
  try {
    const allowed: unknown = await chrome.runtime.sendMessage({
      type: "mods.auto-dark.allowed",
    });
    lifecycle.signal.throwIfAborted();
    if (allowed !== true || inspectPageBrightness() !== "bright") {
      chrome.storage.onChanged.removeListener(settingsChanged);
      return;
    }
    setFetchMethod((source) => {
      const url = URL.parse(source, location.href);
      if (
        lifecycle.signal.aborted ||
        !url ||
        url.origin !== location.origin ||
        url.username ||
        url.password
      )
        return Promise.reject(Error("Stylesheet is outside the current site."));
      return fetch(url, {
        credentials: "omit",
        redirect: "error",
        signal: AbortSignal.any([lifecycle.signal, AbortSignal.timeout(8000)]),
      });
    });
    enable({});
    const show: unknown = await chrome.runtime.sendMessage({
      type: "mods.auto-dark.notice",
    });
    lifecycle.signal.throwIfAborted();
    if (show === true)
      removeNotice = pageNotice(
        "Dark mode applied",
        "Browser Mods darkened this bright page.",
        [
          {
            label: "Exclude this site",
            run: async () => {
              const result: unknown = await chrome.runtime.sendMessage({
                type: "mods.auto-dark.exclude",
              });
              if (result !== true)
                throw Error("Couldn’t save the site exclusion.");
              stop();
            },
          },
        ],
        () => removeNotice?.(),
      );
  } catch {
    stop();
  }
}
