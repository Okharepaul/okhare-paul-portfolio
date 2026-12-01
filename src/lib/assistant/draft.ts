/**
 * "Draft my project": the assistant asks, in the chat, the questions "Build
 * your stack" cannot go on without (what is being built, how big, the look,
 * the pace), then opens that page with the answers already in place, ready
 * for the visitor to add extras, approve and send.
 *
 * The questions and their options are the page's own, read from the same
 * lists, so the chat can never offer a choice the page does not have. No
 * model is asked anything, and nothing is sent to Paul from here.
 */
import { encodeDraft } from "@/lib/build";
import { EMPTY_ANSWERS, TYPE_STEP, choose, stepsFor, type Answers } from "@/lib/quote";
import type { Group, ProjectTypeId } from "@/content/quote";
import { hire } from "@/content/site";

export interface DraftQuestion {
  /** The group of options the answer belongs to. */
  group: Group;
  /** The question as the chat asks it. */
  title: string;
  /** A line under it: the page's own hint, or the question of the step it comes from. */
  hint: string;
}

/** The first question, the same for everyone: what is being built. */
export const TYPE_QUESTION: DraftQuestion = {
  group: TYPE_STEP.groups[0],
  title: TYPE_STEP.title,
  hint: TYPE_STEP.lead,
};

/** The questions this kind of project must answer, in the page's order. The optional extras are left for the page. */
export function draftQuestions(type: ProjectTypeId): DraftQuestion[] {
  return stepsFor(type)
    .filter((step) => step.id !== TYPE_STEP.id)
    .flatMap((step) =>
      step.groups
        .filter((group) => group.kind === "single")
        .map((group) => ({ group, title: group.legend, hint: group.hint ?? step.title })),
    );
}

/** A draft as it stands: the answers so far, and the questions still to ask. */
export interface Draft {
  answers: Answers;
  remaining: readonly DraftQuestion[];
}

export const NEW_DRAFT: Draft = { answers: EMPTY_ANSWERS, remaining: [TYPE_QUESTION] };

/** The draft after the visitor answers its next question. Choosing what to build decides the questions that follow. */
export function answerDraft(draft: Draft, optionId: string): Draft {
  const [question, ...rest] = draft.remaining;
  if (!question || !question.group.options.some((option) => option.id === optionId)) return draft;
  const answers = choose(draft.answers, question.group, optionId);
  const isTypeQuestion = question.group.id === TYPE_QUESTION.group.id;
  return { answers, remaining: isTypeQuestion && answers.type ? draftQuestions(answers.type) : rest };
}

/** The address that opens "Build your stack" with a finished draft's answers in place. */
export function draftHref(answers: Answers): string {
  return `${hire.href}#draft=${encodeDraft(answers)}`;
}
