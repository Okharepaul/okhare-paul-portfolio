"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AssistantMark } from "@/components/assistant/AssistantMark";
import { Arrow } from "@/components/ui/primitives";
import { pad2 } from "@/content/projects";
import { TOURS, TOUR_STOP_SECONDS, type TourRoute } from "@/lib/assistant/tour";
import { prefersReducedMotion } from "@/lib/motion";
import { getLenis } from "@/lib/scroll";

/** The tour runs on the home page. */
const TOUR_PAGE = "/";
/** How far below the top of the screen a stop is brought: clear of the header. */
const TOP_GAP_PX = 84;
/** Room kept at the foot of the screen for the caption card. */
const CARD_ROOM_PX = 250;
/** How long to wait for a stop's part of the page to exist (the home page may still be arriving) before moving on. */
const FIND_TIMEOUT_MS = 6000;
const SCROLL_SECONDS = 1.1;
/** Keys that would move the page: held back while the tour is moving it. */
const SCROLL_KEYS = new Set([" ", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"]);

interface TourShowProps {
  route: TourRoute;
  /** Called once when the tour ends, with how many stops were reached. */
  onDone: (seen: number) => void;
}

/** Brings a part of the page to just under the header. */
function bringIntoView(element: Element): void {
  const top = Math.max(0, element.getBoundingClientRect().top + window.scrollY - TOP_GAP_PX);
  const lenis = getLenis();
  if (lenis && !prefersReducedMotion()) lenis.scrollTo(top, { duration: SCROLL_SECONDS, force: true });
  else if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
  else window.scrollTo({ top, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

/**
 * The guided tour: the page is dimmed but for one part of it, a card at the
 * foot of the screen says what that part is, and the tour moves on by itself
 * (or by the buttons and arrow keys), and can be paused. While it runs it
 * holds the page; Escape or the End tour button stops it where it is.
 */
export default function TourShow({ route, onDone }: TourShowProps) {
  const { stops, label } = TOURS[route];
  const pathname = usePathname();
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const targetRef = useRef<Element | null>(null);
  const seenRef = useRef(1);
  const doneRef = useRef(onDone);
  const [index, setIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isHeld, setIsHeld] = useState(false);
  const isPaused = isHovered || isHeld;
  const [isManual] = useState(prefersReducedMotion);
  const stop = stops[index];
  const isLast = index === stops.length - 1;

  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  const finish = useCallback((): void => doneRef.current(seenRef.current), []);

  const goTo = useCallback(
    (next: number): void => {
      if (next >= stops.length) {
        finish();
        return;
      }
      seenRef.current = Math.max(seenRef.current, next + 1);
      setIndex(Math.max(0, next));
    },
    [finish, stops.length],
  );

  // The tour is of the home page: from anywhere else, go there first.
  useEffect(() => {
    if (pathname !== TOUR_PAGE) router.push(TOUR_PAGE);
  }, [pathname, router]);

  // Each stop: find its part of the page (waiting a little if the page is still arriving) and bring it into view.
  useEffect(() => {
    if (pathname !== TOUR_PAGE) return;
    const startedAt = performance.now();
    let timer = 0;
    targetRef.current = null;
    const find = (): void => {
      const element = document.querySelector(stop.selector);
      if (element) {
        targetRef.current = element;
        bringIntoView(element);
        return;
      }
      // A stop whose part of the page never turns up is passed over rather than left blank.
      if (performance.now() - startedAt > FIND_TIMEOUT_MS) goTo(index + 1);
      else timer = window.setTimeout(find, 120);
    };
    find();
    return () => window.clearTimeout(timer);
  }, [goTo, index, pathname, stop.selector]);

  // The light follows its part of the page as the page moves under it.
  useEffect(() => {
    let request = 0;
    const follow = (): void => {
      const frame = frameRef.current;
      const rect = targetRef.current?.getBoundingClientRect();
      if (frame) {
        const top = rect ? Math.max(rect.top, 60) : 0;
        const bottom = rect ? Math.min(rect.bottom, window.innerHeight - CARD_ROOM_PX) : 0;
        const isShown = rect !== undefined && bottom - top > 60;
        frame.style.opacity = isShown ? "1" : "0";
        if (rect && isShown) {
          const left = Math.max(rect.left, 8);
          frame.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
          frame.style.width = `${Math.round(Math.min(rect.right, window.innerWidth - 8) - left)}px`;
          frame.style.height = `${Math.round(bottom - top)}px`;
        }
      }
      request = window.requestAnimationFrame(follow);
    };
    request = window.requestAnimationFrame(follow);
    return () => window.cancelAnimationFrame(request);
  }, []);

  // It moves on by itself, unless paused, on its last stop, or the visitor's device asks for less motion.
  useEffect(() => {
    if (isPaused || isManual || isLast) return;
    const timer = window.setTimeout(() => goTo(index + 1), TOUR_STOP_SECONDS * 1000);
    return () => window.clearTimeout(timer);
  }, [goTo, index, isLast, isManual, isPaused]);

  // The page behind is held: out of reach of the keyboard, and not scrolled by the visitor while the tour scrolls it.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const behind = Array.from(document.body.children).filter(
      (element): element is HTMLElement => element instanceof HTMLElement && element !== root && !element.inert,
    );
    behind.forEach((element) => {
      element.inert = true;
    });
    const hold = (event: Event): void => event.preventDefault();
    root.addEventListener("wheel", hold, { passive: false });
    root.addEventListener("touchmove", hold, { passive: false });
    nextRef.current?.focus({ preventScroll: true });
    return () => {
      behind.forEach((element) => {
        element.inert = false;
      });
      root.removeEventListener("wheel", hold);
      root.removeEventListener("touchmove", hold);
    };
  }, []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") finish();
      else if (event.key === "ArrowRight") goTo(index + 1);
      else if (event.key === "ArrowLeft") goTo(index - 1);
      else if (SCROLL_KEYS.has(event.key) && !(event.target instanceof HTMLButtonElement && event.key === " ")) event.preventDefault();
      else return;
      if (event.key !== "Escape") event.stopPropagation();
    };
    window.addEventListener("keydown", handleKey, true);
    return () => window.removeEventListener("keydown", handleKey, true);
  }, [finish, goTo, index]);

  return (
    <div ref={rootRef} role="dialog" aria-modal="true" aria-label={`Tour: ${label}`} className="tour no-print fixed inset-0 z-[80] touch-none">
      <div ref={frameRef} aria-hidden="true" className="tour-light" />

      <div
        className="tour-card absolute bottom-4 left-1/2 w-[min(34rem,calc(100vw-1.5rem))] -translate-x-1/2 border border-line-strong bg-ink"
        onPointerEnter={() => setIsHovered(true)}
        onPointerLeave={() => setIsHovered(false)}
      >
        {isManual || isLast ? null : (
          <span
            key={index}
            aria-hidden="true"
            className="tour-timer"
            style={{ animationDuration: `${TOUR_STOP_SECONDS}s`, animationPlayState: isPaused ? "paused" : "running" } as CSSProperties}
          />
        )}
        <div className="px-4 pt-4 pb-3.5 sm:px-5">
          <p className="label flex items-center gap-2.5">
            <AssistantMark state="writing" />
            <span>
              Tour · <span className="text-accent-text">{pad2(index + 1)}</span> / {pad2(stops.length)}
            </span>
            <span className="truncate text-paper/40 max-sm:hidden">· {label}</span>
          </p>
          <div key={stop.id} aria-live="polite" className="tour-words">
            <h2 className="display mt-3 text-[clamp(1.9rem,6vw,2.6rem)] leading-none">{stop.title}</h2>
            <p className="mt-2.5 text-[15px] leading-relaxed text-paper/80">{stop.text}</p>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => goTo(index - 1)} disabled={index === 0} className="btn-ghost px-3! py-2! disabled:cursor-default disabled:opacity-40">
              Back
            </button>
            <button ref={nextRef} type="button" onClick={() => goTo(index + 1)} className="btn-accent px-3.5! py-2!">
              {isLast ? "Finish" : "Next"}
              <Arrow />
            </button>
            {stop.link ? (
              <Link href={stop.link.href} onClick={finish} className="btn-ghost px-3! py-2!">
                {stop.link.label}
                <Arrow />
              </Link>
            ) : null}
            <span className="ml-auto flex items-center">
              {isManual || isLast ? null : (
                <button type="button" onClick={() => setIsHeld((held) => !held)} aria-pressed={isHeld} className="label cursor-pointer px-2 py-2 underline underline-offset-4 hover:text-paper">
                  {isHeld ? "Play" : "Pause"}
                </button>
              )}
              <button type="button" onClick={finish} className="label cursor-pointer px-2 py-2 underline underline-offset-4 hover:text-paper">
                End tour
              </button>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
