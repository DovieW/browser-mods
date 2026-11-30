import type { CropBox } from "../../../contracts/full-page-screenshot";

export type Reply = {
  status: string;
  copyPath?: boolean;
  printDialog?: boolean;
};

export async function screenshotAction(
  id: string,
  action: string,
  crop?: CropBox,
): Promise<Reply> {
  const response: unknown = await chrome.runtime.sendMessage({
    type: "mods.full-page",
    id,
    action,
    crop,
  });
  if (
    !response ||
    typeof response !== "object" ||
    !("status" in response) ||
    typeof response.status !== "string"
  )
    throw Error("The screenshot action could not be completed.");
  return {
    status: response.status,
    copyPath: "copyPath" in response && response.copyPath === true,
    printDialog: "printDialog" in response && response.printDialog === true,
  };
}

const downloadsPermission: chrome.permissions.Permissions = {
  permissions: ["downloads"],
};
export function hasScreenshotDownloads() {
  return chrome.permissions.contains(downloadsPermission);
}
export function allowScreenshotDownloads() {
  return chrome.permissions.request(downloadsPermission);
}
