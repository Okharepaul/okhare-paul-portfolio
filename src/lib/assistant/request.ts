/**
 * What the chat panel posts: the conversation so far, ending on the visitor's
 * new question, and the page they are on. The earlier turns come back from
 * the visitor's browser, so every one is checked again here.
 */
import { z } from "zod";
import { CONVERSATION_MAX, HISTORY_MAX, PAGE_PATTERN, QUESTION_MAX, REPLY_MAX, type ChatTurn } from "./protocol";

const turnSchema = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("user"),
    text: z.string().trim().min(1, "Write a question first.").max(QUESTION_MAX, `Keep your question under ${QUESTION_MAX} characters.`),
  }),
  z.object({ role: z.literal("assistant"), text: z.string().trim().min(1).max(REPLY_MAX) }),
]);

/** A conversation takes turns, starting and ending with the visitor. */
const takesTurns = (turns: readonly ChatTurn[]): boolean =>
  turns.every((turn, index) => turn.role === (index % 2 === 0 ? "user" : "assistant")) && turns.length % 2 === 1;

/** The whole conversation stays within what one request may carry. */
const fitsTheLimit = (turns: readonly ChatTurn[]): boolean => turns.reduce((total, turn) => total + turn.text.length, 0) <= CONVERSATION_MAX;

export const chatRequestSchema = z.object({
  turns: z
    .array(turnSchema)
    .min(1)
    .max(HISTORY_MAX)
    .refine(takesTurns, "The conversation is out of order.")
    .refine(fitsTheLimit, "That conversation is too long. Start a new chat."),
  /** Left out when the page's address is not a plain one. */
  page: z.string().regex(PAGE_PATTERN).optional(),
  /** Honeypot. People never see this field; bots fill it in. */
  ref_code: z.string().max(0).optional().default(""),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;
