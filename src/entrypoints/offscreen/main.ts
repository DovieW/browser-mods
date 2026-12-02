import { registerOffscreenMono } from "../../features/media/public-offscreen";
import { registerMeetingCapture } from "../../features/meeting/public-offscreen";
import { registerOffscreen } from "../../features/clipboard/adapters/offscreen";
registerOffscreen();
registerOffscreenMono();
registerMeetingCapture();
