/**
 * "Wear my colours": the visitor names a colour and the whole site takes it
 * on in place of its orange. This file reads the colour out of what they
 * typed and works out the handful of shades the site needs from it, so that
 * buttons stay visible and small text stays readable on both the dark and the
 * light ground, whatever colour was asked for.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** The site's two grounds, and the two colours that can sit on top of an accent. */
const DARK_GROUND: Rgb = { r: 0x17, g: 0x17, b: 0x17 };
const LIGHT_GROUND: Rgb = { r: 0xde, g: 0xde, b: 0xde };
/** The contrast small text needs against its ground to be read (WCAG AA). */
const TEXT_CONTRAST = 4.5;

/** Colours a visitor is likely to name. Each is a strong, mid-tone version that works as an accent. */
const NAMED: Readonly<Record<string, string>> = {
  red: "#e5383b",
  crimson: "#dc143c",
  orange: "#f25623",
  amber: "#f2a023",
  gold: "#d4a017",
  yellow: "#f2c811",
  lime: "#84cc16",
  green: "#22a559",
  emerald: "#10b981",
  teal: "#14b8a6",
  cyan: "#06b6d4",
  turquoise: "#1abc9c",
  blue: "#2f6fed",
  navy: "#1f3a8a",
  indigo: "#4f46e5",
  violet: "#7c3aed",
  purple: "#9333ea",
  magenta: "#d6249f",
  pink: "#ec4899",
  rose: "#f43f5e",
  brown: "#8b5a2b",
  grey: "#8a8a8a",
  gray: "#8a8a8a",
  white: "#f5f5f5",
  black: "#101010",
};

/** The colours offered as swatches, in the order shown. */
export const SWATCHES: readonly string[] = ["blue", "emerald", "violet", "rose", "gold", "cyan"];

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export function toHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b].map((channel) => clamp(Math.round(channel), 0, 255).toString(16).padStart(2, "0")).join("")}`;
}

/** "#2f6fed", "2F6FED" or "#26e": the colour, or null for anything that is not a hex code. */
export function fromHex(hex: string): Rgb | null {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const digits = match[1].length === 3 ? match[1].replace(/./g, "$&$&") : match[1];
  const value = parseInt(digits, 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

/** A colour found in what the visitor typed, with the words to call it by: a hex code anywhere, or a colour's name. */
export function colourIn(text: string): { colour: Rgb; name: string } | null {
  const hex = /#([0-9a-f]{6}|[0-9a-f]{3})\b/i.exec(text) ?? /^\s*([0-9a-f]{6})\s*$/i.exec(text);
  const fromCode = hex ? fromHex(hex[1]) : null;
  if (fromCode) return { colour: fromCode, name: toHex(fromCode) };
  const word = text.toLowerCase().match(/[a-z]+/g)?.find((candidate) => candidate in NAMED);
  const fromName = word ? fromHex(NAMED[word]) : null;
  return word && fromName ? { colour: fromName, name: word } : null;
}

/** How bright a colour is to the eye, 0 (black) to 1 (white), as the contrast formula defines it. */
function luminance({ r, g, b }: Rgb): number {
  const [red, green, blue] = [r, g, b].map((channel) => {
    const share = channel / 255;
    return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** The contrast between two colours, from 1 (the same) to 21 (black on white). */
export function contrast(a: Rgb, b: Rgb): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const blend = (from: Rgb, to: Rgb, share: number): Rgb => ({
  r: from.r + (to.r - from.r) * share,
  g: from.g + (to.g - from.g) * share,
  b: from.b + (to.b - from.b) * share,
});

/**
 * The colour, moved just far enough away from `ground` to reach `wanted`
 * contrast against it: lightened on a dark ground, darkened on a light one.
 * A colour that already has the contrast comes back unchanged.
 */
export function standOut(colour: Rgb, ground: Rgb, wanted: number): Rgb {
  const towards: Rgb = luminance(ground) < 0.5 ? { r: 255, g: 255, b: 255 } : { r: 0, g: 0, b: 0 };
  // Each step is rounded to whole channels before it is measured, since that is the colour that will be used.
  const whole = ({ r, g, b }: Rgb): Rgb => ({ r: Math.round(r), g: Math.round(g), b: Math.round(b) });
  const steps = Array.from({ length: 41 }, (_, index) => whole(blend(colour, towards, index / 40)));
  return steps.find((step) => contrast(step, ground) >= wanted) ?? towards;
}

/** The shades the site needs to wear a colour, for its dark theme and its light one. */
export interface WearTokens {
  dark: { accent: string; text: string; on: string };
  light: { accent: string; text: string; on: string };
}

/**
 * On each ground the colour is moved, only as far as needed, until it reaches
 * the contrast small text needs against that ground. That one shade then does
 * for filled shapes, for text, and for buttons: a button's label is written
 * in the ground's own colour, so it is exactly as readable as the text is.
 */
export function wearTokens(colour: Rgb): WearTokens {
  const forGround = (ground: Rgb): WearTokens["dark"] => {
    const accent = toHex(standOut(colour, ground, TEXT_CONTRAST));
    return { accent, text: accent, on: toHex(ground) };
  };
  return { dark: forGround(DARK_GROUND), light: forGround(LIGHT_GROUND) };
}
