import { OptionalSetting } from "../../../ui/optional-setting";
import { darkReaderMenuEnabled, setDarkReaderMenu } from "../adapters/menu";

export function DarkReaderSettings() {
  return (
    <section aria-labelledby="dark-reader-heading">
      <h3 id="dark-reader-heading">Dark Reader</h3>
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
