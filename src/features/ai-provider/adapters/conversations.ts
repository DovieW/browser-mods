import type OpenAI from "openai";
import type { ResponseCreateParamsStreaming } from "openai/resources/responses/responses";
import { assistantBase, type AiProviderSettings } from "../domain/settings";
import {
  providerCredential,
  providerFailure,
  type AiProviderProfile,
} from "./text";

export async function openConversationProvider(
  profile: AiProviderProfile,
  signal: AbortSignal,
  generation: Partial<
    Pick<AiProviderSettings, "model" | "tier" | "effort">
  > = {},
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
  return conversationProvider(client, { ...settings, ...generation }, signal);
}

export function conversationProvider(
  client: OpenAI,
  settings: AiProviderSettings,
  signal: AbortSignal,
) {
  const baseURL = assistantBase(settings);
  const responseCopies = new Set<string>();
  function rememberResponse(id: unknown) {
    if (typeof id === "string" && /^[\w-]{1,256}$/.test(id))
      responseCopies.add(id);
  }
  async function clearResponseCopies() {
    if (!responseCopies.size) return;
    // Deleting a Response leaves its Conversation items available for history
    // and continuations. Try cleanup even when the user cancelled the run.
    const cleanup = AbortSignal.timeout(8000);
    const ids = [...responseCopies];
    for (let start = 0; start < ids.length && !cleanup.aborted; start += 4) {
      await Promise.allSettled(
        ids.slice(start, start + 4).map(async (id) => {
          await client.responses.delete(id, { signal: cleanup });
          responseCopies.delete(id);
        }),
      );
    }
  }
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
    rememberResponse,
    clearResponseCopies,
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
            store: true,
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
          if (event.type === "response.created")
            rememberResponse(event.response.id);
          signal.throwIfAborted();
          if (event.type === "response.output_text.delta") onDelta(event.delta);
          if (
            event.type === "response.completed" ||
            event.type === "response.incomplete" ||
            event.type === "response.failed"
          ) {
            rememberResponse(event.response.id);
            return event.response;
          }
          if (event.type === "error") break;
        }
      } catch (error) {
        return issue("Responses", error);
      } finally {
        await clearResponseCopies();
      }
      throw Error("The response stream ended before the turn completed.");
    },
  };
}
