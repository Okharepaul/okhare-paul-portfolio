"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Arrow } from "@/components/ui/primitives";
import { contactHref } from "@/content/site";
import { SHOW_QUESTION, startersFor } from "@/lib/assistant/conversation";
import { ASSISTANT_NAME, QUESTION_MAX } from "@/lib/assistant/protocol";
import { splitReply, toPlainText } from "@/lib/assistant/reply";
import { AssistantMark } from "./AssistantMark";
import { AssistantReply } from "./AssistantReply";
import { useAbilities, type Abilities, type AbilityKind, type Stage } from "./useAbilities";
import { useAssistant, type PanelTurn } from "./useAssistant";

/** Below this width the panel is a full-screen sheet; above it, a card in the corner. */
const SHEET_QUERY = "(max-width: 39.99rem)";
/** The log follows new text only while the visitor is this close to its end. */
const FOLLOW_WITHIN_PX = 80;
/** The counter appears once this little room is left. */
const COUNT_FROM = QUESTION_MAX - 100;

function subscribeToSheet(onChange: () => void): () => void {
  const query = window.matchMedia(SHEET_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True on a phone-sized screen, where the panel takes the whole screen. */
function useIsSheet(): boolean {
  return useSyncExternalStore(
    subscribeToSheet,
    () => window.matchMedia(SHEET_QUERY).matches,
    () => false,
  );
}

/** What a screen reader is told: that an answer is on its way, then the answer whole, never letter by letter. */
function announcementFor(last: PanelTurn | undefined): string {
  if (last?.role !== "assistant") return "";
  if (last.status === "writing") return `${ASSISTANT_NAME} is answering.`;
  const { body } = splitReply(last.text, true);
  return [toPlainText(body), last.problem].filter(Boolean).join(" ");
}

/** The other things the assistant does, under the main one. Short words on the buttons; the full ones for screen readers. */
const MORE_ABILITIES: readonly { kind: AbilityKind; label: string; name: string }[] = [
  { kind: "flight", label: "In 3D", name: "See me in 3D" },
  { kind: "colours", label: "My colours", name: "Wear my colours" },
  { kind: "tour", label: "Tour", name: "Take the tour" },
  { kind: "draft", label: "My project", name: "Draft my project" },
];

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

interface AssistantPanelProps {
  isOpen: boolean;
  onClose: () => void;
  /** The things that play over the page: the panel steps aside while one runs and is told when it is over. */
  stage: Stage;
}

/**
 * The chat panel: a card in the corner on a wide screen, the whole screen on a
 * phone. It opens on three questions fitted to the page, streams each answer
 * as it is written, offers follow-ups, and can be stopped, retried or started
 * afresh. The conversation is kept for the visit, in this tab only.
 */
export default function AssistantPanel({ isOpen, onClose, stage }: AssistantPanelProps) {
  const pathname = usePathname();
  const { turns, isWriting, ask, retry, stop, reset, note } = useAssistant(pathname);
  const abilities = useAbilities({ note, isWriting, stage });
  const isBusy = isWriting || abilities.isPlaying;
  const [draft, setDraft] = useState("");
  const isSheet = useIsSheet();
  const id = useId();
  const panelRef = useRef<HTMLElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const isFollowing = useRef(true);
  const last = turns[turns.length - 1];

  // Opening puts the caret in the question box. On a phone the sheet covers the page, so the page behind is
  // held still and put out of reach of the keyboard and screen readers until the sheet closes.
  useEffect(() => {
    if (!isOpen) return;
    inputRef.current?.focus({ preventScroll: true });
    if (!isSheet) return;
    const root = document.documentElement;
    const overflowBefore = root.style.overflow;
    const behind = Array.from(document.body.children).filter(
      (element): element is HTMLElement => element instanceof HTMLElement && element !== panelRef.current && !element.inert,
    );
    root.style.overflow = "hidden";
    behind.forEach((element) => {
      element.inert = true;
    });
    return () => {
      root.style.overflow = overflowBefore;
      behind.forEach((element) => {
        element.inert = false;
      });
    };
  }, [isOpen, isSheet]);

  // New text keeps the end of the log in view, unless the visitor has scrolled back to read. A new message is
  // glided to; words arriving inside a message are kept up with at once, since easing after every word would lag.
  const turnCount = useRef(0);
  useEffect(() => {
    const log = logRef.current;
    if (!log || !isFollowing.current) return;
    const isNewMessage = turns.length !== turnCount.current;
    turnCount.current = turns.length;
    log.scrollTo({ top: log.scrollHeight, behavior: isNewMessage ? "smooth" : "instant" });
  }, [turns, isOpen]);

  const handleScroll = (): void => {
    const log = logRef.current;
    if (log) isFollowing.current = log.scrollHeight - log.scrollTop - log.clientHeight < FOLLOW_WITHIN_PX;
  };

  const start = (kind: AbilityKind): void => {
    isFollowing.current = true;
    abilities.start(kind);
  };

  const send = (question: string): void => {
    isFollowing.current = true;
    // A request for one of the assistant's abilities is dealt with here; anything else is a question for the model.
    if (!abilities.handleTyped(question)) ask(question);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (isWriting || draft.trim().length === 0) return;
    send(draft);
    setDraft("");
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    // Enter sends; Shift+Enter starts a new line. Enter while a word is being composed (IME) is left alone.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  };

  const handleNavigate = (): void => {
    if (isSheet) onClose();
  };

  const handleReset = (): void => {
    reset();
    abilities.clear();
    setDraft("");
    inputRef.current?.focus();
  };

  return (
    <section
      ref={panelRef}
      id="assistant-panel"
      role="dialog"
      aria-modal={isSheet}
      aria-labelledby={`${id}-title`}
      data-open={isOpen ? "" : undefined}
      inert={!isOpen}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      className="assistant-panel no-print fixed inset-0 z-[60] flex flex-col bg-ink sm:inset-auto sm:right-6 sm:bottom-6 sm:h-[min(42rem,calc(100svh-6rem))] sm:w-[26.5rem] sm:border sm:border-line-strong md:right-8"
    >
      <header className="bg-dots flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="min-w-0">
          <h2 id={`${id}-title`} className="label flex items-center gap-2.5 text-paper">
            <AssistantMark state={isWriting ? "writing" : "idle"} />
            {ASSISTANT_NAME}
          </h2>
          <p className="label mt-1 truncate text-[10px]">AI assistant</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {turns.length > 0 ? (
            <button type="button" onClick={handleReset} className="btn-ghost px-2.5! py-1.5! text-[11px]!">
              New chat
            </button>
          ) : null}
          <button type="button" onClick={onClose} className="btn-ghost px-2.5! py-1.5! text-[11px]!">
            Close
          </button>
        </div>
      </header>

      <div ref={logRef} onScroll={handleScroll} data-lenis-prevent className="assistant-log flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-4 py-5">
        {turns.length === 0 ? (
          <div className="assistant-turn my-auto">
            <p className="display text-[clamp(2.5rem,11vw,3.25rem)] leading-[0.95]">
              Ask about
              <br />
              Paul<span className="text-accent">.</span>
            </p>
            <p className="mt-4 max-w-[34ch] leading-relaxed text-paper/70">
              I&apos;m an AI assistant. I answer from what is on this site: his work, his projects and how a build goes.
            </p>
            <ul aria-label="Questions to start with" className="mt-6 flex flex-col items-start gap-2">
              {startersFor(pathname).map((question) => (
                <li key={question}>
                  <button type="button" onClick={() => send(question)} className="assistant-chip">
                    {question}
                    <Arrow className="size-3!" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          turns.map((turn, index) => (
            <Turn key={turn.id} turn={turn} isLast={index === turns.length - 1} abilities={abilities} onAsk={send} onRetry={retry} onNavigate={handleNavigate} />
          ))
        )}
      </div>

      <p aria-live="polite" className="sr-only">
        {announcementFor(last)}
      </p>

      <div className="assistant-tricks shrink-0">
        <button type="button" onClick={() => start("rebuild")} disabled={isBusy} className="assistant-show">
          <span className="flex items-center gap-2.5">
            <AssistantMark state="thinking" />
            {SHOW_QUESTION}
          </span>
          <Arrow />
        </button>
        <ul aria-label="More the assistant can do" className="assistant-more">
          {MORE_ABILITIES.map(({ kind, label, name }) => (
            <li key={kind}>
              <button type="button" onClick={() => start(kind)} disabled={isBusy} aria-label={name} title={name}>
                {label}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="shrink-0 border-t border-line px-4 pt-3 pb-3">
        <form onSubmit={handleSubmit} className="flex items-end gap-2">
          <label htmlFor={`${id}-question`} className="sr-only">
            Your question
          </label>
          <textarea
            ref={inputRef}
            id={`${id}-question`}
            name="question"
            rows={1}
            maxLength={QUESTION_MAX}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about Paul's work"
            autoComplete="off"
            enterKeyHint="send"
            className="assistant-input"
          />
          {isWriting ? (
            <button type="button" onClick={stop} aria-label="Stop the answer" className="btn-ghost h-11 w-11 shrink-0 p-0!">
              <span aria-hidden="true" className="size-3 bg-current" />
            </button>
          ) : (
            <button type="submit" aria-label="Send question" disabled={draft.trim().length === 0} className="btn-accent h-11 w-11 shrink-0 p-0! disabled:cursor-default disabled:opacity-40">
              <Arrow direction="up" className="size-4!" />
            </button>
          )}
        </form>
        <div className="mt-2 flex items-start justify-between gap-3">
          <p className="text-[11px] leading-snug text-paper/55">
            It can get things wrong. For anything that matters,{" "}
            <Link href={contactHref} onClick={handleNavigate} className="underline underline-offset-2 hover:text-paper">
              message Paul
            </Link>
            .{" "}
            <Link href="/privacy-policy" onClick={handleNavigate} className="underline underline-offset-2 hover:text-paper">
              Privacy
            </Link>
          </p>
          {draft.length >= COUNT_FROM ? (
            <p aria-hidden="true" className="label shrink-0 text-[10px]">
              {draft.length}/{QUESTION_MAX}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
