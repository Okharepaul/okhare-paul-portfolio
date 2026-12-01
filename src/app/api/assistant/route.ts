import { AnswerError, demoAnswer, streamAnswer, type AnswerEnd, type AnswerFailure } from "@/lib/assistant/model";
import { encodeEvent, type StreamEvent } from "@/lib/assistant/protocol";
import { chatRequestSchema } from "@/lib/assistant/request";
import { clientKey, declaresOversizedBody, fail, hasFilledHoneypot, isCrossOrigin, isJson, readJson } from "@/lib/http";
import { createRateLimiter } from "@/lib/rate-limit";

/** A whole conversation at its longest (12,000 characters, which can be three bytes each), with room for the JSON around it. */
const MAX_BODY_BYTES = 48_000;

// Twenty questions per ten minutes from one address: plenty for a person, a brake on a script.
const limiter = createRateLimiter(20, 10 * 60 * 1000);

/** The longest the platform may keep one answer running, in seconds. */
export const maxDuration = 60;

const TRY_THE_FORM = "Try again in a moment, or use the contact form and Paul will answer himself.";

const FAILURE_WORDS: Record<AnswerFailure, string> = {
  busy: "I'm getting a lot of questions right now. Give it a minute and ask again.",
  misconfigured: `I couldn't answer just then. ${TRY_THE_FORM}`,
  unreachable: `I couldn't reach the model that writes my answers. ${TRY_THE_FORM}`,
  failed: `I couldn't answer just then. ${TRY_THE_FORM}`,
};

/** Said on the live site until the model's key is in place. What does not need the model still works, so it says so. */
const NOT_CONNECTED_WORDS =
  "I can't answer typed questions yet: that part of me is still being connected. The buttons below all work, so try one, or use the contact form and Paul will answer himself.";

const DECLINED_WORDS = "That's one I can't help with. Ask me about Paul, his work or a project you have in mind.";

/** How an answer that has finished is closed on the wire. */
function closingEvents(end: AnswerEnd): StreamEvent[] {
  return end === "declined" ? [{ type: "error", message: DECLINED_WORDS }] : [{ type: "done" }];
}

/** The answer as a stream of events, one line of JSON each. Whatever goes wrong becomes an event the panel can show. */
function toEventStream(answer: AsyncGenerator<string, AnswerEnd>, stopAnswer: () => void): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  // Once the visitor has gone there is no one to send to, and the stream must not be written to again.
  let isCancelled = false;
  const send = (controller: ReadableStreamDefaultController<Uint8Array>, event: StreamEvent): void => {
    if (!isCancelled) controller.enqueue(encoder.encode(encodeEvent(event)));
  };

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const step = await answer.next();
        if (!step.done) {
          send(controller, { type: "text", text: step.value });
          return;
        }
        closingEvents(step.value).forEach((event) => send(controller, event));
      } catch (error: unknown) {
        const reason: AnswerFailure = error instanceof AnswerError ? error.reason : "failed";
        if (!(error instanceof AnswerError)) console.error("[assistant] stream failed:", error instanceof Error ? error.name : "unknown error");
        send(controller, { type: "error", message: FAILURE_WORDS[reason] });
      }
      if (!isCancelled) controller.close();
    },
    // The visitor closed the panel or pressed stop: end the model request too, so nothing more is paid for.
    cancel() {
      isCancelled = true;
      stopAnswer();
    },
  });
}

/**
 * "Ask Okhare": a visitor's question, answered from the site's own copy. The
 * checks come first (same site, JSON, size, pace, shape), then the answer is
 * streamed back as it is written. Nothing is stored here.
 */
export async function POST(request: Request): Promise<Response> {
  if (isCrossOrigin(request)) return fail("The assistant only answers questions asked on this site.", 403);
  if (!isJson(request)) return fail("Send the question as JSON.", 415);
  if (declaresOversizedBody(request, MAX_BODY_BYTES)) return fail("That conversation is too long. Start a new chat.", 413);
  if (!limiter.check(clientKey(request))) {
    return fail("That's a lot of questions in a short time. Wait a few minutes and ask again.", 429);
  }

  let body: unknown;
  try {
    body = await readJson(request, MAX_BODY_BYTES);
  } catch (error: unknown) {
    return error instanceof RangeError
      ? fail("That conversation is too long. Start a new chat.", 413)
      : fail("The question couldn't be read. Reload the page and try again.", 400);
  }

  // Bots that fill the hidden field are turned away before the model is ever called.
  if (hasFilledHoneypot(body)) return fail("The question couldn't be read.", 400);

  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "The question couldn't be read.", 422);

  const { turns, page } = parsed.data;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey && process.env.NODE_ENV === "production") return fail(NOT_CONNECTED_WORDS, 503);

  // One switch ends the answer, whether the request is dropped or the stream is cancelled.
  const stopper = new AbortController();
  request.signal.addEventListener("abort", () => stopper.abort(), { once: true });

  // Without a key, a development machine gets a stand-in answer so the panel can still be worked on.
  const answer = apiKey ? streamAnswer({ apiKey, turns, page, signal: stopper.signal }) : demoAnswer(stopper.signal);
  return new Response(toEventStream(answer, () => stopper.abort()), {
    status: 200,
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" },
  });
}
