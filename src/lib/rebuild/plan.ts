/**
 * The arithmetic behind "Want to see something cool?": the show where a team
 * of cursors rebuilds the page in front of the visitor. Nothing here touches
 * the page; it only works out who does what, when, and what shape a
 * half-typed block of text has. The director (components/rebuild) acts on it.
 */

/** "frame": a box with a border or a ground. "text": words. "media": a picture, video or drawing. "control": a button or small mark. */
export type LayerKind = "frame" | "text" | "media" | "control";

/** A rectangle on screen, in pixels from the top-left of the viewport. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

/** How many cursors work on the page. */
export const AGENT_COUNT = 14;

/** The opening (the page clears, the team gathers and scatters) and the close (the team leaves, the page returns). */
export const INTRO_MS = 2_000;
export const OUTRO_MS = 1_300;
/** The fastest the page moves down while it is being built, in pixels a second: where there is little to build. */
export const SCROLL_MAX = 420;
/** The slowest it moves, so it never quite stops: the build and the scroll are one continuous motion. */
export const SCROLL_MIN = 28;
/** A piece counts as still in view while this much of its top is below the header. */
const HEAD_PX = 110;
/** A cursor needs this long to reach its next piece of work. */
const TRAVEL_MS = 180;
/** Pieces of work start at least this far apart, so the eye can follow the page going up a few boxes at a time. */
const STAGGER_MS = 105;

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
export const easeOut = (t: number): number => 1 - (1 - clamp(t, 0, 1)) ** 3;
export const easeInOut = (t: number): number => {
  const p = clamp(t, 0, 1);
  return p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
};

/**
 * How long one layer takes to place. The same on every screen of the page, from the first to the last: the
 * show keeps one pace throughout, and a long page simply takes longer.
 */
export function layerDuration(kind: LayerKind, chars: number, box: Box): number {
  if (kind === "frame") return 270;
  if (kind === "control") return 420;
  if (kind === "media") return clamp(680 + Math.sqrt(box.w * box.h) * 0.8, 760, 1500);
  return clamp(380 + chars * 12, 480, 1600);
}

export interface Scheduled<T> {
  item: T;
  /** Which cursor does it. */
  agent: number;
  /** When it starts and ends, in milliseconds on the show's clock. */
  start: number;
  end: number;
}

/** Who is free when: the moment each cursor finishes what it has, and the earliest the next piece may start. */
export interface Roster {
  free: readonly number[];
  next: number;
}

export const emptyRoster = (agentCount: number): Roster => ({ free: Array.from({ length: Math.max(1, agentCount) }, () => 0), next: 0 });

/**
 * Shares new work out, on top of what is already under way. Each piece goes,
 * in order, to whichever cursor is free first, and starts a beat after the
 * piece before it, never before `now`. Nothing is hurried to fit a time:
 * where there is more to build it simply takes longer, at the same pace.
 */
export function enlist<T>(roster: Roster, work: readonly { item: T; duration: number }[], now: number): { roster: Roster; tasks: Scheduled<T>[] } {
  const planned = work.reduce<{ roster: Roster; tasks: readonly Scheduled<T>[] }>(
    ({ roster: { free, next }, tasks }, { item, duration }) => {
      const agent = free.indexOf(Math.min(...free));
      const start = Math.max(Math.max(free[agent], now) + TRAVEL_MS, next);
      const end = start + duration;
      return {
        roster: { free: free.map((time, index) => (index === agent ? end : time)), next: start + STAGGER_MS },
        tasks: [...tasks, { item, agent, start, end }],
      };
    },
    { roster, tasks: [] },
  );
  return { roster: planned.roster, tasks: [...planned.tasks] };
}

/** The same, for one batch of work from a standing start. */
export function schedule<T>(work: readonly { item: T; duration: number }[], agentCount: number): Scheduled<T>[] {
  return enlist(emptyRoster(agentCount), work, 0).tasks;
}

/** A piece still to be finished, as the scroll sees it: where its top is on the screen, how tall it is, and how long until it is done. */
export interface Pending {
  /** Pixels from the top of the screen to the top of the piece. */
  y: number;
  h: number;
  /** Seconds until its cursor has finished it. */
  endsIn: number;
}

/**
 * How fast the page may move down, in pixels a second: the most that still
 * lets every piece be finished before its top slips under the header at
 * `exitY`. So the page glides quickly through stretches with little on them
 * and slows where there is a lot to build, without ever stopping, and the
 * build and the scroll are one motion. Pieces already past the header, and
 * pieces that do not move with the page, are for the caller to leave out.
 */
export function scrollPace(pending: readonly Pending[], exitY: number): number {
  const limits = pending
    .map(({ y, h, endsIn }) => ({ room: y + Math.min(h, HEAD_PX) - exitY, endsIn }))
    .filter(({ room }) => room > 0)
    .map(({ room, endsIn }) => room / Math.max(endsIn, 0.05));
  return clamp(Math.min(SCROLL_MAX, ...limits), SCROLL_MIN, SCROLL_MAX);
}

/** The share of a layer's time spent drawing its box, before what is inside it appears. */
const BOX_SHARE: Record<LayerKind, number> = { frame: 0.85, control: 0.5, media: 0.4, text: 0.2 };
/** Text stops being typed a little before its time is up, so the finished line can be seen. */
const TEXT_DONE_AT = 0.92;

/** Where a layer is in its two steps: `box`, the selection box being dragged out; `fill`, the content arriving. Both 0 to 1. */
export function layerProgress(kind: LayerKind, t: number): { box: number; fill: number } {
  const share = BOX_SHARE[kind];
  const fillEnd = kind === "text" ? TEXT_DONE_AT : 1;
  return {
    box: easeOut(t / share),
    fill: clamp((t - share) / (fillEnd - share), 0, 1),
  };
}

/**
 * Room left round each line, as a share of its height, so tails are not cut. Kept small: on a heading set
 * tight, any more shows the tops of the next line before it is typed.
 */
const LINE_OVERHANG = 0.1;

/**
 * The shape of a block of text typed up to `progress`: every finished line
 * whole, and the line being typed as far as the caret. Returned as a CSS
 * polygon for `clip-path`, with the caret's place beside it.
 */
export function typedShape(progress: number, lines: number, chars: number, box: Pick<Box, "w" | "h">): { clip: string; caret: Point; lineHeight: number } {
  const count = Math.max(1, Math.round(lines));
  const lineHeight = box.h / count;
  const over = lineHeight * LINE_OVERHANG;
  // The caret moves a letter at a time, not smoothly.
  const steps = Math.max(1, chars);
  const typed = Math.round(clamp(progress, 0, 1) * steps) / steps;
  const done = Math.min(count - 1, Math.floor(typed * count));
  const x = Math.round(clamp(typed * count - done, 0, 1) * (box.w + over));
  const top = Math.round(done * lineHeight + (done === 0 ? -over : over));
  const bottom = Math.round((done + 1) * lineHeight + over);
  const right = Math.round(box.w + over);
  const px = (value: number): string => `${value}px`;
  const corners: readonly (readonly [number, number])[] =
    done === 0
      ? [[-over, -over], [x, -over], [x, bottom], [-over, bottom]]
      : [[-over, -over], [right, -over], [right, top], [x, top], [x, bottom], [-over, bottom]];
  return {
    clip: `polygon(${corners.map(([cx, cy]) => `${px(Math.round(cx))} ${px(Math.round(cy))}`).join(", ")})`,
    caret: { x, y: done * lineHeight + lineHeight / 2 },
    lineHeight,
  };
}

/** A picture opening from its middle: the CSS `inset()` for `clip-path` at `progress`. */
export function openingShape(progress: number): string {
  const closed = Math.round((1 - easeOut(progress)) * 50 * 10) / 10;
  return `inset(${closed}% ${closed}% ${closed}% ${closed}%)`;
}

/** "320 × 48": a layer's size as the label under its box says it. */
export const sizeLabel = (box: Box): string => `${Math.round(box.w)} × ${Math.round(box.h)}`;
