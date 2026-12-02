import {
  maxPreviewHops,
  nextNavigationStep,
  orderedRules,
  originPattern,
  type NavigationRuleDraft,
} from "../domain/rules";
import { allowedPatterns, loadUrlRules } from "./storage";

async function send(
  type: string,
  id: string | null,
  value?: NavigationRuleDraft,
) {
  const reply: unknown = await chrome.runtime.sendMessage({ type, id, value });
  if (reply && typeof reply === "object" && "ok" in reply && reply.ok === true)
    return;
  throw Error(
    reply &&
      typeof reply === "object" &&
      "error" in reply &&
      typeof reply.error === "string"
      ? reply.error
      : "Could not update URL rules.",
  );
}

export const urlRulesOptions = {
  async read() {
    const rules = await loadUrlRules();
    return { rules, grants: await allowedPatterns(rules) };
  },
  allow: (draft: NavigationRuleDraft) =>
    chrome.permissions.request({ origins: [originPattern(draft)] }),
  save: (id: string | null, value: NavigationRuleDraft) =>
    send("mods.urlRules.save", id, value),
  remove: (id: string) => send("mods.urlRules.remove", id),
};

export async function readUrlRulePreview() {
  const { rules, grants } = await urlRulesOptions.read();
  const ordered = orderedRules(rules);
  const active = ordered.filter((rule) => grants.has(originPattern(rule)));
  const missing = ordered.filter((rule) => !grants.has(originPattern(rule)));
  return {
    maxHops: maxPreviewHops,
    next(url: URL) {
      const step = nextNavigationStep(active, url);
      const ungranted = nextNavigationStep(missing, url);
      return {
        step: step && {
          label:
            step.rule.kind === "redirect"
              ? "Redirect"
              : "Remove query parameters",
          href: step.href,
        },
        missing: ungranted
          ? ungranted.rule.source || "All websites"
          : undefined,
      };
    },
  };
}
