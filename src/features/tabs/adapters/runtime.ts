import type { BrowserPort } from "../../../platform/chrome/browser";
import { createTabHistory } from "./history";
import { createBatchDiscard } from "./discard";
import { createTabOperations } from "./operations";
export function createTabs(
  chrome: Pick<BrowserPort, "tabs" | "windows" | "tabGroups" | "storage">,
  confirmed?: (count: number, incognito: boolean) => void,
) {
  return {
    ...createTabHistory(chrome),
    ...createTabOperations(chrome, confirmed),
    ...createBatchDiscard(chrome, confirmed),
  };
}
