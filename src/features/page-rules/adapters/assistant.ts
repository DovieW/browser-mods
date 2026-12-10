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

export async function saveDocumentRewrite(target: {
  tabId: number;
  documentId: string;
  address: string;
  profile: string;
  source: string;
  scriptSource: string;
  scope: "page" | "site";
}) {
  const result:
    { ruleId?: string; ready?: boolean; error?: string } | undefined =
    await chrome.runtime.sendMessage({
      type: "mods.pageRules.assistantRewrite",
      ...target,
    });
  if (!result?.ruleId)
    throw Error(result?.error ?? "Could not save the document rewrite rule.");
  return result;
}

export async function documentRewriteStatus(tabId: number) {
  const result:
    { ready?: boolean; error?: string; outcome?: string } | undefined =
    await chrome.runtime.sendMessage({
      type: "mods.pageRules.rewriteStatus",
      tabId,
    });
  if (!result) throw Error("Document rewrite status is unavailable.");
  return result;
}
