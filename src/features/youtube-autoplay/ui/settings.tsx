import { PageObserverToggle } from "../../../ui/page-observer-toggle";
import { youtubeAutoplay } from "../adapters/settings";

export function YoutubeAutoplaySettings() {
  return (
    <div id="youtube-background-autoplay" tabIndex={-1}>
      <PageObserverToggle
        read={youtubeAutoplay.read}
        enable={youtubeAutoplay.enable}
        label="Hold autoplay for YouTube tabs opened in the background"
        description="Select the new tab within three seconds for normal playback. After three seconds, press Play. Videos that start in the foreground can keep playing when you switch away."
      />
    </div>
  );
}
