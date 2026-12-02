import { scopedPageObserver } from "../../../platform/chrome/page-observer";

export const youtubeAutoplay = scopedPageObserver(
  "youtube-autoplay",
  ["https://www.youtube.com/*", "https://m.youtube.com/*"],
  [{ js: ["youtube-autoplay.js"], runAt: "document_start" }],
);
