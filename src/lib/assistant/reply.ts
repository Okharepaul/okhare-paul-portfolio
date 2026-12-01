/**
 * Turns the assistant's raw text into what the panel shows. A reply is plain
 * text with three allowances: **bold**, lines that start with "- ", and links
 * to pages of this site written [label](/path). Nothing here produces HTML:
 * the panel builds elements from these pieces, so whatever the model writes
 * can only ever appear as text, a bold run, a list or a link to this site.
 */
import { FOLLOW_UP_MARK, PAGE_PATTERN } from "./protocol";

const MAX_FOLLOW_UPS = 3;
const FOLLOW_UP_MAX_LENGTH = 80;

export interface ParsedReply {
  /** The answer, without the follow-up line. */
  body: string;
  /** Questions offered for the visitor's next turn. Empty until the reply is complete. */
  followUps: string[];
}

/**
 * Separates the answer from its closing ">> one | two" line. While the reply
 * is still arriving, a last line that could be the start of that line is held
 * back, so the mark never flashes on screen.
 */
export function splitReply(raw: string, isComplete: boolean): ParsedReply {
  const lines = raw.split("\n");
  const last = lines[lines.length - 1].trim();

  if (last.startsWith(FOLLOW_UP_MARK)) {
    const followUps = isComplete
      ? last
          .slice(FOLLOW_UP_MARK.length)
          .split("|")
          .map((question) => question.trim())
          .filter((question) => question.length > 0 && question.length <= FOLLOW_UP_MAX_LENGTH)
          .slice(0, MAX_FOLLOW_UPS)
      : [];
    return { body: lines.slice(0, -1).join("\n").trimEnd(), followUps };
  }
  // A lone ">" at the end may be the first half of the mark.
  if (!isComplete && last.length > 0 && FOLLOW_UP_MARK.startsWith(last)) {
    return { body: lines.slice(0, -1).join("\n").trimEnd(), followUps: [] };
  }
  return { body: raw.trimEnd(), followUps: [] };
}

export type Inline = { kind: "text"; text: string } | { kind: "bold"; text: string } | { kind: "link"; text: string; href: string };

export type Block = { kind: "paragraph"; lines: Inline[][] } | { kind: "list"; items: Inline[][] };

/** A link is kept only when it points at a page of this site: "/…", never "//host" or another scheme. */
export function isSiteLink(href: string): boolean {
  return PAGE_PATTERN.test(href) && !href.startsWith("//");
}

const INLINE_PATTERN = /\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\(([^)\s]+)\)/g;

/** One line as runs of text, bold and links. A link that is not to this site stays as its label. */
export function parseInline(line: string): Inline[] {
  const runs: Inline[] = [];
  let cursor = 0;
  for (const match of line.matchAll(INLINE_PATTERN)) {
    const [whole, bold, label, href] = match;
    if (match.index > cursor) runs.push({ kind: "text", text: line.slice(cursor, match.index) });
    if (bold !== undefined) runs.push({ kind: "bold", text: bold });
    else if (isSiteLink(href)) runs.push({ kind: "link", text: label, href });
    else runs.push({ kind: "text", text: label });
    cursor = match.index + whole.length;
  }
  if (cursor < line.length) runs.push({ kind: "text", text: line.slice(cursor) });
  return runs;
}

const LIST_ITEM = /^\s*[-•]\s+/;
const NEW_LINE = "\n";
const BLANK_LINE = /\n[ \t]*\n/;

/** The lines between two blank lines, as paragraphs and lists: neighbouring lines of one kind join up. */
function blocksOf(lines: readonly string[]): Block[] {
  return lines.reduce<Block[]>((blocks, line) => {
    const previous = blocks[blocks.length - 1];
    const earlier = blocks.slice(0, -1);
    if (LIST_ITEM.test(line)) {
      const item = parseInline(line.replace(LIST_ITEM, ""));
      return previous?.kind === "list" ? [...earlier, { kind: "list", items: [...previous.items, item] }] : [...blocks, { kind: "list", items: [item] }];
    }
    const runs = parseInline(line);
    return previous?.kind === "paragraph"
      ? [...earlier, { kind: "paragraph", lines: [...previous.lines, runs] }]
      : [...blocks, { kind: "paragraph", lines: [runs] }];
  }, []);
}

/** The answer as paragraphs and lists, in order. A blank line starts a new paragraph. */
export function parseBlocks(body: string): Block[] {
  return body.split(BLANK_LINE).flatMap((chunk) =>
    blocksOf(
      chunk
        .split(NEW_LINE)
        .map((line) => line.trim())
        .filter((line) => line.length > 0),
    ),
  );
}

const textOf = (runs: readonly Inline[]): string => runs.map((run) => run.text).join("");

/** The answer as plain words, for a screen reader: no asterisks, brackets or addresses read aloud. */
export function toPlainText(body: string): string {
  return parseBlocks(body)
    .flatMap((block) => (block.kind === "list" ? block.items : block.lines))
    .map(textOf)
    .join(" ");
}
