/**
 * What the assistant knows. Every line is put together from the copy the site
 * already shows (the content folder), so an answer can never say more than the
 * pages do, and a change to the copy reaches the assistant on the next build.
 *
 * Left out on purpose: the price list (it is for the owner's eyes; the page
 * shows no figure), the payment terms from the invoice, and the owner's email
 * address (the site never prints it whole).
 */
import { cv } from "@/content/cv";
import { about, contact, education, expertise, hero, journeyNote, modules, path, results, services, stack } from "@/content/home";
import { labComponents, labExperiments } from "@/content/lab";
import { projects, type Project } from "@/content/projects";
import { buildNotes, nextSteps, notListed, projectTypes, runningCostTerms, runningCosts } from "@/content/quote";
import { activeSocials, contactHref, hire, site } from "@/content/site";

const list = (items: readonly string[]): string => items.map((item) => `- ${item}`).join("\n");

const section = (title: string, body: string): string => `## ${title}\n${body}`;

/** The pages a reply may link to, with what each one holds. */
export const sitePages: readonly { href: string; holds: string }[] = [
  { href: "/", holds: "Home: who Paul is, services, stack, career path, results, selected projects" },
  { href: "/#about", holds: "About Paul" },
  { href: contactHref, holds: "The contact form (a message reaches Paul's inbox; he replies within two working days)" },
  { href: "/projects", holds: "Every project, as an index" },
  { href: hire.href, holds: "Build your stack: put a project together part by part and send it to Paul as a brief" },
  { href: "/meet-the-developer", holds: "Paul's story, chapter by chapter" },
  { href: "/cv", holds: "Paul's CV, printable" },
  { href: "/lab", holds: "The Lab: the site's own components taken apart, and experiments" },
  { href: "/privacy-policy", holds: "Privacy policy" },
];

function projectEntry(project: Project): string {
  const lines = [
    `### ${project.title} (${project.kind}, ${project.year})`,
    `Page: /project/${project.slug}`,
    `In one line: ${project.subtitle}. ${project.tagline}.`,
    typeof project.site === "object" ? `Live at: ${project.site.href}` : null,
    project.site === "soon" ? "Not public yet." : null,
    project.status ? `Status: ${project.status}` : null,
    project.notice ? `IMPORTANT, ${project.notice.title}: ${project.notice.text}` : null,
    project.summary ? `Summary: ${project.summary}` : null,
    project.story ? `Story: ${project.story}` : null,
    project.does?.length ? `What it does:\n${list(project.does)}` : null,
    project.solved?.length ? `What was solved:\n${list(project.solved)}` : null,
    project.results ? `Results: ${project.results}` : null,
    project.stack?.length ? `Stack: ${project.stack.map((group) => `${group.group}: ${group.items.join(", ")}`).join("; ")}` : null,
    project.stackNote ? `Stack note: ${project.stackNote}` : null,
  ];
  return lines.filter((line): line is string => line !== null).join("\n");
}

/** Everything the assistant may draw on, as one block of plain text. The same call always returns the same text. */
export function buildKnowledge(): string {
  return [
    section(
      "Who Paul is",
      [
        `${site.legalName}, known as ${site.name}. ${site.role}. Based in ${site.location.full}.`,
        hero.intro,
        about.lead,
        about.body,
        journeyNote,
        `CV profile: ${cv.profile}`,
        `Strengths:\n${list(cv.strengths)}`,
        `Interests outside client work:\n${list(cv.interests)}`,
      ].join("\n"),
    ),
    section("Services", services.map((service) => `- ${service.title}: ${service.copy}`).join("\n")),
    section("Areas of expertise", list(expertise)),
    section(
      "What Paul builds for clients",
      [
        hire.copy,
        ...projectTypes.map((type) => `- ${type.label}: ${type.detail}`),
        `Work outside those kinds is welcome too. Examples people ask for:\n${list(notListed)}`,
      ].join("\n"),
    ),
    section(
      "How working with Paul goes",
      [
        `Start on the page ${hire.href} ("Build your stack"): the visitor answers a few questions, sees their project laid out part by part, approves it and sends it to Paul. Or write through the contact form at ${contactHref}.`,
        ...nextSteps.map((step, index) => `${index + 1}. ${step.title}. ${step.detail}`),
        ...buildNotes,
        contact.copy,
      ].join("\n"),
    ),
    section(
      "Money",
      [
        "The site shows no prices, and the assistant has none. Price, dates and scope are confirmed in writing after a short call, before any work starts.",
        `Running costs (${runningCostTerms.heading}): ${runningCostTerms.lead}`,
        list(runningCostTerms.points),
        runningCostTerms.reason,
        ...Object.values(runningCosts).map((cost) => `- ${cost.title}: ${cost.note}`),
      ].join("\n"),
    ),
    section("Career", path.map((role) => `- ${role.dates}: ${role.title}, ${role.org} (${role.place}). ${role.description}`).join("\n")),
    section(
      "Education",
      [
        ...education.map((entry) => `- ${entry.year}: ${entry.credential}, ${entry.institution}. ${entry.topic}.`),
        `MSc modules:\n${modules.map((module) => `- ${module.title}: ${module.skills.join(", ")}`).join("\n")}`,
      ].join("\n"),
    ),
    section("Results, with figures", results.map((result) => `- ${result.figure} ${result.line}`).join("\n")),
    section("Skills and tools", stack.map((category) => `- ${category.name}: ${category.tools.join(", ")}`).join("\n")),
    section("Projects", projects.map(projectEntry).join("\n\n")),
    section(
      "The Lab (this website, taken apart)",
      [
        ...labComponents.map((component) => `- ${component.name} (${component.status}): ${component.what} ${component.how}`),
        ...labExperiments.map((experiment) => `- Experiment, ${experiment.name} (${experiment.status}): ${experiment.what}`),
        `This website: ${site.credits}.`,
      ].join("\n"),
    ),
    section("Pages you can link to", sitePages.map((page) => `- ${page.href} : ${page.holds}`).join("\n")),
    section(
      "Elsewhere",
      activeSocials.length > 0 ? activeSocials.map((social) => `- ${social.label}: ${social.url}`).join("\n") : "No public profiles listed.",
    ),
  ].join("\n\n");
}
