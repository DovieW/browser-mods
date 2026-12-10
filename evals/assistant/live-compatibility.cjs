const assert = require("node:assert/strict");
const OpenAI = require("openai");
const { testLiveCompatibility } = require("./catalog.cjs");

async function probe() {
  const apiKey = process.env.MODS_EVAL_API_KEY;
  if (!apiKey) throw Error("Set MODS_EVAL_API_KEY to run the live probe.");
  const base = process.env.MODS_EVAL_BASE_URL || "https://api.openai.com/v1";
  const model = process.env.MODS_EVAL_MODEL || "gpt-6.2-sol";
  const host = new URL(base).hostname;
  const requests = {
    responses: 0,
    responseCopiesDeleted: 0,
    conversationsDeleted: 0,
  };
  const client = new OpenAI({
    apiKey,
    baseURL: base,
    logLevel: "off",
    maxRetries: 0,
    timeout: 45000,
    fetchOptions: { redirect: "error" },
    async fetch(input, init) {
      const request = new Request(input, init);
      const response = await fetch(request);
      if (response.ok) {
        const pathname = new URL(request.url).pathname;
        if (request.method === "POST" && pathname.endsWith("/responses"))
          requests.responses++;
        if (request.method === "DELETE" && /\/responses\/[^/]+$/.test(pathname))
          requests.responseCopiesDeleted++;
        if (
          request.method === "DELETE" &&
          /\/conversations\/[^/]+$/.test(pathname)
        )
          requests.conversationsDeleted++;
      }
      return response;
    },
  });
  const start = Date.now();
  const settings = {
    provider: host === "api.openai.com" ? "openai" : "custom",
    base,
    api: "responses",
    model,
    effort: "provider",
    tier: "provider",
  };
  await testLiveCompatibility(client, settings, AbortSignal.timeout(90000));
  assert.equal(requests.conversationsDeleted, 1);
  assert.equal(requests.responseCopiesDeleted, requests.responses);
  console.log(
    JSON.stringify(
      {
        model,
        host,
        passed: true,
        durationMs: Date.now() - start,
        ...requests,
      },
      null,
      2,
    ),
  );
}

probe().catch((error) => {
  console.error(
    String(error.message).replace(/(?:sk|sess)-[\w-]+/g, "[redacted]"),
  );
  process.exitCode = 1;
});
