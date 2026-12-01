/**
 * Draws the show on one canvas laid over the page: the selection boxes with
 * their handles and size labels, the placeholders that stand in for pictures,
 * the guide lines, the typing caret, and the cursors with their streaks.
 * Everything is in the site's own colours, read from the page.
 */
import type { Agent } from "@/lib/rebuild/agents";
import type { Box, LayerKind, Point } from "@/lib/rebuild/plan";

export interface Palette {
  ink: string;
  paper: string;
  accent: string;
  onAccent: string;
  /** The colours the cursors wear: the accent, its warm neighbours, and the paper. */
  agents: readonly string[];
  /** The site's small-label typeface, as a canvas font. */
  labelFont: string;
}

/** One layer as it looks this frame. */
export interface Visual {
  kind: LayerKind;
  box: Box;
  /** How much of the selection box is dragged out, 0 to 1. */
  drawn: number;
  /** How solid the box is: 1 while being worked on, falling to 0 once placed. */
  alpha: number;
  /** How solid a picture's placeholder is: 1 until the picture opens, then fading. */
  placeholder: number;
  label: string;
  /** Where the typing caret stands, and how tall it is. */
  caret: (Point & { height: number }) | null;
}

export interface Scene {
  width: number;
  height: number;
  visuals: readonly Visual[];
  agents: readonly Agent[];
  /** The assistant's mark in the middle of the screen: how big and how solid. Null once the team has set off. */
  mark: { size: number; alpha: number; seconds: number } | null;
  /** Everything fades together at the very end. */
  alpha: number;
}

const HANDLE_PX = 5;
const LABEL_SIZE_PX = 10;
const FALLBACK_MONO = "ui-monospace, Consolas, monospace";

/** The site's colours as the page has them now (they differ between the light and dark themes). */
export function readPalette(): Palette {
  const style = window.getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string): string => style.getPropertyValue(name).trim() || fallback;
  const paper = read("--paper", "#dedede");
  const accent = read("--accent", "#f25623");
  return {
    ink: read("--ink", "#171717"),
    paper,
    accent,
    onAccent: read("--on-accent", "#171717"),
    agents: [accent, "#f2a023", paper, "#ff8a5c", paper],
    labelFont: `${LABEL_SIZE_PX}px ${read("--font-mono", FALLBACK_MONO)}`,
  };
}

function drawPlaceholder(ctx: CanvasRenderingContext2D, { box, placeholder, alpha }: Visual, palette: Palette): void {
  if (placeholder <= 0) return;
  ctx.globalAlpha = alpha * placeholder * 0.14;
  ctx.fillStyle = palette.paper;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  // The crossed lines a designer's empty picture box carries.
  ctx.globalAlpha = alpha * placeholder * 0.28;
  ctx.strokeStyle = palette.paper;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(box.x, box.y);
  ctx.lineTo(box.x + box.w, box.y + box.h);
  ctx.moveTo(box.x + box.w, box.y);
  ctx.lineTo(box.x, box.y + box.h);
  ctx.stroke();
}

function drawLabel(ctx: CanvasRenderingContext2D, { box, label, alpha }: Visual, palette: Palette, screenHeight: number): void {
  ctx.font = palette.labelFont;
  const width = Math.ceil(ctx.measureText(label).width) + 10;
  const x = Math.round(box.x + box.w / 2 - width / 2);
  // Under the box, or inside its bottom edge when there is no room below.
  const below = box.y + box.h + 6;
  const y = Math.round(below + 16 > screenHeight ? box.y + box.h - 20 : below);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = palette.accent;
  ctx.fillRect(x, y, width, 15);
  ctx.fillStyle = palette.onAccent;
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + 5, y + 8);
}

function drawBox(ctx: CanvasRenderingContext2D, visual: Visual, palette: Palette, screenHeight: number): void {
  const { box, drawn, alpha, kind } = visual;
  if (alpha <= 0 || drawn <= 0) return;
  const w = box.w * drawn;
  const h = box.h * drawn;
  if (kind === "media") drawPlaceholder(ctx, { ...visual, box: { ...box, w, h } }, palette);

  ctx.globalAlpha = alpha;
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 1;
  ctx.strokeRect(Math.round(box.x) + 0.5, Math.round(box.y) + 0.5, Math.round(w), Math.round(h));

  // A frame is only outlined. Everything else gets the four handles of a selected object.
  if (kind !== "frame") {
    ctx.fillStyle = palette.ink;
    for (const [hx, hy] of [[box.x, box.y], [box.x + w, box.y], [box.x, box.y + h], [box.x + w, box.y + h]] as const) {
      const left = Math.round(hx - HANDLE_PX / 2) + 0.5;
      const top = Math.round(hy - HANDLE_PX / 2) + 0.5;
      ctx.fillRect(left, top, HANDLE_PX, HANDLE_PX);
      ctx.strokeRect(left, top, HANDLE_PX, HANDLE_PX);
    }
    if (drawn >= 1 && box.w > 56 && visual.label.length > 0) drawLabel(ctx, visual, palette, screenHeight);
  }
}

/** The guide a designer's tool shows while something is being placed: a hairline across the screen at its top edge. */
function drawGuide(ctx: CanvasRenderingContext2D, { box, alpha, drawn, kind }: Visual, palette: Palette, width: number): void {
  if (kind === "frame" || kind === "control" || alpha <= 0 || box.w < 160) return;
  ctx.globalAlpha = alpha * 0.32 * (1 - Math.abs(drawn * 2 - 1) * 0.4);
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const y = Math.round(box.y) + 0.5;
  ctx.moveTo(0, y);
  ctx.lineTo(width, y);
  const x = Math.round(box.x) + 0.5;
  ctx.moveTo(x, Math.max(0, box.y - 60));
  ctx.lineTo(x, box.y + box.h + 60);
  ctx.stroke();
}

function drawCaret(ctx: CanvasRenderingContext2D, { caret, alpha }: Visual, palette: Palette): void {
  if (!caret) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = palette.accent;
  ctx.fillRect(Math.round(caret.x), Math.round(caret.y - caret.height / 2), 2, Math.round(caret.height));
}

/** A cursor: the arrow every pointer is, turned the way it is flying, with a fading streak behind it. */
function drawAgent(ctx: CanvasRenderingContext2D, agent: Agent, palette: Palette, alpha: number): void {
  const colour = palette.agents[agent.colour % palette.agents.length];
  ctx.strokeStyle = colour;
  ctx.lineCap = "round";
  agent.trail.forEach((point, index) => {
    const previous = index === 0 ? agent : agent.trail[index - 1];
    ctx.globalAlpha = alpha * 0.5 * (1 - index / agent.trail.length);
    ctx.lineWidth = 3 * (1 - index / agent.trail.length) + 0.5;
    ctx.beginPath();
    ctx.moveTo(previous.x, previous.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
  });

  ctx.save();
  ctx.translate(agent.x, agent.y);
  ctx.rotate(agent.heading);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour;
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 1;
  ctx.lineJoin = "round";
  // The tip is at the cursor's own position; the notch at the back makes it read as an arrow.
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-13, -5.5);
  ctx.lineTo(-9.5, 0);
  ctx.lineTo(-13, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** The assistant's nine dots, large, in the middle of the cleared page: the team gathers round it before setting off. */
function drawMark(ctx: CanvasRenderingContext2D, { width, height, mark }: Scene, palette: Palette): void {
  if (!mark || mark.alpha <= 0) return;
  const dot = mark.size / 5;
  const left = width / 2 - mark.size / 2;
  const top = height / 2 - mark.size / 2;
  for (let index = 0; index < 9; index += 1) {
    const isCentre = index === 4;
    const pulse = 0.45 + 0.4 * Math.sin(mark.seconds * 7 - index * 0.7);
    ctx.globalAlpha = mark.alpha * (isCentre ? 1 : pulse);
    ctx.fillStyle = isCentre ? palette.accent : palette.paper;
    ctx.fillRect(Math.round(left + (index % 3) * dot * 2), Math.round(top + Math.floor(index / 3) * dot * 2), Math.round(dot), Math.round(dot));
  }
}

/** One frame of the show. The canvas is expected to be scaled so one unit is one CSS pixel. */
export function paintScene(ctx: CanvasRenderingContext2D, scene: Scene, palette: Palette): void {
  ctx.clearRect(0, 0, scene.width, scene.height);
  if (scene.alpha <= 0) return;
  const fade = <T extends Visual>(visual: T): T => ({ ...visual, alpha: visual.alpha * scene.alpha });

  scene.visuals.forEach((visual) => drawGuide(ctx, fade(visual), palette, scene.width));
  scene.visuals.forEach((visual) => drawBox(ctx, fade(visual), palette, scene.height));
  scene.visuals.forEach((visual) => drawCaret(ctx, fade(visual), palette));
  drawMark(ctx, { ...scene, mark: scene.mark ? { ...scene.mark, alpha: scene.mark.alpha * scene.alpha } : null }, palette);
  scene.agents.forEach((agent) => drawAgent(ctx, agent, palette, scene.alpha));
  ctx.globalAlpha = 1;
}
