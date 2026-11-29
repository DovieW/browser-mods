import { defineBackground } from "wxt/utils/define-background";
import { registerRdpHelper } from "../features/rdp-download/public";
import { createBrowserPort } from "../platform/chrome/browser";
import { createWorker } from "../composition/worker";
import { registerShortcutHistory } from "../composition/shortcuts";
import { registerLinkRules } from "../features/link-rules/public";
import { registerMiddleClickSearch } from "../features/middle-click-search/public";
import { registerDomainWarning } from "../features/domain-warning/public";
export default defineBackground(() => {
  createWorker(createBrowserPort(chrome)).register();
  registerShortcutHistory();
  registerRdpHelper();
  registerLinkRules();
  registerMiddleClickSearch();
  registerDomainWarning();
});
