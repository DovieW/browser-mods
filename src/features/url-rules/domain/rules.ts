import * as z from "zod/mini";

export const maxNavigationRules = 50;
export const scopes = {
  exact: "Exact URL",
  prefix: "URL prefix",
  domain: "Domain",
  any: "All websites",
} as const;
export type UrlScope = keyof typeof scopes;

const base = {
  enabled: z.boolean(),
  scope: z.literal(["exact", "prefix", "domain", "any"]),
  source: z.string().check(z.maxLength(1_024)),
  subdomains: z.boolean(),
  exceptions: z
    .array(z.string().check(z.maxLength(253)))
    .check(z.maxLength(12)),
};
const draftSchema = z.discriminatedUnion("kind", [
  z.object({
    ...base,
    kind: z.literal("redirect"),
    destination: z.string().check(z.maxLength(2_048)),
  }),
  z.object({
    ...base,
    kind: z.literal("strip"),
    query: z.literal(["names", "all"]),
    names: z.array(z.string()).check(z.maxLength(24)),
    keep: z.array(z.string()).check(z.maxLength(24)),
  }),
]);
export type NavigationRuleDraft = z.infer<typeof draftSchema>;
export type NavigationRule = NavigationRuleDraft & { id: string };

function httpUrl(raw: string) {
  try {
    const url = new URL(raw);
    if (
      (url.protocol === "http:" || url.protocol === "https:") &&
      !url.username &&
      !url.password
    )
      return url;
  } catch {
    /* Invalid settings are rejected at the boundary. */
  }
}

function hostname(raw: string) {
  const value = raw.trim();
  if (!value || /[\s:/?#@\\%*]/.test(value)) return;
  const host = httpUrl(`https://${value}`)?.hostname.replace(/\.$/, "");
  if (host && /^[a-z\d](?:[a-z\d.-]*[a-z\d])?$/i.test(host)) return host;
}

export function normaliseRule(value: unknown): NavigationRuleDraft | undefined {
  const parsed = draftSchema.safeParse(value);
  if (!parsed.success) return;
  const rule = parsed.data;
  const exceptions = rule.exceptions.map(hostname);
  if (!exceptions.every((host): host is string => host !== undefined)) return;
  const source = rule.source.trim();
  if (rule.scope === "domain") {
    const host = hostname(source);
    if (!host) return;
    rule.source = host;
  } else if (rule.scope === "any") {
    rule.source = "";
  } else {
    const url = httpUrl(source);
    if (
      !url ||
      source.includes("#") ||
      (rule.scope === "prefix" && source.includes("?"))
    )
      return;
    rule.source = url.href;
  }
  rule.subdomains = rule.scope === "domain" && rule.subdomains;
  rule.exceptions = [...new Set(exceptions)];
  if (rule.kind === "redirect") {
    const target = httpUrl(rule.destination.trim());
    if (!target || rule.scope === "any") return;
    rule.destination = target.href;
    return rule;
  }
  if (rule.query === "all") return { ...rule, names: [], keep: [] };
  const names = [
    ...new Set(rule.names.map((name) => name.trim()).filter(Boolean)),
  ];
  const keep = [
    ...new Set(rule.keep.map((name) => name.trim()).filter(Boolean)),
  ];
  if (
    ![...names, ...keep].every((name) => /^[\w.~-]{1,64}$/.test(name)) ||
    !names.some((name) => !keep.includes(name))
  )
    return;
  return { ...rule, names, keep };
}

export function readNavigationRules(value: unknown): NavigationRule[] {
  if (!Array.isArray(value)) return [];
  const rules = new Map<string, NavigationRule>();
  for (const item of value.slice(0, maxNavigationRules) as unknown[]) {
    if (
      !item ||
      typeof item !== "object" ||
      !("id" in item) ||
      typeof item.id !== "string" ||
      !/^[a-f\d-]{36}$/.test(item.id)
    )
      continue;
    const rule = normaliseRule(item);
    if (rule) rules.set(item.id, { ...rule, id: item.id });
  }
  return [...rules.values()];
}

export function originPattern(rule: NavigationRuleDraft) {
  if (rule.scope === "any") return "*://*/*";
  if (rule.scope === "domain")
    return `*://${rule.subdomains ? "*." : ""}${rule.source}/*`;
  const url = new URL(rule.source);
  return `${url.protocol}//${url.hostname}/*`;
}

function hostMatches(host: string, domain: string, subdomains: boolean) {
  return host === domain || (subdomains && host.endsWith(`.${domain}`));
}

function matches(rule: NavigationRuleDraft, url: URL) {
  const host = url.hostname.toLowerCase();
  if (rule.exceptions.some((except) => hostMatches(host, except, true)))
    return false;
  const address = url.href.split("#", 1)[0] ?? "";
  if (rule.scope === "exact") return address === rule.source;
  if (rule.scope === "prefix") return address.startsWith(rule.source);
  return (
    rule.scope === "any" || hostMatches(host, rule.source, rule.subdomains)
  );
}

function specificity(rule: NavigationRuleDraft) {
  if (rule.scope === "any") return 0;
  if (rule.scope === "domain")
    return 1_100 + rule.source.length * 2 + Number(!rule.subdomains);
  return (rule.scope === "exact" ? 4_000 : 2_000) + rule.source.length;
}

export function orderedRules<T extends NavigationRuleDraft>(rules: T[]) {
  return rules
    .filter((rule) => rule.enabled)
    .sort(
      (left, right) =>
        Number(right.kind === "redirect") - Number(left.kind === "redirect") ||
        specificity(right) - specificity(left),
    );
}

function removedNames(rule: Extract<NavigationRuleDraft, { kind: "strip" }>) {
  return rule.names.filter((name) => !rule.keep.includes(name));
}

function clean(
  url: URL,
  rule: Extract<NavigationRuleDraft, { kind: "strip" }>,
) {
  if (!url.search) return url.href;
  const next = new URL(url.href);
  const remove = new Set(removedNames(rule));
  next.search =
    rule.query === "all"
      ? ""
      : url.search
          .slice(1)
          .split("&")
          .filter((param) => !remove.has(param.split("=", 1)[0] ?? ""))
          .join("&");
  return next.href;
}

export function previewNavigation(rules: NavigationRuleDraft[], raw: string) {
  const url = httpUrl(raw.trim());
  if (!url) return;
  const order = orderedRules(rules);
  const seen = new Set<string>();
  let href = url.href;
  // Chrome bounds redirect chains. Refuse rules whose combined effect needs
  // an excessive number of redirects, including loops through stripped URLs.
  for (let hop = 0; hop < 16; hop++) {
    if (seen.has(href)) return { href, loop: true };
    seen.add(href);
    const current = new URL(href);
    let next = href;
    for (const rule of order) {
      if (!matches(rule, current)) continue;
      next = rule.kind === "redirect" ? rule.destination : clean(current, rule);
      if (next !== href) break;
    }
    if (next === href) return { href, loop: false };
    href = next;
  }
  return { href, loop: true };
}

export function cyclicRules(rules: NavigationRuleDraft[]) {
  const definiteLoop = rules.some(
    (rule) =>
      rule.enabled &&
      rule.kind === "redirect" &&
      (previewNavigation(rules, rule.destination)?.loop ||
        (rule.scope === "exact" &&
          rule.source.split("#", 1)[0] === rule.destination.split("#", 1)[0])),
  );
  if (definiteLoop) return true;
  // A rule can be activated independently after a site grant is restored. A
  // standalone redirect must therefore also be safe on its own.
  return rules.some(
    (rule) =>
      rule.enabled &&
      rule.kind === "redirect" &&
      matches(rule, new URL(rule.destination)),
  );
}

const re = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function urlRegex(rule: NavigationRuleDraft) {
  if (rule.scope === "prefix" || rule.scope === "exact")
    return `^${re(rule.source)}`;
  if (rule.scope === "any") return "^https?://[^/?#]+/";
  return `^https?://${rule.subdomains ? "(?:[^/?#.:]+\\.)*" : ""}${re(rule.source)}(?::[0-9]+)?/`;
}

export function networkRule(
  rule: NavigationRuleDraft,
  id: number,
  priority: number,
): chrome.declarativeNetRequest.Rule | undefined {
  let regexFilter = urlRegex(rule);
  let redirect: chrome.declarativeNetRequest.Redirect;
  if (rule.kind === "redirect") redirect = { url: rule.destination };
  else {
    if (
      rule.scope === "exact" &&
      clean(new URL(rule.source), rule) === rule.source
    )
      return;
    const parameters = removedNames(rule);
    redirect = {
      transform:
        rule.query === "all"
          ? { query: "" }
          : { queryTransform: { removeParams: parameters } },
    };
    if (rule.scope !== "exact")
      regexFilter +=
        rule.query === "all"
          ? "[^?#]*\\?[^#]+"
          : `[^?#]*\\?(?:[^&#]*&)*(?:${parameters.map(re).join("|")})(?:=|&|$)`;
  }
  if (rule.scope === "exact") regexFilter += "$";
  return {
    id,
    priority,
    action: { type: "redirect", redirect },
    condition: {
      regexFilter,
      isUrlFilterCaseSensitive: true,
      ...(rule.exceptions.length
        ? { excludedRequestDomains: rule.exceptions }
        : {}),
      resourceTypes: ["main_frame"],
      requestMethods: ["get"],
    },
  };
}
