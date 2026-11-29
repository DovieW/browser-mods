export const origins = ["http://*/*", "https://*/*"];
export const engines = {
  Google: "https://www.google.com/search?q=%s",
  DuckDuckGo: "https://duckduckgo.com/?q=%s",
  Bing: "https://www.bing.com/search?q=%s",
  Brave: "https://search.brave.com/search?q=%s",
} as const;
export const defaults = {
  enabled: false,
  template: engines.Google as string,
  foreground: true,
  alwaysSearch: false,
  clearSelection: true,
};

export function webUrl(value: string) {
  try {
    const url = new URL(value);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return;
    return url;
  } catch {
    return;
  }
}

export function validTemplate(template: string) {
  const url = webUrl(template.replaceAll("%s", "browser-mods-query"));
  return (
    template.length <= 1000 &&
    /^https?:\/\/[^/?#]+[/?#]/i.test(template) &&
    template.includes("%s") &&
    !!url &&
    !url.hostname.includes("browser-mods-query")
  );
}

export function preferences(value: unknown): typeof defaults {
  if (!value || typeof value !== "object") return { ...defaults };
  const input = value as Partial<Record<keyof typeof defaults, unknown>>;
  return {
    enabled: input.enabled === true,
    template:
      typeof input.template === "string" && validTemplate(input.template)
        ? input.template
        : defaults.template,
    foreground: input.foreground !== false,
    alwaysSearch: input.alwaysSearch === true,
    clearSelection: input.clearSelection !== false,
  };
}

export function searchUrl(selection: string, settings: typeof defaults) {
  const text = selection.trim();
  if (!text || text.length > 8000) return;
  if (!settings.alwaysSearch && !/[\s\\]/.test(text)) {
    const explicit = /^https?:\/\//i.test(text);
    const url = webUrl(explicit ? text : `https://${text}`);
    if (
      url &&
      (explicit ||
        /^(?:localhost|(?:[\w-]+\.)+[a-z]{2,63}|(?:\d{1,3}\.){3}\d{1,3}|\[[a-f\d:]+\])$/i.test(
          url.hostname,
        ))
    )
      return url.href;
  }
  return webUrl(
    settings.template.replaceAll(
      "%s",
      encodeURIComponent(
        new TextDecoder().decode(new TextEncoder().encode(text)),
      ),
    ),
  )?.href;
}
