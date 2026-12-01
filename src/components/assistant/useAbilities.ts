"use client";

import { useState } from "react";
import type { RebuildSummary } from "@/components/rebuild/director";
import {
  COLOURS_ASK,
  COLOURS_BACK,
  COLOURS_QUESTION,
  DRAFT_INTRO,
  DRAFT_OPEN,
  DRAFT_QUESTION,
  SWITCH_BACK,
  TOUR_ASK,
  TOUR_QUESTION,
  coloursDone,
  draftAsk,
  draftDone,
  tourDone,
  wantsColours,
  wantsDraft,
  wantsOwnColours,
  wantsTour,
} from "@/lib/assistant/abilities";
import { SWATCHES, colourIn, fromHex, toHex, wearTokens, type Rgb } from "@/lib/assistant/colour";
import {
  FLIGHT_ANSWER,
  FLIGHT_QUESTION,
  FLIGHT_WITHOUT_MOTION,
  SHOW_QUESTION,
  SHOW_WITHOUT_MOTION,
  showAnswer,
  wantsTheFlight,
  wantsTheShow,
} from "@/lib/assistant/conversation";
import { NEW_DRAFT, TYPE_QUESTION, answerDraft, draftHref, type Draft } from "@/lib/assistant/draft";
import { TOURS, type TourRoute } from "@/lib/assistant/tour";
import { prefersReducedMotion } from "@/lib/motion";
import { unwear, wear } from "./wear";

export type AbilityKind = "rebuild" | "flight" | "colours" | "tour" | "draft";

/** The things that take the whole screen while the panel steps aside. Each resolves when it is over. */
export interface FullScreenStage {
  rebuild: () => Promise<RebuildSummary | null>;
  /** Resolves with how many of the tour's stops were reached. */
  tour: (route: TourRoute) => Promise<number>;
}

/** Everything the assistant can put on the screen. */
export interface Stage extends FullScreenStage {
  /** Turns the chat box into its 3D form, where the conversation carries on. Resolves false if it could not. */
  flight: () => Promise<boolean>;
}

/** Something the visitor can pick in reply to the assistant: a swatch, a tour, an answer to a draft question. */
export interface Choice {
  id: string;
  label: string;
  detail?: string;
  /** A colour to show beside the label. */
  swatch?: string;
  onPick: () => void;
}

/** Which of the assistant's back-and-forths is under way, if any. */
type Flow = { kind: "colours" } | { kind: "tour" } | { kind: "draft"; draft: Draft } | null;

interface AbilitiesOptions {
  /** Adds a question and its answer to the conversation without asking the model. */
  note: (question: string, answer: string) => void;
  /** True while the model is answering: nothing else starts until it has finished. */
  isWriting: boolean;
  stage: Stage;
}

export interface Abilities {
  /** What the visitor can pick under the assistant's last message, if anything. */
  choices: readonly Choice[];
  /** A button under the last message that leads somewhere: the finished draft, opened in "Build your stack". */
  action: { href: string; label: string } | null;
  /** True while the assistant is waiting for a colour, when a colour picker is offered beside the swatches. */
  offersPicker: boolean;
  /** True while something is playing over the page. */
  isPlaying: boolean;
  start: (kind: AbilityKind) => void;
  /** Deals with a typed message if it is a request for one of these. False means it is a question for the model. */
  handleTyped: (text: string) => boolean;
  /** Shows a colour without a word, while a picker is being dragged; `commitColour` settles on it. */
  previewColour: (hex: string) => void;
  commitColour: (hex: string) => void;
  /** Drops any back-and-forth in progress. The site keeps a colour it is wearing. */
  clear: () => void;
}

const JUST_A_CODE = /^\s*#?[0-9a-f]{6}\s*$|^\s*#[0-9a-f]{3}\s*$/i;
/** While a colour is being asked for, a reply this short is taken as one ("teal", "a dark green"). Anything longer is a question. */
const COLOUR_REPLY_MAX = 28;
const PLAY_FAILED = "That did not run just then. Try it again in a moment.";

/**
 * What the assistant can do besides answer: rebuild the page, come out in 3D, wear
 * the visitor's colours, give a tour, and draft a project. Each starts from a
 * button or from being asked for in words, and leaves what happened in the
 * conversation. None of them calls the model.
 */
export function useAbilities({ note, isWriting, stage }: AbilitiesOptions): Abilities {
  const [flow, setFlow] = useState<Flow>(null);
  const [action, setAction] = useState<Abilities["action"]>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isWorn, setIsWorn] = useState(false);
  const isBusy = isWriting || isPlaying;

  /** Something that plays over the page: the panel steps aside, and what it did is said afterwards. */
  const perform = async (question: string, run: () => Promise<string>): Promise<void> => {
    setFlow(null);
    setIsPlaying(true);
    try {
      note(question, await run());
    } catch {
      note(question, PLAY_FAILED);
    } finally {
      // Whatever happened, the panel is usable again.
      setIsPlaying(false);
    }
  };

  const applyColour = (colour: Rgb, name: string, said: string): void => {
    wear(wearTokens(colour));
    setIsWorn(true);
    setFlow({ kind: "colours" });
    note(said, coloursDone(name));
  };

  const restoreColour = (said: string): void => {
    unwear();
    setIsWorn(false);
    setFlow(null);
    note(said, COLOURS_BACK);
  };

  const answerQuestion = (draft: Draft, optionId: string, said: string): void => {
    const next = answerDraft(draft, optionId);
    if (next.remaining.length > 0) {
      setFlow({ kind: "draft", draft: next });
      note(said, draftAsk(next.remaining[0]));
      return;
    }
    setFlow(null);
    setAction({ href: draftHref(next.answers), label: DRAFT_OPEN });
    note(said, draftDone(next.answers));
  };

  const start = (kind: AbilityKind): void => {
    if (isBusy) return;
    setAction(null);
    if (kind === "rebuild") {
      if (prefersReducedMotion()) {
        setFlow(null);
        note(SHOW_QUESTION, SHOW_WITHOUT_MOTION);
        return;
      }
      void perform(SHOW_QUESTION, async () => showAnswer(await stage.rebuild()));
      return;
    }
    if (kind === "flight") {
      setFlow(null);
      if (prefersReducedMotion()) {
        note(FLIGHT_QUESTION, FLIGHT_WITHOUT_MOTION);
        return;
      }
      // The chat box changes form and the conversation goes on there: only the change itself is waited for.
      setIsPlaying(true);
      void stage
        .flight()
        .then((isOut) => note(FLIGHT_QUESTION, isOut ? FLIGHT_ANSWER : PLAY_FAILED))
        .finally(() => setIsPlaying(false));
      return;
    }
    if (kind === "colours") {
      setFlow({ kind: "colours" });
      note(COLOURS_QUESTION, COLOURS_ASK);
    } else if (kind === "tour") {
      setFlow({ kind: "tour" });
      note(TOUR_QUESTION, TOUR_ASK);
    } else {
      setFlow({ kind: "draft", draft: NEW_DRAFT });
      note(DRAFT_QUESTION, `${DRAFT_INTRO}\n\n${draftAsk(TYPE_QUESTION)}`);
    }
  };

  const startTour = (route: TourRoute): void => {
    if (isBusy) return;
    void perform(TOURS[route].label, async () => tourDone(route, await stage.tour(route)));
  };

  /** A typed message that names a colour, when one is being asked for or the message asks for one. */
  const handleColour = (text: string): boolean => {
    if (isWorn && wantsOwnColours(text)) {
      restoreColour(text);
      return true;
    }
    const found = colourIn(text);
    const isReply = flow?.kind === "colours" && text.trim().length <= COLOUR_REPLY_MAX;
    const isAsked = isReply || wantsColours(text) || JUST_A_CODE.test(text);
    if (isAsked && found) {
      applyColour(found.colour, found.name, text);
      return true;
    }
    if (!wantsColours(text)) return false;
    start("colours");
    return true;
  };

  const handleTyped = (text: string): boolean => {
    if (isBusy) return true;
    const asked: readonly (readonly [boolean, AbilityKind])[] = [
      [wantsTheShow(text), "rebuild"],
      [wantsTheFlight(text), "flight"],
      [wantsTour(text), "tour"],
      [wantsDraft(text), "draft"],
    ];
    const kind = asked.find(([isWanted]) => isWanted)?.[1];
    if (kind) {
      start(kind);
      return true;
    }
    if (handleColour(text)) return true;
    // Anything else is a question for the model, and whatever was under way gives way to it.
    setFlow(null);
    setAction(null);
    return false;
  };

  const swatchChoices = (): Choice[] => [
    ...SWATCHES.flatMap((name): Choice[] => {
      const found = colourIn(name);
      return found ? [{ id: name, label: name, swatch: toHex(found.colour), onPick: () => applyColour(found.colour, name, name) }] : [];
    }),
    ...(isWorn ? [{ id: "back", label: SWITCH_BACK, onPick: () => restoreColour(SWITCH_BACK) }] : []),
  ];

  const tourChoices = (): Choice[] =>
    (Object.keys(TOURS) as TourRoute[]).map((route) => ({
      id: route,
      label: TOURS[route].label,
      detail: TOURS[route].detail,
      onPick: () => startTour(route),
    }));

  const draftChoices = (draft: Draft): Choice[] =>
    (draft.remaining[0]?.group.options ?? []).map((option) => ({
      id: option.id,
      label: option.label,
      detail: option.detail,
      onPick: () => answerQuestion(draft, option.id, option.label),
    }));

  const choices = flow === null ? [] : flow.kind === "colours" ? swatchChoices() : flow.kind === "tour" ? tourChoices() : draftChoices(flow.draft);

  return {
    choices: isBusy ? [] : choices,
    action,
    offersPicker: flow?.kind === "colours" && !isBusy,
    isPlaying,
    start,
    handleTyped,
    previewColour: (hex) => {
      const colour = fromHex(hex);
      if (!colour) return;
      wear(wearTokens(colour), true);
      setIsWorn(true);
    },
    commitColour: (hex) => {
      const colour = fromHex(hex);
      if (colour) applyColour(colour, toHex(colour), toHex(colour));
    },
    clear: () => {
      setFlow(null);
      setAction(null);
    },
  };
}
