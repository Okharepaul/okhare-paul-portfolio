"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { conversationFor } from "@/lib/assistant/conversation";
import { PAGE_PATTERN, QUESTION_MAX, decodeEvent, takeLines, type ChatTurn } from "@/lib/assistant/protocol";

/** "writing": the answer is arriving. "failed": it did not arrive, or stopped part-way with a problem. */
export type TurnStatus = "done" | "writing" | "failed";

export interface PanelTurn extends ChatTurn {
  id: string;
  status: TurnStatus;
  /** What went wrong, in words for the visitor. */
  problem?: string;
}

/** The conversation is kept for the visit only: closing the tab forgets it. */
const STORAGE_KEY = "op:assistant";
const OFFLINE_WORDS = "I couldn't reach the site just then. Check your connection and try again.";
const UNKNOWN_WORDS = "I couldn't answer just then. Try again in a moment.";

const isTurn = (value: unknown): value is PanelTurn => {
  if (typeof value !== "object" || value === null) return false;
  const { id, role, text, status } = value as Record<string, unknown>;
  return typeof id === "string" && (role === "user" || role === "assistant") && typeof text === "string" && (status === "done" || status === "failed");
};

function loadTurns(): PanelTurn[] {
  try {
    const stored: unknown = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) ?? "[]");
    const turns = Array.isArray(stored) ? stored.filter(isTurn) : [];
    // A page reloaded while an answer was arriving leaves a question with no reply: give it one that can be retried.
    return turns[turns.length - 1]?.role === "user"
      ? [...turns, { id: crypto.randomUUID(), role: "assistant", text: "", status: "failed", problem: "That answer was interrupted." }]
      : turns;
  } catch {
    return [];
  }
}

function saveTurns(turns: readonly PanelTurn[]): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(turns.filter((turn) => turn.status !== "writing")));
  } catch {
    // Private mode or blocked storage: the chat still works, it just is not kept across pages.
  }
}

/** The endpoint's reason for refusing a question, or stock words when it gave none. */
async function refusalWords(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    const error = typeof body === "object" && body !== null ? (body as Record<string, unknown>).error : null;
    return typeof error === "string" && error.length > 0 ? error : UNKNOWN_WORDS;
  } catch {
    return UNKNOWN_WORDS;
  }
}

interface AnswerHandlers {
  onText: (text: string) => void;
  onProblem: (words: string) => void;
}

/** Posts the conversation and feeds the answer to the handlers as it arrives. Resolves when the stream ends. */
async function requestAnswer(turns: readonly ChatTurn[], page: string, signal: AbortSignal, { onText, onProblem }: AnswerHandlers): Promise<void> {
  const response = await fetch("/api/assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({ turns, ...(PAGE_PATTERN.test(page) ? { page } : {}), ref_code: "" }),
  });
  if (!response.ok || !response.body) {
    onProblem(await refusalWords(response));
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  for (;;) {
    const { done, value } = await reader.read();
    const { lines, rest } = takeLines(pending + decoder.decode(value, { stream: !done }));
    pending = rest;
    for (const line of lines) {
      const event = decodeEvent(line);
      if (event?.type === "text") onText(event.text);
      if (event?.type === "error") onProblem(event.message);
    }
    if (done) return;
  }
}

export interface Assistant {
  turns: readonly PanelTurn[];
  /** True while an answer is arriving. */
  isWriting: boolean;
  ask: (question: string) => void;
  /** Asks the last question again, after an answer failed. */
  retry: () => void;
  /** Stops the answer where it is. */
  stop: () => void;
  /** Forgets the conversation. */
  reset: () => void;
  /** Adds a question and its answer that the panel dealt with itself, without asking the model. */
  note: (question: string, answer: string) => void;
}

/** The conversation with the assistant: its turns, and the ways to move it on. */
export function useAssistant(page: string): Assistant {
  const [turns, setTurns] = useState<PanelTurn[]>(loadTurns);
  const [isWriting, setIsWriting] = useState(false);
  const request = useRef<AbortController | null>(null);

  useEffect(() => saveTurns(turns), [turns]);
  // Leaving the page (or the panel being taken away) ends any answer still arriving.
  useEffect(() => () => request.current?.abort(), []);

  const answer = useCallback(
    async (history: readonly PanelTurn[], question: string): Promise<void> => {
      const replyId = crypto.randomUUID();
      const change = (update: (turn: PanelTurn) => PanelTurn): void =>
        setTurns((current) => current.map((turn) => (turn.id === replyId ? update(turn) : turn)));
      const controller = new AbortController();
      request.current = controller;
      setIsWriting(true);
      setTurns([
        ...history,
        { id: crypto.randomUUID(), role: "user", text: question, status: "done" },
        { id: replyId, role: "assistant", text: "", status: "writing" },
      ]);

      try {
        await requestAnswer(conversationFor(history, question), page, controller.signal, {
          onText: (text) => change((turn) => ({ ...turn, text: turn.text + text })),
          onProblem: (problem) => change((turn) => ({ ...turn, status: "failed", problem })),
        });
        // An answer that ended without a word and without a reason still counts as a failure.
        change((turn) => {
          if (turn.status === "failed") return turn;
          return turn.text.trim().length > 0 ? { ...turn, status: "done" } : { ...turn, status: "failed", problem: UNKNOWN_WORDS };
        });
      } catch {
        // Stopped by the visitor: keep what had arrived. Anything else is the network.
        change((turn) => {
          if (controller.signal.aborted) return turn.text.trim().length > 0 ? { ...turn, status: "done" } : { ...turn, status: "failed", problem: "Stopped." };
          return { ...turn, status: "failed", problem: OFFLINE_WORDS };
        });
      } finally {
        if (request.current === controller) request.current = null;
        setIsWriting(false);
      }
    },
    [page],
  );

  const ask = useCallback(
    (question: string): void => {
      const text = question.trim().slice(0, QUESTION_MAX);
      if (text.length === 0 || isWriting) return;
      void answer(turns, text);
    },
    [answer, isWriting, turns],
  );

  const retry = useCallback((): void => {
    const last = turns[turns.length - 1];
    const question = turns[turns.length - 2];
    if (isWriting || last?.status !== "failed" || question?.role !== "user") return;
    void answer(turns.slice(0, -2), question.text);
  }, [answer, isWriting, turns]);

  const stop = useCallback((): void => request.current?.abort(), []);

  const reset = useCallback((): void => {
    request.current?.abort();
    setTurns([]);
  }, []);

  const note = useCallback((question: string, answer: string): void => {
    setTurns((current) => [
      ...current,
      { id: crypto.randomUUID(), role: "user", text: question, status: "done" },
      { id: crypto.randomUUID(), role: "assistant", text: answer, status: "done" },
    ]);
  }, []);

  return { turns, isWriting, ask, retry, stop, reset, note };
}
