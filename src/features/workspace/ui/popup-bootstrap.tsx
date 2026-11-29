import {
  isBookmarkScope,
  type BookmarkScope,
} from "../../../contracts/quick-bookmark";
import { createRoot } from "react-dom/client";
import { workspaceBrowser } from "../adapters/browser";
import { ToolbarPopup } from "./toolbar-popup";

export function mountPopup(palette: boolean | BookmarkScope) {
  if (palette) {
    void import("./app").then(({ mountWorkspace }) => {
      mountWorkspace({
        mode: "popup",
        initialScope: isBookmarkScope(palette) ? palette : "",
      });
    });
    return;
  }
  const container = document.getElementById("app");
  if (!container) throw Error("Missing app container");
  document.body.classList.add("popup");
  const root = createRoot(container);
  const unmount = () => {
    root.unmount();
  };
  let active = true;
  const pageHidden = () => {
    active = false;
    unmount();
  };
  const showPalette = (scope?: BookmarkScope) => {
    void import("./app").then(({ mountWorkspace }) => {
      if (!active) return;
      active = false;
      window.removeEventListener("pagehide", pageHidden);
      unmount();
      document.body.classList.remove("popup");
      const dispose = mountWorkspace({
        mode: "popup",
        initialScope: scope ?? "",
        backToToolbar: () => {
          dispose();
          document.body.classList.remove("toolbar-palette");
          mountPopup(false);
        },
      });
    });
  };
  root.render(
    <ToolbarPopup port={workspaceBrowser()} showPalette={showPalette} />,
  );
  window.addEventListener("pagehide", pageHidden, { once: true });
}
