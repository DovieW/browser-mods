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
const responseOutput = z.array(z.looseObject({ type: z.string() })).max(32);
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
            .max(8)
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
const toolLimit = 8;

export async function requestAiTools(
  profile: AiProviderProfile,
  task: { instructions: string; input: string; tools: Tool[] },
  execute: (
    name: string,
    args: string,
    sourceBytes: number,
  ) => Promise<ToolAnswer>,
  signal: AbortSignal,
) {
  const provider = await openProvider(profile, signal);
  const { instructions, input, tools } = task;
  const history: Record<string, unknown>[] = [{ role: "user", content: input }];
  let calls = 0;
  let pendingSource = 0;
  let remainingSource = 24 * 1024;
  const callIds = new Set<string>();
  for (;;) {
    signal.throwIfAborted();
    if (pendingSource > remainingSource)
      throw Error(
        "AI Search reached its source-sharing limit. Try a narrower question.",
      );
    remainingSource -= pendingSource;
    const raw = await provider
      .send(
        provider.api === "responses"
          ? {
              ...provider.responses,
              instructions,
              input: history,
              max_output_tokens: 2400,
              store: false,
              ...(profile.settings.provider === "openai"
                ? { include: ["reasoning.encrypted_content"] }
                : {}),
              tools: tools.map((tool) => ({
                ...tool,
                type: "function",
                strict: true,
              })),
            }
          : {
              ...provider.chat,
              messages: [{ role: "system", content: instructions }, ...history],
              tools: tools.map((tool) => ({
                type: "function",
                function: tool,
              })),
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
      return text.trim();
    }
    if (calls + queued.length > toolLimit)
      throw Error("AI Search reached its tool limit. Try a narrower question.");
    calls += queued.length;
    for (const next of queued) {
      signal.throwIfAborted();
      if (callIds.has(next.id))
        throw Error("The provider repeated a tool call ID.");
      callIds.add(next.id);
      const available = Math.max(0, remainingSource - pendingSource);
      const answer = tools.some((tool) => tool.name === next.name)
        ? await execute(next.name, next.arguments, available)
        : { output: { error: "Unknown tool" } };
      const bytes = answer.sourceBytes ?? 0;
      if (bytes > available)
        throw Error("AI Search reached its source-sharing limit.");
      pendingSource += bytes;
      const content = JSON.stringify(answer.output);
      history.push(
        provider.api === "responses"
          ? { type: "function_call_output", call_id: next.id, output: content }
          : { role: "tool", tool_call_id: next.id, content },
      );
    }
  }
}
