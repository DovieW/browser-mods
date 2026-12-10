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

The model suite defines 30 synthetic requests covering page inspection, routine interactions, settings, approvals, and untrusted page text. It loads the shipping instructions and tool schemas, then grades the first Responses tool call batch without executing those calls. Native Chrome behavior and approval enforcement are covered by the separate fixtures. A loopback smoke test exercises the provider adapter and argument grader. Run it with `node evals/assistant/model-smoke.cjs`. The suite has no live baseline yet. [Loopback smoke result](results/0.12.21-model-smoke.json)

Set `MODS_EVAL_API_KEY` in your environment for this suite. The optional `MODS_EVAL_BASE_URL` and `MODS_EVAL_MODEL` select a Responses gateway and model. This suite makes billable model calls. Use a provider that supports Programmatic Tool Calling.

```sh
PROMPTFOO_DISABLE_TELEMETRY=1 npx --yes promptfoo@0.127.0 eval \
  -c evals/assistant/model.promptfooconfig.cjs --no-cache \
  -o /tmp/browser-mods-assistant-model.json
node evals/assistant/record.cjs /tmp/browser-mods-assistant-model.json \
  evals/assistant/results/0.12.20-model.json model
```

Keep raw exports outside the repo. Track the result summaries so later prompt, model, and tool changes have a comparison point. [Promptfoo custom providers](https://www.promptfoo.dev/docs/providers/custom-api/)
