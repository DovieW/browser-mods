import { useEffect, useMemo, useState } from "react";
import {
  listOpenGroups,
  rankGroups,
  type GroupEntry,
} from "../../tabs/public-ui";
import type { WorkspacePort } from "../adapters/browser";
import type { Result } from "./model";

export function useGroupPicker(
  open: boolean,
  query: string,
  port: WorkspacePort,
) {
  const [groups, setGroups] = useState<GroupEntry[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setGroups(undefined);
    setFailed(false);
    if (!open) return;
    let live = true;
    void listOpenGroups().then(
      (items) => {
        if (live) setGroups(items);
      },
      () => {
        if (live) setFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, [open]);

  const results = useMemo(
    () =>
      rankGroups(groups ?? [], query)
        .slice(0, 50)
        .flatMap<Result>(
          ({ id, windowId, title, windowLabel, color, count, duplicate }) => {
            const detail = `${windowLabel} · ${color} · ${count} ${count === 1 ? "tab" : "tabs"}${duplicate ? " · Possible duplicate" : ""}`;
            return [
              {
                id: `jump-group-${id}`,
                label: `Jump to ${title}`,
                detail,
                group: "Tab groups",
                run: () => port.groupAction(id, windowId, "jump"),
              },
              {
                id: `new-in-group-${id}`,
                label: `Open new tab in ${title}`,
                detail,
                group: "Tab groups",
                run: () => port.groupAction(id, windowId, "new-tab"),
              },
            ];
          },
        ),
    [groups, port, query],
  );
  return {
    results,
    empty: failed
      ? "Could not open tab groups."
      : groups
        ? "No matching tab groups."
        : "Loading tab groups…",
  };
}
