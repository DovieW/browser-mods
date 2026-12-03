import { useEffect, useState } from "react";
import { OptionalSetting } from "../../../ui/optional-setting";
import { darkReaderMenuEnabled, setDarkReaderMenu } from "../adapters/menu";
import {
  automaticDarkExclusions,
  automaticDarkReaderEnabled,
  removeDarkExclusion,
  setAutomaticDarkReader,
  watchDarkExclusions,
} from "../adapters/automatic-settings";

export function DarkReaderSettings() {
  const [sites, setSites] = useState<string[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    async function refresh() {
      try {
        const current = await automaticDarkExclusions();
        if (alive) setSites(current);
      } catch {
        if (alive) setError("Couldn’t read the Dark Reader exclusions.");
      }
    }
    void refresh();
    const stop = watchDarkExclusions(() => void refresh());
    return () => {
      alive = false;
      stop();
    };
  }, []);
  return (
    <section aria-labelledby="dark-reader-heading">
      <h3 id="dark-reader-heading">Dark Reader</h3>
      <OptionalSetting
        id="dark-reader-automatic"
        label="Automatically darken bright pages"
        description="Try the site’s own dark theme first. When Browser Mods darkens a site for the first time, you can exclude it from the page notice."
        read={automaticDarkReaderEnabled}
        write={setAutomaticDarkReader}
      />
      {sites.length > 0 && (
        <>
          <h4>Excluded sites</h4>
          <ul>
            {sites.map((site) => (
              <li key={site}>
                {site}{" "}
                <button
                  type="button"
                  aria-label={`Remove exclusion for ${site}`}
                  onClick={() => {
                    setError("");
                    void removeDarkExclusion(site).catch(() => {
                      setError("Couldn’t remove the site exclusion.");
                    });
                  }}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <OptionalSetting
        id="dark-reader-menu"
        label="Show a Dark Reader action in the page’s right-click menu"
        description="Requires the desktop helper and Dark Reader’s Toggle current site shortcut set to Alt+Shift+E. Browser Mods measures page brightness when you choose this action."
        read={darkReaderMenuEnabled}
        write={setDarkReaderMenu}
      />
    </section>
  );
}
