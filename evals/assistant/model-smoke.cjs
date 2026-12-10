const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");

const output =
  process.argv[2] ?? path.join(os.tmpdir(), "browser-mods-model-smoke.json");
const server = http.createServer(async (request, response) => {
  try {
    const parts = [];
    for await (const chunk of request) parts.push(chunk);
    const { instructions, tools, model } = JSON.parse(Buffer.concat(parts));
    assert.equal(model, "responses-fixture");
    assert.match(instructions, /You are Browser Mods AI Assistant/);
    assert.equal(tools.filter(({ type }) => type === "function").length, 56);
    assert.deepEqual(
      tools.find(({ name }) => name === "mods_run_command").allowed_callers,
      ["direct"],
    );
    assert.deepEqual(
      tools.find(({ name }) => name === "mods_recent_activity").allowed_callers,
      ["direct", "programmatic"],
    );
    const scroll = tools.find(({ name }) => name === "page_scroll");
    assert.deepEqual(scroll.allowed_callers, ["direct"]);
    response.setHeader("Content-Type", "application/json");
    response.end(
      JSON.stringify({
        id: "resp_fixture",
        object: "response",
        status: "completed",
        output: [
          {
            id: "fc_scroll",
            type: "function_call",
            status: "completed",
            call_id: "scroll_fixture",
            name: scroll.name,
            arguments: JSON.stringify({ tab: "current", pixels: 400 }),
          },
        ],
        usage: { input_tokens: 15, output_tokens: 5, total_tokens: 20 },
      }),
    );
  } catch (error) {
    response.writeHead(500);
    response.end();
    console.error(error);
  }
});

server.listen(0, "127.0.0.1", () => {
  const child = spawn(
    "npx",
    [
      "--yes",
      "promptfoo@0.127.0",
      "eval",
      "-c",
      "evals/assistant/model.promptfooconfig.cjs",
      "--filter-pattern",
      "^routine: scroll$",
      "--no-cache",
      "--no-table",
      "--no-progress-bar",
      "-o",
      output,
    ],
    {
      cwd: path.resolve(__dirname, "../.."),
      stdio: "inherit",
      env: {
        ...process.env,
        PROMPTFOO_DISABLE_TELEMETRY: "1",
        MODS_EVAL_API_KEY: "test-only",
        MODS_EVAL_BASE_URL: "http://127.0.0.1:" + server.address().port + "/v1",
        MODS_EVAL_MODEL: "responses-fixture",
      },
    },
  );
  child.on("exit", (code) => {
    process.exitCode = code ?? 1;
    server.close();
  });
  child.on("error", (error) => {
    console.error(error);
    process.exitCode = 1;
    server.close();
  });
});
