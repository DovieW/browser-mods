import { z } from "zod";
import { openProvider, type AiProviderProfile } from "./text";

type Tool = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
};
type ToolAnswer = { output: unknown; sourceBytes?: number };
const call = z.object({
  name: z.string().max(96),
  arguments: z.string().max(4096),
});
const responseOutput = z.array(z.looseObject({ type: z.string() })).max(64);
const response = z.object({
  status: z.string().optional(),
  output: responseOutput,
  output_text: z.string().optional(),
});
const chat = z.object({
  choices: z
    .array(
      z.object({
        finish_reason: z.string().nullish(),
        message: z.looseObject({
          role: z.literal("assistant"),
          content: z.string().nullish(),
          tool_calls: z
            .array(
              z.object({
                id: z.string().min(1).max(256),
                type: z.literal("function"),
                function: call,
              }),
            )
            .max(32)
            .optional(),
        }),
      }),
    )
    .min(1),
});
const responseCall = call.extend({ call_id: z.string().min(1).max(256) });
const outputText = z.object({
  content: z.array(z.object({ type: z.string(), text: z.string().optional() })),
});
type ToolBudget = {
  calls: number;
  rounds: number;
  sourceBytes: number;
  outputBytes: number;
  explorationMs: number;
};
const finalInstruction =
  "The investigation budget has ended. Answer now using the tool results already provided. State any limits in the evidence or coverage.";

export async function requestAiTools(
  profile: AiProviderProfile,
  task: {
    instructions: string;
    input: string;
    tools: Tool[];
    budget: ToolBudget;
  },
  execute: (
    name: string,
    args: string,
    sourceBytes: number,
  ) => Promise<ToolAnswer>,
  signal: AbortSignal,
) {
  const provider = await openProvider(profile, signal);
  const { instructions, input, tools, budget } = task;
  const history: Record<string, unknown>[] = [{ role: "user", content: input }];
  let calls = 0;
  let rounds = 0;
  let remainingSource = budget.sourceBytes;
  let remainingOutput = budget.outputBytes;
  const explorationEnd = performance.now() + budget.explorationMs;
  const callIds = new Set<string>();
  const completed = new Set<string>();
  const encoder = new TextEncoder();
  for (;;) {
    signal.throwIfAborted();
    const final =
      calls >= budget.calls ||
      rounds >= budget.rounds ||
      remainingOutput <= 0 ||
      performance.now() >= explorationEnd;
    const guidance = final
      ? instructions + "\n" + finalInstruction
      : instructions;
    const raw = await provider
      .send(
        provider.api === "responses"
          ? {
              ...provider.responses,
              instructions: guidance,
              input: history,
              max_output_tokens: final ? 4000 : 2800,
              store: false,
              ...(profile.settings.provider === "openai"
                ? { include: ["reasoning.encrypted_content"] }
                : {}),
              ...(!final && {
                tools: tools.map((tool) => ({
                  ...tool,
                  type: "function",
                  strict: true,
                })),
              }),
            }
          : {
              ...provider.chat,
              messages: [{ role: "system", content: guidance }, ...history],
              ...(!final && {
                tools: tools.map((tool) => ({
                  type: "function",
                  function: tool,
                })),
              }),
            },
      )
      .catch((error: unknown) => {
        signal.throwIfAborted();
        throw Error(
          `${error instanceof Error ? error.message : "The provider request failed."} AI Search requires a model and endpoint with function calling.`,
        );
      });
    signal.throwIfAborted();
    let text: string | undefined;
    let queued: { id: string; name: string; arguments: string }[];
    if (provider.api === "responses") {
      const parsed = response.safeParse(raw);
      if (
        !parsed.success ||
        (parsed.data.status && parsed.data.status !== "completed")
      )
        throw Error("The provider returned an incomplete AI Search response.");
      const { output } = parsed.data;
      queued = output
        .filter((item) => item.type === "function_call")
        .map((item) => {
          const value = responseCall.parse(item);
          return {
            id: value.call_id,
            name: value.name,
            arguments: value.arguments,
          };
        });
      text =
        parsed.data.output_text ||
        output
          .filter((item) => item.type === "message")
          .flatMap((item) => outputText.parse(item).content)
          .filter((part) => part.type === "output_text")
          .map((part) => part.text ?? "")
          .join("\n");
      history.push(...output);
    } else {
      const parsed = chat.safeParse(raw);
      const choice = parsed.success ? parsed.data.choices[0] : undefined;
      if (
        !choice ||
        (choice.finish_reason &&
          !["stop", "tool_calls"].includes(choice.finish_reason))
      )
        throw Error("The provider returned an incomplete AI Search response.");
      text = choice.message.content ?? undefined;
      queued = (choice.message.tool_calls ?? []).map((item) => ({
        id: item.id,
        ...item.function,
      }));
      history.push(choice.message);
    }
    if (!queued.length) {
      if (!text?.trim() || text.length > 16000)
        throw Error("The provider did not return usable AI Search results.");
      return { text: text.trim(), limited: final };
    }
    if (final)
      throw Error(
        "The provider requested tools after the final answer was requested.",
      );
    rounds++;
    for (const next of queued) {
      signal.throwIfAborted();
      if (callIds.has(next.id))
        throw Error("The provider repeated a tool call ID.");
      callIds.add(next.id);
      const key = JSON.stringify([next.name, next.arguments]);
      let content = JSON.stringify({
        error: "Investigation budget exhausted. Use prior tool results.",
      });
      if (
        calls < budget.calls &&
        remainingOutput > 0 &&
        performance.now() < explorationEnd
      ) {
        calls++;
        const answer = completed.has(key)
          ? {
              output: {
                error: "This tool request already ran. Use the earlier result.",
              },
            }
          : tools.some((tool) => tool.name === next.name)
            ? await execute(
                next.name,
                next.arguments,
                Math.min(remainingSource, remainingOutput),
              )
            : { output: { error: "Unknown tool" } };
        const encoded = JSON.stringify(answer.output);
        const outputBytes = encoder.encode(encoded).length;
        const sourceBytes = answer.sourceBytes ?? 0;
        if (outputBytes <= remainingOutput && sourceBytes <= remainingSource) {
          content = encoded;
          remainingOutput -= outputBytes;
          remainingSource -= sourceBytes;
          completed.add(key);
        } else remainingOutput = 0;
      }
      history.push(
        provider.api === "responses"
          ? { type: "function_call_output", call_id: next.id, output: content }
          : { role: "tool", tool_call_id: next.id, content },
      );
    }
  }
}
