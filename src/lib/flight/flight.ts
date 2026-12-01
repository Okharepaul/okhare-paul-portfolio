/**
 * The assistant in three dimensions. Its mark is nine dots in a square; given
 * depth, that is a cube of twenty-seven with the orange one at its heart, and
 * rings of dust turning round it.
 *
 * It comes in three parts. It ARRIVES: lifts out of the corner where the
 * assistant lives and sweeps to the middle of the screen. It is HELD there
 * for as long as the visitor likes, and answers to them: dragged, it turns and
 * keeps turning; clicked, it changes shape; scrolled, it comes closer. It
 * LEAVES when they send it home. Each part hands over to the next at the same
 * place, size, angle and speed, so no join is ever seen.
 *
 * Nothing here draws or touches the page: these are plain functions from a
 * moment (or a held state) to where every dot is on the screen.
 */

export interface Point {
  x: number;
  y: number;
}

type Vec3 = readonly [number, number, number];

export interface Stage {
  width: number;
  height: number;
  /** The middle of the assistant's mark on the page: where the flight starts and ends. */
  home: Point;
  /** The distance between two dots of that mark, in pixels. */
  markPitch: number;
}

/** Everything about the body at one moment. */
export interface Pose {
  centre: Point;
  /** Pixels per unit of the body (its dots sit one unit apart). */
  scale: number;
  /** 0 while it is the flat mark, 1 once it has its depth. */
  depth: number;
  /** How far it is turned about its three axes, in radians: pitch, yaw, roll. */
  turn: Vec3;
  /** 0 as a cube, 1 rounded into a ball. */
  roundness: number;
  /** How far apart its dots stand: 1 as drawn, more when it opens out. */
  spread: number;
}

export interface Dot extends Point {
  /** The side of the square, in pixels. */
  size: number;
  alpha: number;
  isAccent: boolean;
  /** Nearer the viewer is larger: dots are drawn from the farthest to the nearest. */
  depth: number;
}

export interface Line {
  from: Point;
  to: Point;
  alpha: number;
}

export interface FlightFrame {
  dots: readonly Dot[];
  lines: readonly Line[];
}

/** How long it takes to arrive, and to go home. */
export const ARRIVE_SECONDS = 4.6;
export const LEAVE_SECONDS = 3;
/** The dust trails up to this far behind the body, in seconds. */
export const TRAIL_SECONDS = 0.6;

const LIFT_END = 0.9;
/** The slow turn it keeps up when nobody is touching it, in radians a second. */
const IDLE_SPIN = 0.32;
/** How it sits when at rest: tipped a little towards the viewer, so the top face shows. */
const REST_PITCH = 0.38;
/** It turns twice on its way in, so it arrives facing the way it started. */
const ARRIVAL_YAW = Math.PI * 4;
const PITCH_LIMIT = 1.35;

const DUST_COUNT = 240;
/** The viewer's distance from the body, in the body's own units. */
const CAMERA = 7;
/** The golden angle: points turned by it one after another never line up. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
const mix = (from: number, to: number, t: number): number => from + (to - from) * t;
/** 0 before `start`, 1 after `end`, and an eased climb between that sets off and arrives without a jolt. */
const rise = (value: number, start: number, end: number): number => {
  const t = clamp((value - start) / (end - start), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
/** The share of the way to a target covered in `seconds` at `rate`: the same feel whatever the screen's frame rate. */
const approach = (rate: number, seconds: number): number => 1 - Math.exp(-rate * seconds);
/** A number between 0 and 1 that looks random but is always the same for the same `seed`. */
const scatter = (seed: number): number => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
};

/** The twenty-seven places of the cube: every combination of -1, 0 and 1. The middle one is the heart. */
export const LATTICE: readonly Vec3[] = Array.from({ length: 27 }, (_, index) => [
  (index % 3) - 1,
  (Math.floor(index / 3) % 3) - 1,
  Math.floor(index / 9) - 1,
]);

const HEART = 13;

/** The lines of the cube: each pair of neighbours one step apart along one axis. */
export const EDGES: readonly (readonly [number, number])[] = LATTICE.flatMap((a, i) =>
  LATTICE.flatMap((b, j) => (j > i && Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) === 1 ? [[i, j] as const] : [])),
);

function turned([x, y, z]: Vec3, [aroundX, aroundY, aroundZ]: Vec3): Vec3 {
  const y1 = y * Math.cos(aroundX) - z * Math.sin(aroundX);
  const z1 = y * Math.sin(aroundX) + z * Math.cos(aroundX);
  const x2 = x * Math.cos(aroundY) + z1 * Math.sin(aroundY);
  const z2 = -x * Math.sin(aroundY) + z1 * Math.cos(aroundY);
  return [x2 * Math.cos(aroundZ) - y1 * Math.sin(aroundZ), x2 * Math.sin(aroundZ) + y1 * Math.cos(aroundZ), z2];
}

/* ------------------------------------------------------------------ the way there and back */

/** A stop on the way: when, where on the screen, and how large. */
interface Waypoint {
  at: number;
  x: number;
  y: number;
  scale: number;
  /** True where the body pauses: it arrives and leaves gently instead of sweeping through. */
  rests?: boolean;
}

/** A smooth curve through the waypoints: one of their values at `seconds`. */
function along(points: readonly Waypoint[], seconds: number, pick: (point: Waypoint) => number): number {
  const time = clamp(seconds, points[0].at, points[points.length - 1].at);
  const next = Math.max(1, points.findIndex((point) => point.at >= time));
  const from = points[next - 1];
  const to = points[next];
  const span = to.at - from.at;
  // The slope at a waypoint is the line between its neighbours, or level where the body rests.
  const slope = (index: number): number => {
    const point = points[index];
    const before = points[index - 1];
    const after = points[index + 1];
    return point.rests || !before || !after ? 0 : (pick(after) - pick(before)) / (after.at - before.at);
  };
  const t = span > 0 ? (time - from.at) / span : 1;
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * pick(from) +
    (t3 - 2 * t2 + t) * span * slope(next - 1) +
    (-2 * t3 + 3 * t2) * pick(to) +
    (t3 - t2) * span * slope(next)
  );
}

/**
 * Where it is held, and how large: across the middle and in the upper part of
 * the screen, since the conversation sits beneath it; sized to the room there,
 * so a phone gets the same picture.
 */
export function restingPlace({ width, height }: Stage): { centre: Point; scale: number } {
  return { centre: { x: width * 0.5, y: height * 0.31 }, scale: Math.min(width, height * 0.7) * 0.088 };
}

/** Just off its mark, towards the middle of the screen: the first step out and the last step home. */
function lifted({ width, height, home }: Stage): { x: number; y: number; scale: number } {
  const unit = Math.min(width, height);
  const away = { x: width / 2 - home.x, y: height / 2 - home.y };
  const reach = Math.min(160, unit * 0.22) / Math.max(1, Math.hypot(away.x, away.y));
  return { x: home.x + away.x * reach, y: home.y + away.y * reach, scale: unit * 0.034 };
}

/** The body at `seconds` into its arrival: out of the mark, across the screen in a long curve, to rest in the middle. */
export function arrivalPose(seconds: number, stage: Stage): Pose {
  const time = clamp(seconds, 0, ARRIVE_SECONDS);
  const { width, height, home, markPitch } = stage;
  const unit = Math.min(width, height);
  const rest = restingPlace(stage);
  const points: Waypoint[] = [
    { at: 0, x: home.x, y: home.y, scale: markPitch, rests: true },
    { at: LIFT_END, ...lifted(stage) },
    { at: 1.9, x: width * 0.74, y: height * 0.4, scale: unit * 0.05 },
    { at: 2.8, x: width * 0.5, y: height * 0.2, scale: unit * 0.038 },
    { at: 3.7, x: width * 0.27, y: height * 0.42, scale: unit * 0.06 },
    { at: ARRIVE_SECONDS, x: rest.centre.x, y: rest.centre.y, scale: rest.scale, rests: true },
  ];
  const depth = rise(time, 0.15, LIFT_END);
  const progress = time / ARRIVE_SECONDS;
  // It ends already turning at its idle speed, so being held begins without a change of pace.
  const yaw = ARRIVAL_YAW * rise(time, 0.5, ARRIVE_SECONDS) + IDLE_SPIN * (time - ARRIVE_SECONDS) * rise(time, ARRIVE_SECONDS - 1.2, ARRIVE_SECONDS);
  const pitch = REST_PITCH * rise(time, 0.6, ARRIVE_SECONDS) + 0.3 * Math.sin(Math.PI * progress) ** 2;
  const roll = 0.25 * Math.sin(2 * Math.PI * progress) * (1 - rise(time, ARRIVE_SECONDS - 1, ARRIVE_SECONDS));
  return {
    centre: { x: along(points, time, (point) => point.x), y: along(points, time, (point) => point.y) },
    scale: along(points, time, (point) => point.scale),
    depth,
    turn: [pitch * depth, yaw * depth, roll * depth],
    roundness: 0,
    spread: 1,
  };
}

/**
 * The body at `seconds` into going home, from the pose it was last held in:
 * it eases back to its plain shape and a level, whole number of turns while
 * it flies, then gives up its depth and settles onto the mark.
 */
export function departurePose(seconds: number, from: Pose, stage: Stage): Pose {
  const time = clamp(seconds, 0, LEAVE_SECONDS);
  const { width, height, home, markPitch } = stage;
  const unit = Math.min(width, height);
  const points: Waypoint[] = [
    { at: 0, x: from.centre.x, y: from.centre.y, scale: from.scale, rests: true },
    { at: 1, x: width * 0.72, y: height * 0.3, scale: unit * 0.055 },
    { at: 2.1, ...lifted(stage) },
    { at: LEAVE_SECONDS, x: home.x, y: home.y, scale: markPitch, rests: true },
  ];
  const settle = rise(time, 0, LEAVE_SECONDS - 0.9);
  // One more turn on the way, ending square to the viewer as the mark is.
  const fullTurn = Math.PI * 2;
  const yawHome = (Math.ceil(from.turn[1] / fullTurn) + 1) * fullTurn;
  return {
    centre: { x: along(points, time, (point) => point.x), y: along(points, time, (point) => point.y) },
    scale: along(points, time, (point) => point.scale),
    depth: from.depth * (1 - rise(time, LEAVE_SECONDS - 0.85, LEAVE_SECONDS - 0.05)),
    turn: [mix(from.turn[0], 0, settle), mix(from.turn[1], yawHome, settle), mix(from.turn[2], 0, settle)],
    roundness: mix(from.roundness, 0, rise(time, 0, 1.2)),
    spread: mix(from.spread, 1, rise(time, 0, 1.2)),
  };
}

/* ------------------------------------------------------------------ held, and answering to the visitor */

/** The shapes it changes between when clicked: the cube, a ball, and the cube opened out. */
const SHAPES: readonly { roundness: number; spread: number }[] = [
  { roundness: 0, spread: 1 },
  { roundness: 1, spread: 1.5 },
  { roundness: 0, spread: 1.75 },
];

/** How far a pixel of dragging turns it, in radians. */
const DRAG_TURN = 0.0085;
/** How quickly a thrown spin settles back to the idle turn, and how quickly it rights itself when left alone. */
const SPIN_FRICTION = 1.6;
const RIGHTING = 0.9;
const RIGHTING_AFTER_SECONDS = 1.4;
/** How many times faster than idle it turns when it is thinking hardest. */
const BUSY_SPIN = 3.2;
const ZOOM_MIN = 0.6;
const ZOOM_MAX = 1.5;
/** The longest step of time taken at once, so a stalled frame cannot fling it. */
const MAX_STEP_SECONDS = 1 / 20;

/** The body's state while it is held: where it is turned to, how fast it is turning, and what it is easing towards. */
export interface Hold {
  yaw: number;
  pitch: number;
  /** Radians a second. */
  yawSpeed: number;
  pitchSpeed: number;
  /** How close it is, and how close it is easing to: 1 is where it arrived. */
  zoom: number;
  zoomTarget: number;
  /** Which of its shapes it is easing to. */
  shape: number;
  roundness: number;
  spread: number;
  /** How far it leans towards the pointer, -1 to 1 each way, eased. */
  lean: Point;
  /** How long since it was last dragged, in seconds. */
  untouched: number;
}

/** The state it arrives in: exactly the last pose of its arrival, still turning at its idle speed. */
export const ARRIVED: Hold = {
  yaw: ARRIVAL_YAW,
  pitch: REST_PITCH,
  yawSpeed: IDLE_SPIN,
  pitchSpeed: 0,
  zoom: 1,
  zoomTarget: 1,
  shape: 0,
  roundness: 0,
  spread: 1,
  lean: { x: 0, y: 0 },
  untouched: 0,
};

export interface HoldInput {
  /** The time since the last step, in seconds. */
  seconds: number;
  /** How far the pointer dragged it since the last step, in pixels; null when it is not being dragged. */
  drag: Point | null;
  /** Where the pointer is relative to the body, -1 to 1 each way; zero when there is no pointer. */
  lean: Point;
  /** How busy the assistant is, 0 to 1: at rest, writing an answer, thinking one over. It turns faster the busier it is. */
  energy?: number;
}

/**
 * One step of time while held. Dragged, it turns with the pointer and takes
 * on the pointer's speed; let go, it keeps turning and eases back to its idle
 * spin, then rights itself. Its closeness, its shape and its lean each ease
 * towards where they are headed.
 */
export function stepHold(hold: Hold, { seconds, drag, lean, energy = 0 }: HoldInput): Hold {
  const dt = clamp(seconds, 0, MAX_STEP_SECONDS);
  const shape = SHAPES[hold.shape % SHAPES.length];
  const eased = {
    zoom: mix(hold.zoom, hold.zoomTarget, approach(9, dt)),
    roundness: mix(hold.roundness, shape.roundness, approach(5, dt)),
    spread: mix(hold.spread, shape.spread, approach(5, dt)),
    lean: { x: mix(hold.lean.x, lean.x, approach(4, dt)), y: mix(hold.lean.y, lean.y, approach(4, dt)) },
  };

  if (drag) {
    const yawMoved = drag.x * DRAG_TURN;
    const pitchMoved = drag.y * DRAG_TURN;
    // The speed it will keep when let go follows the hand, smoothed so one jerky frame does not decide it.
    const follow = approach(18, dt);
    return {
      ...hold,
      ...eased,
      yaw: hold.yaw + yawMoved,
      pitch: clamp(hold.pitch + pitchMoved, -PITCH_LIMIT, PITCH_LIMIT),
      yawSpeed: dt > 0 ? mix(hold.yawSpeed, yawMoved / dt, follow) : hold.yawSpeed,
      pitchSpeed: dt > 0 ? mix(hold.pitchSpeed, pitchMoved / dt, follow) : hold.pitchSpeed,
      untouched: 0,
    };
  }

  const yawSpeed = mix(hold.yawSpeed, IDLE_SPIN * (1 + BUSY_SPIN * clamp(energy, 0, 1)), approach(SPIN_FRICTION, dt));
  const pitchSpeed = mix(hold.pitchSpeed, 0, approach(SPIN_FRICTION * 2, dt));
  const untouched = hold.untouched + dt;
  const drifted = clamp(hold.pitch + pitchSpeed * dt, -PITCH_LIMIT, PITCH_LIMIT);
  return {
    ...hold,
    ...eased,
    yaw: hold.yaw + yawSpeed * dt,
    pitch: untouched > RIGHTING_AFTER_SECONDS ? mix(drifted, REST_PITCH, approach(RIGHTING, dt)) : drifted,
    yawSpeed,
    pitchSpeed,
    untouched,
  };
}

/** Brought closer (a factor above 1) or sent back (below 1), within limits. The body eases to it. */
export function zoomHold(hold: Hold, factor: number): Hold {
  return { ...hold, zoomTarget: clamp(hold.zoomTarget * factor, ZOOM_MIN, ZOOM_MAX) };
}

/** On to its next shape. The body eases into it. */
export function reshapeHold(hold: Hold): Hold {
  return { ...hold, shape: (hold.shape + 1) % SHAPES.length };
}

/** A push from the keyboard: a little speed about one axis, as a short drag would give. */
export function nudgeHold(hold: Hold, push: Point): Hold {
  return { ...hold, yawSpeed: hold.yawSpeed + push.x, pitchSpeed: hold.pitchSpeed + push.y, untouched: 0 };
}

/** The body as it is held: in the middle of the screen, rising and falling a little, turned as its state says. */
export function heldPose(hold: Hold, stage: Stage, seconds: number): Pose {
  const rest = restingPlace(stage);
  // It starts level and unmoving, so being held begins exactly where arriving ended.
  const bob = (1 - Math.cos(seconds * 1.1)) * rest.scale * 0.05;
  return {
    centre: { x: rest.centre.x, y: rest.centre.y - bob },
    scale: rest.scale * hold.zoom,
    depth: 1,
    turn: [hold.pitch - hold.lean.y * 0.22, hold.yaw + hold.lean.x * 0.28, 0],
    roundness: hold.roundness,
    spread: hold.spread,
  };
}

/* ------------------------------------------------------------------ the picture */

/** A point of the body on the screen: things nearer the viewer are drawn larger and further from the middle. */
function place([x, y, z]: Vec3, pose: Pose): Point & { nearness: number; depth: number } {
  const nearness = CAMERA / (CAMERA - z);
  return { x: pose.centre.x + x * pose.scale * nearness, y: pose.centre.y + y * pose.scale * nearness, nearness, depth: z };
}

function latticePoint(index: number, pose: Pose): Vec3 {
  const [x, y, z] = LATTICE[index];
  const length = Math.hypot(x, y, z);
  // Rounding pushes each dot out along its own direction until all sit the same distance from the heart.
  const reach = length > 0 ? mix(1, 1.55 / length, pose.roundness) * pose.spread : 0;
  return turned([x * reach, y * reach, z * reach * pose.depth], pose.turn);
}

const RING_TILTS: readonly Vec3[] = [
  [1.15, 0, 0.2],
  [-0.45, 0, 0.95],
  [0.3, 0, -1.25],
];

/** One speck of dust: on one of three tilted rings, placed by where the body was a moment ago, so it trails when the body moves. */
function dustDot(index: number, seconds: number, earlier: (secondsAgo: number) => Pose): Dot {
  const ring = index % 3;
  const pose = earlier(scatter(index) * TRAIL_SECONDS);
  const radius = (2.3 + ring * 0.32 + scatter(index + 0.5) * 0.25) * (1 + 0.25 * pose.roundness) * pose.depth;
  const angle = index * GOLDEN_ANGLE + seconds * (1.2 - ring * 0.25) * (ring === 1 ? -1 : 1);
  const flat: Vec3 = [Math.cos(angle) * radius, (scatter(index + 0.25) - 0.5) * 0.18 * pose.depth, Math.sin(angle) * radius];
  const at = place(turned(flat, RING_TILTS[ring]), pose);
  return {
    x: at.x,
    y: at.y,
    size: Math.max(1, pose.scale * 0.065 * at.nearness),
    alpha: pose.depth * clamp(0.3 + 0.2 * at.depth, 0.12, 0.85),
    isAccent: index % 5 === 0,
    depth: at.depth,
  };
}

/**
 * The picture of the body in a pose. `earlier` gives the pose it had some
 * seconds ago, for the dust that trails it; `seconds` is the time on the
 * flight's own clock, which keeps the dust orbiting and the heart beating;
 * `energy` (0 to 1) is how busy the assistant is.
 */
export function bodyFrame(pose: Pose, earlier: (secondsAgo: number) => Pose, seconds: number, energy = 0): FlightFrame {
  // Its heart beats harder the busier it is.
  const beat = (0.12 + 0.2 * clamp(energy, 0, 1)) * Math.sin(seconds * 6) * pose.depth;
  const placed = LATTICE.map((_, index) => place(latticePoint(index, pose), pose));
  const body: Dot[] = placed.map((at, index) => ({
    x: at.x,
    y: at.y,
    // The flat mark's dots are a little over half their spacing; in flight they stay in that proportion.
    size: Math.max(
      2,
      pose.scale * (index === HEART ? 0.68 : 0.58 - 0.2 * pose.roundness) * at.nearness * (index === HEART ? 1 + beat : 1),
    ),
    alpha: index === HEART ? 1 : clamp(mix(0.55, 0.62 + 0.3 * at.depth, pose.depth), 0.25, 1),
    isAccent: index === HEART,
    depth: at.depth,
  }));
  const dust = Array.from({ length: DUST_COUNT }, (_, index) => dustDot(index, seconds, earlier)).filter((dot) => dot.alpha > 0.02);
  return {
    dots: [...body, ...dust].sort((a, b) => a.depth - b.depth),
    lines: EDGES.map(([a, b]) => ({
      from: { x: placed[a].x, y: placed[a].y },
      to: { x: placed[b].x, y: placed[b].y },
      alpha: pose.depth * (1 - 0.35 * pose.roundness) * clamp(0.26 + 0.1 * (placed[a].depth + placed[b].depth), 0.08, 0.5),
    })),
  };
}
