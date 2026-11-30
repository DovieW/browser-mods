import { observeToolbarPopup } from "../../platform/chrome/toolbar-popup";
import { mountPopup } from "../../features/workspace/public-popup";
import { consumePaletteRequest } from "../../platform/chrome/palette";
observeToolbarPopup();
void consumePaletteRequest().then((palette) => {
  mountPopup(palette);
});
