/**
 * What the panel sends and offers: the conversation trimmed to what the
 * endpoint accepts, and the questions suggested before the visitor has asked
 * anything, chosen for the page they are on.
 */
import { CONVERSATION_MAX, FOLLOW_UP_MARK, HISTORY_MAX, REPLY_MAX, type ChatTurn } from "./protocol";
import { splitReply } from "./reply";

/**
 * The newest turns of a conversation that fit the limit, still starting with
 * the visitor, so a long chat keeps going and simply forgets its oldest turns.
 */
export function recentTurns(turns: readonly ChatTurn[], max: number = HISTORY_MAX): ChatTurn[] {
  const odd = max % 2 === 1 ? max : max - 1;
  const kept = turns.slice(-odd);
  const fromVisitor = kept[0]?.role === "assistant" ? kept.slice(1) : [...kept];
  return withinLength(fromVisitor);
}

const lengthOf = (turns: readonly ChatTurn[]): number => turns.reduce((total, turn) => total + turn.text.length, 0);

/** Drops the oldest question and answer, a pair at a time, until the conversation fits what one request may carry. */
function withinLength(turns: ChatTurn[]): ChatTurn[] {
  return turns.length > 1 && lengthOf(turns) > CONVERSATION_MAX ? withinLength(turns.slice(2)) : turns;
}

/**
 * The conversation to send with a new question: every earlier question that
 * got an answer, with its answer (minus the follow-up line), then the new one.
 * A question whose answer failed is left out, so the turns always alternate.
 */
export function conversationFor(turns: readonly ChatTurn[], question: string): ChatTurn[] {
  const answered = turns.flatMap((turn, index): ChatTurn[] => {
    const next = turns[index + 1];
    if (turn.role !== "user" || next?.role !== "assistant") return [];
    const answer = splitReply(next.text, true).body.slice(0, REPLY_MAX).trim();
    return answer.length > 0 ? [turn, { role: "assistant", text: answer }] : [];
  });
  return recentTurns([...answered, { role: "user", text: question.trim() }]);
}

const STARTERS = {
  project: ["Tell me about this project", "What was hardest to build here?", "What else has Paul built?"],
  projects: ["Which project should I look at first?", "What has Paul built with AI?", "Which projects are live?"],
  start: ["What happens after I send my build?", "How is the price decided?", "What running costs should I expect?"],
  profile: ["Summarise Paul's experience", "What are his strongest skills?", "Is he open to roles?"],
  lab: ["How was this site built?", "What is the Swarm sandbox?", "What does Paul build for clients?"],
  home: ["What does Paul build?", "How do I start a project?", "Is he open to roles?"],
} as const;

/** Three questions to start from, fitted to the page the visitor is reading. */
export function startersFor(page: string): readonly string[] {
  if (page.startsWith("/project/")) return STARTERS.project;
  if (page.startsWith("/projects")) return STARTERS.projects;
  if (page.startsWith("/start-a-project")) return STARTERS.start;
  if (page.startsWith("/cv") || page.startsWith("/meet-the-developer")) return STARTERS.profile;
  if (page.startsWith("/lab")) return STARTERS.lab;
  return STARTERS.home;
}

/** The words on the button that starts the show, and the question it leaves in the conversation. */
export const SHOW_QUESTION = "Want to see something cool?";

const SHOW_REQUEST = /\b(something cool|rebuild (the|this|your) (site|page|website)|show me a trick|do a trick)\b/i;

/** True when a typed question is really a request for the show, so it can start without asking the model. */
export function wantsTheShow(question: string): boolean {
  return question.length <= 80 && SHOW_REQUEST.test(question);
}

/** What the show did, as the answer left in the conversation afterwards. `null`: it could not run. */
export function showAnswer(summary: { layers: number; agents: number; seconds: number; wasCompleted: boolean } | null): string {
  const followUps = `${FOLLOW_UP_MARK} How was that made? | What else has Paul built? | How do I start a project?`;
  if (!summary || summary.layers === 0) return `That one did not run on this page. Try it again from the home page.\n${followUps}`;
  const work = `**${summary.layers} layers**, put back by **${summary.agents} cursors**`;
  const body = summary.wasCompleted
    ? `That was this page rebuilding itself: ${work} in ${Math.round(summary.seconds)} seconds. Nothing in it was a recording. Every box, word and picture was the real page, taken away and placed again.`
    : `Stopped, and the page is back as it was. You were watching ${work}. Ask again whenever you want the whole thing.`;
  return `${body}\n${followUps}`;
}

/** Said in place of the show when the visitor's device asks for less motion. */
export const SHOW_WITHOUT_MOTION = `I would rebuild this page in front of you, piece by piece, but your device asks for less motion, so I will leave it still. Turn that setting off and ask me again.\n${FOLLOW_UP_MARK} What does Paul build? | How do I start a project?`;

/** The words on the button that sends the assistant flying, and the question it leaves in the conversation. */
export const FLIGHT_QUESTION = "See me in 3D";

const FLIGHT_REQUEST = /\b(in 3d|3d (version|animation|you)|show yourself|what do you look like|let me see you)\b/i;

/** True when a typed question is really a request to see the assistant fly. */
export function wantsTheFlight(question: string): boolean {
  return question.length <= 80 && FLIGHT_REQUEST.test(question);
}

/** What the assistant says once it is back from its flight. */
export const FLIGHT_ANSWER = `That was me, and I am home again. My mark is nine dots; give it depth and it is a cube of **twenty-seven**, with the orange one at its heart and rings of dust turning round it. While I am out you can turn me, change my shape and bring me closer, and I stay until you send me back. There is no 3D library behind it: every dot is placed with a few lines of perspective arithmetic and drawn as a square, the same way this site's globe is made. [How it is put together](/lab#c-10)\n${FOLLOW_UP_MARK} Want to see something cool? | What does Paul build? | How was this site made?`;

/** Said in place of the flight when the visitor's device asks for less motion. */
export const FLIGHT_WITHOUT_MOTION = `I would come out and fly across your screen, but your device asks for less motion, so I will stay put. Turn that setting off and ask me again.\n${FOLLOW_UP_MARK} What does Paul build? | How do I start a project?`;
