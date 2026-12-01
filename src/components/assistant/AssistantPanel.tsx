"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Arrow } from "@/components/ui/primitives";
import { contactHref } from "@/content/site";
import { SHOW_QUESTION, startersFor } from "@/lib/assistant/conversation";
import { ASSISTANT_NAME } from "@/lib/assistant/protocol";
import { AssistantComposer } from "./AssistantComposer";
import { AssistantMark } from "./AssistantMark";
import { AssistantTurns, announcementFor, useFollowLog } from "./AssistantTurns";
import { useAbilities, type AbilityKind, type FullScreenStage, type Stage } from "./useAbilities";
import { useAssistant } from "./useAssistant";

/** Below this width the panel is a full-screen sheet; above it, a card in the corner. */
const SHEET_QUERY = "(max-width: 39.99rem)";

/**
 * Where the conversation is being shown. "box": the usual panel. "3d": the
 * assistant is out in three dimensions with the conversation beneath it, and
 * the panel is put away. "returning": it is on its way home, and the panel is
 * back for it to land on.
 */
type Form = "box" | "3d" | "returning";

// The 3D form is fetched the first time it is asked for, and the chat box stays put until it has come.
const load3D = () => import("./Assistant3D");
const Assistant3D = dynamic(load3D, { ssr: false });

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

/** The other things the assistant does, under the main one. Short words on the buttons; the full ones for screen readers. */
const MORE_ABILITIES: readonly { kind: AbilityKind; label: string; name: string }[] = [
  { kind: "flight", label: "In 3D", name: "See me in 3D" },
  { kind: "colours", label: "My colours", name: "Wear my colours" },
  { kind: "tour", label: "Tour", name: "Take the tour" },
  { kind: "draft", label: "My project", name: "Draft my project" },
];

interface AssistantPanelProps {
  isOpen: boolean;
  onClose: () => void;
  /** The things that take the whole screen: the panel steps aside while one runs and is told when it is over. */
  stage: FullScreenStage;
}

/**
 * The chat panel: a card in the corner on a wide screen, the whole screen on a
 * phone. It opens on three questions fitted to the page, streams each answer
 * as it is written, offers follow-ups, and can be stopped, retried or started
 * afresh. The conversation is kept for the visit, in this tab only.
 *
 * The same conversation can be shown in 3D instead: the assistant comes out
 * of the panel's mark, the panel is put away, and the visitor goes on talking
 * to it there until they ask for the chat box back.
 */
export default function AssistantPanel({ isOpen, onClose, stage }: AssistantPanelProps) {
  const pathname = usePathname();
  const { turns, isWriting, ask, retry, stop, reset, note } = useAssistant(pathname);
  const [form, setForm] = useState<Form>("box");
  // Something that takes the whole screen ends the 3D form first: there is only one stage.
  const fullStage: Stage = {
    rebuild: () => {
      setForm("box");
      return stage.rebuild();
    },
    tour: (route) => {
      setForm("box");
      return stage.tour(route);
    },
    flight: async () => {
      try {
        await load3D();
      } catch {
        // It could not be fetched (offline, say): the chat box simply stays, and says so.
        return false;
      }
      setForm((now) => (now === "box" ? "3d" : now));
      return true;
    },
  };
  const abilities = useAbilities({ note, isWriting, stage: fullStage });
  const isBusy = isWriting || abilities.isPlaying;
  const isSheet = useIsSheet();
  const id = useId();
  const panelRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  /** The panel is on screen unless the conversation is out in 3D. */
  const isShown = isOpen && form !== "3d";
  const { logRef, onScroll, follow } = useFollowLog(turns, isShown);
  const last = turns[turns.length - 1];

  // Showing the panel puts the caret in the question box. On a phone the sheet covers the page, so the page behind
  // is held still and put out of reach of the keyboard and screen readers until the sheet closes.
  useEffect(() => {
    if (!isShown) return;
    inputRef.current?.focus({ preventScroll: true });
    if (!isSheet) return;
    const root = document.documentElement;
    const overflowBefore = root.style.overflow;
    const behind = Array.from(document.body.children).filter(
      (element): element is HTMLElement => element instanceof HTMLElement && element !== panelRef.current && !element.inert && !element.classList.contains("flight"),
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
  }, [isShown, isSheet]);

  const start = (kind: AbilityKind): void => {
    follow();
    abilities.start(kind);
  };

  const send = (question: string): void => {
    follow();
    // A request for one of the assistant's abilities is dealt with here; anything else is a question for the model.
    if (!abilities.handleTyped(question)) ask(question);
  };

  const handleNavigate = (): void => {
    if (isSheet) onClose();
  };

  const handleReset = (): void => {
    reset();
    abilities.clear();
    inputRef.current?.focus();
  };

  return (
    <>
      <section
        ref={panelRef}
        id="assistant-panel"
        role="dialog"
        aria-modal={isSheet}
        aria-labelledby={`${id}-title`}
        data-open={isShown ? "" : undefined}
        inert={!isShown}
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

        <div ref={logRef} onScroll={onScroll} data-lenis-prevent className="assistant-log flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-4 py-5">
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
            <AssistantTurns turns={turns} abilities={abilities} onAsk={send} onRetry={retry} onNavigate={handleNavigate} />
          )}
        </div>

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
                <button type="button" onClick={() => start(kind)} disabled={isBusy || (kind === "flight" && form !== "box")} aria-label={name} title={name}>
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="shrink-0 border-t border-line px-4 pt-3 pb-3">
          <AssistantComposer isWriting={isWriting} onSend={send} onStop={stop} inputRef={inputRef} />
          <p className="mt-2 text-[11px] leading-snug text-paper/55">
            It can get things wrong. For anything that matters,{" "}
            <Link href={contactHref} onClick={handleNavigate} className="underline underline-offset-2 hover:text-paper">
              message Paul
            </Link>
            .{" "}
            <Link href="/privacy-policy" onClick={handleNavigate} className="underline underline-offset-2 hover:text-paper">
              Privacy
            </Link>
          </p>
        </div>
      </section>

      {/* One place reads the conversation out, whichever form it is showing in, so nothing is ever said twice. */}
      <p aria-live="polite" className="sr-only">
        {announcementFor(last)}
      </p>

      {form === "box" ? null : (
        <Assistant3D
          turns={turns}
          isWriting={isWriting}
          abilities={abilities}
          onSend={send}
          onRetry={retry}
          onStop={stop}
          onReturning={() => setForm("returning")}
          onDone={() => setForm("box")}
        />
      )}
    </>
  );
}
