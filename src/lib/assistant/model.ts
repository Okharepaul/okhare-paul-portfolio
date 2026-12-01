/**
 * The one place that talks to the model. It takes a checked conversation and
 * gives back the answer as pieces of text, as they are written. The model is
 * Claude, through Anthropic's own SDK; the key and (optionally) the model come
 * from the environment and never reach the browser.
 */
import Anthropic from "@anthropic-ai/sdk";
import { FOLLOW_UP_MARK, type ChatTurn } from "./protocol";
import { buildSystemPrompt, pageNote } from "./prompt";

/** How a reply ended: whole, cut off at the length limit, or declined by the model's safety checks. */
export type AnswerEnd = "complete" | "cut-short" | "declined";

/** Why no reply came, in terms the endpoint can turn into words for the visitor. */
export type AnswerFailure = "busy" | "misconfigured" | "unreachable" | "failed";

export class AnswerError extends Error {
  constructor(readonly reason: AnswerFailure) {
    super(`The assistant could not answer: ${reason}`);
    this.name = "AnswerError";
  }
}

// The owner's choice (1 Dec 2026): the assistant answers from a reference it is handed, which the smallest model
// does well, fastest and at the lowest cost. `ASSISTANT_MODEL` moves it up without a code change.
const DEFAULT_MODEL = "claude-haiku-5-5";
/** The models `ASSISTANT_MODEL` may name. All take the same request; they differ in cost and depth. */
const MODELS = ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"] as const;
/** Models that can hand a declined request to another model inside the same call. */
const MODELS_WITH_FALLBACK: readonly string[] = ["claude-opus-5-5", "claude-sonnet-5-5"];

/** Room for the model's thinking and a short answer; the instructions ask for a few sentences. */
const MAX_TOKENS = 4096;
const REQUEST_TIMEOUT_MS = 45_000;

/** The model to use: the one named in the environment when it is on the list, else the default. */
export function chosenModel(name: string | undefined = process.env.ASSISTANT_MODEL): string {
  return MODELS.find((model) => model === name?.trim()) ?? DEFAULT_MODEL;
}

// Built once: the same text on every request, so the provider can cache it.
const SYSTEM_PROMPT = buildSystemPrompt();

/** The conversation as the API takes it. The page note rides on the newest question only. */
export function toMessages(turns: readonly ChatTurn[], page?: string): Anthropic.Beta.BetaMessageParam[] {
  return turns.map((turn, index) => ({
    role: turn.role,
    content: page && index === turns.length - 1 ? `${pageNote(page)}\n\n${turn.text}` : turn.text,
  }));
}

function failureOf(error: unknown): AnswerFailure {
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) return "misconfigured";
  if (error instanceof Anthropic.BadRequestError || error instanceof Anthropic.NotFoundError) return "misconfigured";
  if (error instanceof Anthropic.RateLimitError) return "busy";
  if (error instanceof Anthropic.APIConnectionError) return "unreachable";
  if (error instanceof Anthropic.APIError) return error.status !== undefined && error.status >= 500 ? "busy" : "failed";
  return "failed";
}

export interface AnswerInput {
  apiKey: string;
  turns: readonly ChatTurn[];
  page?: string;
  /** Aborts the request when the visitor closes the panel or presses stop. */
  signal?: AbortSignal;
}

/**
 * The answer, piece by piece. Returns how it ended; throws an AnswerError when
 * no answer could be had. An aborted request simply ends.
 */
export async function* streamAnswer({ apiKey, turns, page, signal }: AnswerInput): AsyncGenerator<string, AnswerEnd> {
  const client = new Anthropic({ apiKey, maxRetries: 1, timeout: REQUEST_TIMEOUT_MS });
  const model = chosenModel();
  try {
    const stream = client.beta.messages.stream(
      {
        model,
        max_tokens: MAX_TOKENS,
        // A chat answer wants speed more than depth.
        output_config: { effort: "low" },
        system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
        messages: toMessages(turns, page),
        // If the model's safety checks decline a harmless question, another model answers in the same call.
        ...(MODELS_WITH_FALLBACK.includes(model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      },
      { signal },
    );
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") yield event.delta.text;
    }
    const { stop_reason: stopReason } = await stream.finalMessage();
    if (stopReason === "refusal") return "declined";
    return stopReason === "max_tokens" ? "cut-short" : "complete";
  } catch (error: unknown) {
    if (error instanceof Anthropic.APIUserAbortError || signal?.aborted) return "cut-short";
    const reason = failureOf(error);
    console.error(`[assistant] model request failed (${reason}):`, error instanceof Anthropic.APIError ? `status ${error.status}` : "no response");
    throw new AnswerError(reason);
  }
}

const DEMO_ANSWER = [
  "**Demo mode.** No model key is set on this machine, so this is a stand-in reply that shows how answers arrive and look.",
  "",
  "Once the key is in place I answer from the site's own copy, for example:",
  "- what Paul builds and how a project runs",
  "- any project, such as [Obsiryn](/project/obsiryn)",
  "- where to start: [Build your stack](/start-a-project)",
  `${FOLLOW_UP_MARK} What does Paul build? | How do I start a project? | Is he open to roles?`,
].join("\n");

const DEMO_PIECE_MS = 35;

/** A stand-in answer for local development without a key, arriving in pieces like a real one. */
export async function* demoAnswer(signal?: AbortSignal): AsyncGenerator<string, AnswerEnd> {
  for (const piece of DEMO_ANSWER.match(/\S+\s*/g) ?? []) {
    if (signal?.aborted) return "cut-short";
    await new Promise((resolve) => setTimeout(resolve, DEMO_PIECE_MS));
    yield piece;
  }
  return "complete";
}
