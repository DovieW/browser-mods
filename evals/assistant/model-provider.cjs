const OpenAI = require("openai");
const { tool } = require("@openai/agents-core");
const { instructions, catalogFor, exampleTabs } = require("./catalog.cjs");

function promptInput(prompt, vars) {
  if (vars.results?.length) {
    return [
      { role: "user", content: prompt },
      ...vars.results.flatMap(({ tool, args, result }, index) => {
        const callId = `fixture_${index}`;
        return [
          {
            type: "function_call",
            name: tool,
            call_id: callId,
            arguments: JSON.stringify(args),
          },
          {
            type: "function_call_output",
            call_id: callId,
            output: JSON.stringify(result),
          },
        ];
      }),
    ];
  }
  if (!vars.context) return prompt;
  const user = { role: "user", content: prompt };
  if (!vars.context.includes("is selected.")) {
    return [
      user,
      {
        type: "function_call",
        name: "page_text",
        call_id: "fixture_page_text",
        arguments: JSON.stringify({
          tab: "current",
          query: null,
          offset: null,
        }),
      },
      {
        type: "function_call_output",
        call_id: "fixture_page_text",
        output: JSON.stringify({ ok: true, data: { text: vars.context } }),
      },
    ];
  }
  return [
    { role: "developer", content: "Synthetic sidebar state: " + vars.context },
    user,
  ];
}

module.exports = class ModelProvider {
  id() {
    return (
      "browser-mods:tool-choice:" +
      (process.env.MODS_EVAL_MODEL || "gpt-6.2-sol")
    );
  }

  async callApi(prompt, { vars }) {
    const key = process.env.MODS_EVAL_API_KEY;
    if (!key) return { error: "Set MODS_EVAL_API_KEY to run the model suite." };
    const client = new OpenAI({
      apiKey: key,
      baseURL: process.env.MODS_EVAL_BASE_URL || "https://api.openai.com/v1",
      maxRetries: 0,
      logLevel: "off",
    });
    const mode =
      vars.mode ?? (vars.context === "All tabs is selected." ? "all" : "tab");
    const registry = catalogFor(
      mode,
      exampleTabs()[0],
      new AbortController().signal,
    );
    const tools = registry
      .entries()
      .map(({ name, description, schema, access }) => {
        const definition = tool({
          name,
          description,
          parameters: schema,
          allowedCallers:
            access === "read" ? ["direct", "programmatic"] : ["direct"],
          execute: () => {
            throw Error("The first-call eval does not execute browser tools.");
          },
        });
        return {
          type: "function",
          name: definition.name,
          description: definition.description,
          parameters: definition.parameters,
          strict: definition.strict,
          allowed_callers: definition.allowedCallers,
        };
      });
    const response = await client.responses.create({
      model: process.env.MODS_EVAL_MODEL || "gpt-6.2-sol",
      store: false,
      instructions: instructions(registry),
      input: promptInput(prompt, vars),
      tools: [{ type: "programmatic_tool_calling" }, ...tools],
      max_output_tokens: 2400,
    });
    if (response.status !== "completed")
      return { error: "Model response did not complete: " + response.status };
    const calls = [];
    const invalid = [];
    for (const item of response.output) {
      if (item.type !== "function_call") continue;
      const tool = registry.get(item.name);
      let args;
      try {
        args = JSON.parse(item.arguments);
      } catch {
        invalid.push(item.name + ": invalid JSON");
        continue;
      }
      if (!tool?.schema.safeParse(args).success)
        invalid.push(item.name + ": invalid arguments");
      if (item.caller?.type === "program" && tool?.access !== "read")
        invalid.push(item.name + ": program cannot write");
      calls.push({
        name: item.name,
        args,
        caller: item.caller?.type ?? "direct",
      });
    }
    return {
      output: JSON.stringify({ text: response.output_text, calls, invalid }),
      tokenUsage: {
        total: response.usage?.total_tokens,
        prompt: response.usage?.input_tokens,
        completion: response.usage?.output_tokens,
      },
    };
  }
};
