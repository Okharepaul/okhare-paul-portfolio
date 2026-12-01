import { describe, expect, test } from "vitest";
import { projectTypes } from "@/content/quote";
import { decodeDraft, draftFromHash, encodeDraft } from "@/lib/build";
import { isBuildComplete } from "@/lib/build";
import { SWATCHES, colourIn, contrast, fromHex, standOut, toHex, wearTokens, type Rgb } from "./colour";
import { NEW_DRAFT, TYPE_QUESTION, answerDraft, draftHref, draftQuestions, type Draft } from "./draft";
import { coloursDone, draftAsk, draftDone, tourDone, wantsColours, wantsDraft, wantsOwnColours, wantsTour } from "./abilities";
import { isSiteLink, parseInline, splitReply, toPlainText } from "./reply";
import { contact } from "@/content/home";
import { REPLY_TIME, TOURS, TOUR_SELECTORS, type TourRoute } from "./tour";

const hex = (value: string): Rgb => fromHex(value) as Rgb;
const DARK = hex("#171717");
const LIGHT = hex("#dedede");

describe("reading a colour", () => {
  test("takes a hex code in any of its forms, and nothing else", () => {
    expect(fromHex("#2f6fed")).toEqual({ r: 47, g: 111, b: 237 });
    expect(fromHex("2F6FED")).toEqual({ r: 47, g: 111, b: 237 });
    expect(fromHex("#26e")).toEqual({ r: 34, g: 102, b: 238 });
    expect(toHex({ r: 47, g: 111, b: 237 })).toBe("#2f6fed");
    for (const text of ["", "#12", "#12345", "blue", "#gggggg", "url(x)"]) expect(fromHex(text)).toBeNull();
  });

  test("finds the colour in what a visitor typed, by code or by name", () => {
    expect(colourIn("make it #2f6fed please")?.name).toBe("#2f6fed");
    expect(colourIn("2f6fed")?.name).toBe("#2f6fed");
    expect(colourIn("Try it in Teal")?.name).toBe("teal");
    expect(colourIn("my brand is a deep purple")?.name).toBe("purple");
    expect(colourIn("What does Paul build?")).toBeNull();
    // A word that only looks like a code is left alone.
    expect(colourIn("the decade ahead")).toBeNull();
  });

  test("offers swatches that are all colours it knows", () => {
    expect(SWATCHES.length).toBeGreaterThanOrEqual(5);
    for (const name of SWATCHES) expect(colourIn(name)?.name).toBe(name);
  });
});

describe("wearing a colour", () => {
  test("measures contrast as the standard does", () => {
    expect(contrast(hex("#000000"), hex("#ffffff"))).toBeCloseTo(21, 5);
    expect(contrast(DARK, DARK)).toBe(1);
  });

  test("leaves a colour alone when it already stands out, and moves it only as far as needed when it does not", () => {
    const blue = hex("#2f6fed");
    expect(toHex(standOut(blue, DARK, 3))).toBe("#2f6fed");
    expect(wearTokens(blue).dark.accent).not.toBe("#2f6fed");
    expect(wearTokens(hex("#22d3ee")).dark.accent).toBe("#22d3ee");
    const navy = hex("#1f3a8a");
    const lifted = standOut(navy, DARK, 3);
    expect(contrast(lifted, DARK)).toBeGreaterThanOrEqual(3);
    expect(contrast(lifted, DARK)).toBeLessThan(4.2);
  });

  test("keeps buttons visible and small text readable on both grounds, for any colour at all", () => {
    for (const colour of ["#000000", "#ffffff", "#171717", "#dedede", "#f25623", "#ffff00", "#1f3a8a", "#8a8a8a", "#00ff88"]) {
      const { dark, light } = wearTokens(hex(colour));
      expect(contrast(hex(dark.accent), DARK)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(hex(light.accent), LIGHT)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(hex(dark.text), DARK)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(hex(light.text), LIGHT)).toBeGreaterThanOrEqual(4.5);
      // Whatever is written on a button in the colour can be read as easily as any other text.
      expect(contrast(hex(dark.on), hex(dark.accent))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(hex(light.on), hex(light.accent))).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("wears the site's own orange exactly as the site does on its dark ground", () => {
    expect(wearTokens(hex("#f25623")).dark).toEqual({ accent: "#f25623", text: "#f25623", on: "#171717" });
  });
});

describe("the tour", () => {
  const routes = Object.keys(TOURS) as TourRoute[];
  const known = new Set<string>(Object.values(TOUR_SELECTORS));

  test("has a route for someone with a project and one for someone hiring", () => {
    expect(routes).toEqual(["client", "recruiter"]);
    for (const route of routes) expect(TOURS[route].stops.length).toBeGreaterThanOrEqual(5);
  });

  test("stops only at parts of the home page it knows, each once", () => {
    for (const route of routes) {
      const { stops } = TOURS[route];
      for (const stop of stops) expect(known.has(stop.selector)).toBe(true);
      expect(new Set(stops.map((stop) => stop.id)).size).toBe(stops.length);
    }
  });

  test("travels down the page, never back up it", () => {
    const order = Object.values(TOUR_SELECTORS) as string[];
    for (const route of routes) {
      const places = TOURS[route].stops.map((stop) => order.indexOf(stop.selector));
      for (let index = 1; index < places.length; index += 1) expect(places[index]).toBeGreaterThan(places[index - 1]);
    }
  });

  test("keeps every caption short, priceless and complete", () => {
    for (const route of routes) {
      for (const stop of TOURS[route].stops) {
        expect(stop.title.length).toBeGreaterThan(2);
        expect(stop.text.length).toBeGreaterThan(20);
        expect(stop.text.length).toBeLessThanOrEqual(300);
        expect(stop.text).not.toContain("£");
        expect(stop.text).not.toContain("undefined");
        if (stop.link) expect(isSiteLink(stop.link.href)).toBe(true);
      }
    }
  });

  test("promises the reply time the contact section promises, and names the form's own choice for a job", () => {
    expect(contact.copy).toContain("within two working days");
    expect(REPLY_TIME).toContain("within two working days");
    const last = TOURS.recruiter.stops[TOURS.recruiter.stops.length - 1];
    expect(contact.needs.some((need) => last.text.includes(need))).toBe(true);
  });

  test("ends each route on a way to get in touch", () => {
    for (const route of routes) expect(TOURS[route].stops[TOURS[route].stops.length - 1].selector).toBe(TOUR_SELECTORS.contact);
  });
});

describe("drafting a project", () => {
  /** Answers every question with its first option. */
  const finish = (draft: Draft): Draft => (draft.remaining.length === 0 ? draft : finish(answerDraft(draft, draft.remaining[0].group.options[0].id)));

  test("starts by asking what is being built, with the page's own options", () => {
    expect(NEW_DRAFT.remaining).toEqual([TYPE_QUESTION]);
    expect(TYPE_QUESTION.group.options.map((option) => option.id)).toEqual(projectTypes.map((type) => type.id));
  });

  test("asks only what the page cannot go on without, a handful of questions for any kind of project", () => {
    for (const type of projectTypes) {
      const questions = draftQuestions(type.id);
      expect(questions.length).toBeGreaterThanOrEqual(3);
      expect(questions.length).toBeLessThanOrEqual(6);
      expect(questions.every((question) => question.group.kind === "single")).toBe(true);
      expect(questions.every((question) => question.title.length > 0 && question.hint.length > 0)).toBe(true);
    }
  });

  test("ends, for every kind of project, with a build the page counts as complete", () => {
    for (const type of projectTypes) {
      const done = finish(answerDraft(NEW_DRAFT, type.id));
      expect(done.answers.type).toBe(type.id);
      expect(isBuildComplete(done.answers)).toBe(true);
    }
  });

  test("ignores an answer that is not one of the options", () => {
    expect(answerDraft(NEW_DRAFT, "a-castle")).toBe(NEW_DRAFT);
    const asked = answerDraft(NEW_DRAFT, "website");
    expect(answerDraft(asked, "not-an-option")).toBe(asked);
  });

  test("hands the page a link that carries exactly the answers given", () => {
    const done = finish(answerDraft(NEW_DRAFT, "mobile"));
    const href = draftHref(done.answers);
    expect(href.startsWith("/start-a-project#draft=d1.mobile.")).toBe(true);
    const code = draftFromHash(href.slice(href.indexOf("#")));
    const opened = decodeDraft(code ?? "");
    expect(opened?.type).toBe("mobile");
    // The page reads back the same picks (it also lists the questions left unanswered, as empty).
    expect(encodeDraft(opened ?? done.answers)).toBe(code);
    expect(encodeDraft(done.answers)).toBe(code);
    expect(isBuildComplete(opened ?? NEW_DRAFT.answers)).toBe(true);
  });

  test("the page turns away a draft link it did not make", () => {
    for (const code of ["", "d1", "d1.castle.big", "d2.website.size-one", "d1.website.not-real", "b1.website.2611-0473.20261121", "d1.website.<script>"]) {
      expect(decodeDraft(code)).toBeNull();
    }
    expect(draftFromHash("#build=d1.website")).toBeNull();
    expect(draftFromHash("#draft=d1.website")).toBe("d1.website");
  });
});

describe("asking for an ability in words", () => {
  test("each starts from a plain request", () => {
    for (const asked of ["wear my colours", "Make it blue", "turn the site teal", "try my brand colour", "change the colour"]) expect(wantsColours(asked)).toBe(true);
    for (const asked of ["switch back", "back to orange", "reset", "the original colours please"]) expect(wantsOwnColours(asked)).toBe(true);
    for (const asked of ["Take the tour", "show me round", "show me around", "walk me through the site"]) expect(wantsTour(asked)).toBe(true);
    for (const asked of ["Draft my project", "help me plan", "scope a project with me", "outline my build"]) expect(wantsDraft(asked)).toBe(true);
  });

  test("an ordinary question starts none of them", () => {
    for (const asked of ["What does Paul build?", "Has he designed a brand before?", "Which projects are live?", "Is he open to roles?", "How was this site made?"]) {
      expect(wantsColours(asked)).toBe(false);
      expect(wantsOwnColours(asked)).toBe(false);
      expect(wantsTour(asked)).toBe(false);
      expect(wantsDraft(asked)).toBe(false);
    }
    // A long message that happens to contain the words is a question, not a request.
    expect(wantsTour(`I took a tour of a factory once and ${"it was long ".repeat(8)}`)).toBe(false);
  });

  test("what is said afterwards names what happened and offers a next step", () => {
    expect(toPlainText(splitReply(coloursDone("teal"), true).body)).toContain("wearing teal");
    expect(splitReply(tourDone("client", 6), true).body).toContain("all 6 stops");
    expect(splitReply(tourDone("client", 2), true).body).toContain("2 of its 6 stops");
    expect(splitReply(tourDone("client", 0), true).body).toContain("could not start");
    expect(splitReply(tourDone("client", 6), true).followUps).toContain("Draft my project");
    expect(parseInline(splitReply(tourDone("recruiter", 6), true).body).some((run) => run.kind === "link" && run.href === "/cv")).toBe(true);
    const done = draftDone({ type: "mobile", choices: {} });
    expect(done).toContain("your mobile app");
    expect(done).not.toContain("£");
    expect(draftAsk(TYPE_QUESTION)).toContain(TYPE_QUESTION.title);
  });
});
