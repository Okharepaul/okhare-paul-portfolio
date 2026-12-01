/**
 * Runs the show. The page is cleared, a team of cursors gathers round the
 * assistant's mark and scatters, and then the page glides down from its top
 * to its bottom while they put every layer back as it comes into view: a box
 * dragged out, then the words typed or the picture opened. Building and
 * scrolling are one continuous motion: the page moves quickly where there is
 * little on it and slowly where there is a lot, and never waits for a screen
 * to be finished before moving on. At the end it scrolls back to where the
 * visitor was and is exactly as it was.
 *
 * Whatever happens (the show ends, the visitor stops it, the panel is taken
 * away), `restore` puts the page back: it only ever removes the two style
 * properties the show sets.
 */
import { driftTarget, gatherAgents, restingPlaces, ringTarget, stepAgent, type Agent } from "@/lib/rebuild/agents";
import {
  AGENT_COUNT,
  INTRO_MS,
  OUTRO_MS,
  clamp,
  easeInOut,
  emptyRoster,
  enlist,
  layerDuration,
  layerProgress,
  openingShape,
  scrollPace,
  sizeLabel,
  typedShape,
  type Box,
  type Pending,
  type Point,
  type Roster,
  type Scheduled,
} from "@/lib/rebuild/plan";
import { getLenis } from "@/lib/scroll";
import { collectLayers, countLines, hideLayer, restoreLayer, showLayer, type Layer } from "./collect";
import { paintScene, readPalette, type Scene, type Visual } from "./paint";

export interface RebuildStatus {
  phase: "scanning" | "building" | "done";
  placed: number;
  total: number;
  agents: number;
}

export interface RebuildSummary {
  layers: number;
  agents: number;
  seconds: number;
  /** False when the visitor ended the show early. */
  wasCompleted: boolean;
}

export interface RebuildOptions {
  canvas: HTMLCanvasElement;
  /** Ends the show at once and puts the page back. */
  signal: AbortSignal;
  /** How fast the show runs: 1 is normal. Read every frame, so it can change part-way. */
  speed: () => number;
  onStatus: (status: RebuildStatus) => void;
}

/** The parts of the page that are rebuilt. */
const ROOTS = "body > header, body > main, body > footer, body > button:not(.assistant-launcher)";
/** A placed layer keeps its box on screen this long, fading. */
const LINGER_MS = 600;
/** A cursor sets off for its next piece of work this long before it starts. */
const LEAD_MS = 460;
/** Canvas pixels per CSS pixel are capped: past 2 the extra sharpness is not seen and the drawing slows. */
const MAX_PIXEL_RATIO = 2;
/**
 * The longest step of time taken in one frame, so a stalled tab does not skip half the show. Generous enough
 * that a slow phone drawing ten frames a second still runs the show at its proper pace.
 */
const MAX_FRAME_MS = 100;
/** Rows of the page this tall are worked left to right before the next row down. */
const ROW_PX = 56;
const STATUS_EVERY_MS = 70;
/** How often the page is looked over for layers that have come into view and need a cursor. */
const LOOK_EVERY_MS = 140;
/** Under this line (the foot of the header) a layer is out of sight. */
const HEADER_PX = 70;
/** How quickly the page picks up speed, and how much more quickly it slows: it never lurches, and never overruns work. */
const SPEED_UP = 1.6;
const SLOW_DOWN = 5;
/** A layer that keeps its place on the screen as the page moves (the header, a pinned section) by less than this is not being carried off. */
const STILL_PX = 0.5;

/** A layer being built: what it is and how many lines it runs to. Where it is, is measured afresh each frame. */
interface Work {
  layer: Layer;
  lines: number;
}

type Mode = { kind: "intro"; start: number } | { kind: "build" } | { kind: "outro"; start: number; from: number; to: number };

class Stopped extends Error {}

const boxOf = (element: Element): Box => {
  const rect = element.getBoundingClientRect();
  return { x: rect.left, y: rect.top, w: rect.width, h: rect.height };
};

const isOnScreen = (box: Box): boolean =>
  box.w >= 2 && box.h >= 2 && box.y + box.h > 4 && box.y < window.innerHeight - 4 && box.x + box.w > 0 && box.x < window.innerWidth;

function setScroll(top: number): void {
  const lenis = getLenis();
  if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
  else window.scrollTo(0, top);
}

const lowestScroll = (): number => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

/** Where a cursor holds itself while working on a layer: dragging the box's corner, at the caret, or over the picture. */
function workPoint({ layer, lines }: Work, box: Box, t: number): Point {
  const progress = layerProgress(layer.kind, t);
  if (progress.box < 1 || layer.kind === "frame" || layer.kind === "control") {
    return { x: box.x + box.w * progress.box, y: box.y + box.h * progress.box };
  }
  if (layer.kind === "media") return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  const { caret } = typedShape(progress.fill, lines, layer.chars, box);
  return { x: box.x + caret.x, y: box.y + caret.y };
}

/** The show itself. Resolves when it is over, however it ended; the page is back as it was by then. */
export async function runRebuild({ canvas, signal, speed, onStatus }: RebuildOptions): Promise<RebuildSummary> {
  const context = canvas.getContext("2d");
  const layers = collectLayers(Array.from(document.querySelectorAll(ROOTS)));
  if (!context || layers.length === 0 || signal.aborted) return { layers: 0, agents: AGENT_COUNT, seconds: 0, wasCompleted: false };

  const palette = readPalette();
  const startedAt = performance.now();
  const scrollBefore = window.scrollY;
  /** The page the show began on. If the visitor goes back or forward part-way, its scroll position means nothing on the new one. */
  const pageBefore = window.location.pathname;
  const isSamePage = (): boolean => window.location.pathname === pageBefore;
  /** What has been done to each layer so far: the clip it wears while arriving, or "placed". */
  const stage = new Map<Layer, string>();
  /** The layers that have been given to a cursor. */
  const taken = new Set<Layer>();
  const waiters = new Set<{ at: number; resolve: () => void; reject: (reason: Error) => void }>();
  let clock = 0;
  let lastFrame = startedAt;
  let lastStatus = 0;
  let lastLook = -LOOK_EVERY_MS;
  let frameRequest = 0;
  let mode: Mode = { kind: "intro", start: 0 };
  let size = { width: window.innerWidth, height: window.innerHeight };
  let homes = restingPlaces(AGENT_COUNT, size.width, size.height);
  let agents: Agent[] = gatherAgents(AGENT_COUNT, { x: size.width / 2, y: size.height / 2 }, palette.agents.length);
  /** The work under way and still to start, and who is free when. */
  let tasks: Scheduled<Work>[] = [];
  let roster: Roster = emptyRoster(AGENT_COUNT);
  /** Where the page is, and how fast it is moving down, in pixels and pixels a second. */
  let scrollTop = 0;
  /** Where the browser last put the page, which is what the layers moved by. */
  let lastApplied = 0;
  let scrollSpeed = 0;
  /** Where each layer under way was on the screen last frame: how a layer that does not move with the page is told apart. */
  let seenAt = new Map<Layer, number>();
  /** Settles the promise the show waits on while it builds. */
  let buildDone: (() => void) | null = null;
  let isRestored = false;
  let wasCompleted = false;
  /** Set when a frame could not be drawn: the show ends there and the page is put back. */
  let failure: Error | null = null;

  const fitCanvas = (): void => {
    const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
    size = { width: window.innerWidth, height: window.innerHeight };
    homes = restingPlaces(AGENT_COUNT, size.width, size.height);
    canvas.width = Math.round(size.width * ratio);
    canvas.height = Math.round(size.height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  };

  const placedCount = (): number => Array.from(stage.values()).filter((value) => value === "placed").length;

  const report = (phase: RebuildStatus["phase"], isForced = false): void => {
    if (!isForced && clock - lastStatus < STATUS_EVERY_MS) return;
    lastStatus = clock;
    onStatus({ phase, placed: phase === "done" ? layers.length : placedCount(), total: layers.length, agents: AGENT_COUNT });
  };

  const place = (layer: Layer): void => {
    if (stage.get(layer) === "placed") return;
    showLayer(layer, null);
    stage.set(layer, "placed");
  };

  /** Shows a layer cut to `clip` while it arrives; the style is only written when the shape changes. */
  const reveal = (layer: Layer, clip: string): void => {
    if (stage.get(layer) === clip || stage.get(layer) === "placed") return;
    showLayer(layer, clip);
    stage.set(layer, clip);
  };

  const restore = (): void => {
    if (isRestored) return;
    isRestored = true;
    window.cancelAnimationFrame(frameRequest);
    window.removeEventListener("resize", fitCanvas);
    layers.forEach(restoreLayer);
    // Stopped part-way: straight back to where the visitor was, in the same breath as the page returning.
    if (!wasCompleted && isSamePage()) setScroll(scrollBefore);
    context.clearRect(0, 0, size.width, size.height);
    waiters.forEach((waiter) => waiter.reject(new Stopped()));
    waiters.clear();
  };

  /** Resolves once the show's own clock (which runs faster at higher speeds) has reached `at`. */
  const until = (at: number): Promise<void> =>
    new Promise((resolve, reject) => {
      if (failure) reject(failure);
      else if (signal.aborted) reject(new Stopped());
      else waiters.add({ at, resolve, reject });
    });

  /** One layer this frame, given where it is now: moves it on, and returns how to draw it (or null when there is nothing to draw). */
  const advance = (task: Scheduled<Work>, box: Box): Visual | null => {
    const { layer, lines } = task.item;
    const t = (clock - task.start) / (task.end - task.start);
    if (t < 0) return null;
    if (t >= 1) {
      place(layer);
      const alpha = 1 - (clock - task.end) / LINGER_MS;
      return alpha > 0 ? { kind: layer.kind, box, drawn: 1, alpha, placeholder: 0, label: "", caret: null } : null;
    }
    const progress = layerProgress(layer.kind, t);
    const typed = layer.kind === "text" && progress.box >= 1 ? typedShape(progress.fill, lines, layer.chars, box) : null;
    if (progress.box >= 1) {
      if (typed) reveal(layer, typed.clip);
      else if (layer.kind === "media") reveal(layer, openingShape(progress.fill));
      else place(layer);
    }
    return {
      kind: layer.kind,
      box,
      drawn: progress.box,
      alpha: 1,
      placeholder: layer.kind === "media" ? 1 - progress.fill : 0,
      label: sizeLabel(box),
      caret: typed && progress.fill < 1 ? { x: box.x + typed.caret.x, y: box.y + typed.caret.y, height: typed.lineHeight * 0.9 } : null,
    };
  };

  /** Looks the page over for layers that have come into view and gives each a cursor and a time, top row first. */
  const takeOnWork = (): void => {
    const waiting = layers
      .filter((layer) => !taken.has(layer))
      .map((layer) => ({ layer, box: boxOf(layer.element) }))
      .filter(({ box }) => isOnScreen(box));
    const inRows = [...waiting].sort((a, b) => Math.floor(a.box.y / ROW_PX) - Math.floor(b.box.y / ROW_PX));
    const work = inRows.map(({ layer, box }) => ({
      item: { layer, lines: layer.kind === "text" ? countLines(layer.element, box.h) : 1 },
      duration: layerDuration(layer.kind, layer.chars, box),
    }));
    inRows.forEach(({ layer }) => taken.add(layer));
    const enlisted = enlist(roster, work, clock);
    roster = enlisted.roster;
    tasks = [...tasks, ...enlisted.tasks];
  };

  /**
   * One frame of building. In order: the page moves on; anything newly in
   * view is given out; every layer under way is measured where it now is
   * (all the measuring first, so the browser lays the page out once); then
   * each is moved on, and the pace for the next frame is set from what is
   * still to do.
   */
  const build = (seconds: number): { targets: Point[]; visuals: Visual[] } => {
    const floor = lowestScroll();
    // Never backwards, even if the page grows shorter under it.
    scrollTop = Math.max(scrollTop, Math.min(floor, scrollTop + scrollSpeed * seconds));
    setScroll(scrollTop);
    // How far the page really moved: the browser may settle on whole pixels, so on a slow frame that can be nothing.
    const applied = window.scrollY;
    const moved = applied - lastApplied;
    lastApplied = applied;
    if (clock - lastLook >= LOOK_EVERY_MS) {
      lastLook = clock;
      takeOnWork();
    }

    tasks = tasks.filter((task) => clock < task.end + LINGER_MS);
    const live = tasks.map((task) => ({ task, box: boxOf(task.item.layer.element) }));
    const visuals = live.map(({ task, box }) => advance(task, box)).filter((visual): visual is Visual => visual !== null);

    // A layer that kept its place while the page moved is not being carried off: it does not hold the page back.
    const pending: Pending[] = live
      .filter(({ task }) => clock < task.end)
      .filter(({ task, box }) => {
        const was = seenAt.get(task.item.layer);
        return was === undefined || moved < STILL_PX || Math.abs(box.y - was) > STILL_PX;
      })
      .map(({ task, box }) => ({ y: box.y, h: box.h, endsIn: (task.end - clock) / 1000 }));
    seenAt = new Map(live.map(({ task, box }) => [task.item.layer, box.y]));
    const wanted = scrollPace(pending, HEADER_PX);
    scrollSpeed += (wanted - scrollSpeed) * (1 - Math.exp(-(wanted > scrollSpeed ? SPEED_UP : SLOW_DOWN) * seconds));

    const drift = homes.map((home, index) => driftTarget(home, clock / 1000, index));
    const targets = drift.map((idle, index) => {
      const own = live.find(({ task }) => task.agent === index && clock < task.end && clock >= task.start - LEAD_MS);
      return own ? workPoint(own.task.item, own.box, Math.max(0, (clock - own.task.start) / (own.task.end - own.task.start))) : idle;
    });

    // Done when the page is at its foot and every cursor has finished. Whatever never came into view is put back with the rest.
    if (scrollTop >= floor - 0.5 && tasks.every((task) => clock >= task.end) && clock - lastLook < LOOK_EVERY_MS) {
      buildDone?.();
      buildDone = null;
    }
    return { targets, visuals };
  };

  /** Where each cursor is heading this frame, and what is drawn besides the cursors. */
  const direct = (seconds: number): { targets: Point[]; scene: Omit<Scene, "agents" | "width" | "height"> } => {
    const centre = { x: size.width / 2, y: size.height / 2 };
    const time = clock / 1000;
    if (mode.kind === "intro") {
      const t = (clock - mode.start) / INTRO_MS;
      const radius = 120 - 60 * clamp(t / 0.62, 0, 1);
      return {
        targets: t < 0.62 ? homes.map((_, index) => ringTarget(centre, time, index, AGENT_COUNT, radius)) : homes.map((home, index) => driftTarget(home, time, index)),
        scene: { visuals: [], mark: { size: 44, alpha: clamp(t / 0.12, 0, 1) * clamp((0.74 - t) / 0.12, 0, 1), seconds: time }, alpha: 1 },
      };
    }
    if (mode.kind === "build") {
      const { targets, visuals } = build(seconds);
      return { targets, scene: { visuals, mark: null, alpha: 1 } };
    }
    const t = (clock - mode.start) / OUTRO_MS;
    setScroll(mode.from + (mode.to - mode.from) * easeInOut(t / 0.7));
    // The team gathers where the assistant lives, in the bottom corner, and goes back in.
    const corner = { x: size.width - 72, y: size.height - 44 };
    const radius = 70 * (1 - clamp(t / 0.8, 0, 1));
    return {
      targets: homes.map((_, index) => ringTarget(corner, time, index, AGENT_COUNT, radius)),
      scene: { visuals: [], mark: null, alpha: clamp((1 - t) / 0.25, 0, 1) },
    };
  };

  const draw = (time: number): void => {
    const elapsed = Math.min(MAX_FRAME_MS, time - lastFrame) * Math.max(0.1, speed());
    lastFrame = time;
    clock += elapsed;
    const { targets, scene } = direct(elapsed / 1000);
    agents = agents.map((agent, index) => stepAgent(agent, targets[index], elapsed / 1000));
    paintScene(context, { ...scene, agents, width: size.width, height: size.height }, palette);
    if (mode.kind === "build") report("building");
    waiters.forEach((waiter) => {
      if (waiter.at > clock) return;
      waiters.delete(waiter);
      waiter.resolve();
    });
  };

  const frame = (time: number): void => {
    try {
      draw(time);
      frameRequest = window.requestAnimationFrame(frame);
    } catch (error: unknown) {
      // A frame that cannot be drawn must not leave the page hidden behind a frozen show: everything waiting
      // is told, which ends the show and puts the page back.
      failure = error instanceof Error ? error : new Error("The show could not be drawn.");
      waiters.forEach((waiter) => waiter.reject(failure ?? new Stopped()));
      waiters.clear();
      buildDone?.();
    }
  };

  /** Resolves when the whole page has been built. If the show is stopped or fails meanwhile, the wait ends with it. */
  const built = (): Promise<void> =>
    Promise.race([
      new Promise<void>((resolve) => {
        buildDone = resolve;
      }),
      // Never settles on its own: it is only here so that stopping the show ends the wait.
      until(Number.POSITIVE_INFINITY),
    ]);

  signal.addEventListener("abort", restore, { once: true });
  window.addEventListener("resize", fitCanvas);

  try {
    // The page is cleared before it jumps to the top, so the jump is never seen.
    layers.forEach(hideLayer);
    setScroll(0);
    fitCanvas();
    report("scanning", true);
    frameRequest = window.requestAnimationFrame(frame);
    await until(INTRO_MS);

    mode = { kind: "build" };
    await built();
    if (failure) throw failure;
    layers.forEach(place);

    report("done", true);
    mode = { kind: "outro", start: clock, from: window.scrollY, to: isSamePage() ? scrollBefore : window.scrollY };
    await until(clock + OUTRO_MS);
    wasCompleted = true;
  } catch (error: unknown) {
    if (!(error instanceof Stopped)) throw error;
  } finally {
    signal.removeEventListener("abort", restore);
    restore();
  }

  return { layers: layers.length, agents: AGENT_COUNT, seconds: (performance.now() - startedAt) / 1000, wasCompleted };
}
