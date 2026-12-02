import type { Tab } from "./browser";

export type TabLoads = {
  open: (
    options: chrome.tabs.CreateProperties,
    incognito: boolean,
  ) => Promise<Tab>;
  reload: (
    tab: Tab,
    schedule?: number,
  ) => Promise<"started" | "queued" | "skipped">;
  cancelScheduled: (id?: number) => Promise<void>;
};
