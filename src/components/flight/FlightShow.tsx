"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AssistantMark } from "@/components/assistant/AssistantMark";
import { readPalette, type Palette } from "@/components/rebuild/paint";
import { ASSISTANT_NAME } from "@/lib/assistant/protocol";
import {
  ARRIVED,
  ARRIVE_SECONDS,
  LEAVE_SECONDS,
  TRAIL_SECONDS,
  arrivalPose,
  bodyFrame,
  departurePose,
  heldPose,
  nudgeHold,
  reshapeHold,
  restingPlace,
  stepHold,
  zoomHold,
  type FlightFrame,
  type Hold,
  type Point,
  type Pose,
  type Stage,
} from "@/lib/flight/flight";

/** "arriving": on its way to the middle. "held": there, and the visitor's to play with. "leaving": sent home. */
type Phase = "arriving" | "held" | "leaving";

/** What the assistant is doing: the body turns faster and its heart beats harder the busier it is. */
export type Mood = "idle" | "writing" | "thinking";
const ENERGY: Record<Mood, number> = { idle: 0, writing: 0.45, thinking: 1 };

/** The assistant's mark in the panel's header: where the flight starts and ends. */
const HOME_MARK = "#assistant-panel header .assistant-mark";
/** The dots of that mark sit this far apart (three pixels of dot, two of gap). */
const MARK_PITCH_PX = 5;
/** The panel is brought back this long before the landing, so its header is there to land on. */
const RETURN_LEAD_SECONDS = 1.5;
/** After landing, the picture fades over this long. */
const FADE_SECONDS = 0.25;
/** Canvas pixels per CSS pixel are capped: past 2 the extra sharpness is not seen. */
const MAX_PIXEL_RATIO = 2;
/** The area that takes hold of the body, as a multiple of its resting size, and its limits in pixels. */
const GRAB_REACH = 7.5;
const GRAB_MIN_PX = 200;
/** A press that moves less than this, and is over this quickly, is a click: it changes the shape. */
const CLICK_MOVE_PX = 6;
const CLICK_MS = 350;
/** How far one notch of the wheel brings it closer, and what a key press does. */
const WHEEL_ZOOM = 0.0014;
const KEY_ZOOM = 1.15;
const KEY_PUSH = 1.8;
/** The greeting under the body: when it comes in after arriving, how long it stays, how long it takes to go. */
const GREETING = { from: 0.2, to: 3.2, fade: 0.6 };
const GREETING_WORDS = `Hello. I'm ${ASSISTANT_NAME}.`.toUpperCase();
const GREETING_SIZE_PX = 12;
/** Dots this large or larger get an edge; the dust is too fine to need one. */
const EDGED_FROM_PX = 7;
const EDGE_PX = 1.5;
/**
 * Out of the panel the body turns to glass, as the page behind it blurs: each
 * of its squares becomes a pane you can see the ones behind through. This is
 * when that happens on the way out (seconds), and how long it takes to undo
 * on the way home, so it lands as the plain mark it left as.
 */
const GLASS_IN = { from: 0.5, to: 2.6 };
const GLASS_OUT_SECONDS = 1.3;
/** A pane of glass: how solid its fill is, its lit upper band, and the bright rim that holds its shape. */
const PANE = { fill: 0.3, sheen: 0.16, sheenShare: 0.38, rim: 0.85, glow: 0.9 };

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
/** 0 to 1 as `value` goes from `start` to `end`, eased at both ends. */
const ramp = (value: number, start: number, end: number): number => {
  const t = clamp((value - start) / (end - start), 0, 1);
  return t * t * (3 - 2 * t);
};

function stageNow(): Stage {
  const mark = document.querySelector(HOME_MARK)?.getBoundingClientRect();
  const width = window.innerWidth;
  const height = window.innerHeight;
  // Without the panel's mark to start from (it should always be there), the corner the launcher sits in will do.
  const home = mark && mark.width > 0 ? { x: mark.left + mark.width / 2, y: mark.top + mark.height / 2 } : { x: width - 72, y: height - 44 };
  return { width, height, home, markPitch: MARK_PITCH_PX };
}

interface Picture {
  frame: FlightFrame;
  /** The greeting under the body, and how solid it is. Null when it is not showing. */
  greeting: (Point & { alpha: number }) | null;
  alpha: number;
  /** 0: the plain, solid mark. 1: glass. */
  glass: number;
}

type Dot = FlightFrame["dots"][number];

/** One square of the body as a pane of glass: a thin fill, a lit band along its top, a bright rim. The heart stays solid, and glows. */
function paintPane(ctx: CanvasRenderingContext2D, dot: Dot, solid: number, glass: number, palette: Palette): void {
  const left = dot.x - dot.size / 2;
  const top = dot.y - dot.size / 2;
  if (dot.isAccent) {
    ctx.shadowColor = palette.accent;
    ctx.shadowBlur = dot.size * PANE.glow * glass;
    ctx.globalAlpha = solid;
    ctx.fillStyle = palette.accent;
    ctx.fillRect(left, top, dot.size, dot.size);
    ctx.shadowBlur = 0;
    return;
  }
  ctx.fillStyle = palette.paper;
  ctx.globalAlpha = solid * (1 + (PANE.fill - 1) * glass);
  ctx.fillRect(left, top, dot.size, dot.size);
  ctx.globalAlpha = solid * PANE.sheen * glass;
  ctx.fillRect(left, top, dot.size, dot.size * PANE.sheenShare);
  ctx.globalAlpha = solid * PANE.rim * glass;
  ctx.strokeStyle = palette.paper;
  ctx.lineWidth = 1;
  ctx.strokeRect(left + 0.5, top + 0.5, dot.size - 1, dot.size - 1);
}

function paint(ctx: CanvasRenderingContext2D, { frame, greeting, alpha, glass }: Picture, palette: Palette, { width, height }: Stage): void {
  ctx.clearRect(0, 0, width, height);
  if (alpha <= 0) return;

  ctx.strokeStyle = palette.paper;
  ctx.lineWidth = 1;
  for (const line of frame.lines) {
    if (line.alpha <= 0) continue;
    ctx.globalAlpha = line.alpha * alpha;
    ctx.beginPath();
    ctx.moveTo(line.from.x, line.from.y);
    ctx.lineTo(line.to.x, line.to.y);
    ctx.stroke();
  }

  // Farthest first, so nearer dots cover those behind them.
  for (const dot of frame.dots) {
    const isSquare = dot.size >= EDGED_FROM_PX;
    // The body's dots carry a thin edge in the page's ground colour, so they stay clear over the page. As glass,
    // over a blurred page, their rims do that instead, and the edge goes.
    if (isSquare && glass < 1) {
      ctx.globalAlpha = dot.alpha * alpha * 0.9 * (1 - glass);
      ctx.fillStyle = palette.ink;
      ctx.fillRect(dot.x - dot.size / 2 - EDGE_PX, dot.y - dot.size / 2 - EDGE_PX, dot.size + EDGE_PX * 2, dot.size + EDGE_PX * 2);
    }
    if (isSquare && glass > 0) {
      paintPane(ctx, dot, dot.alpha * alpha, glass, palette);
      continue;
    }
    ctx.globalAlpha = dot.alpha * alpha;
    ctx.fillStyle = dot.isAccent ? palette.accent : palette.paper;
    ctx.fillRect(dot.x - dot.size / 2, dot.y - dot.size / 2, dot.size, dot.size);
  }

  if (greeting && greeting.alpha > 0) {
    ctx.globalAlpha = greeting.alpha * alpha;
    ctx.font = palette.labelFont.replace(/^\d+px/, `${GREETING_SIZE_PX}px`);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const textWidth = ctx.measureText(GREETING_WORDS).width;
    // A ground behind the words, so they read over whatever part of the page is beneath.
    ctx.fillStyle = palette.ink;
    ctx.fillRect(greeting.x - textWidth / 2 - 10, greeting.y - 12, textWidth + 20, 24);
    ctx.fillStyle = palette.paper;
    ctx.fillText(GREETING_WORDS, greeting.x, greeting.y + 1);
  }
  ctx.globalAlpha = 1;
}

/** What the buttons under the conversation can ask of the flight. */
interface Controls {
  sendHome: () => void;
  reshape: () => void;
}

interface FlightShowProps {
  /** What the assistant is doing, so the body can show it. */
  mood: Mood;
  /** The conversation, shown under the body once it has arrived: this is the chat box while the assistant is in 3D. */
  children: ReactNode;
  /** Called once it has arrived and the conversation is on screen. */
  onArrived?: () => void;
  /** Called a moment before the landing: time to bring the panel back for the body to land on. */
  onReturning: () => void;
  /** Called once when it is home. */
  onDone: () => void;
}

/**
 * The assistant in three dimensions, and the chat box with it. The mark lifts
 * out of the panel and sweeps to the upper middle of the screen, and the
 * conversation settles beneath it: from then on this is where the visitor
 * talks to the assistant, for as long as they like. The body is theirs to
 * play with meanwhile: drag it and it turns, and keeps turning when let go;
 * click it and it changes shape; scroll or pinch and it comes closer; and it
 * quickens while the assistant thinks. "Back to chat box" (or Escape) sends
 * it home and brings the usual panel back. While it is out the page behind
 * is blurred and dimmed, so the assistant has the light: the blur spreads
 * from the mark as the body leaves it and drains back into it on the way
 * home. The page can still be scrolled beneath, but not clicked by mistake.
 */
export default function FlightShow({ mood, children, onArrived, onReturning, onDone }: FlightShowProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const grabRef = useRef<HTMLDivElement>(null);
  const controls = useRef<Controls | null>(null);
  const handlers = useRef({ onArrived, onReturning, onDone });
  const energy = useRef(ENERGY[mood]);
  const [phase, setPhase] = useState<Phase>("arriving");

  useEffect(() => {
    handlers.current = { onArrived, onReturning, onDone };
  }, [onArrived, onReturning, onDone]);

  // By the time this runs the conversation has been let in, so it can be given the caret.
  useEffect(() => {
    if (phase === "held") handlers.current.onArrived?.();
  }, [phase]);

  useEffect(() => {
    energy.current = ENERGY[mood];
  }, [mood]);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const grab = grabRef.current;
    const ctx = canvas?.getContext("2d");
    if (!root || !canvas || !grab || !ctx) {
      handlers.current.onDone();
      return;
    }
    const palette = readPalette();
    const startedAt = performance.now();
    let stage = stageNow();
    let now: Phase = "arriving";
    let phaseStartedAt = startedAt;
    let lastFrameAt = startedAt;
    let hold: Hold = ARRIVED;
    let pose: Pose = arrivalPose(0, stage);
    /** The pose it was in when sent home. */
    let leftFrom: Pose = pose;
    /** Where it has just been, oldest first, for the dust that trails it. */
    let history: { at: number; pose: Pose }[] = [];
    let pointer: Point | null = null;
    /** How far it has been dragged since the last frame. */
    let dragged: Point = { x: 0, y: 0 };
    const touches = new Map<number, Point>();
    let press = { at: 0, moved: 0 };
    let frameRequest = 0;
    let hasReturned = false;
    let isOver = false;

    const enter = (next: Phase, time: number): void => {
      now = next;
      phaseStartedAt = time;
      setPhase(next);
    };

    /** The blur behind it spreads out from the mark and drains back into it: this says where the mark is. */
    const pinVeil = (): void => {
      root.style.setProperty("--home-x", `${Math.round(stage.home.x)}px`);
      root.style.setProperty("--home-y", `${Math.round(stage.home.y)}px`);
    };

    const fit = (): void => {
      const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
      // The mark it flies home to moves with the window, so the way home is worked out again.
      stage = stageNow();
      pinVeil();
      canvas.width = Math.round(stage.width * ratio);
      canvas.height = Math.round(stage.height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const rest = restingPlace(stage);
      const reach = clamp(rest.scale * GRAB_REACH, GRAB_MIN_PX, Math.min(stage.width, stage.height) * 0.86);
      grab.style.width = `${Math.round(reach)}px`;
      grab.style.height = `${Math.round(reach)}px`;
      grab.style.transform = `translate(${Math.round(rest.centre.x - reach / 2)}px, ${Math.round(rest.centre.y - reach / 2)}px)`;
    };

    const finish = (): void => {
      if (isOver) return;
      isOver = true;
      window.cancelAnimationFrame(frameRequest);
      ctx.clearRect(0, 0, stage.width, stage.height);
      if (!hasReturned) handlers.current.onReturning();
      handlers.current.onDone();
    };

    /** Home it goes, from wherever it is. Asked a second time while already on its way, it is simply over. */
    const sendHome = (): void => {
      if (now === "leaving") {
        finish();
        return;
      }
      leftFrom = pose;
      stage = stageNow();
      pinVeil();
      enter("leaving", performance.now());
    };

    /** The pose it had `secondsAgo`, from what has been kept; the oldest kept if it has not been going that long. */
    const earlier = (clock: number) => (secondsAgo: number): Pose => {
      const wanted = clock - secondsAgo;
      for (let index = history.length - 1; index >= 0; index -= 1) {
        if (history[index].at <= wanted) return history[index].pose;
      }
      return history[0]?.pose ?? pose;
    };

    const leanNow = (): Point => {
      if (!pointer || touches.size > 0) return { x: 0, y: 0 };
      return {
        x: clamp((pointer.x - pose.centre.x) / (stage.width * 0.5), -1, 1),
        y: clamp((pointer.y - pose.centre.y) / (stage.height * 0.5), -1, 1),
      };
    };

    const draw = (time: number): void => {
      const seconds = (time - lastFrameAt) / 1000;
      const clock = (time - startedAt) / 1000;
      lastFrameAt = time;
      let since = (time - phaseStartedAt) / 1000;

      if (now === "arriving" && since >= ARRIVE_SECONDS) {
        hold = ARRIVED;
        enter("held", time);
        since = 0;
      }
      if (now === "arriving") pose = arrivalPose(since, stage);
      else if (now === "held") {
        hold = stepHold(hold, { seconds, drag: touches.size === 1 ? dragged : null, lean: leanNow(), energy: energy.current });
        pose = heldPose(hold, stage, since);
      } else {
        pose = departurePose(since, leftFrom, stage);
        if (!hasReturned && since >= LEAVE_SECONDS - RETURN_LEAD_SECONDS) {
          hasReturned = true;
          handlers.current.onReturning();
        }
        if (since >= LEAVE_SECONDS + FADE_SECONDS) {
          finish();
          return;
        }
      }
      dragged = { x: 0, y: 0 };
      history = [...history.filter((entry) => entry.at >= clock - TRAIL_SECONDS - 0.1), { at: clock, pose }];

      const greeting =
        now === "held"
          ? { x: pose.centre.x, y: pose.centre.y - pose.scale * 3.6, alpha: ramp(since, GREETING.from, GREETING.from + GREETING.fade) * (1 - ramp(since, GREETING.to, GREETING.to + GREETING.fade)) }
          : null;
      const alpha = now === "leaving" ? 1 - ramp(since, LEAVE_SECONDS, LEAVE_SECONDS + FADE_SECONDS) : 1;
      const glass = now === "held" ? 1 : now === "arriving" ? ramp(since, GLASS_IN.from, GLASS_IN.to) : 1 - ramp(since, 0, GLASS_OUT_SECONDS);
      paint(ctx, { frame: bodyFrame(pose, earlier(clock), clock, now === "held" ? energy.current : 0), greeting, alpha, glass }, palette, stage);
      frameRequest = window.requestAnimationFrame(draw);
    };

    /* Taking hold of it: one finger or the mouse turns it, two fingers bring it closer, a quick press changes its shape. */
    const spanOfTouches = (): number => {
      const [a, b] = Array.from(touches.values());
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    const handleDown = (event: PointerEvent): void => {
      if (now !== "held") return;
      grab.setPointerCapture(event.pointerId);
      touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
      // A second finger means a pinch: however quick, it is never taken for a tap.
      press = touches.size === 1 ? { at: event.timeStamp, moved: 0 } : { ...press, moved: Number.POSITIVE_INFINITY };
      grab.dataset.held = "";
    };
    const handleMove = (event: PointerEvent): void => {
      const before = touches.get(event.pointerId);
      if (!before || now !== "held") return;
      const spanBefore = spanOfTouches();
      const at = { x: event.clientX, y: event.clientY };
      touches.set(event.pointerId, at);
      if (touches.size === 1) {
        dragged = { x: dragged.x + at.x - before.x, y: dragged.y + at.y - before.y };
        press = { ...press, moved: press.moved + Math.hypot(at.x - before.x, at.y - before.y) };
      } else if (spanBefore > 0) {
        hold = zoomHold(hold, spanOfTouches() / spanBefore);
      }
    };
    const handleUp = (event: PointerEvent): void => {
      if (!touches.delete(event.pointerId)) return;
      if (touches.size > 0) return;
      delete grab.dataset.held;
      const wasClick = press.moved < CLICK_MOVE_PX && event.timeStamp - press.at < CLICK_MS;
      if (wasClick && event.type === "pointerup" && now === "held") hold = reshapeHold(hold);
    };
    const handleWheel = (event: WheelEvent): void => {
      if (now !== "held") return;
      // Over the body the wheel brings it closer; everywhere else it still scrolls the page.
      event.preventDefault();
      hold = zoomHold(hold, Math.exp(-event.deltaY * WHEEL_ZOOM));
    };
    const handleGrabKey = (event: KeyboardEvent): void => {
      if (now !== "held") return;
      const pushes: Record<string, Point> = {
        ArrowLeft: { x: -KEY_PUSH, y: 0 },
        ArrowRight: { x: KEY_PUSH, y: 0 },
        ArrowUp: { x: 0, y: -KEY_PUSH },
        ArrowDown: { x: 0, y: KEY_PUSH },
      };
      const push = pushes[event.key];
      if (push) hold = nudgeHold(hold, push);
      else if (event.key === "Enter" || event.key === " ") hold = reshapeHold(hold);
      else if (event.key === "+" || event.key === "=") hold = zoomHold(hold, KEY_ZOOM);
      else if (event.key === "-") hold = zoomHold(hold, 1 / KEY_ZOOM);
      else return;
      event.preventDefault();
      event.stopPropagation();
    };
    const handlePointer = (event: PointerEvent): void => {
      pointer = { x: event.clientX, y: event.clientY };
    };
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") sendHome();
    };

    controls.current = {
      sendHome,
      reshape: () => {
        if (now === "held") hold = reshapeHold(hold);
      },
    };
    fit();
    frameRequest = window.requestAnimationFrame(draw);
    grab.addEventListener("pointerdown", handleDown);
    grab.addEventListener("pointermove", handleMove);
    grab.addEventListener("pointerup", handleUp);
    grab.addEventListener("pointercancel", handleUp);
    grab.addEventListener("wheel", handleWheel, { passive: false });
    grab.addEventListener("keydown", handleGrabKey);
    window.addEventListener("resize", fit);
    window.addEventListener("pointermove", handlePointer, { passive: true });
    window.addEventListener("keydown", handleKey);
    return () => {
      isOver = true;
      controls.current = null;
      window.cancelAnimationFrame(frameRequest);
      grab.removeEventListener("pointerdown", handleDown);
      grab.removeEventListener("pointermove", handleMove);
      grab.removeEventListener("pointerup", handleUp);
      grab.removeEventListener("pointercancel", handleUp);
      grab.removeEventListener("wheel", handleWheel);
      grab.removeEventListener("keydown", handleGrabKey);
      window.removeEventListener("resize", fit);
      window.removeEventListener("pointermove", handlePointer);
      window.removeEventListener("keydown", handleKey);
    };
  }, []);

  const isHeld = phase === "held";

  return (
    <div ref={rootRef} role="region" aria-label={`${ASSISTANT_NAME} in 3D`} data-phase={phase} className="flight no-print pointer-events-none fixed inset-0 z-[80]">
      <div aria-hidden="true" className="flight-veil" />
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 size-full" />
      <div
        ref={grabRef}
        role="group"
        tabIndex={isHeld ? 0 : -1}
        aria-label="The assistant in 3D. Arrow keys turn it, Enter changes its shape, plus and minus bring it closer or send it back, Escape goes back to the chat box."
        data-active={isHeld ? "" : undefined}
        data-cursor="Drag"
        className="flight-grab"
      />
      <div data-shown={isHeld ? "" : undefined} inert={!isHeld} className="flight-dock">
        {children}
        <div className="flight-dock-foot">
          <AssistantMark state={mood === "idle" ? "idle" : mood} />
          <p className="label min-w-0 truncate max-sm:hidden">Drag · Click · Scroll</p>
          <button type="button" onClick={() => controls.current?.reshape()} className="btn-ghost ml-auto px-2.5! py-1.5! text-[11px]! max-sm:hidden">
            Reshape
          </button>
          <button type="button" onClick={() => controls.current?.sendHome()} className="btn-accent px-3! py-1.5! text-[11px]! max-sm:ml-auto">
            Back to chat box
          </button>
        </div>
      </div>
      <p role="status" className="sr-only">
        {phase === "arriving" ? "" : isHeld ? `${ASSISTANT_NAME} is here in 3D, with the conversation beneath it. It stays until you go back to the chat box.` : "Going back to the chat box."}
      </p>
    </div>
  );
}
