"use client";

import { useRef } from "react";
import FlightShow, { type Mood } from "@/components/flight/FlightShow";
import { AssistantComposer } from "./AssistantComposer";
import { AssistantTurns, useFollowLog } from "./AssistantTurns";
import type { Abilities } from "./useAbilities";
import type { PanelTurn } from "./useAssistant";

interface Assistant3DProps {
  turns: readonly PanelTurn[];
  isWriting: boolean;
  abilities: Abilities;
  onSend: (question: string) => void;
  onRetry: () => void;
  onStop: () => void;
  /** Called a moment before the body lands: time for the usual chat box to come back. */
  onReturning: () => void;
  /** Called once the body is home and this can be taken away. */
  onDone: () => void;
}

/**
 * The chat box in its 3D form: the assistant's body in the upper part of the
 * screen, and the same conversation beneath it, with the same question box,
 * follow-ups and choices as the panel. It is one conversation, shown two
 * ways: whatever is asked here is there in the panel afterwards, and the
 * other way about.
 */
export default function Assistant3D({ turns, isWriting, abilities, onSend, onRetry, onStop, onReturning, onDone }: Assistant3DProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { logRef, onScroll, follow } = useFollowLog(turns, true);
  const last = turns[turns.length - 1];
  const isAnswering = last?.role === "assistant" && last.status === "writing";
  const mood: Mood = !isAnswering ? "idle" : last.text.trim().length === 0 ? "thinking" : "writing";

  // With a mouse the caret goes straight to the question box. On a touch screen that would raise the keyboard
  // over the body before it has been seen, so there it waits to be tapped.
  const handleArrived = (): void => {
    if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus({ preventScroll: true });
  };

  const send = (question: string): void => {
    follow();
    onSend(question);
  };

  return (
    <FlightShow mood={mood} onArrived={handleArrived} onReturning={onReturning} onDone={onDone}>
      <div ref={logRef} onScroll={onScroll} data-lenis-prevent className="assistant-log flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-4 py-4">
        <AssistantTurns turns={turns} abilities={abilities} onAsk={send} onRetry={onRetry} onNavigate={() => undefined} />
      </div>
      <div className="flight-compose">
        <AssistantComposer isWriting={isWriting} onSend={send} onStop={onStop} inputRef={inputRef} />
      </div>
    </FlightShow>
  );
}
