/**
 * The guided tour: the assistant walks a visitor down the home page, stopping
 * at the parts that matter to them. There are two routes, one for someone
 * with a project to build and one for someone with a role to fill.
 *
 * Every caption is put together from the site's own copy (the content
 * folder): Paul's words are quoted as his, and the counts and names are read
 * from the same lists the page shows. Nothing is said here that the page does
 * not say.
 */
import { about, contact, hero, journeyNote, path, results, selected, services, stack, stackTotal } from "@/content/home";
import { hire } from "@/content/site";

export type TourRoute = "client" | "recruiter";

export interface TourStop {
  id: string;
  /** The part of the home page this stop shows. */
  selector: string;
  title: string;
  text: string;
  /** Where the caption's button leads, on the stops that have one. */
  link?: { href: string; label: string };
}

export interface Tour {
  /** The words on the button that chooses this route. */
  label: string;
  /** What the route is for, under the label. */
  detail: string;
  stops: readonly TourStop[];
}

/**
 * The parts of the home page a stop may show, in the order they come down the
 * page. A tour always travels downwards: a test checks every route keeps this
 * order, so the page is never flung back and forth.
 */
export const TOUR_SELECTORS = {
  hero: 'section[aria-labelledby="hero-heading"]',
  intro: '[data-tour="intro"]',
  journey: "#journey",
  services: '[data-tour="services"]',
  hire: `#about aside[aria-label="${hire.label}"]`,
  skills: '[data-tour="skills"]',
  experience: '[data-tour="experience"]',
  results: '[data-tour="results"]',
  projects: "#projects",
  contact: "#contact",
} as const;

const sentences = (text: string): string[] => text.split(/(?<=\.)\s+/);
const quoted = (text: string): string => `“${text}”`;
/** "a, b, c and d". */
const listed = (items: readonly string[]): string => `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
/** "25% faster page loads at AXIG, from redesigned RESTful APIs." */
const resultLine = (index: number): string => `${results[index].figure} ${results[index].line}`;

const [latest, previous] = path;
/** The choice in the contact form that says the message is about a job, as the form words it. */
const HIRING_NEED = contact.needs.find((need) => need.startsWith("Hiring")) ?? "Hiring for a role";
/** The reply time the contact section promises, said about Paul rather than by him. */
export const REPLY_TIME = "He replies within two working days.";

export const TOURS: Readonly<Record<TourRoute, Tour>> = {
  client: {
    label: "I have a project",
    detail: "What he builds, what it looks like, and how to start.",
    stops: [
      { id: "hero", selector: TOUR_SELECTORS.hero, title: "The studio", text: `In Paul's words: ${quoted(sentences(hero.intro)[0])}` },
      {
        id: "services",
        selector: TOUR_SELECTORS.services,
        title: "What he takes on",
        text: `Four kinds of work: ${listed(services.map((service) => service.title))}.`,
      },
      {
        id: "hire",
        selector: TOUR_SELECTORS.hire,
        title: "Starting yours",
        text: `${quoted(hire.copy)} You put the project together part by part and send it to him as a brief.`,
        link: { href: hire.href, label: "Build your stack" },
      },
      { id: "results", selector: TOUR_SELECTORS.results, title: "What it achieved", text: `${resultLine(0)} ${resultLine(2)}` },
      {
        id: "projects",
        selector: TOUR_SELECTORS.projects,
        title: "The work",
        text: quoted(selected.intro),
        link: { href: "/projects", label: "All projects" },
      },
      { id: "contact", selector: TOUR_SELECTORS.contact, title: "Or just write", text: quoted(contact.copy) },
    ],
  },
  recruiter: {
    label: "I'm hiring",
    detail: "His background, experience, skills and results.",
    stops: [
      { id: "intro", selector: TOUR_SELECTORS.intro, title: "Background", text: quoted(sentences(about.lead).slice(0, 2).join(" ")) },
      { id: "journey", selector: TOUR_SELECTORS.journey, title: "The route here", text: quoted(journeyNote) },
      {
        id: "skills",
        selector: TOUR_SELECTORS.skills,
        title: "Skills",
        text: `${stackTotal} tools across ${stack.length} areas: ${listed(stack.map((category) => category.name))}.`,
      },
      {
        id: "experience",
        selector: TOUR_SELECTORS.experience,
        title: "Experience",
        text: `${path.length} roles. Now: ${latest.title}, ${latest.org} (${latest.dates}). Before: ${previous.title}, ${previous.org} (${previous.dates}).`,
      },
      { id: "results", selector: TOUR_SELECTORS.results, title: "Results", text: `${resultLine(4)} ${resultLine(0)}` },
      {
        id: "contact",
        selector: TOUR_SELECTORS.contact,
        title: "Getting in touch",
        text: `For a role, choose “${HIRING_NEED}” in the form. ${REPLY_TIME}`,
        link: { href: "/cv", label: "Open his CV" },
      },
    ],
  },
};

/** Each caption stays on screen this long before the tour moves on by itself. */
export const TOUR_STOP_SECONDS = 9;
