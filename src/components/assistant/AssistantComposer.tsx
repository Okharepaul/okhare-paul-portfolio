"use client";

import { useId, useState, type FormEvent, type KeyboardEvent, type RefObject } from "react";
import { Arrow } from "@/components/ui/primitives";
import { QUESTION_MAX } from "@/lib/assistant/protocol";

/** The counter appears once this little room is left. */
const COUNT_FROM = QUESTION_MAX - 100;

interface AssistantComposerProps {
  /** True while an answer is arriving: the send button becomes a stop button. */
  isWriting: boolean;
  onSend: (question: string) => void;
  onStop: () => void;
  /** The question box, so whoever shows the composer can put the caret in it. */
  inputRef: RefObject<HTMLTextAreaElement | null>;
}

/**
 * The box a question is typed in, with its send button. Enter sends,
 * Shift+Enter starts a new line; while an answer is arriving the button stops
 * it. Used by the chat panel and by the 3D mode alike.
 */
export function AssistantComposer({ isWriting, onSend, onStop, inputRef }: AssistantComposerProps) {
  const [draft, setDraft] = useState("");
  const id = useId();

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (isWriting || draft.trim().length === 0) return;
    onSend(draft);
    setDraft("");
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    // Enter sends; Shift+Enter starts a new line. Enter while a word is being composed (IME) is left alone.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  };

  return (
    <form onSubmit={handleSubmit} className="relative flex items-end gap-2">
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
        <button type="button" onClick={onStop} aria-label="Stop the answer" className="btn-ghost h-11 w-11 shrink-0 p-0!">
          <span aria-hidden="true" className="size-3 bg-current" />
        </button>
      ) : (
        <button type="submit" aria-label="Send question" disabled={draft.trim().length === 0} className="btn-accent h-11 w-11 shrink-0 p-0! disabled:cursor-default disabled:opacity-40">
          <Arrow direction="up" className="size-4!" />
        </button>
      )}
      {draft.length >= COUNT_FROM ? (
        <p aria-hidden="true" className="label absolute -top-5 right-0 text-[10px]">
          {draft.length}/{QUESTION_MAX}
        </p>
      ) : null}
    </form>
  );
}
