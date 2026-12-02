import { meetingKey, meetingState } from "../../../contracts/meeting";
export async function readMeeting() {
  const state = meetingState.safeParse(
    (await chrome.storage.session.get(meetingKey))[meetingKey],
  );
  return state.success ? state.data : undefined;
}

export function watchMeeting(refresh: () => void) {
  function changed(changes: Record<string, chrome.storage.StorageChange>) {
    if (meetingKey in changes) refresh();
  }
  chrome.storage.session.onChanged.addListener(changed);
  return () => {
    chrome.storage.session.onChanged.removeListener(changed);
  };
}
