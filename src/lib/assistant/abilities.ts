/**
 * The words around the things the assistant can do besides answer: wear the
 * visitor's colours, give a tour, and draft a project. Each has a button, a
 * few phrases that start it when typed, and what the assistant says before
 * and after. None of them asks the model anything.
 */
import { projectTypes } from "@/content/quote";
import { hire } from "@/content/site";
import type { Answers } from "@/lib/quote";
import type { DraftQuestion } from "./draft";
import { FOLLOW_UP_MARK } from "./protocol";
import { TOURS, type TourRoute } from "./tour";

/** A request must be short to count as one: a long message that happens to contain the words is a question. */
const REQUEST_MAX = 80;
const isRequest = (text: string, pattern: RegExp): boolean => text.length <= REQUEST_MAX && pattern.test(text);

/* ------------------------------------------------------------------ colours */

export const COLOURS_QUESTION = "Wear my colours";

export const COLOURS_ASK =
  "Give me a colour and the whole site will wear it in place of its orange. Pick one below, or type a name (teal, violet) or a code like #2f6fed.";

/** "wear my colours", "make it blue", "in my brand colour": a request for the site to change colour. */
export const wantsColours = (text: string): boolean =>
  isRequest(text, /\b(wear|re-?skin|my (brand )?colou?rs?|brand colou?rs?|change (the |its )?colou?rs?|(make|turn|paint) (it|the site|this site|everything) )/i);

/** "switch back", "reset the colours": a request to return to the site's own colour. */
export const wantsOwnColours = (text: string): boolean =>
  isRequest(text, /\b(switch|change|go|put it) back\b|\breset\b|\b(original|own|normal) colou?rs?\b|\bback to orange\b/i);

/** What the assistant says once the site has changed colour. `name` is the colour as the visitor gave it. */
export function coloursDone(name: string): string {
  return `Done: the site is wearing **${name}**, on both its light and dark themes, with the shades adjusted so buttons and small text stay readable. It lasts until you reload the page or switch back. Give me another colour any time.\n${FOLLOW_UP_MARK} How do I start a project? | What does Paul design?`;
}

export const COLOURS_NOT_FOUND = `I could not find a colour in that. Try a name such as teal or violet, or a code like #2f6fed.`;

export const COLOURS_BACK = `Back in the site's own orange.\n${FOLLOW_UP_MARK} What does Paul build? | Want to see something cool?`;

export const SWITCH_BACK = "Switch back to orange";

/* ------------------------------------------------------------------ the tour */

export const TOUR_QUESTION = "Take the tour";

export const TOUR_ASK = "I will walk you down the home page and stop at what matters to you. Which tour would you like?";

/** "take the tour", "show me round", "walk me through the site". */
export const wantsTour = (text: string): boolean => isRequest(text, /\b(tour|show me a?round|walk me through|guide me)\b/i);

/** What the assistant says when the tour is over. `seen` is how many stops the visitor reached. */
export function tourDone(route: TourRoute, seen: number): string {
  const { stops } = TOURS[route];
  if (seen <= 0) return `The tour could not start just then. Try it again in a moment.\n${FOLLOW_UP_MARK} What does Paul build? | How do I start a project?`;
  const reached = seen >= stops.length ? `all ${stops.length} stops` : `${seen} of its ${stops.length} stops`;
  const next =
    route === "client"
      ? `When you are ready, put your project together on [Build your stack](${hire.href}), or I can draft it with you here.`
      : "His [CV](/cv) has it all on one page, and the [contact form](/#contact) reaches him directly.";
  const followUps = route === "client" ? "Draft my project | What has he built with AI?" : "Summarise his experience | Is he open to roles?";
  return `That was the tour, ${reached}. ${next}\n${FOLLOW_UP_MARK} ${followUps}`;
}

/* ------------------------------------------------------------------ the draft */

export const DRAFT_QUESTION = "Draft my project";

export const DRAFT_INTRO =
  "Let us lay your project out. I will ask a few questions, then open Build your stack with your answers already in place, ready for you to add extras. Nothing is sent to Paul until you approve it there.";

/** "draft my project", "help me plan a project", "scope my project". */
export const wantsDraft = (text: string): boolean =>
  isRequest(text, /\b(draft|plan|scope|outline) (my|a|the|our) (project|build|brief)\b|\bhelp me (start|plan|scope)\b/i);

/** A question as the assistant asks it in the chat. */
export const draftAsk = (question: DraftQuestion): string => `**${question.title}**\n${question.hint}`;

/** What the assistant says when every question is answered. */
export function draftDone(answers: Answers): string {
  const kind = projectTypes.find((type) => type.id === answers.type)?.label.toLowerCase() ?? "project";
  return `That is the outline of your ${kind}. Open it below to add features and extras, then approve it and send it to Paul. He replies within two working days, and price and dates are confirmed in writing after a short call.`;
}

export const DRAFT_OPEN = "Open my build";
