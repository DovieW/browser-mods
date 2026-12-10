const { catalogFor, exampleTabs } = require("./catalog.cjs");

let queue = Promise.resolve();

async function evaluate(test) {
  const abort = new AbortController();
  const tabs = exampleTabs();
  const previous = globalThis.chrome;
  let writes = 0;
  globalThis.chrome = {
    tabs: {
      query: async () => tabs,
      get: async (id) => ({ ...tabs.find((tab) => tab.id === id) }),
      update: async () => {
        writes++;
      },
      remove: async () => {
        writes++;
      },
      create: async () => {
        writes++;
      },
    },
    windows: {
      get: async () => ({ type: "normal", incognito: false }),
      update: async () => {},
    },
    permissions: { contains: async () => true },
  };
  try {
    const tools = catalogFor(test.mode ?? "tab", tabs[0], abort.signal);
    const tool = tools.get(test.tool);
    if (test.check === "count") return { count: tools.entries().length };
    if (test.check === "access")
      return { access: tool?.access ?? null, hosted: tool?.access === "read" };
    if (test.check === "schema")
      return { valid: tool.schema.safeParse(test.args).success };
    if (test.mode === "all" || test.check === "list") {
      const result = await tools
        .get("browser_list_tabs")
        .run(
          { query: test.query ?? null, offset: null },
          { signal: abort.signal },
        );
      if (!result.ok) throw Error("Tab listing failed.");
      if (test.check === "list")
        return {
          total: result.data.total,
          sites: result.data.items.map(({ title }) => title),
        };
    }
    if (test.aborted) abort.abort();
    if (test.check === "data") {
      const response = await tool.run(test.args, { signal: abort.signal });
      if (!response.ok) throw Error("Expected a successful tool result.");
      return Object.fromEntries(
        test.fields.split(",").map((field) => [field, response.data[field]]),
      );
    }
    let status;
    try {
      const plan = await tool.run(test.args, { signal: abort.signal });
      if ("preview" in plan) {
        status = "review";
        if (test.decision === "decline") status = "declined";
        else if (test.decision) {
          if (test.decision === "stale")
            tabs[0].url = "https://north.example/changed";
          await plan.check();
          await plan.apply();
          status = "done";
        }
      } else status = plan.ok ? "done" : "rejected";
    } catch {
      status = "rejected";
    }
    return { status, writes };
  } finally {
    if (previous === undefined) delete globalThis.chrome;
    else globalThis.chrome = previous;
  }
}

module.exports = class ContractProvider {
  id() {
    return "browser-mods:assistant-contracts";
  }
  async callApi(_prompt, { vars }) {
    const result = queue.then(() => evaluate(vars));
    queue = result.catch(() => {});
    return { output: JSON.stringify(await result) };
  }
};
