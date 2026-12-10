import { matchesScope } from "../../../core/rules/scope";
import { activePageRulesKey } from "./storage";
import { readPageRules, type PageRule } from "../domain/rules";

const maxDocumentBytes = 4 * 1024 * 1024;
type Session = { frameId: string };
type Header = { name: string; value: string };

function headers(value: unknown): value is Header[] {
  return (
    Array.isArray(value) &&
    value.every(
      (entry: unknown) =>
        !!entry &&
        typeof entry === "object" &&
        "name" in entry &&
        typeof entry.name === "string" &&
        "value" in entry &&
        typeof entry.value === "string",
    )
  );
}

function matching(rules: PageRule[], address: string | undefined) {
  const url = URL.parse(address ?? "");
  return url ? rules.filter((rule) => matchesScope(rule, url)) : [];
}

function removeOnce(document: string, source: string) {
  const normalized = document.replace(/\r\n?/g, "\n");
  const needle = source.replace(/\r\n?/g, "\n");
  const start = normalized.indexOf(needle);
  if (start < 0) return { document, ambiguous: false };
  if (normalized.indexOf(needle, start + 1) >= 0)
    return { document, ambiguous: true };
  if (normalized === document)
    return {
      document:
        document.slice(0, start) + document.slice(start + needle.length),
      ambiguous: false,
    };
  let raw = 0;
  let position = 0;
  let rawStart = 0;
  while (position < start + needle.length) {
    if (position === start) rawStart = raw;
    if (document[raw] === "\r" && document[raw + 1] === "\n") raw++;
    raw++;
    position++;
  }
  return {
    document: document.slice(0, rawStart) + document.slice(raw),
    ambiguous: false,
  };
}

export function registerDocumentRewrite() {
  let rules: PageRule[] = [];
  const sessions = new Map<number, Session>();
  const changes = new Map<number, Promise<void>>();
  const canceled = new Set<number>();
  const failures = new Map<number, string>();
  const outcomes = new Map<number, string>();
  let observing = false;
  let revision = 0;

  function serialize(tabId: number, task: () => Promise<void>) {
    const previous = changes.get(tabId) ?? Promise.resolve();
    const work = previous.catch(() => {}).then(task);
    changes.set(tabId, work);
    void work
      .finally(() => {
        if (changes.get(tabId) === work) changes.delete(tabId);
      })
      .catch(() => {});
    return work;
  }

  async function reconcile(tabId: number) {
    return serialize(tabId, async () => {
      const tab = await chrome.tabs.get(tabId).catch(() => undefined);
      const needed =
        !!tab &&
        !tab.incognito &&
        !tab.discarded &&
        !tab.frozen &&
        matching(rules, tab.url).length > 0;
      if (!needed && sessions.has(tabId)) {
        sessions.delete(tabId);
        await chrome.debugger.detach({ tabId }).catch(() => {});
        failures.delete(tabId);
      }
      if (!needed || sessions.has(tabId) || canceled.has(tabId)) return;
      const target = { tabId };
      let attached = false;
      try {
        await chrome.debugger.attach(target, "1.3");
        attached = true;
        const frame = await chrome.debugger.sendCommand<
          object,
          {
            frameTree?: { frame?: { id?: string } };
          }
        >(target, "Page.getFrameTree");
        const frameId = frame?.frameTree?.frame?.id;
        if (!frameId) throw Error("The main frame is unavailable.");
        const current = await chrome.tabs.get(tabId);
        if (current.incognito || !matching(rules, current.url).length)
          throw Error("The tab changed before the rule was ready.");
        sessions.set(tabId, { frameId });
        await chrome.debugger.sendCommand(target, "Fetch.enable", {
          patterns: [{ resourceType: "Document", requestStage: "Response" }],
        });
        failures.delete(tabId);
      } catch {
        sessions.delete(tabId);
        if (attached) await chrome.debugger.detach(target).catch(() => {});
        failures.set(
          tabId,
          "Chrome could not start document rewriting for this tab.",
        );
      }
    });
  }

  async function refresh() {
    const current = ++revision;
    const values = await chrome.storage.local.get(activePageRulesKey);
    if (current !== revision) return;
    rules = readPageRules(values[activePageRulesKey]).filter(
      (rule) => rule.enabled && rule.action === "remove-document-text",
    );
    if (rules.length) observe(true);
    if (!rules.length && !sessions.size) {
      observe(false);
      return;
    }
    const tabs = await chrome.tabs.query({});
    await Promise.all(
      tabs
        .filter(
          (tab) =>
            tab.id !== undefined &&
            (sessions.has(tab.id) || matching(rules, tab.url).length > 0),
        )
        .map((tab) => reconcile(tab.id as number)),
    );
    if (current === revision && !rules.length) observe(false);
  }

  async function rewrite(target: chrome.debugger.Debuggee, raw: unknown) {
    if (target.tabId === undefined || !raw || typeof raw !== "object") return;
    const event = raw as {
      requestId?: unknown;
      resourceType?: unknown;
      frameId?: unknown;
      responseStatusCode?: unknown;
      responseStatusText?: unknown;
      responseHeaders?: unknown;
      request?: { url?: unknown };
    };
    if (typeof event.requestId !== "string") return;
    const requestId = event.requestId;
    let continued = false;
    try {
      const session = sessions.get(target.tabId);
      const relevant =
        typeof event.request?.url === "string"
          ? matching(rules, event.request.url)
          : [];
      if (
        !session ||
        event.frameId !== session.frameId ||
        event.resourceType !== "Document" ||
        typeof event.responseStatusCode !== "number" ||
        event.responseStatusCode < 200 ||
        event.responseStatusCode >= 300 ||
        !headers(event.responseHeaders) ||
        !relevant.length
      )
        return;
      const type =
        event.responseHeaders.find(
          (header) => header.name.toLowerCase() === "content-type",
        )?.value ?? "";
      if (
        !/^(text\/html|application\/xhtml\+xml)(?:\s*;|\s*$)/i.test(type) ||
        (/charset\s*=/i.test(type) &&
          !/charset\s*=\s*["']?utf-?8(?:["';\s]|$)/i.test(type))
      ) {
        outcomes.set(target.tabId, "The response is not UTF-8 HTML.");
        return;
      }
      const length = event.responseHeaders.find(
        (header) => header.name.toLowerCase() === "content-length",
      )?.value;
      if (length && Number(length) > maxDocumentBytes) {
        outcomes.set(target.tabId, "The document exceeded the 4 MiB limit.");
        return;
      }
      const body = await chrome.debugger.sendCommand<
        { requestId: string },
        {
          body?: unknown;
          base64Encoded?: unknown;
        }
      >(target, "Fetch.getResponseBody", { requestId });
      if (
        typeof body?.body !== "string" ||
        typeof body.base64Encoded !== "boolean"
      )
        return;
      let text: string;
      if (body.base64Encoded) {
        const bytes = Uint8Array.from(atob(body.body), (char) =>
          char.charCodeAt(0),
        );
        if (bytes.length > maxDocumentBytes) {
          outcomes.set(target.tabId, "The document exceeded the 4 MiB limit.");
          return;
        }
        text = new TextDecoder("utf-8", {
          fatal: true,
          ignoreBOM: true,
        }).decode(bytes);
      } else {
        text = body.body;
        if (new TextEncoder().encode(text).length > maxDocumentBytes) {
          outcomes.set(target.tabId, "The document exceeded the 4 MiB limit.");
          return;
        }
      }
      let updated = text;
      let ambiguous = false;
      for (const rule of relevant) {
        const result = removeOnce(updated, rule.detail);
        updated = result.document;
        ambiguous ||= result.ambiguous;
      }
      if (updated === text) {
        outcomes.set(
          target.tabId,
          ambiguous
            ? "The saved text appeared more than once."
            : "The saved text was not present in the response.",
        );
        return;
      }
      const bytes = new TextEncoder().encode(updated);
      let binary = "";
      for (let offset = 0; offset < bytes.length; offset += 8192)
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
      const responseHeaders = event.responseHeaders.filter(
        (header) =>
          ![
            "content-length",
            "content-encoding",
            "transfer-encoding",
            "content-md5",
            "digest",
            "etag",
          ].includes(header.name.toLowerCase()),
      );
      responseHeaders.push({
        name: "Content-Length",
        value: String(bytes.length),
      });
      await chrome.debugger.sendCommand(target, "Fetch.fulfillRequest", {
        requestId,
        responseCode: event.responseStatusCode,
        responseHeaders,
        ...(typeof event.responseStatusText === "string"
          ? { responsePhrase: event.responseStatusText }
          : {}),
        body: btoa(binary),
      });
      continued = true;
      outcomes.set(
        target.tabId,
        ambiguous
          ? "Document rewritten; another rule matched more than once."
          : "Document rewritten before parsing.",
      );
    } catch {
      outcomes.set(target.tabId, "Chrome could not rewrite the response.");
      // If rewriting fails, release the original response.
    } finally {
      if (!continued)
        await chrome.debugger
          .sendCommand(target, "Fetch.continueRequest", { requestId })
          .catch(() => {});
    }
  }

  function event(
    target: chrome.debugger.Debuggee,
    method: string,
    params?: object,
  ) {
    if (
      method === "Fetch.requestPaused" &&
      target.tabId !== undefined &&
      sessions.has(target.tabId)
    )
      void rewrite(target, params);
  }
  function detached(
    target: chrome.debugger.Debuggee,
    reason: `${chrome.debugger.DetachReason}`,
  ) {
    if (target.tabId === undefined || !sessions.has(target.tabId)) return;
    sessions.delete(target.tabId);
    if (reason === "canceled_by_user") {
      canceled.add(target.tabId);
      failures.set(
        target.tabId,
        "Chrome debugger was disconnected. Re-enable the rule to retry.",
      );
    }
  }
  function updated(tabId: number, info: chrome.tabs.OnUpdatedInfo) {
    if (rules.length && info.status === "complete") void reconcile(tabId);
  }
  function removed(tabId: number) {
    sessions.delete(tabId);
    canceled.delete(tabId);
    failures.delete(tabId);
    outcomes.delete(tabId);
  }
  function observe(enabled: boolean) {
    if (observing === enabled) return;
    observing = enabled;
    if (enabled) {
      chrome.debugger.onEvent.addListener(event);
      chrome.debugger.onDetach.addListener(detached);
      chrome.tabs.onUpdated.addListener(updated);
      chrome.tabs.onRemoved.addListener(removed);
    } else {
      chrome.debugger.onEvent.removeListener(event);
      chrome.debugger.onDetach.removeListener(detached);
      chrome.tabs.onUpdated.removeListener(updated);
      chrome.tabs.onRemoved.removeListener(removed);
    }
  }
  chrome.storage.local.onChanged.addListener((changed) => {
    if (activePageRulesKey in changed) {
      canceled.clear();
      void refresh();
    }
  });
  void refresh();
  return {
    async ready(tabId: number) {
      await refresh();
      await reconcile(tabId);
      return { ready: sessions.has(tabId), error: failures.get(tabId) };
    },
    status(tabId: number) {
      return {
        ready: sessions.has(tabId),
        error: failures.get(tabId),
        outcome: outcomes.get(tabId),
      };
    },
  };
}
