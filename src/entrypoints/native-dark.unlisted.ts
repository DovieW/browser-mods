import { defineUnlistedScript } from "wxt/utils/define-unlisted-script";
import { restoreSiteTheme } from "../features/native-dark/public-content";
export default defineUnlistedScript(() => {
  void restoreSiteTheme().catch(() => {});
});
