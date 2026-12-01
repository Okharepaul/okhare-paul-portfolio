import { describe, expect, test } from "vitest";
import {
  ARRIVED,
  ARRIVE_SECONDS,
  EDGES,
  LATTICE,
  LEAVE_SECONDS,
  arrivalPose,
  bodyFrame,
  departurePose,
  heldPose,
  nudgeHold,
  reshapeHold,
  restingPlace,
  stepHold,
  zoomHold,
  type Dot,
  type Hold,
  type Pose,
  type Stage,
} from "./flight";

const desktop: Stage = { width: 1280, height: 800, home: { x: 850, y: 120 }, markPitch: 5 };
const phone: Stage = { width: 375, height: 812, home: { x: 24, y: 22 }, markPitch: 5 };

const FRAME = 1 / 60;
const still = { drag: null, lean: { x: 0, y: 0 } };
/** The picture of a pose with no trail: the dust sits with the body. */
const picture = (pose: Pose, seconds = 0) => bodyFrame(pose, () => pose, seconds);
/** The twenty-seven dots of the body: the dust is smaller, so these are the largest on the frame. */
const bodyOf = (dots: readonly Dot[]): Dot[] => [...dots].sort((a, b) => b.size - a.size).slice(0, LATTICE.length);
const distinct = (dots: readonly Dot[]): number => new Set(dots.map((dot) => `${Math.round(dot.x)},${Math.round(dot.y)}`)).size;
/** Lets a held body run for a while, untouched. */
const run = (hold: Hold, seconds: number): Hold => Array.from({ length: Math.round(seconds / FRAME) }).reduce<Hold>((state) => stepHold(state, { seconds: FRAME, ...still }), hold);
/** How far apart two angles are, the short way round. */
const angleApart = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

describe("the body", () => {
  test("is a cube of twenty-seven places with the heart in the middle, joined by its fifty-four edges", () => {
    expect(LATTICE).toHaveLength(27);
    expect(LATTICE[13]).toEqual([0, 0, 0]);
    expect(EDGES).toHaveLength(54);
  });
});

describe("arriving", () => {
  test("starts as the flat mark, exactly where the mark sits on the page", () => {
    const { dots, lines } = picture(arrivalPose(0, desktop));
    // Nothing but the body shows, and its three layers lie on top of each other: nine dots, five pixels apart.
    expect(dots).toHaveLength(27);
    expect(distinct(dots)).toBe(9);
    expect(Math.min(...dots.map((dot) => dot.x))).toBe(845);
    expect(Math.max(...dots.map((dot) => dot.x))).toBe(855);
    expect(dots.filter((dot) => dot.isAccent)).toHaveLength(1);
    expect(lines.every((line) => line.alpha === 0)).toBe(true);
  });

  test("gains its depth as it lifts off: the hidden layers come into view and the dust appears", () => {
    const { dots, lines } = picture(arrivalPose(2.5, desktop), 2.5);
    expect(distinct(bodyOf(dots))).toBe(27);
    expect(dots.length).toBeGreaterThan(200);
    expect(lines.some((line) => line.alpha > 0.1)).toBe(true);
    for (let index = 1; index < dots.length; index += 1) expect(dots[index].depth).toBeGreaterThanOrEqual(dots[index - 1].depth);
  });

  test("ends at rest in the middle of the screen", () => {
    const pose = arrivalPose(ARRIVE_SECONDS, desktop);
    expect(pose.centre).toEqual(restingPlace(desktop).centre);
    expect(pose.scale).toBeCloseTo(restingPlace(desktop).scale, 6);
    expect(pose.depth).toBe(1);
    expect(arrivalPose(99, desktop)).toEqual(pose);
  });

  test("keeps its body on the screen all the way, on a wide screen and on a phone, and never jumps", () => {
    for (const stage of [desktop, phone]) {
      let before = arrivalPose(0, stage);
      for (let time = 0; time <= ARRIVE_SECONDS; time += FRAME) {
        const pose = arrivalPose(time, stage);
        expect(Math.hypot(pose.centre.x - before.centre.x, pose.centre.y - before.centre.y)).toBeLessThan(22);
        for (const dot of bodyOf(picture(pose, time).dots)) {
          expect(Number.isFinite(dot.x) && Number.isFinite(dot.y)).toBe(true);
          expect(dot.x).toBeGreaterThan(-20);
          expect(dot.x).toBeLessThan(stage.width + 20);
          expect(dot.y).toBeGreaterThan(-20);
          expect(dot.y).toBeLessThan(stage.height + 20);
        }
        before = pose;
      }
    }
  });
});

describe("the join between arriving and being held", () => {
  test("is seamless: the same place, size and angle", () => {
    const arrived = arrivalPose(ARRIVE_SECONDS, desktop);
    const held = heldPose(ARRIVED, desktop, 0);
    expect(held.centre.x).toBeCloseTo(arrived.centre.x, 6);
    expect(held.centre.y).toBeCloseTo(arrived.centre.y, 6);
    expect(held.scale).toBeCloseTo(arrived.scale, 6);
    held.turn.forEach((angle, axis) => expect(angle).toBeCloseTo(arrived.turn[axis], 6));
    expect(held.roundness).toBe(arrived.roundness);
    expect(held.spread).toBe(arrived.spread);
  });

  test("is the same speed too: it is already turning at its idle pace as it arrives", () => {
    const justBefore = arrivalPose(ARRIVE_SECONDS - FRAME, desktop);
    const arriving = (arrivalPose(ARRIVE_SECONDS, desktop).turn[1] - justBefore.turn[1]) / FRAME;
    const held = (stepHold(ARRIVED, { seconds: FRAME, ...still }).yaw - ARRIVED.yaw) / FRAME;
    expect(arriving).toBeCloseTo(held, 1);
    // And it has all but stopped moving across the screen: under half a pixel in its last frame, slowing to nothing.
    const lastStep = (from: number): number => {
      const a = arrivalPose(ARRIVE_SECONDS - from, desktop).centre;
      const b = arrivalPose(ARRIVE_SECONDS - from + FRAME, desktop).centre;
      return Math.hypot(b.x - a.x, b.y - a.y);
    };
    expect(lastStep(FRAME)).toBeLessThan(0.5);
    expect(lastStep(FRAME)).toBeLessThan(lastStep(FRAME * 6));
    expect(heldPose(ARRIVED, desktop, FRAME).centre.y).toBeCloseTo(heldPose(ARRIVED, desktop, 0).centre.y, 2);
  });
});

describe("held", () => {
  test("left alone, it turns slowly and steadily", () => {
    const later = run(ARRIVED, 2);
    expect(later.yaw - ARRIVED.yaw).toBeCloseTo(0.64, 1);
    expect(later.pitch).toBeCloseTo(ARRIVED.pitch, 2);
  });

  test("dragged, it turns with the hand", () => {
    const dragged = stepHold(ARRIVED, { seconds: FRAME, drag: { x: 100, y: -40 }, lean: { x: 0, y: 0 } });
    expect(dragged.yaw - ARRIVED.yaw).toBeCloseTo(0.85, 2);
    expect(dragged.pitch).toBeLessThan(ARRIVED.pitch);
    expect(dragged.untouched).toBe(0);
  });

  test("let go, it keeps turning and eases back to its idle pace, then rights itself", () => {
    const thrown = Array.from({ length: 8 }).reduce<Hold>((state) => stepHold(state, { seconds: FRAME, drag: { x: 30, y: 12 }, lean: { x: 0, y: 0 } }), ARRIVED);
    expect(thrown.yawSpeed).toBeGreaterThan(5);
    const soonAfter = run(thrown, 0.3);
    expect(soonAfter.yaw).toBeGreaterThan(thrown.yaw + 1);
    expect(soonAfter.yawSpeed).toBeLessThan(thrown.yawSpeed);
    const settled = run(thrown, 8);
    expect(settled.yawSpeed).toBeCloseTo(0.32, 1);
    expect(settled.pitchSpeed).toBeCloseTo(0, 2);
    expect(settled.pitch).toBeCloseTo(ARRIVED.pitch, 1);
  });

  test("never tips right over, however hard it is dragged", () => {
    const hauled = Array.from({ length: 200 }).reduce<Hold>((state) => stepHold(state, { seconds: FRAME, drag: { x: 0, y: 90 }, lean: { x: 0, y: 0 } }), ARRIVED);
    expect(Math.abs(hauled.pitch)).toBeLessThanOrEqual(1.35);
  });

  test("comes closer and goes back by easing, within limits", () => {
    const wanted = zoomHold(ARRIVED, 1.3);
    expect(wanted.zoom).toBe(1);
    expect(wanted.zoomTarget).toBeCloseTo(1.3, 6);
    const partWay = run(wanted, 0.1);
    expect(partWay.zoom).toBeGreaterThan(1);
    expect(partWay.zoom).toBeLessThan(1.3);
    expect(run(wanted, 2).zoom).toBeCloseTo(1.3, 3);
    expect(zoomHold(zoomHold(ARRIVED, 100), 100).zoomTarget).toBe(1.5);
    expect(zoomHold(ARRIVED, 0.001).zoomTarget).toBe(0.6);
  });

  test("changes shape by easing: cube, ball, opened cube, and round to the cube again", () => {
    const ball = reshapeHold(ARRIVED);
    expect(ball.roundness).toBe(0);
    expect(run(ball, 0.15).roundness).toBeGreaterThan(0.2);
    expect(run(ball, 0.15).roundness).toBeLessThan(0.9);
    expect(run(ball, 3).roundness).toBeCloseTo(1, 3);
    const open = run(reshapeHold(run(ball, 3)), 3);
    expect(open.roundness).toBeCloseTo(0, 3);
    expect(open.spread).toBeCloseTo(1.75, 3);
    const cube = run(reshapeHold(open), 3);
    expect(cube.spread).toBeCloseTo(1, 3);
    expect(cube.shape).toBe(0);
  });

  test("leans gently towards the pointer, and a key press gives it a push", () => {
    const leaning = run({ ...ARRIVED }, 0);
    const towards = Array.from({ length: 120 }).reduce<Hold>((state) => stepHold(state, { seconds: FRAME, drag: null, lean: { x: 1, y: 0 } }), leaning);
    expect(towards.lean.x).toBeCloseTo(1, 2);
    expect(heldPose(towards, desktop, 0).turn[1]).toBeGreaterThan(heldPose({ ...towards, lean: { x: 0, y: 0 } }, desktop, 0).turn[1]);
    expect(nudgeHold(ARRIVED, { x: 2, y: 0 }).yawSpeed).toBeCloseTo(2.32, 6);
  });

  test("turns faster while the assistant is busy, and its heart beats harder", () => {
    const busy = Array.from({ length: 240 }).reduce<Hold>((state) => stepHold(state, { seconds: FRAME, ...still, energy: 1 }), ARRIVED);
    expect(busy.yawSpeed).toBeGreaterThan(run(ARRIVED, 4).yawSpeed * 3);
    const calm = run(busy, 6);
    expect(calm.yawSpeed).toBeCloseTo(0.32, 1);
    const pose = heldPose(ARRIVED, desktop, 0);
    const heartSize = (energy: number): number => Math.max(...bodyFrame(pose, () => pose, Math.PI / 12, energy).dots.filter((dot) => dot.isAccent).map((dot) => dot.size));
    expect(heartSize(1)).toBeGreaterThan(heartSize(0));
  });

  test("gives the same motion on a slow screen as on a fast one, and survives a stalled frame", () => {
    const fast = run(reshapeHold(ARRIVED), 1);
    const slow = Array.from({ length: 30 }).reduce<Hold>((state) => stepHold(state, { seconds: 1 / 30, ...still }), reshapeHold(ARRIVED));
    expect(slow.roundness).toBeCloseTo(fast.roundness, 2);
    expect(slow.yaw).toBeCloseTo(fast.yaw, 2);
    const stalled = stepHold({ ...ARRIVED, yawSpeed: 20 }, { seconds: 5, ...still });
    expect(stalled.yaw - ARRIVED.yaw).toBeLessThan(1.1);
  });
});

describe("going home", () => {
  /** A pose it might be sent home from: spun, tipped, zoomed in and rounded. */
  const played = heldPose({ ...ARRIVED, yaw: 21.7, pitch: -0.9, zoom: 1.6, roundness: 1, spread: 1.5, lean: { x: 0.6, y: -0.4 } }, desktop, 3.3);

  test("starts exactly from where it was held", () => {
    expect(departurePose(0, played, desktop)).toEqual(played);
  });

  test("ends as the flat mark, back on the mark, facing the way it left", () => {
    const landed = departurePose(LEAVE_SECONDS, played, desktop);
    expect(landed.centre.x).toBeCloseTo(desktop.home.x, 6);
    expect(landed.centre.y).toBeCloseTo(desktop.home.y, 6);
    expect(landed.scale).toBeCloseTo(desktop.markPitch, 6);
    expect(landed.depth).toBe(0);
    expect(landed.roundness).toBeCloseTo(0, 6);
    expect(landed.spread).toBeCloseTo(1, 6);
    expect(angleApart(landed.turn[1], 0)).toBeLessThan(1e-9);
    expect(landed.turn[0]).toBeCloseTo(0, 9);
    expect(distinct(picture(landed).dots)).toBe(9);
  });

  test("is level and square before it gives up its depth, so the cube closes cleanly", () => {
    const closing = departurePose(LEAVE_SECONDS - 0.85, played, desktop);
    expect(closing.depth).toBeCloseTo(1, 6);
    expect(angleApart(closing.turn[1], 0)).toBeLessThan(1e-6);
    expect(closing.turn[0]).toBeCloseTo(0, 6);
  });

  test("never jumps on the way, from wherever it was", () => {
    for (const stage of [desktop, phone]) {
      const from = heldPose({ ...ARRIVED, yaw: 9.1, zoom: 1.5 }, stage, 1);
      let before = departurePose(0, from, stage);
      for (let time = 0; time <= LEAVE_SECONDS; time += FRAME) {
        const pose = departurePose(time, from, stage);
        expect(Math.hypot(pose.centre.x - before.centre.x, pose.centre.y - before.centre.y)).toBeLessThan(22);
        expect(Math.abs(pose.turn[1] - before.turn[1])).toBeLessThan(0.3);
        before = pose;
      }
    }
  });
});

describe("the dust", () => {
  test("trails behind when the body moves, by drawing on where it was", () => {
    const now = arrivalPose(2.4, desktop);
    const withTrail = bodyFrame(now, (ago) => arrivalPose(2.4 - ago, desktop), 2.4);
    const without = bodyFrame(now, () => now, 2.4);
    const spreadOf = (dots: readonly Dot[]): number => Math.max(...dots.map((dot) => dot.x)) - Math.min(...dots.map((dot) => dot.x));
    expect(spreadOf(withTrail.dots)).toBeGreaterThan(spreadOf(without.dots));
  });
});
