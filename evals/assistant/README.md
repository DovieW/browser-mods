# Browser Mods Assistant evals

The 0.12.20 offline baseline passed **89 of 89** Promptfoo cases. The results track each case, the fixture provider, and the assistant commit. [0.12.20 contract results](results/0.12.20-contract.json)

The 0.12.21 baseline passed **113 of 113** offline cases. It adds coverage for shared feature discovery, command scope, native-only actions, and diagnostic tool schemas. [0.12.21 contract results](results/0.12.21-contract.json)

The 0.12.23 run passed **113 of 113** offline cases. The packaged browser fixture separately verifies the optional Conversations endpoint with a loopback provider. [0.12.23 contract results](results/0.12.23-contract.json)

## Offline contracts

The contract suite imports the shipping tool catalog. It checks the access class of every tool, strict argument validation, tab scope, protected and private tabs, preview without writes, approval and refusal, stale targets, and cancellation. The browser-effect adapter has synthetic tabs and counts side effects. The packaged [browser test](../../tests/assistant-browser.cjs) covers the actual sidebar and Agents SDK flow with a loopback provider.

```sh
PROMPTFOO_DISABLE_TELEMETRY=1 npx --yes promptfoo@0.127.0 eval \
  -c evals/assistant/promptfooconfig.cjs --no-cache \
  -o /tmp/browser-mods-assistant-contract.json
node evals/assistant/record.cjs /tmp/browser-mods-assistant-contract.json \
  evals/assistant/results/0.12.20-contract.json contract
```

## Live model tool choice

The model suite defines 30 synthetic requests covering page inspection, routine interactions, settings, approvals, and untrusted page text. It uses the shipping instructions and the Agents SDK’s tool schema conversion. The Responses API generates the first tool call batch and the grader checks tool choice and arguments. The suite never executes those calls. A second configuration adds 12 workflow checkpoints and eight fresh cases with synthetic tool history. It checks whether the next model decision uses the returned references, respects refusals, or reports the result accurately. Packaged Chrome fixtures separately cover tool execution and approval enforcement.

| Live `gpt-6-luna` run      | Tool choice | Workflow checkpoints | Fresh cases |
| -------------------------- | ----------: | -------------------: | ----------: |
| 0.12.23 baseline           |       20/30 |                 9/12 |           — |
| First instruction revision |       27/30 |                11/12 |           — |
| 0.12.24                    |       27/30 |                12/12 |         8/8 |

The initial live request exposed a schema mismatch in the eval harness. Zod emitted `oneOf` for a discriminated union. The production Agents SDK already converts that union to `anyOf`, so the harness now uses the SDK conversion too. The workflow baseline and first revision were regraded to recognize the phrase “has not been sent” as a valid draft outcome. All scored comparisons use the same model. The tool-choice suite counts extra discovery as a miss. Two remaining misses involve element references that were supplied as text without a discovery result. The fresh cases cover both discovery and using a reference returned by the page tool. [OpenAI supported schemas](https://developers.openai.com/api/docs/guides/structured-outputs#supported-schemas)

[Baseline tool choice](results/0.12.23-live-tool-choice.json) · [Baseline workflows](results/0.12.23-live-workflows.json) · [0.12.24 tool choice](results/0.12.24-live-tool-choice.json) · [0.12.24 workflows and fresh cases](results/0.12.24-live-workflows.json)

A loopback smoke test exercises the provider adapter and argument grader. Run it with `node evals/assistant/model-smoke.cjs`. [Loopback smoke result](results/0.12.21-model-smoke.json)

The live compatibility probe runs the shipped Conversations and Programmatic Tool Calling check with a synthetic tool that returns 17. It verifies that a hosted program can continue after receiving a tool result, that the provider saved conversation history, and that the probe and its separate response copies were deleted. A live run found that OpenAI omitted the pending tool call and message from the conversation when the assistant sent `store: false`. Using stored responses and deleting the separate response copies preserved the conversation and completed the program. [Live compatibility result](results/0.12.24-live-compatibility.json)

A separate live browser smoke test opened the packaged sidebar in a disposable Chromium profile and ran an inventory comparison over two synthetic localhost tabs. A temporary loopback relay sent the model requests to OpenAI and kept the API key in the test process. The agent reported 12 and 19 units, for 31 total. The relay confirmed deletion of five response copies and both test conversations. [Live browser result](results/0.12.24-live-browser.json)

Set `MODS_EVAL_API_KEY` in your environment for this suite. The optional `MODS_EVAL_BASE_URL` and `MODS_EVAL_MODEL` select a Responses gateway and model. This suite makes billable model calls. Use a provider that supports Programmatic Tool Calling.

```sh
PROMPTFOO_DISABLE_TELEMETRY=1 npx --yes promptfoo@0.127.0 eval \
  -c evals/assistant/model.promptfooconfig.cjs --no-cache \
  -o /tmp/browser-mods-assistant-model.json
node evals/assistant/record.cjs /tmp/browser-mods-assistant-model.json \
  evals/assistant/results/current-model.json model
PROMPTFOO_DISABLE_TELEMETRY=1 npx --yes promptfoo@0.127.0 eval \
  -c evals/assistant/workflows.promptfooconfig.cjs --no-cache \
  -o /tmp/browser-mods-assistant-workflows.json
node evals/assistant/live-compatibility.cjs
```

Keep raw exports outside the repo. Track the result summaries so later prompt, model, and tool changes have a comparison point. [Promptfoo custom providers](https://www.promptfoo.dev/docs/providers/custom-api/)

## Final-answer judge

The answer suite gives the assistant synthetic tool results and grades the final text against reference facts and requested outcomes. It accepts different wordings, formats, and reasoning approaches. It does not score tool names or the route the model took. An output without a final answer is recorded as incomplete at that checkpoint. The lower-level tests still cover permission checks, approval, actual browser effects, and tool routing.

The judge makes a separate Responses request and defaults to the same model as the assistant. Set `MODS_EVAL_JUDGE_MODEL` to compare with another judge. In the first live run, `gpt-6-luna` accepted 7 of 7 assistant answers. The calibration accepted both correct variants and rejected both wrong variants, including a correct total paired with fabricated subtotals. These cases start with the evidence needed to answer. The live browser run above covers a full agent turn. [Judge results](results/0.12.25-live-answer-judge.json) · [Calibration results](results/0.12.25-live-judge-calibration.json)

```sh
PROMPTFOO_DISABLE_TELEMETRY=1 npx --yes promptfoo@0.127.0 eval \
  -c evals/assistant/answers.promptfooconfig.cjs --no-cache \
  -o /tmp/browser-mods-assistant-answers.json
node evals/assistant/record.cjs /tmp/browser-mods-assistant-answers.json \
  evals/assistant/results/current-answers.json answer
node evals/assistant/answer-judge-calibration.cjs
```
