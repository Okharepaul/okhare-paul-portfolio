/**
 * Runs the show. The page is cleared, a team of cursors gathers round the
 * assistant's mark and scatters, and then, a screen at a time from the top of
 * the page to the bottom, they put every layer back: a box dragged out, then
 * the words typed or the picture opened. At the end the page scrolls back to
 * where the visitor was and is exactly as it was.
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
  SCROLL_MS,
  clamp,
  easeInOut,
  layerDuration,
  layerProgress,
  openingShape,
  schedule,
  scrollStops,
  sizeLabel,
  typedShape,
  type Box,
  type Point,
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

/** A layer with where it is and what it holds, measured when its screen comes up. */
interface Work {
  layer: Layer;
  box: Box;
  lines: number;
}

type Mode =
  | { kind: "intro"; start: number }
  | { kind: "screen"; start: number; tasks: readonly Scheduled<Work>[] }
  | { kind: "scroll"; start: number; from: number; to: number; duration: number }
  | { kind: "outro"; start: number; from: number; to: number };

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

/** Where a cursor holds itself while working on a layer: dragging the box's corner, at the caret, or over the picture. */
function workPoint({ item: { layer, box, lines } }: Scheduled<Work>, t: number): Point {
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
  const waiters = new Set<{ at: number; resolve: () => void; reject: (reason: Error) => void }>();
  let clock = 0;
  let lastFrame = startedAt;
  let lastStatus = 0;
  let frameRequest = 0;
  let mode: Mode = { kind: "intro", start: 0 };
  let size = { width: window.innerWidth, height: window.innerHeight };
  let homes = restingPlaces(AGENT_COUNT, size.width, size.height);
  let agents: Agent[] = gatherAgents(AGENT_COUNT, { x: size.width / 2, y: size.height / 2 }, palette.agents.length);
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

  /**
   * One layer this frame: moves it on, and returns how to draw it (or null when there is nothing to draw).
   * It works from where the layer was measured when its screen came up and never measures again: asking the
   * browser where something is, between changes to the page, makes it lay the whole page out afresh each time.
   */
  const advance = (task: Scheduled<Work>, now: number): Visual | null => {
    const { layer, lines, box } = task.item;
    const t = (now - task.start) / (task.end - task.start);
    if (t < 0) return null;
    if (t >= 1) {
      place(layer);
      const alpha = 1 - (now - task.end) / LINGER_MS;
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

  /** Where each cursor is heading this frame, and what is drawn besides the cursors. */
  const direct = (seconds: number): { targets: Point[]; scene: Omit<Scene, "agents" | "width" | "height"> } => {
    const centre = { x: size.width / 2, y: size.height / 2 };
    const drift = homes.map((home, index) => driftTarget(home, seconds, index));

    if (mode.kind === "intro") {
      const t = (clock - mode.start) / INTRO_MS;
      const isGathered = t < 0.62;
      const radius = 120 - 60 * clamp(t / 0.62, 0, 1);
      return {
        targets: isGathered ? homes.map((_, index) => ringTarget(centre, seconds, index, AGENT_COUNT, radius)) : drift,
        scene: { visuals: [], mark: { size: 44, alpha: clamp(t / 0.12, 0, 1) * clamp((0.74 - t) / 0.12, 0, 1), seconds }, alpha: 1 },
      };
    }
    if (mode.kind === "screen") {
      const now = clock - mode.start;
      const { tasks } = mode;
      const visuals = tasks.map((task) => advance(task, now)).filter((visual): visual is Visual => visual !== null);
      const targets = drift.map((idle, index) => {
        const own = tasks.find((task) => task.agent === index && now < task.end && now >= task.start - LEAD_MS);
        return own ? workPoint(own, Math.max(0, (now - own.start) / (own.end - own.start))) : idle;
      });
      return { targets, scene: { visuals, mark: null, alpha: 1 } };
    }
    if (mode.kind === "scroll") {
      const t = (clock - mode.start) / mode.duration;
      setScroll(mode.from + (mode.to - mode.from) * easeInOut(t));
      // The team leans into the move: down the screen as the page goes down, then back.
      const lean = Math.sin(Math.PI * clamp(t, 0, 1)) * Math.sign(mode.to - mode.from) * size.height * 0.16;
      return { targets: drift.map((point) => ({ x: point.x, y: point.y + lean })), scene: { visuals: [], mark: null, alpha: 1 } };
    }
    const t = (clock - mode.start) / OUTRO_MS;
    setScroll(mode.from + (mode.to - mode.from) * easeInOut(t / 0.7));
    // The team gathers where the assistant lives, in the bottom corner, and goes back in.
    const corner = { x: size.width - 72, y: size.height - 44 };
    const radius = 70 * (1 - clamp(t / 0.8, 0, 1));
    return {
      targets: homes.map((_, index) => ringTarget(corner, seconds, index, AGENT_COUNT, radius)),
      scene: { visuals: [], mark: null, alpha: clamp((1 - t) / 0.25, 0, 1) },
    };
  };

  const draw = (time: number): void => {
    const elapsed = Math.min(MAX_FRAME_MS, time - lastFrame) * Math.max(0.1, speed());
    lastFrame = time;
    clock += elapsed;
    const { targets, scene } = direct(clock / 1000);
    agents = agents.map((agent, index) => stepAgent(agent, targets[index], elapsed / 1000));
    paintScene(context, { ...scene, agents, width: size.width, height: size.height }, palette);
    if (mode.kind === "screen") report("building");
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
    }
  };

  /** The layers now on screen and not yet placed, top row first, each with a cursor and a time. */
  const planScreen = (): Scheduled<Work>[] => {
    const waiting = layers
      .filter((layer) => stage.get(layer) !== "placed")
      .map((layer) => ({ layer, box: boxOf(layer.element) }))
      .filter(({ box }) => isOnScreen(box))
      .map(({ layer, box }) => ({ layer, box, lines: layer.kind === "text" ? countLines(layer.element, box.h) : 1 }));
    const inRows = [...waiting].sort((a, b) => Math.floor(a.box.y / ROW_PX) - Math.floor(b.box.y / ROW_PX));
    return schedule(
      inRows.map((work) => ({ item: work, duration: layerDuration(work.layer.kind, work.layer.chars, work.box) })),
      AGENT_COUNT,
    );
  };

  const move = async (from: number, to: number): Promise<void> => {
    // A long way (the first jump is never one, but a resize can make one) takes a little longer, never forever.
    const duration = SCROLL_MS * clamp(Math.abs(to - from) / window.innerHeight, 0.6, 1.4);
    mode = { kind: "scroll", start: clock, from, to, duration };
    await until(clock + duration);
    setScroll(to);
  };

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

    const stops = scrollStops(document.documentElement.scrollHeight, window.innerHeight);
    for (const [index, stop] of stops.entries()) {
      if (index > 0) await move(stops[index - 1], stop);
      const tasks = planScreen();
      mode = { kind: "screen", start: clock, tasks };
      await until(clock + Math.max(0, ...tasks.map((task) => task.end)) + LINGER_MS * 0.6);
      tasks.forEach((task) => place(task.item.layer));
    }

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
