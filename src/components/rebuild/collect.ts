/**
 * Reads the page as layers: the pieces the show takes away and puts back.
 * A layer is hidden with `visibility` and brought back with `visibility` and
 * `clip-path`, nothing else: the page's own content, classes and animations
 * are never touched, so putting it back is only a matter of removing those
 * two properties.
 */
import type { LayerKind } from "@/lib/rebuild/plan";

export interface Layer {
  element: HTMLElement | SVGElement;
  kind: LayerKind;
  /** How much text it holds, for the typing. */
  chars: number;
  /**
   * True for a piece whose parts the page itself shows and hides as it animates (rotating words, say). Those
   * parts would show through `visibility`, so the whole piece is taken away and brought back by its shape alone.
   */
  byShapeOnly?: boolean;
}

/** A shape that leaves nothing showing. */
const NOTHING = "inset(50%)";

/** True when the page's own scripts are driving this element's visibility or shape by hand. */
const isDrivenByPage = (element: Element): boolean =>
  (element instanceof HTMLElement || element instanceof SVGElement) && (element.style.visibility !== "" || element.style.clipPath !== "");

/** Left exactly as they are: the show's own parts, the assistant, the loader, and anything read only by screen readers. */
const LEFT_ALONE = "script, style, noscript, template, [data-rebuild-skip], .sr-only, .site-loader, #assistant-panel, .assistant-launcher";
const HEADING = /^H[1-6]$/;
const FORM_CONTROL = /^(BUTTON|INPUT|SELECT|TEXTAREA)$/;
const MEDIA = /^(IMG|VIDEO|CANVAS|PICTURE|IFRAME)$/;
/** A drawing smaller than this is an icon, placed in one go; larger, it is a picture. */
const ICON_MAX_PX = 40;
const TEXT_MAX_CHARS = 400;

const isSeen = (colour: string): boolean => colour !== "transparent" && !/,\s*0\)$/.test(colour);

const hasOwnText = (element: Element): boolean =>
  Array.from(element.childNodes).some((node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim().length > 0);

/** True when the element draws something of its own: a border, a ground, a shadow, or a line made in CSS. */
function paintsItself(element: Element, style: CSSStyleDeclaration): boolean {
  const hasBorder = (["Top", "Right", "Bottom", "Left"] as const).some(
    (side) => parseFloat(style[`border${side}Width`]) > 0 && style[`border${side}Style`] !== "none" && isSeen(style[`border${side}Color`]),
  );
  if (hasBorder || isSeen(style.backgroundColor) || style.backgroundImage !== "none" || style.boxShadow !== "none") return true;
  return ["::before", "::after"].some((pseudo) => {
    const { content } = window.getComputedStyle(element, pseudo);
    return content !== "none" && content !== "normal";
  });
}

function textKind(element: Element): LayerKind {
  const isControl = FORM_CONTROL.test(element.tagName) || /\b(btn|chip)/.test(element.getAttribute("class") ?? "");
  return isControl ? "control" : "text";
}

/** Adds the element's layers to `found`, going down into it unless it is one whole piece. */
function visit(element: Element, found: Layer[]): void {
  if (!(element instanceof HTMLElement || element instanceof SVGElement) || element.matches(LEFT_ALONE)) return;
  const style = window.getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden") return;
  // Something else already set these by hand: leave that part of the page out of the show.
  if (isDrivenByPage(element)) return;

  if (element instanceof SVGElement) {
    const { width, height } = element.getBoundingClientRect();
    found.push({ element, kind: Math.max(width, height) > ICON_MAX_PX ? "media" : "control", chars: 0 });
    return;
  }
  if (MEDIA.test(element.tagName)) {
    found.push({ element, kind: "media", chars: 0 });
    return;
  }
  // A heading, a split heading, a control, or anything holding words directly is one piece: its letters are not layers.
  if (HEADING.test(element.tagName) || element.hasAttribute("data-chars") || FORM_CONTROL.test(element.tagName) || hasOwnText(element)) {
    const chars = Math.min(TEXT_MAX_CHARS, (element.textContent ?? "").trim().length);
    // Words inside it that the page shows and hides itself would show through: such a piece goes by its shape.
    const byShapeOnly = element.querySelector('[style*="visibility"]') !== null;
    found.push({ element, kind: textKind(element), chars, ...(byShapeOnly ? { byShapeOnly } : {}) });
    return;
  }
  const children = Array.from(element.children);
  if (children.some(isDrivenByPage)) {
    const chars = Math.min(TEXT_MAX_CHARS, (element.textContent ?? "").trim().length);
    found.push({ element, kind: chars > 0 ? "text" : "media", chars, byShapeOnly: true });
    return;
  }
  if (paintsItself(element, style)) found.push({ element, kind: "frame", chars: 0 });
  children.forEach((child) => visit(child, found));
}

/** Every layer under the given parts of the page, in the order the page is written. */
export function collectLayers(roots: readonly Element[]): Layer[] {
  const found: Layer[] = [];
  roots.forEach((root) => visit(root, found));
  return found;
}

/** Takes a layer off the page, leaving its space. */
export function hideLayer({ element, byShapeOnly }: Layer): void {
  if (byShapeOnly) element.style.clipPath = NOTHING;
  else element.style.visibility = "hidden";
}

/** Shows a layer, cut to `clip` (a CSS shape) while it is still arriving. */
export function showLayer({ element, byShapeOnly }: Layer, clip: string | null): void {
  if (!byShapeOnly) element.style.visibility = "visible";
  if (clip === null) element.style.removeProperty("clip-path");
  else element.style.clipPath = clip;
}

/** Puts a layer back exactly as the page had it. */
export function restoreLayer({ element }: Layer): void {
  element.style.removeProperty("visibility");
  element.style.removeProperty("clip-path");
}

/** A font's usual line height when the page does not set one. */
const NORMAL_LINE_HEIGHT = 1.2;

/**
 * How many lines the element's text is set on: its height over its line
 * height. (Counting where the letters sit would be thrown by headings whose
 * letters are moved about while they animate in.)
 */
export function countLines(element: Element, height: number): number {
  const style = window.getComputedStyle(element);
  const set = parseFloat(style.lineHeight);
  const lineHeight = Number.isFinite(set) && set > 0 ? set : parseFloat(style.fontSize) * NORMAL_LINE_HEIGHT;
  return lineHeight > 0 ? Math.max(1, Math.round(height / lineHeight)) : 1;
}
