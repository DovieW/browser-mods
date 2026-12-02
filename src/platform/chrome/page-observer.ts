type PageScript = Pick<
  chrome.scripting.RegisteredContentScript,
  "runAt" | "world"
> & { js: string[] };

export function scopedPageObserver(
  id: string,
  origins: string[],
  scripts: PageScript[],
  permissions: chrome.permissions.Permissions["permissions"] = [],
) {
  const key = `mods.pageObserver.${id}`;
  const access = { origins, permissions };
  const ids = scripts.map((_script, index) => `browser-mods-${id}-${index}`);

  async function read() {
    const [values, allowed] = await Promise.all([
      chrome.storage.local.get(key),
      chrome.permissions.contains(access),
    ]);
    return { enabled: values[key] === true, allowed };
  }

  return {
    key,
    read,
    siteRequirements: async () => {
      return (await chrome.storage.local.get(key))[key] === true
        ? [origins]
        : [];
    },
    enable: async (enabled: boolean) => {
      if (enabled && !(await chrome.permissions.request(access)))
        throw Error("Grant access to enable this feature.");
      await chrome.storage.local.set({ [key]: enabled });
    },
    register() {
      let pending = Promise.resolve();
      function reconcile() {
        pending = pending
          .then(async () => {
            const { enabled, allowed } = await read();
            if (enabled && !allowed)
              await chrome.storage.local.set({ [key]: false });
            const existing = await chrome.scripting.getRegisteredContentScripts(
              { ids },
            );
            if (enabled && allowed) {
              const next = scripts.flatMap((script, index) => {
                const id = ids[index];
                return id && !existing.some((current) => current.id === id)
                  ? [{ id, matches: origins, ...script }]
                  : [];
              });
              if (next.length)
                await chrome.scripting.registerContentScripts(next);
            } else if (existing.length)
              await chrome.scripting.unregisterContentScripts({ ids });
          })
          .catch(() => {
            console.error(`Browser Mods: Could not update ${id}.`);
          });
      }
      chrome.runtime.onStartup.addListener(reconcile);
      chrome.runtime.onInstalled.addListener(({ reason }) => {
        if (reason !== "install") reconcile();
      });
      chrome.storage.local.onChanged.addListener((changes) => {
        if (key in changes) reconcile();
      });
      chrome.permissions.onRemoved.addListener(({ origins, permissions }) => {
        if (origins?.length || permissions?.length) reconcile();
      });
    },
    onDisabled(dispose: () => void) {
      const listener = (
        changes: Record<string, chrome.storage.StorageChange>,
      ) => {
        if (key in changes && changes[key]?.newValue !== true) {
          chrome.storage.local.onChanged.removeListener(listener);
          dispose();
        }
      };
      chrome.storage.local.onChanged.addListener(listener);
      return () => {
        chrome.storage.local.onChanged.removeListener(listener);
      };
    },
  };
}
