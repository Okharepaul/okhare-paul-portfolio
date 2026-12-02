"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { prefersReducedMotion } from "@/lib/motion";
import { foldScrollTop, isWorthFolding, looksLong } from "@/lib/read-more";
import { getLenis } from "@/lib/scroll";
import { Arrow } from "./primitives";

const OPEN_MS = 560;
const CLOSE_MS = 420;
const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
/** Room left above a block that has just folded, so its first line is not under the header. */
const HEADER_CLEARANCE_PX = 96;
/** The widths at which copy is folded; the same line is drawn in read-more.css. */
const PHONE_QUERY = "(max-width: 47.99rem)";
/** Used when a browser reports the line height as "normal" and not as a length. */
const FALLBACK_LEADING = 1.5;

function lineHeightOf(element: HTMLElement): number {
  const style = getComputedStyle(element);
  const stated = Number.parseFloat(style.lineHeight);
  return Number.isFinite(stated) ? stated : Number.parseFloat(style.fontSize) * FALLBACK_LEADING;
}

/** After a long block folds, the reader is taken back to where it starts, not left further down the page. */
function followFold(block: HTMLElement, seconds: number): void {
  const top = foldScrollTop(block.getBoundingClientRect().top, window.scrollY, HEADER_CLEARANCE_PX);
  if (top === null) return;
  const lenis = getLenis();
  if (lenis) lenis.scrollTo(top, seconds > 0 ? { duration: seconds, force: true } : { immediate: true, force: true });
  else window.scrollTo({ top, behavior: seconds > 0 ? "smooth" : "auto" });
}

interface ReadMoreProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  children: ReactNode;
  /** Lines shown on a phone before the rest is put away. */
  lines?: number;
  as?: "p" | "dd" | "div";
  /** What the text is about, said after the button's words to a screen reader ("Read more: Lead engineer"). */
  topic?: string;
}

/**
 * Long copy that gives the page room on a phone: the first few lines show and
 * fade out, and a button brings the rest (and puts it away again). On wider
 * screens, in print and without scripting the whole text is simply there.
 *
 * The text is never taken out of the page, only cut off from view, so a screen
 * reader always has all of it.
 */
export function ReadMore({ children, lines = 3, as: Tag = "p", topic, ...rest }: ReadMoreProps) {
  const id = useId();
  const textRef = useRef<HTMLSpanElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  // Guessed from the length of the text until it can be measured, so the page arrives as it will stay.
  const [isLong, setIsLong] = useState(() => (typeof children === "string" ? looksLong(children.length, lines) : true));
  /** How tall the text was when the button was pressed: where the unfolding starts from. */
  const heightBefore = useRef<number | null>(null);

  useEffect(() => {
    const text = textRef.current;
    if (!text) return;
    let known: boolean | null = null;
    const observer = new ResizeObserver(() => {
      // While it is opening or shutting its height changes every frame, and none of that is news.
      if (text.getAnimations().length > 0) return;
      // Goes by the height of all the text, so it holds at any width and whether the block is open or shut.
      const next = isWorthFolding(text.scrollHeight, lineHeightOf(text), lines);
      // A block that changes its mind on a phone changes the page's height: what plays on scroll is measured again.
      if (known !== null && known !== next && window.matchMedia(PHONE_QUERY).matches) ScrollTrigger.refresh();
      known = next;
      setIsLong(next);
    });
    observer.observe(text);
    return () => observer.disconnect();
  }, [lines]);

  useLayoutEffect(() => {
    const text = textRef.current;
    const from = heightBefore.current;
    heightBefore.current = null;
    if (!text || from === null) return;
    const to = text.getBoundingClientRect().height;
    const isStill = prefersReducedMotion() || from === to;
    const milliseconds = isOpen ? OPEN_MS : CLOSE_MS;
    if (!isOpen && text.parentElement) followFold(text.parentElement, isStill ? 0 : milliseconds / 1000);
    if (isStill) {
      ScrollTrigger.refresh();
      return;
    }
    const animation = text.animate([{ maxHeight: `${from}px` }, { maxHeight: `${to}px` }], { duration: milliseconds, easing: EASE });
    // The page is a different height now: anything that plays on scroll further down is measured again.
    animation.finished.then(() => ScrollTrigger.refresh()).catch(() => undefined);
    return () => animation.cancel();
  }, [isOpen]);

  const handleToggle = (): void => {
    heightBefore.current = textRef.current?.getBoundingClientRect().height ?? null;
    setIsOpen((open) => !open);
  };

  return (
    <Tag {...rest}>
      <span
        ref={textRef}
        id={id}
        data-open={isOpen ? "" : undefined}
        data-fits={isLong ? undefined : ""}
        className="more-text"
        style={{ "--more-lines": lines } as CSSProperties}
      >
        {children}
      </span>
      <button type="button" aria-expanded={isOpen} aria-controls={id} onClick={handleToggle} className="more-toggle">
        <span aria-hidden="true" className="more-mark" />
        {isOpen ? "Show less" : "Read more"}
        {topic ? <span className="sr-only">: {topic}</span> : null}
        <Arrow direction={isOpen ? "up" : "down"} className="size-3!" />
      </button>
    </Tag>
  );
}
