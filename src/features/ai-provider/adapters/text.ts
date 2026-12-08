import type { AiProviderSettings } from "../domain/settings";
import { readAiProviderProfile, readProviderKey } from "./settings";

export type AiProviderProfile = Awaited<
  ReturnType<typeof readAiProviderProfile>
>;
type AiTextRequest = {
  instructions: string;
  input: string;
  maxOutputTokens?: number;
};

export function aiProviderOrigin(settings: AiProviderSettings) {
  const endpoint = new URL(settings.base);
  return `${endpoint.protocol}//${endpoint.hostname}/*`;
}

export async function requestAiText(
  { id, settings }: AiProviderProfile,
  { instructions, input, maxOutputTokens = 4096 }: AiTextRequest,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  const credential = await readProviderKey(id, settings);
  if ((settings.provider === "openai" || credential.synced) && !credential.key)
    throw Error(
      credential.synced
        ? "Unlock the synced key in Maintenance → AI provider."
        : "Save an OpenAI API key in Maintenance → AI provider.",
    );
  if (
    !(await chrome.permissions.contains({
      origins: [aiProviderOrigin(settings)],
    }))
  )
    throw Error("Allow access to the configured provider.");
  const key = credential.key;
  signal.throwIfAborted();
  const tier = settings.tier === "provider" ? undefined : settings.tier;
  const effort = settings.effort === "provider" ? undefined : settings.effort;
  const responses = {
    model: settings.model,
    instructions,
    input,
    max_output_tokens: maxOutputTokens,
    ...(tier ? { service_tier: tier } : {}),
    ...(effort ? { reasoning: { effort } } : {}),
  };
  let text: unknown;
  if (settings.provider === "openai") {
    const { default: OpenAI } = await import("openai");
    signal.throwIfAborted();
    const client = new OpenAI({
      apiKey: key,
      baseURL: settings.base,
      dangerouslyAllowBrowser: true,
      maxRetries: 0,
      logLevel: "off",
      timeout: 90000,
      fetchOptions: {
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
        cache: "no-store",
      },
    });
    const result = await client.responses
      .create({ ...responses, store: false }, { signal })
      .catch((error: unknown) => {
        throw providerFailure(
          error && typeof error === "object" && "status" in error
            ? error.status
            : undefined,
        );
      });
    if (result.status === "completed") text = result.output_text;
  } else {
    const body =
      settings.api === "responses"
        ? responses
        : {
            model: settings.model,
            messages: [
              { role: "system", content: instructions },
              { role: "user", content: input },
            ],
            reasoning_effort: effort,
            service_tier: tier,
          };
    const reply = await fetch(
      settings.base +
        (settings.api === "responses" ? "/responses" : "/chat/completions"),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(key ? { Authorization: `Bearer ${key}` } : {}),
        },
        body: JSON.stringify(body),
        redirect: "error",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
        signal: AbortSignal.any([signal, AbortSignal.timeout(90000)]),
      },
    );
    if (!reply.ok) throw providerFailure(reply.status);
    const result = (await reply.json()) as {
      status?: string;
      output_text?: string;
      output?: {
        type?: string;
        content?: { type?: string; text?: string }[];
      }[];
      choices?: { finish_reason?: string; message?: { content?: string } }[];
    };
    if (settings.api === "chat") {
      const choice = result.choices?.[0];
      if (choice?.finish_reason === "stop" || !choice?.finish_reason)
        text = choice?.message?.content;
    } else if (!result.status || result.status === "completed") {
      text =
        result.output_text ??
        result.output
          ?.flatMap((item) =>
            item.type === "message"
              ? (item.content ?? [])
                  .filter((part) => part.type === "output_text")
                  .map((part) => part.text)
              : [],
          )
          .join("\n");
    }
  }
  if (typeof text !== "string" || !text.trim())
    throw Error("The provider did not return a complete reply.");
  return text.trim().slice(0, 12000);
}
function providerFailure(status: unknown) {
  if (status === 401 || status === 403)
    return Error("The provider rejected the API key or model access.");
  if (status === 429)
    return Error("The provider reached its rate or quota limit.");
  if (status === 400 || status === 404 || status === 422)
    return Error(
      "Check the provider URL, model, service tier, and reasoning effort.",
    );
  return Error("The provider could not complete the request.");
}
