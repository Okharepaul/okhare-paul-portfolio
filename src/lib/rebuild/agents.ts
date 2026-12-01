/**
 * The cursors that rebuild the page. Each is a point on a spring: it is
 * pulled towards wherever its work is, overshoots a little and settles, which
 * is what makes a crowd of them look busy and alive. Pure arithmetic; the
 * painter draws them.
 */
import { clamp, type Point } from "./plan";

/** The streak behind a cursor shows about this much of its recent path, however fast the screen redraws. */
const TRAIL_SECONDS = 0.065;
/** The most past positions a cursor keeps, and the fewest that still make a streak. */
const TRAIL_MAX = 7;
const TRAIL_MIN = 2;
/** The pull towards the target and the drag that stops the swinging. Loose enough that a cursor glides to its work in about a third of a second, not darts. */
const STIFFNESS = 80;
const DAMPING = 16;
/** Below this speed (pixels a second) a cursor keeps the way it was facing, so it does not spin on the spot. */
const TURNING_SPEED = 60;
/** The longest step of time taken at once, so a slow frame cannot fling a cursor off the screen. */
const MAX_STEP_S = 1 / 30;

export interface Agent {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** The way it points, in radians. */
  heading: number;
  /** Which of the palette's colours it wears. */
  colour: number;
  /** Where it has just been, newest first. */
  trail: readonly Point[];
}

/** The golden angle: successive points turned by it never line up, so a crowd spreads evenly. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** A resting place for each cursor, spread over the screen and kept in from its edges. */
export function restingPlaces(count: number, width: number, height: number): Point[] {
  return Array.from({ length: count }, (_, index) => {
    const spread = Math.sqrt((index + 0.5) / count);
    const angle = index * GOLDEN_ANGLE;
    return {
      x: width / 2 + Math.cos(angle) * spread * width * 0.42,
      y: height / 2 + Math.sin(angle) * spread * height * 0.38,
    };
  });
}

/** The team at the start: all gathered at one point, facing out. */
export function gatherAgents(count: number, at: Point, colours: number): Agent[] {
  return Array.from({ length: count }, (_, index) => ({
    x: at.x,
    y: at.y,
    vx: 0,
    vy: 0,
    heading: index * GOLDEN_ANGLE,
    colour: index % Math.max(1, colours),
    trail: [],
  }));
}

/** One step of time for one cursor: pulled towards `target`, slowed by drag, its streak moved along. */
export function stepAgent(agent: Agent, target: Point, seconds: number): Agent {
  const dt = clamp(seconds, 0, MAX_STEP_S);
  const vx = agent.vx + (STIFFNESS * (target.x - agent.x) - DAMPING * agent.vx) * dt;
  const vy = agent.vy + (STIFFNESS * (target.y - agent.y) - DAMPING * agent.vy) * dt;
  const x = agent.x + vx * dt;
  const y = agent.y + vy * dt;
  const isMoving = Math.hypot(vx, vy) > TURNING_SPEED;
  return {
    ...agent,
    x,
    y,
    vx,
    vy,
    heading: isMoving ? Math.atan2(vy, vx) : agent.heading,
    trail: [{ x: agent.x, y: agent.y }, ...agent.trail].slice(0, dt > 0 ? clamp(Math.round(TRAIL_SECONDS / dt), TRAIL_MIN, TRAIL_MAX) : TRAIL_MAX),
  };
}

/** A cursor with nothing to do drifts in a slow loop round its resting place. */
export function driftTarget(home: Point, seconds: number, index: number): Point {
  const phase = index * GOLDEN_ANGLE;
  return {
    x: home.x + Math.cos(seconds * 0.9 + phase) * 46,
    y: home.y + Math.sin(seconds * 1.3 + phase * 1.7) * 30,
  };
}

/** Circling a point, evenly spaced: the team gathered round the mark before it sets off, and leaving at the end. */
export function ringTarget(centre: Point, seconds: number, index: number, count: number, radius: number): Point {
  const angle = (index / Math.max(1, count)) * Math.PI * 2 + seconds * 2.4;
  return { x: centre.x + Math.cos(angle) * radius, y: centre.y + Math.sin(angle) * radius * 0.72 };
}
