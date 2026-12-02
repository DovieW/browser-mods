import { defineBackground } from "wxt/utils/define-background";
import { registerRdpHelper } from "../features/rdp-download/public";
import { createBrowserPort } from "../platform/chrome/browser";
import { createWorker } from "../composition/worker";
import { registerShortcutHistory } from "../composition/shortcuts";
import { registerLinkRules } from "../features/link-rules/public";
import { registerMiddleClickSearch } from "../features/middle-click-search/public";
import { registerDomainWarning } from "../features/domain-warning/public";
import { registerTabActions } from "../features/tabs/public";
import {
  readPreferences,
  watchPreferences,
} from "../features/workspace/public";
import { registerUrlRules } from "../features/url-rules/public";
import { registerSelectionHighlight } from "../features/selection-highlight/public";
import { registerChatgptActivity } from "../features/chatgpt-activity/public";
import { registerPageRules } from "../features/page-rules/public";

import { registerYouTubeAutoplay } from "../features/youtube-autoplay/public";
import { pagePerformance } from "../features/performance/public";
import { webmcp, registerWebmcpPanel } from "../features/webmcp/public";

export default defineBackground(() => {
  const customNewTab =
    chrome.runtime.getManifest().chrome_url_overrides?.newtab === "newtab.html";
  createWorker(createBrowserPort(chrome), customNewTab).register();
  registerShortcutHistory();
  registerRdpHelper();
  registerLinkRules();
  registerMiddleClickSearch();
  registerDomainWarning();
  registerUrlRules();
  registerPageRules();
  registerYouTubeAutoplay();
  pagePerformance.register();
  webmcp.register();
  registerWebmcpPanel();
  registerSelectionHighlight();
  registerChatgptActivity();
  registerTabActions(
    async () => !(await readPreferences()).disabled.includes("Tabs"),
    (changed) => watchPreferences(changed, "disabled"),
  );
});
