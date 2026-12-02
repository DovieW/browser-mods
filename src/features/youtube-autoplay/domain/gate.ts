export function createPlaybackGate(startedAt: number, hidden: boolean) {
  let allowed = !hidden;
  let played = false;
  return {
    select(at: number) {
      if (at - startedAt <= 3000) allowed = true;
      return allowed;
    },
    deliberatePlay() {
      allowed = true;
    },
    shouldPlay() {
      return allowed;
    },
    startedPlaying() {
      if (allowed) played = true;
    },
    continuesInBackground() {
      return played;
    },
  };
}
