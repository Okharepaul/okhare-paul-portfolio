"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AssistantMark } from "@/components/assistant/AssistantMark";
import { AGENT_COUNT } from "@/lib/rebuild/plan";
import { runRebuild, type RebuildStatus, type RebuildSummary } from "./director";

/** The speeds the button steps through. */
const SPEEDS = [1, 2, 4] as const;
/** Keys that would move the page: held back while the show is moving it. */
const SCROLL_KEYS = new Set([" ", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"]);

interface RebuildShowProps {
  /** Called once when the show is over, with what it did; null if it could not run. */
  onDone: (summary: RebuildSummary | null) => void;
}

/**
 * "Want to see something cool?": the page rebuilt in front of the visitor by
 * a team of cursors. This is the layer over the page: the canvas the show is
 * drawn on, and the bar that counts the work and can speed it up or end it.
 * While it runs it holds the page still; Escape or End stops it at once.
 */
export default function RebuildShow({ onDone }: RebuildShowProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const endRef = useRef<HTMLButtonElement>(null);
  const speedButtonRef = useRef<HTMLButtonElement>(null);
  const stopper = useRef<AbortController | null>(null);
  const speedRef = useRef<number>(SPEEDS[0]);
  const onDoneRef = useRef(onDone);
  const [status, setStatus] = useState<RebuildStatus>({ phase: "scanning", placed: 0, total: 0, agents: AGENT_COUNT });
  const [speed, setSpeed] = useState<number>(SPEEDS[0]);
  const pathname = usePathname();
  const pageAtStart = useRef(pathname);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  // The show starts when this layer appears and is stopped if it is taken away.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const controller = new AbortController();
    let isCurrent = true;
    stopper.current = controller;
    runRebuild({ canvas, signal: controller.signal, speed: () => speedRef.current, onStatus: setStatus })
      .then((summary) => {
        if (isCurrent) onDoneRef.current(summary);
      })
      .catch(() => {
        if (isCurrent) onDoneRef.current(null);
      });
    endRef.current?.focus({ preventScroll: true });
    return () => {
      isCurrent = false;
      controller.abort();
    };
  }, []);

  // Going back or forward in the browser changes the page under the show: it ends there.
  useEffect(() => {
    if (pathname !== pageAtStart.current) stopper.current?.abort();
  }, [pathname]);

  // The visitor's own scrolling is held back while the show moves the page; Escape ends it; Tab stays on the bar.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const hold = (event: Event): void => event.preventDefault();
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        stopper.current?.abort();
        return;
      }
      if (SCROLL_KEYS.has(event.key) && !(event.target instanceof HTMLButtonElement && event.key === " ")) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (event.key !== "Tab") return;
      event.preventDefault();
      (document.activeElement === endRef.current ? speedButtonRef.current : endRef.current)?.focus();
    };
    root.addEventListener("wheel", hold, { passive: false });
    root.addEventListener("touchmove", hold, { passive: false });
    window.addEventListener("keydown", handleKey, true);
    return () => {
      root.removeEventListener("wheel", hold);
      root.removeEventListener("touchmove", hold);
      window.removeEventListener("keydown", handleKey, true);
    };
  }, []);

  const handleSpeed = (): void => {
    const next = SPEEDS[(SPEEDS.indexOf(speed as (typeof SPEEDS)[number]) + 1) % SPEEDS.length];
    speedRef.current = next;
    setSpeed(next);
  };

  const share = status.total > 0 ? status.placed / status.total : 0;
  const isScanning = status.phase === "scanning";

  return (
    <div ref={rootRef} role="dialog" aria-modal="true" aria-label="The site rebuilding itself" className="rebuild-show no-print fixed inset-0 z-[80] touch-none">
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 size-full" />
      <p role="status" className="sr-only">
        {/* Empty for the first moment, so that what follows is a change, which is what screen readers announce. */}
        {status.total === 0 ? "" : status.phase === "done" ? "The page is rebuilt." : "The page is being rebuilt on screen, piece by piece. Press Escape to end it."}
      </p>
      <div className="rebuild-bar absolute bottom-5 left-1/2 flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-3 border border-line-strong bg-ink py-1.5 pr-1.5 pl-3.5">
        <AssistantMark state={status.phase === "done" ? "idle" : "thinking"} />
        <p aria-hidden="true" className="label flex items-center gap-2 whitespace-nowrap text-paper">
          {isScanning ? (
            "Scanning page"
          ) : (
            <>
              <span>
                {status.agents}
                <span className="max-sm:hidden"> agents</span>
              </span>
              <span className="text-paper/40">·</span>
              <span className="tabular-nums">
                <span className="text-accent-text">{status.placed}</span> / {status.total}
                <span className="max-sm:hidden"> layers</span>
              </span>
            </>
          )}
        </p>
        <span aria-hidden="true" className="rebuild-progress" data-scanning={isScanning ? "" : undefined}>
          <span style={{ transform: `scaleX(${isScanning ? 1 : share})` }} />
        </span>
        <button ref={speedButtonRef} type="button" onClick={handleSpeed} aria-label={`Speed: ${speed} times. Change speed`} className="btn-ghost px-2.5! py-1.5! text-[11px]! tabular-nums">
          {speed}×
        </button>
        <button ref={endRef} type="button" onClick={() => stopper.current?.abort()} className="btn-ghost px-2.5! py-1.5! text-[11px]!">
          End
        </button>
      </div>
    </div>
  );
}
