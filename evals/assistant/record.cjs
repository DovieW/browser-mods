const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const [, , input, output, suite] = process.argv;
if (
  !input ||
  !output ||
  !["contract", "model", "model-smoke", "answer"].includes(suite)
)
  throw Error(
    "Usage: node evals/assistant/record.cjs <promptfoo.json> <summary.json> <contract|model|model-smoke|answer>",
  );

const raw = JSON.parse(fs.readFileSync(input, "utf8"));
const run = raw.results;
if (
  !Array.isArray(run?.results) ||
  !run.stats ||
  Number.isNaN(Date.parse(run.timestamp))
)
  throw Error("Expected a Promptfoo evaluation export.");
const repo = path.resolve(__dirname, "../..");
const commit = execFileSync(
  "git",
  ["log", "-1", "--format=%h", "--", "src/features/assistant"],
  {
    cwd: repo,
    encoding: "utf8",
  },
).trim();
const providers = [...new Set(run.results.map(({ provider }) => provider.id))];
const { successes, failures, errors } = run.stats;
const summary = {
  suite,
  promptfoo: "0.127.0",
  assistantCommit: commit,
  timestamp: run.timestamp,
  providers,
  ...(suite === "answer"
    ? {
        judgeModel:
          process.env.MODS_EVAL_JUDGE_MODEL ||
          process.env.MODS_EVAL_MODEL ||
          "gpt-6.2-sol",
      }
    : {}),
  totals: { passed: successes, failed: failures, errors },
  cases: run.results.map((result) => ({
    name: result.testCase.description,
    passed: result.success,
    score: result.score,
    ...(suite === "answer"
      ? { judgment: result.gradingResult?.componentResults?.[0]?.reason }
      : {}),
  })),
};
fs.writeFileSync(output, JSON.stringify(summary, null, 2) + "\n");
