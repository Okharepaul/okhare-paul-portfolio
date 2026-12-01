"use client";

import { useCallback, useEffect, useRef, type MouseEvent, type RefObject } from "react";
import Link from "next/link";
import { Arrow } from "@/components/ui/primitives";
import { contactHref } from "@/content/site";
import { ASSISTANT_NAME } from "@/lib/assistant/protocol";
import { splitReply, toPlainText } from "@/lib/assistant/reply";
import { AssistantMark } from "./AssistantMark";
import { AssistantReply } from "./AssistantReply";
import type { Abilities } from "./useAbilities";
import type { PanelTurn } from "./useAssistant";

/** The log follows new text only while the visitor is this close to its end. */
const FOLLOW_WITHIN_PX = 80;

/** What a screen reader is told: that an answer is on its way, then the answer whole, never letter by letter. */
export function announcementFor(last: PanelTurn | undefined): string {
  if (last?.role !== "assistant") return "";
  if (last.status === "writing") return `${ASSISTANT_NAME} is answering.`;
  const { body } = splitReply(last.text, true);
  return [toPlainText(body), last.problem].filter(Boolean).join(" ");
}

/**
 * Keeps the end of a conversation in view as it grows, unless the visitor has
 * scrolled back to read. A new message is glided to; words arriving inside a
 * message are kept up with at once, since easing after every word would lag.
 * `isShown` is true while the log is on screen: it catches up when it returns.
 */
export function useFollowLog(turns: readonly PanelTurn[], isShown: boolean): { logRef: RefObject<HTMLDivElement | null>; onScroll: () => void; follow: () => void } {
  const logRef = useRef<HTMLDivElement>(null);
  const isFollowing = useRef(true);
  const turnCount = useRef(0);

  useEffect(() => {
    const log = logRef.current;
    if (!log || !isFollowing.current) return;
    const isNewMessage = turns.length !== turnCount.current;
    turnCount.current = turns.length;
    log.scrollTo({ top: log.scrollHeight, behavior: isNewMessage ? "smooth" : "instant" });
  }, [turns, isShown]);

  const onScroll = useCallback((): void => {
    const log = logRef.current;
    if (log) isFollowing.current = log.scrollHeight - log.scrollTop - log.clientHeight < FOLLOW_WITHIN_PX;
  }, []);

  /** Called when the visitor sends something: whatever they were reading, the reply is what they want to see. */
  const follow = useCallback((): void => {
    isFollowing.current = true;
  }, []);

  return { logRef, onScroll, follow };
}

interface PicksProps {
  abilities: Abilities;
  onNavigate: () => void;
}

/** What the visitor can pick in reply to the assistant's last message: swatches, tours, answers, or a way onward. */
function Picks({ abilities, onNavigate }: PicksProps) {
  const { choices, action, offersPicker, previewColour, commitColour } = abilities;
  const pickerRef = useRef<HTMLInputElement>(null);

  // The browser says "change" once, when a colour has really been chosen and the picker closed: only then is it
  // settled on. Passing the control by, or opening the picker and backing out, changes nothing.
  useEffect(() => {
    const picker = pickerRef.current;
    if (!picker) return;
    const settle = (): void => commitColour(picker.value);
    picker.addEventListener("change", settle);
    return () => picker.removeEventListener("change", settle);
  });

  /** Next's link changes the address without telling the page when only the part after "#" differs: say so by hand. */
  const handleAction = (event: MouseEvent<HTMLAnchorElement>): void => {
    onNavigate();
    if (!action) return;
    const target = new URL(action.href, window.location.href);
    if (target.pathname !== window.location.pathname) return;
    event.preventDefault();
    window.location.hash = target.hash;
  };

  if (choices.length === 0 && !action) return null;
  const hasDetails = choices.some((choice) => choice.detail);
  return (
    <div className="mt-4">
      {choices.length > 0 ? (
        <ul aria-label="Choose one" className={hasDetails ? "flex flex-col gap-1.5" : "flex flex-wrap gap-1.5"}>
          {choices.map((choice) => (
            <li key={choice.id}>
              <button type="button" onClick={choice.onPick} className={hasDetails ? "assistant-choice" : "assistant-chip"}>
                {choice.swatch ? <span aria-hidden="true" className="assistant-swatch" style={{ background: choice.swatch }} /> : null}
                <span>{choice.label}</span>
                {choice.detail ? <span className="assistant-choice-detail">{choice.detail}</span> : null}
              </button>
            </li>
          ))}
          {offersPicker ? (
            <li>
              <label className="assistant-chip">
                Any colour
                <input ref={pickerRef} type="color" defaultValue="#2f6fed" className="sr-only" onInput={(event) => previewColour(event.currentTarget.value)} />
              </label>
            </li>
          ) : null}
        </ul>
      ) : null}
      {action ? (
        <Link href={action.href} onClick={handleAction} className="btn-accent w-full justify-between">
          {action.label}
          <Arrow />
        </Link>
      ) : null}
    </div>
  );
}

interface TurnProps {
  turn: PanelTurn;
  isLast: boolean;
  /** The choices that go with the last message. */
  abilities: Abilities;
  onAsk: (question: string) => void;
  onRetry: () => void;
  onNavigate: () => void;
}

function Turn({ turn, isLast, abilities, onAsk, onRetry, onNavigate }: TurnProps) {
  if (turn.role === "user") {
    return (
      <div className="assistant-turn max-w-[88%] self-end border border-line bg-paper/[0.06] px-3.5 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-paper">
        <span className="sr-only">You asked: </span>
        {turn.text}
      </div>
    );
  }

  const isWriting = turn.status === "writing";
  const { body, followUps } = splitReply(turn.text, !isWriting);
  const isThinking = isWriting && body.length === 0;

  return (
    <div className="assistant-turn">
      <p className="label flex items-center gap-2.5">
        <AssistantMark state={isThinking ? "thinking" : isWriting ? "writing" : "idle"} />
        {isThinking ? "Thinking" : ASSISTANT_NAME}
      </p>
      {body.length > 0 || isWriting ? (
        <div className="mt-2.5 border-l border-accent pl-3.5 text-[15px] leading-relaxed text-paper/85">
          <AssistantReply body={body} isWriting={isWriting} onNavigate={onNavigate} />
        </div>
      ) : null}
      {turn.problem ? (
        <div className="mt-3 border border-dashed border-line-strong px-3.5 py-3">
          <p className="text-sm leading-relaxed text-paper/85">{turn.problem}</p>
          {isLast ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={onRetry} className="btn-ghost px-3! py-1.5!">
                Try again
              </button>
              <Link href={contactHref} onClick={onNavigate} className="btn-ghost px-3! py-1.5!">
                Contact form
                <Arrow />
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}
      {isLast && followUps.length > 0 ? (
        <ul aria-label="Suggested questions" className="mt-4 flex flex-wrap gap-1.5">
          {followUps.map((question) => (
            <li key={question}>
              <button type="button" onClick={() => onAsk(question)} className="assistant-chip">
                {question}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {isLast ? <Picks abilities={abilities} onNavigate={onNavigate} /> : null}
    </div>
  );
}

interface AssistantTurnsProps {
  turns: readonly PanelTurn[];
  abilities: Abilities;
  onAsk: (question: string) => void;
  onRetry: () => void;
  /** Called when a link in the conversation is followed. */
  onNavigate: () => void;
}

/** The conversation so far, one turn after another, with whatever can be picked under the last. */
export function AssistantTurns({ turns, abilities, onAsk, onRetry, onNavigate }: AssistantTurnsProps) {
  return (
    <>
      {turns.map((turn, index) => (
        <Turn key={turn.id} turn={turn} isLast={index === turns.length - 1} abilities={abilities} onAsk={onAsk} onRetry={onRetry} onNavigate={onNavigate} />
      ))}
    </>
  );
}
