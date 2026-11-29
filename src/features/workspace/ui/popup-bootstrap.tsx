import {
  isBookmarkScope,
  type BookmarkScope,
} from "../../../contracts/quick-bookmark";
import { createRoot } from "react-dom/client";
import { workspaceBrowser } from "../adapters/browser";
import { mountWorkspace } from "./app";
import { ToolbarPopup } from "./toolbar-popup";

export function mountPopup(palette: boolean | BookmarkScope) {
  if (palette) {
    mountWorkspace({
      mode: "popup",
      initialScope: isBookmarkScope(palette) ? palette : "",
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
  const showPalette = (scope?: BookmarkScope) => {
    window.removeEventListener("pagehide", unmount);
    unmount();
    document.body.classList.remove("popup");
    const backToToolbar = () => {
      dispose();
      document.body.classList.remove("toolbar-palette");
      mountPopup(false);
    };
    const dispose = mountWorkspace({
      mode: "popup",
      initialScope: scope ?? "",
      backToToolbar,
    });
  };
  root.render(
    <ToolbarPopup port={workspaceBrowser()} showPalette={showPalette} />,
  );
  window.addEventListener("pagehide", unmount, { once: true });
}
