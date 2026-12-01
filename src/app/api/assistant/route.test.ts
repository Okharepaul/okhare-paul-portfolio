import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { decodeEvent, takeLines, type StreamEvent } from "@/lib/assistant/protocol";

/** What the stand-in model does on its next call. */
const script: { pieces: string[]; end: "complete" | "cut-short" | "declined"; failure: string | null; calls: unknown[] } = {
  pieces: [],
  end: "complete",
  failure: null,
  calls: [],
};

vi.mock("@/lib/assistant/model", () => {
  class AnswerError extends Error {
    constructor(readonly reason: string) {
      super(reason);
    }
  }
  return {
    AnswerError,
    async *streamAnswer(input: unknown) {
      script.calls.push(input);
      for (const piece of script.pieces) yield piece;
      if (script.failure) throw new AnswerError(script.failure);
      return script.end;
    },
    async *demoAnswer() {
      yield "Demo mode.";
      return "complete";
    },
  };
});

const { POST } = await import("./route");

let ip = 0;

/** A same-site JSON post, from a fresh address each time so the rate limit never decides a test. */
function post(body: unknown, headers: Record<string, string> = {}): Request {
  ip += 1;
  return new Request("http://localhost:3500/api/assistant", {
    method: "POST",
    headers: { "content-type": "application/json", host: "localhost:3500", origin: "http://localhost:3500", "x-real-ip": `10.2.0.${ip}`, ...headers },
    body: JSON.stringify(body),
  });
}

const question = { turns: [{ role: "user", text: "What does Paul build?" }], page: "/projects" };

async function eventsOf(response: Response): Promise<StreamEvent[]> {
  const { lines } = takeLines(await response.text());
  return lines.map(decodeEvent).filter((event): event is StreamEvent => event !== null);
}

describe("POST /api/assistant", () => {
  beforeEach(() => {
    script.pieces = ["Web apps, ", "stores and brands."];
    script.end = "complete";
    script.failure = null;
    script.calls = [];
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("streams the answer as text events, then says it is done", async () => {
    const response = await POST(post(question));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/x-ndjson");
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await eventsOf(response)).toEqual([
      { type: "text", text: "Web apps, " },
      { type: "text", text: "stores and brands." },
      { type: "done" },
    ]);
  });

  test("hands the model the checked conversation, the page and the key", async () => {
    await (await POST(post(question))).text();
    expect(script.calls).toHaveLength(1);
    expect(script.calls[0]).toMatchObject({ apiKey: "test-key", page: "/projects", turns: [{ role: "user", text: "What does Paul build?" }] });
  });

  test("turns a model failure into words the visitor can read, keeping what had arrived", async () => {
    script.failure = "busy";
    const events = await eventsOf(await POST(post(question)));
    expect(events.slice(0, 2).every((event) => event.type === "text")).toBe(true);
    expect(events[2]).toMatchObject({ type: "error" });
    expect(events[2].type === "error" && events[2].message).toContain("a lot of questions");
  });

  test("says so when the model declines a question", async () => {
    script.pieces = [];
    script.end = "declined";
    const events = await eventsOf(await POST(post(question)));
    expect(events).toHaveLength(1);
    expect(events[0].type === "error" && events[0].message).toContain("can't help with");
  });

  test("on the live site, says it is not connected when there is no key, and calls nothing", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("NODE_ENV", "production");
    const response = await POST(post(question));
    expect(response.status).toBe(503);
    // It says what still works, and where to turn, instead of only that something is broken.
    const { error } = (await response.json()) as { error: string };
    expect(error).toContain("buttons below all work");
    expect(error).toContain("contact form");
    expect(script.calls).toHaveLength(0);
  });

  test("on a development machine without a key, answers with the stand-in", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("NODE_ENV", "development");
    const events = await eventsOf(await POST(post(question)));
    expect(events).toEqual([{ type: "text", text: "Demo mode." }, { type: "done" }]);
    expect(script.calls).toHaveLength(0);
  });

  test("turns away a question from another site, and one that is not JSON", async () => {
    expect((await POST(post(question, { origin: "https://evil.example" }))).status).toBe(403);
    expect((await POST(post(question, { "content-type": "text/plain" }))).status).toBe(415);
    expect(script.calls).toHaveLength(0);
  });

  test("turns away a conversation that is malformed, out of order or from a bot", async () => {
    expect((await POST(post({ turns: [] }))).status).toBe(422);
    expect((await POST(post({ turns: [{ role: "assistant", text: "I start" }] }))).status).toBe(422);
    expect((await POST(post({ turns: [{ role: "user", text: "x".repeat(601) }] }))).status).toBe(422);
    expect((await POST(post({ ...question, ref_code: "bot" }))).status).toBe(400);
    expect(script.calls).toHaveLength(0);
  });

  test("slows down an address that asks too much, too fast", async () => {
    const from = { "x-real-ip": "10.3.3.3" };
    const statuses: number[] = [];
    for (let i = 0; i < 21; i += 1) {
      const response = await POST(post(question, from));
      statuses.push(response.status);
      await response.text();
    }
    expect(statuses.slice(0, 20).every((status) => status === 200)).toBe(true);
    expect(statuses[20]).toBe(429);
  });
});
