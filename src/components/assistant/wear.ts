/**
 * Puts a colour on the site, and takes it off again. The site's stylesheet
 * does the work: this only hands it six shades as custom properties and sets
 * one attribute on <html>, so taking the colour off is removing them. The
 * change opens as a circle, the way the theme switch does.
 */
import type { WearTokens } from "@/lib/assistant/colour";
import { prefersReducedMotion } from "@/lib/motion";

const PROPERTIES = {
  "--wear-accent-dark": (tokens: WearTokens) => tokens.dark.accent,
  "--wear-text-dark": (tokens: WearTokens) => tokens.dark.text,
  "--wear-on-dark": (tokens: WearTokens) => tokens.dark.on,
  "--wear-accent-light": (tokens: WearTokens) => tokens.light.accent,
  "--wear-text-light": (tokens: WearTokens) => tokens.light.text,
  "--wear-on-light": (tokens: WearTokens) => tokens.light.on,
} as const;

/** Runs a change to the page's colours inside the circle reveal, where the browser has one and motion is welcome. */
function reveal(change: () => void): void {
  const root = document.documentElement;
  if (typeof document.startViewTransition !== "function" || prefersReducedMotion()) {
    change();
    return;
  }
  // From the corner the assistant lives in, outwards.
  root.style.setProperty("--vt-x", "100%");
  root.style.setProperty("--vt-y", "100%");
  document.startViewTransition(change);
}

function put(tokens: WearTokens): void {
  const root = document.documentElement;
  Object.entries(PROPERTIES).forEach(([name, read]) => root.style.setProperty(name, read(tokens)));
  root.setAttribute("data-wear", "");
}

/** The site takes on the colour. `isQuiet` skips the reveal: used while a colour picker is being dragged. */
export function wear(tokens: WearTokens, isQuiet = false): void {
  if (isQuiet) put(tokens);
  else reveal(() => put(tokens));
}

/** The site goes back to its own colour. */
export function unwear(): void {
  reveal(() => {
    const root = document.documentElement;
    root.removeAttribute("data-wear");
    Object.keys(PROPERTIES).forEach((name) => root.style.removeProperty(name));
  });
}

export const isWearing = (): boolean => document.documentElement.hasAttribute("data-wear");
