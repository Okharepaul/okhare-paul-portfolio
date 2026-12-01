/**
 * What the chat panel and its endpoint agree on: the limits, the shape of a
 * conversation, and the events a reply arrives as. Small on purpose: this file
 * is the only part of the assistant the browser needs to load before a
 * visitor opens the panel.
 */

/** The assistant's name on the site (the Lab lists it under this name). */
export const ASSISTANT_NAME = "Ask Okhare";

/** Any part of the site can open the assistant by sending this event on `window`. */
export const ASSISTANT_OPEN_EVENT = "op:assistant-open";

/** The line a reply ends on to offer follow-up questions: ">> one | two | three". */
export const FOLLOW_UP_MARK = ">>";

/** The longest question a visitor can send. */
export const QUESTION_MAX = 600;
/** The longest earlier reply the endpoint will read back (a guard against a hand-made request). */
export const REPLY_MAX = 2500;
/** The most text one request may carry across all its turns: what the model is paid to re-read each time. */
export const CONVERSATION_MAX = 12_000;
/** How many turns of a conversation are sent: enough for context, bounded so one chat cannot grow without end. */
export const HISTORY_MAX = 24;

export type ChatRole = "user" | "assistant";

export interface ChatTurn {
  role: ChatRole;
  text: string;
}

/** A page of the site: a path of plain words, with an optional #section. */
export const PAGE_PATTERN = /^\/[a-z0-9/-]{0,80}(#[a-z0-9-]{1,40})?$/;

/**
 * A reply travels as lines of JSON, one event per line: pieces of text as
 * they are written, then either "done" or an "error" with words the visitor
 * can read. Anything else on the wire is ignored.
 */
export type StreamEvent = { type: "text"; text: string } | { type: "done" } | { type: "error"; message: string };

export const encodeEvent = (event: StreamEvent): string => `${JSON.stringify(event)}\n`;

/** One line of the stream as an event, or null for a line that is not one. */
export function decodeEvent(line: string): StreamEvent | null {
  if (line.trim().length === 0) return null;
  try {
    const value: unknown = JSON.parse(line);
    if (typeof value !== "object" || value === null) return null;
    const { type, text, message } = value as Record<string, unknown>;
    if (type === "text" && typeof text === "string") return { type, text };
    if (type === "done") return { type };
    if (type === "error" && typeof message === "string") return { type, message };
    return null;
  } catch {
    return null;
  }
}

/**
 * Splits what has arrived so far into whole lines and the unfinished rest,
 * since a network chunk can end in the middle of an event.
 */
export function takeLines(buffer: string): { lines: string[]; rest: string } {
  const parts = buffer.split("\n");
  return { lines: parts.slice(0, -1), rest: parts[parts.length - 1] };
}
