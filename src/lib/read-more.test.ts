import { describe, expect, it } from "vitest";
import { SPARE_LINES, foldScrollTop, isWorthFolding, looksLong } from "./read-more";

describe("isWorthFolding", () => {
  const lineHeight = 26;

  it("folds text that runs well past the lines shown", () => {
    expect(isWorthFolding(10 * lineHeight, lineHeight, 3)).toBe(true);
  });

  it("leaves text alone when it already fits", () => {
    expect(isWorthFolding(3 * lineHeight, lineHeight, 3)).toBe(false);
  });

  it("leaves text alone when only a line would be put away", () => {
    expect(isWorthFolding(4 * lineHeight, lineHeight, 3)).toBe(false);
  });

  it("folds from the first length that hides enough lines", () => {
    expect(isWorthFolding((3 + SPARE_LINES) * lineHeight, lineHeight, 3)).toBe(true);
  });

  it("forgives a pixel of rounding", () => {
    expect(isWorthFolding((3 + SPARE_LINES) * lineHeight - 1, lineHeight, 3)).toBe(true);
  });

  it("never folds when the line height or the line count is not usable", () => {
    expect(isWorthFolding(500, 0, 3)).toBe(false);
    expect(isWorthFolding(500, Number.NaN, 3)).toBe(false);
    expect(isWorthFolding(500, lineHeight, 0)).toBe(false);
  });
});

describe("looksLong", () => {
  it("takes a paragraph of several sentences as long", () => {
    expect(looksLong(395, 4)).toBe(true);
  });

  it("takes a sentence that fits in the lines shown as short", () => {
    expect(looksLong(90, 3)).toBe(false);
  });

  it("asks for more text before folding when more lines are shown", () => {
    expect(looksLong(170, 3)).toBe(true);
    expect(looksLong(170, 5)).toBe(false);
  });
});

describe("foldScrollTop", () => {
  const clearance = 88;

  it("leaves the page where it is while the block's top is on screen", () => {
    expect(foldScrollTop(240, 1200, clearance)).toBeNull();
    expect(foldScrollTop(clearance, 1200, clearance)).toBeNull();
  });

  it("brings the top of the block back under the header when it has scrolled away", () => {
    expect(foldScrollTop(-400, 1200, clearance)).toBe(712);
  });

  it("brings a block hidden behind the header out from under it", () => {
    expect(foldScrollTop(40, 1200, clearance)).toBe(1152);
  });

  it("never asks for a place above the top of the page", () => {
    expect(foldScrollTop(-10, 20, clearance)).toBe(0);
  });
});
