/** A block is only folded when at least this many lines would be put away: hiding one line to add a button gains nothing. */
export const SPARE_LINES = 2;

/** Roughly how many characters of body copy fit on one line of a phone, at the narrowest the copy is set. */
const PHONE_LINE_CHARACTERS = 32;

/**
 * A first guess, from the length of the text alone, at whether it will need folding on a phone.
 * It decides how the page arrives, before anything can be measured; the measurement then has the last word.
 */
export function looksLong(characters: number, lines: number): boolean {
  return characters >= (lines + SPARE_LINES) * PHONE_LINE_CHARACTERS;
}

/** Browsers round heights, so a pixel either way is not a line. */
const SLACK_PX = 1;

/**
 * True when a block of text is long enough to be worth folding to `lines` lines.
 * It goes by the height of all the text, so the answer is the same whether the
 * block is folded or open at the time.
 */
export function isWorthFolding(fullHeight: number, lineHeight: number, lines: number): boolean {
  if (lineHeight <= 0 || lines <= 0) return false;
  return fullHeight + SLACK_PX >= (lines + SPARE_LINES) * lineHeight;
}

/**
 * Where the page should be once a long block has folded away. Null when the
 * block's top is still on screen, so nothing needs to move; otherwise the
 * scroll position that puts its top just under the header.
 */
export function foldScrollTop(blockTop: number, scrollY: number, clearance: number): number | null {
  if (blockTop >= clearance) return null;
  return Math.max(0, scrollY + blockTop - clearance);
}
