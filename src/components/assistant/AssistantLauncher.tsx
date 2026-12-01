"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import type { RebuildSummary } from "@/components/rebuild/director";
import type { TourRoute } from "@/lib/assistant/tour";
import { ASSISTANT_OPEN_EVENT } from "@/lib/assistant/protocol";
import { AssistantMark } from "./AssistantMark";
import type { Stage } from "./useAbilities";

const loadPanel = () => import("./AssistantPanel");
// The panel is fetched the first time it is wanted, so a visitor who never asks pays nothing for it.
const AssistantPanel = dynamic(loadPanel, { ssr: false });

/** What is playing over the page, if anything. */
type Act = { kind: "rebuild" } | { kind: "flight" } | { kind: "tour"; route: TourRoute };

/** Stands in for something whose code could not be fetched (offline, say): it reports at once that it is over. */
function Unavailable({ onDone }: { onDone: () => void }) {
  useEffect(() => onDone(), [onDone]);
  return null;
}

// Each of these is fetched only when someone asks to see it.
const RebuildShow = dynamic<{ onDone: (summary: RebuildSummary | null) => void }>(
  () => import("@/components/rebuild/RebuildShow").catch(() => ({ default: ({ onDone }) => <Unavailable onDone={() => onDone(null)} /> })),
  { ssr: false },
);

const FlightShow = dynamic<{ onReturning: () => void; onDone: () => void }>(
  () => import("@/components/flight/FlightShow").catch(() => ({ default: Unavailable })),
  { ssr: false },
);

const TourShow = dynamic<{ route: TourRoute; onDone: (seen: number) => void }>(
  () => import("@/components/tour/TourShow").catch(() => ({ default: ({ onDone }) => <Unavailable onDone={() => onDone(0)} /> })),
  { ssr: false },
);

/** "Build your stack" keeps its own bar of buttons along the bottom: on a phone, where they span the screen, the launcher sits above it. */
const hasBottomBar = (pathname: string): boolean => pathname.startsWith("/start-a-project");

/**
 * The button that opens the assistant, in the bottom corner of every page.
 * It gives way to the panel while that is open and takes the focus back when
 * it closes.
 */
export function AssistantLauncher() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [act, setAct] = useState<Act | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  /** Settles the promise the panel is waiting on while something plays. */
  const settle = useRef<((result: unknown) => void) | null>(null);

  const open = (): void => {
    setHasOpened(true);
    setIsOpen(true);
  };

  useEffect(() => {
    window.addEventListener(ASSISTANT_OPEN_EVENT, open);
    return () => window.removeEventListener(ASSISTANT_OPEN_EVENT, open);
  }, []);

  // When the panel closes, the focus goes back to where it came from.
  useEffect(() => {
    if (wasOpen.current && !isOpen) buttonRef.current?.focus({ preventScroll: true });
    wasOpen.current = isOpen;
  }, [isOpen]);

  /** The panel steps aside, something plays over the page, and the panel comes back with how it went. */
  const play = <Result,>(next: Act): Promise<Result> =>
    new Promise((resolve) => {
      settle.current = resolve as (result: unknown) => void;
      setIsOpen(false);
      setAct(next);
    });

  const handleDone = (result: unknown): void => {
    setAct(null);
    setIsOpen(true);
    settle.current?.(result);
    settle.current = null;
  };

  const stage: Stage = {
    rebuild: () => play<RebuildSummary | null>({ kind: "rebuild" }),
    flight: () => play<void>({ kind: "flight" }),
    tour: (route) => play<number>({ kind: "tour", route }),
  };

  const warmUp = (): void => {
    void loadPanel();
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls="assistant-panel"
        inert={isOpen || act !== null}
        data-open={isOpen || act !== null ? "" : undefined}
        data-magnetic
        onClick={open}
        onPointerEnter={warmUp}
        onFocus={warmUp}
        className={`assistant-launcher no-print fixed right-4 z-40 md:right-8 ${hasBottomBar(pathname) ? "bottom-24 md:bottom-6" : "bottom-4 md:bottom-6"}`}
      >
        <AssistantMark />
        <span>
          Ask<span className="max-sm:sr-only"> Okhare</span>
          <span className="sr-only">, the site&apos;s assistant</span>
        </span>
      </button>
      {hasOpened ? <AssistantPanel isOpen={isOpen} onClose={() => setIsOpen(false)} stage={stage} /> : null}
      {act?.kind === "rebuild" ? <RebuildShow onDone={handleDone} /> : null}
      {act?.kind === "flight" ? <FlightShow onReturning={() => setIsOpen(true)} onDone={() => handleDone(undefined)} /> : null}
      {act?.kind === "tour" ? <TourShow route={act.route} onDone={handleDone} /> : null}
    </>
  );
}
