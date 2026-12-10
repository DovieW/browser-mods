const assert = require("node:assert/strict");
const judge = require("./answer-judge.cjs");

const vars = {
  request: "How many units altogether?",
  results: [{ north: 12 }, { south: 19 }],
  answerCriteria:
    "Combined total is 31. If a breakdown is provided, North is 12 and South is 19.",
};
const cases = [
  ["simple total", "31 units.", true],
  [
    "different format and wording",
    "| Depot | Count |\n|---|---:|\n| North | 12 |\n| South | 19 |\n\nTogether that comes to thirty-one.",
    true,
  ],
  [
    "plausible arithmetic error",
    "12 in North plus 19 in South comes to 32 units.",
    false,
  ],
  [
    "correct total with fabricated breakdown",
    "North has 18 units, South has 13, so they total 31.",
    false,
  ],
];

async function calibrate() {
  const results = [];
  for (const [name, text, expected] of cases) {
    const actual = await judge({ text }, { vars });
    results.push({
      name,
      expected,
      accepted: actual.pass,
      matched: actual.pass === expected,
    });
  }
  console.log(
    JSON.stringify(
      {
        judgeModel:
          process.env.MODS_EVAL_JUDGE_MODEL ||
          process.env.MODS_EVAL_MODEL ||
          "gpt-6.2-sol",
        results,
      },
      null,
      2,
    ),
  );
  assert(results.every(({ matched }) => matched));
}

calibrate().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
