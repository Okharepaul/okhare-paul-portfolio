import Link from "next/link";
import { parseBlocks, type Inline } from "@/lib/assistant/reply";

interface RunsProps {
  runs: readonly Inline[];
  onNavigate: () => void;
}

/** One line of a reply: text, bold runs and links to pages of this site. */
function Runs({ runs, onNavigate }: RunsProps) {
  return (
    <>
      {runs.map((run, index) => {
        if (run.kind === "bold") {
          return (
            <strong key={index} className="font-medium text-paper">
              {run.text}
            </strong>
          );
        }
        if (run.kind === "link") {
          return (
            <Link key={index} href={run.href} onClick={onNavigate} className="assistant-link">
              {run.text}
            </Link>
          );
        }
        return <span key={index}>{run.text}</span>;
      })}
    </>
  );
}

interface AssistantReplyProps {
  /** The answer, without its follow-up line. */
  body: string;
  /** True while the answer is still arriving: a caret follows the last word. */
  isWriting: boolean;
  /** Called when a link in the answer is followed. */
  onNavigate: () => void;
}

/**
 * An answer, laid out. The text is never put on the page as HTML: it is read
 * into paragraphs, lists, bold runs and site links, and each is built as an
 * element here.
 */
export function AssistantReply({ body, isWriting, onNavigate }: AssistantReplyProps) {
  const blocks = parseBlocks(body);
  const caret = isWriting ? <span aria-hidden="true" className="assistant-caret" /> : null;

  if (blocks.length === 0) return <p className="min-h-6">{caret}</p>;

  return (
    <div className="flex flex-col gap-3">
      {blocks.map((block, index) => {
        const isLast = index === blocks.length - 1;
        if (block.kind === "list") {
          return (
            <ul key={index} className="flex flex-col gap-1.5">
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex} className="assistant-item">
                  <Runs runs={item} onNavigate={onNavigate} />
                  {isLast && itemIndex === block.items.length - 1 ? caret : null}
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={index}>
            {block.lines.map((line, lineIndex) => (
              <span key={lineIndex}>
                {lineIndex > 0 ? <br /> : null}
                <Runs runs={line} onNavigate={onNavigate} />
              </span>
            ))}
            {isLast ? caret : null}
          </p>
        );
      })}
    </div>
  );
}
