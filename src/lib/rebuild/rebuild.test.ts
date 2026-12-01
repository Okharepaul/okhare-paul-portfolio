import { describe, expect, test } from "vitest";
import { driftTarget, gatherAgents, restingPlaces, ringTarget, stepAgent } from "./agents";
import {
  AGENT_COUNT,
  layerDuration,
  layerProgress,
  openingShape,
  SCROLL_MAX,
  SCROLL_MIN,
  emptyRoster,
  enlist,
  schedule,
  scrollPace,
  sizeLabel,
  typedShape,
} from "./plan";

describe("the way down the page", () => {
  const exitY = 70;

  test("glides at its full pace where nothing is waiting to be built", () => {
    expect(scrollPace([], exitY)).toBe(SCROLL_MAX);
  });

  test("slows so that every piece is finished before it slips under the header", () => {
    // A piece 400px below the header, done in two seconds: the page may cover that distance in that time.
    const pace = scrollPace([{ y: 400, h: 40, endsIn: 2 }], exitY);
    expect(pace).toBeCloseTo((400 + 40 - exitY) / 2, 6);
    // The most pressing piece decides.
    expect(scrollPace([{ y: 700, h: 40, endsIn: 1 }, { y: 200, h: 40, endsIn: 3 }], exitY)).toBeCloseTo((200 + 40 - exitY) / 3, 6);
  });

  test("never stops, however much there is to build, and never exceeds its full pace", () => {
    expect(scrollPace([{ y: 80, h: 20, endsIn: 9 }], exitY)).toBe(SCROLL_MIN);
    expect(scrollPace([{ y: 700, h: 30, endsIn: 0.01 }], exitY)).toBe(SCROLL_MAX);
  });

  test("is not held up by a piece that has already gone under the header", () => {
    expect(scrollPace([{ y: -300, h: 60, endsIn: 4 }], exitY)).toBe(SCROLL_MAX);
  });

  test("gives a tall piece only its head to keep in view, not its whole height", () => {
    const tall = scrollPace([{ y: 100, h: 3000, endsIn: 1 }], exitY);
    expect(tall).toBeCloseTo(100 + 110 - exitY, 6);
  });
});

describe("sharing the work out", () => {
  const box = { x: 0, y: 0, w: 400, h: 60 };

  test("a frame is quick, a picture slower, and text takes longer the more of it there is", () => {
    expect(layerDuration("frame", 0, box)).toBeLessThan(layerDuration("control", 0, box));
    expect(layerDuration("control", 0, box)).toBeLessThan(layerDuration("media", 0, box));
    expect(layerDuration("text", 20, box)).toBeLessThan(layerDuration("text", 80, box));
    expect(layerDuration("text", 5000, box)).toBe(1600);
  });

  test("gives each piece to a free cursor, in order, with none doing two things at once", () => {
    const work = Array.from({ length: 9 }, (_, index) => ({ item: index, duration: 300 }));
    const tasks = schedule(work, 3);
    expect(tasks.map((task) => task.item)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(new Set(tasks.slice(0, 3).map((task) => task.agent)).size).toBe(3);
    for (const agent of [0, 1, 2]) {
      const own = tasks.filter((task) => task.agent === agent);
      for (let index = 1; index < own.length; index += 1) expect(own[index].start).toBeGreaterThanOrEqual(own[index - 1].end);
    }
  });

  test("keeps one pace however much is on the screen: a busy screen takes longer, and nothing is hurried", () => {
    const piece = (index: number): { item: number; duration: number } => ({ item: index, duration: 400 });
    const quiet = schedule(Array.from({ length: 5 }, (_, index) => piece(index)), AGENT_COUNT);
    const busy = schedule(Array.from({ length: 60 }, (_, index) => piece(index)), AGENT_COUNT);
    // Every piece keeps its full time, on either screen.
    expect(quiet.every((task) => task.end - task.start === 400)).toBe(true);
    expect(busy.every((task) => task.end - task.start === 400)).toBe(true);
    // The first five pieces start at the same moments whether five or sixty follow.
    expect(busy.slice(0, 5).map((task) => task.start)).toEqual(quiet.map((task) => task.start));
    expect(Math.max(...busy.map((task) => task.end))).toBeGreaterThan(Math.max(...quiet.map((task) => task.end)) * 5);
    expect(schedule([], AGENT_COUNT)).toEqual([]);
  });

  test("starts the pieces a beat apart, so the page goes up a few boxes at a time", () => {
    const tasks = schedule(Array.from({ length: 30 }, (_, index) => ({ item: index, duration: 100 })), AGENT_COUNT);
    for (let index = 1; index < tasks.length; index += 1) expect(tasks[index].start - tasks[index - 1].start).toBeGreaterThanOrEqual(105);
    expect(tasks[29].start).toBeGreaterThan(3000);
  });

  test("takes on more work while some is under way: nobody is given two things at once, and nothing starts in the past", () => {
    const piece = (index: number): { item: number; duration: number } => ({ item: index, duration: 500 });
    const first = enlist(emptyRoster(2), [piece(0), piece(1), piece(2)], 0);
    const second = enlist(first.roster, [piece(3), piece(4)], 400);
    const all = [...first.tasks, ...second.tasks];
    for (const agent of [0, 1]) {
      const own = all.filter((task) => task.agent === agent).sort((a, b) => a.start - b.start);
      for (let index = 1; index < own.length; index += 1) expect(own[index].start).toBeGreaterThanOrEqual(own[index - 1].end);
    }
    expect(second.tasks.every((task) => task.start >= 400)).toBe(true);
    // Work that arrives after a lull starts from now, not from when the last piece ended.
    const later = enlist(first.roster, [piece(9)], 60_000);
    expect(later.tasks[0].start).toBeGreaterThanOrEqual(60_000);
    expect(later.tasks[0].start).toBeLessThan(60_400);
  });

  test("draws the box first, then brings in what is inside", () => {
    expect(layerProgress("text", 0)).toEqual({ box: 0, fill: 0 });
    expect(layerProgress("text", 0.2).box).toBe(1);
    expect(layerProgress("text", 0.2).fill).toBe(0);
    expect(layerProgress("text", 0.92).fill).toBeCloseTo(1, 5);
    expect(layerProgress("media", 1)).toEqual({ box: 1, fill: 1 });
    expect(layerProgress("frame", 0.4).fill).toBe(0);
  });
});

describe("shapes", () => {
  const block = { w: 300, h: 90 };

  test("text is typed a line at a time, earlier lines staying whole", () => {
    const start = typedShape(0, 3, 90, block);
    expect(start.caret).toEqual({ x: 0, y: 15 });
    expect(start.lineHeight).toBe(30);
    const middle = typedShape(0.5, 3, 90, block);
    // Half-way through three lines: the first is done, the caret is half-way along the second.
    expect(middle.caret.y).toBe(45);
    expect(middle.caret.x).toBeGreaterThan(120);
    expect(middle.caret.x).toBeLessThan(190);
    expect(middle.clip.startsWith("polygon(")).toBe(true);
    expect(middle.clip.split(",")).toHaveLength(6);
    const end = typedShape(1, 3, 90, block);
    expect(end.caret.y).toBe(75);
    expect(end.caret.x).toBeGreaterThanOrEqual(300);
  });

  test("a single line is a plain rectangle growing to the right, a letter at a time", () => {
    const shape = typedShape(0.5, 1, 10, { w: 200, h: 40 });
    expect(shape.clip.split(",")).toHaveLength(4);
    const steps = new Set(Array.from({ length: 101 }, (_, index) => typedShape(index / 100, 1, 10, { w: 200, h: 40 }).caret.x));
    expect(steps.size).toBe(11);
  });

  test("a picture opens from its middle", () => {
    expect(openingShape(0)).toBe("inset(50% 50% 50% 50%)");
    expect(openingShape(1)).toBe("inset(0% 0% 0% 0%)");
  });

  test("a size reads as whole pixels", () => {
    expect(sizeLabel({ x: 0, y: 0, w: 319.6, h: 48.2 })).toBe("320 × 48");
  });
});

describe("the cursors", () => {
  test("start gathered at one point, in the palette's colours", () => {
    const team = gatherAgents(AGENT_COUNT, { x: 400, y: 300 }, 5);
    expect(team).toHaveLength(AGENT_COUNT);
    expect(team.every((agent) => agent.x === 400 && agent.y === 300)).toBe(true);
    expect(new Set(team.map((agent) => agent.colour))).toEqual(new Set([0, 1, 2, 3, 4]));
  });

  test("are pulled to their target and settle there, leaving a streak on the way", () => {
    const [start] = gatherAgents(1, { x: 0, y: 0 }, 1);
    let agent = start;
    for (let frame = 0; frame < 6; frame += 1) agent = stepAgent(agent, { x: 300, y: 200 }, 1 / 60);
    expect(agent.x).toBeGreaterThan(0);
    expect(agent.trail.length).toBe(4);
    expect(Math.abs(agent.heading - Math.atan2(agent.vy, agent.vx))).toBeLessThan(1e-9);
    for (let frame = 0; frame < 240; frame += 1) agent = stepAgent(agent, { x: 300, y: 200 }, 1 / 60);
    expect(agent.x).toBeCloseTo(300, 0);
    expect(agent.y).toBeCloseTo(200, 0);
    expect(agent.trail.length).toBe(4);
    // On a screen that redraws half as often, the streak covers the same stretch of time with fewer points.
    expect(stepAgent(agent, { x: 0, y: 0 }, 1 / 30).trail.length).toBe(2);
    // The first step did not change the cursor it was given.
    expect(start.x).toBe(0);
  });

  test("survive a long, slow frame without leaving the screen", () => {
    const [start] = gatherAgents(1, { x: 0, y: 0 }, 1);
    const agent = stepAgent(start, { x: 500, y: 0 }, 5);
    expect(agent.x).toBeLessThan(500);
    expect(Number.isFinite(agent.x)).toBe(true);
  });

  test("rest spread over the screen, drift near home, and circle a point evenly", () => {
    const places = restingPlaces(AGENT_COUNT, 1200, 800);
    expect(places).toHaveLength(AGENT_COUNT);
    expect(places.every((place) => place.x > 0 && place.x < 1200 && place.y > 0 && place.y < 800)).toBe(true);
    const drift = driftTarget(places[3], 12.5, 3);
    expect(Math.hypot(drift.x - places[3].x, drift.y - places[3].y)).toBeLessThan(60);
    const ring = Array.from({ length: 4 }, (_, index) => ringTarget({ x: 100, y: 100 }, 0, index, 4, 50));
    expect(ring[0]).toEqual({ x: 150, y: 100 });
    expect(ring[2].x).toBeCloseTo(50, 5);
  });
});
