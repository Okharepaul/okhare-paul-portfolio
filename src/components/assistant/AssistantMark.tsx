import type { CSSProperties } from "react";

/** "idle": breathing slowly. "thinking": a sweep round the ring. "writing": the dots flicker like type being set. */
export type MarkState = "idle" | "thinking" | "writing";

/** The order the sweep visits the nine dots: round the outside, clockwise, with the centre last. */
const SWEEP_ORDER = [0, 1, 2, 7, 8, 3, 6, 5, 4] as const;

interface AssistantMarkProps {
  state?: MarkState;
  className?: string;
}

/**
 * The assistant's face: nine dots, in the same dot language as the hero's
 * dithered sphere and the globe. The centre dot is the accent; how the others
 * move says what the assistant is doing. Decorative: the words beside it carry
 * the meaning.
 */
export function AssistantMark({ state = "idle", className = "" }: AssistantMarkProps) {
  return (
    <span aria-hidden="true" data-state={state} className={`assistant-mark ${className}`}>
      {SWEEP_ORDER.map((step, dot) => (
        <i key={dot} style={{ "--step": step } as CSSProperties} />
      ))}
    </span>
  );
}
