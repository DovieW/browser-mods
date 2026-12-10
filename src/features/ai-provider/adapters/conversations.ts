import type { ResponseCreateParamsStreaming } from "openai/resources/responses/responses";
import { assistantBase } from "../domain/settings";
import {
  providerCredential,
  providerFailure,
  type AiProviderProfile,
} from "./text";

export async function openConversationProvider(
  profile: AiProviderProfile,
  signal: AbortSignal,
) {
  const { settings } = profile;
  if (settings.api !== "responses" && !settings.conversationBase)
    throw Error(
      "AI Assistant requires a Responses provider with Conversations and Programmatic Tool Calling.",
    );
  const baseURL = assistantBase(settings);
  const key = await providerCredential(profile, signal, baseURL);
  const { default: OpenAI } = await import("openai");
  signal.throwIfAborted();
  const client = new OpenAI({
    apiKey: key || "anonymous",
    ...(key ? {} : { defaultHeaders: { Authorization: null } }),
    baseURL,
    dangerouslyAllowBrowser: true,
    maxRetries: 0,
    logLevel: "off",
    timeout: 120000,
    fetchOptions: {
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      cache: "no-store",
    },
  });
  function issue(stage: string, error: unknown): never {
    signal.throwIfAborted();
    const status =
      error && typeof error === "object" && "status" in error
        ? error.status
        : undefined;
    if (
      status === 400 ||
      status === 404 ||
      status === 405 ||
      status === 422 ||
      status === 501
    )
      throw Error(
        stage === "Responses"
          ? `Responses or Programmatic Tool Calling failed on ${new URL(baseURL).host} (HTTP ${status}). Check model access and compatibility in AI provider settings.`
          : `${stage} is unavailable on ${new URL(baseURL).host} (HTTP ${status}). Check the Conversations base URL in AI provider settings.`,
      );
    throw providerFailure(status);
  }
  return {
    client,
    async create() {
      try {
        const conversation = await client.conversations.create({}, { signal });
        if (!conversation.id || typeof conversation.id !== "string")
          throw Error("Conversation ID is missing.");
        return conversation.id;
      } catch (error) {
        return issue("Conversations", error);
      }
    },
    async items(id: string, limit: number) {
      try {
        const page = await client.conversations.items.list(
          id,
          { order: "desc", limit },
          { signal },
        );
        if (!Array.isArray(page.data))
          throw Error("Conversation has no items.");
        return { data: page.data, more: page.has_more };
      } catch (error) {
        return issue("Conversation history", error);
      }
    },
    async remove(id: string) {
      try {
        for (;;) {
          signal.throwIfAborted();
          const page = await client.conversations.items.list(
            id,
            { limit: 40 },
            { signal },
          );
          if (!Array.isArray(page.data))
            throw Error("Conversation has no items.");
          if (!page.data.length) break;
          for (const item of page.data) {
            if (!item.id) throw Error("Conversation item ID is missing.");
            await client.conversations.items.delete(
              item.id,
              { conversation_id: id },
              { signal },
            );
          }
        }
        const result = await client.conversations.delete(id, { signal });
        if (!result.deleted)
          throw Error("Conversation deletion was not acknowledged.");
      } catch (error) {
        return issue("Conversation deletion", error);
      }
    },
    async respond(
      request: Omit<ResponseCreateParamsStreaming, "model" | "stream">,
      onDelta: (delta: string) => void,
    ) {
      try {
        const stream = await client.responses.create(
          {
            ...request,
            model: settings.model,
            stream: true,
            store: false,
            ...(settings.tier !== "provider"
              ? { service_tier: settings.tier }
              : {}),
            ...(settings.effort !== "provider"
              ? { reasoning: { effort: settings.effort } }
              : {}),
          },
          { signal },
        );
        for await (const event of stream) {
          signal.throwIfAborted();
          if (event.type === "response.output_text.delta") onDelta(event.delta);
          if (
            event.type === "response.completed" ||
            event.type === "response.incomplete" ||
            event.type === "response.failed"
          )
            return event.response;
          if (event.type === "error") break;
        }
      } catch (error) {
        return issue("Responses", error);
      }
      throw Error("The response stream ended before the turn completed.");
    },
  };
}
