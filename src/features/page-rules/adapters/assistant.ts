import type * as z from "zod/mini";
import type { cosmeticRuleTarget } from "../domain/cosmetic";

export async function saveCosmeticPageRule(
  target: z.infer<typeof cosmeticRuleTarget>,
) {
  const result: { ruleId?: string; error?: string } | undefined =
    await chrome.runtime.sendMessage({
      type: "mods.pageRules.assistantHide",
      ...target,
    });
  if (!result?.ruleId)
    throw Error(result?.error ?? "Could not save the Hide element rule.");
  return result.ruleId;
}
