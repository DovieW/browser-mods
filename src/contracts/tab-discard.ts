export const maxDiscardBatch = 5000;
export const maxDiscardUrlLength = 16000;

export type DiscardOptions = {
  includeActive: boolean;
  includePinned: boolean;
  includeAudible: boolean;
  sourceTabId?: number;
};

export type DiscardTarget = { id: number; windowId: number; url: string };

export type DiscardPlan = DiscardOptions & { tabs: DiscardTarget[] };

export type DiscardSummary = {
  discarded: number;
  skipped: Record<string, number>;
};

function validId(id: unknown): id is number {
  return typeof id === "number" && Number.isSafeInteger(id) && id >= 0;
}

export function parseDiscardPlan(value: unknown): DiscardPlan | undefined {
  if (!value || typeof value !== "object") return;
  const plan = value as Partial<Record<keyof DiscardPlan, unknown>>;
  if (
    typeof plan.includeActive !== "boolean" ||
    typeof plan.includePinned !== "boolean" ||
    typeof plan.includeAudible !== "boolean" ||
    (plan.sourceTabId !== undefined && !validId(plan.sourceTabId)) ||
    !Array.isArray(plan.tabs) ||
    plan.tabs.length < 1 ||
    plan.tabs.length > maxDiscardBatch
  )
    return;
  const tabs = new Map<number, DiscardTarget>();
  for (const raw of plan.tabs as unknown[]) {
    if (!raw || typeof raw !== "object") return;
    const target = raw as Partial<Record<keyof DiscardTarget, unknown>>;
    const { id, windowId, url } = target;
    if (
      !validId(id) ||
      !validId(windowId) ||
      typeof url !== "string" ||
      url.length > maxDiscardUrlLength ||
      tabs.has(id)
    )
      return;
    tabs.set(id, { id, windowId, url });
  }
  return {
    includeActive: plan.includeActive,
    includePinned: plan.includePinned,
    includeAudible: plan.includeAudible,
    ...(plan.sourceTabId === undefined
      ? {}
      : { sourceTabId: plan.sourceTabId }),
    tabs: [...tabs.values()],
  };
}
