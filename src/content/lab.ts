/**
 * Lab copy. Each entry describes a component that is actually on the site,
 * and "How" says what the code in this repo does. The list was updated when
 * the site was rebuilt to the reference design, so it differs from the copy
 * doc where a planned component (SwarmField as the hero, TraceCursor,
 * RouteLines) was replaced. Verdicts are written after launch.
 */

export type LabDemo = "dither" | "journey" | "clock" | "counter" | "cursor" | "type" | "theme" | "assistant" | "rebuild" | "flight" | "colours" | "none";

export type LabComponent = {
  id: string;
  file: string;
  name: string;
  what: string;
  why: string;
  how: string;
  tags: readonly string[];
  demo: LabDemo;
  status: "Live" | "Planned";
};

export const labIntro = {
  heading: "Lab",
  copy: "This page takes the site apart, piece by piece. Each component gets a live demo, why it exists, how it works and an honest verdict. Experiments come after: ideas I haven't put in front of a client yet.",
  verdictPending: "Written after launch, once this part has been lived with.",
} as const;

export const labComponents: readonly LabComponent[] = [
  {
    id: "C—01",
    file: "components/hero/DitherHero.tsx",
    name: "DitherHero",
    what: "The dithered sphere behind the hero. It breathes, swells under the pointer and dissolves as you scroll.",
    why: "An identity made of two colours and one algorithm, with no image to download.",
    how: "Raw WebGL with no 3D library: a single full-screen triangle. A sphere whose surface is displaced by 3D noise is ray-marched, lit from its normal, then reduced to two colours with 8×8 ordered dithering. It pauses when off-screen and draws one still frame with reduced motion.",
    tags: ["WebGL", "GLSL", "Ray marching", "Bayer 8×8"],
    demo: "dither",
    status: "Live",
  },
  {
    id: "C—02",
    file: "components/home/Journey.tsx",
    name: "Journey",
    what: "A pinned scroll section: the route from Benin City to Salford on a dot globe, with a kilometre counter. The globe turns on its own and can be dragged round.",
    why: "My path told as a route, the thing I'm known for.",
    how: "A dot globe on a 2D canvas, built from a 5 KB land mask and projected orthographically. The route is a great-circle arc; scroll progress, pinned with GSAP ScrollTrigger on large screens, moves the traveller and turns the globe. The distance is computed from the coordinates.",
    tags: ["Canvas 2D", "GSAP ScrollTrigger", "Geodesy"],
    demo: "journey",
    status: "Live",
  },
  {
    id: "C—03",
    file: "components/shell/LiveClock.tsx",
    name: "LiveClock",
    what: "The UK clock in the hero's info bar.",
    why: "Tells visitors where I am and when I'll reply.",
    how: "Intl.DateTimeFormat fixed to Europe/London, so it moves between GMT and BST on its own. One timer, aligned to the start of each minute, updates the digits; the colon carries the seconds. Nothing runs in between.",
    tags: ["Intl API", "Timers"],
    demo: "clock",
    status: "Live",
  },
  {
    id: "C—04",
    file: "components/shell/Loader.tsx",
    name: "LoadCounter",
    what: "000 to 100 as the site loads, beside a small boot log, then the panel wipes away.",
    why: "Turns waiting into a moment.",
    how: "A GSAP timeline counts to 86 and waits there until the typefaces have loaded, then finishes at 100. The contents fly up, the panel clips away upwards and the hero's letters start. It plays once per visit and is skipped with reduced motion.",
    tags: ["GSAP", "Preloading", "clip-path"],
    demo: "counter",
    status: "Live",
  },
  {
    id: "C—05",
    file: "components/shell/Cursor.tsx",
    name: "Cursor",
    what: "A dot and a lagging reticle in place of the pointer, with labels and magnetic buttons.",
    why: "Makes navigation feel tactile and gives hints like \"View\" without adding words to the page.",
    how: "Two elements follow the pointer at different speeds with gsap.quickTo. Any element opts in with data-cursor=\"Text\" or data-magnetic. Touch devices and reduced-motion visitors keep the system cursor.",
    tags: ["GSAP quickTo", "Data attributes"],
    demo: "cursor",
    status: "Live",
  },
  {
    id: "C—06",
    file: "components/ui/primitives.tsx · components/shell/Motion.tsx",
    name: "Kinetic type",
    what: "Headings arrive letter by letter, and their weight thickens as the pointer gets closer.",
    why: "Gives the typography depth without images: the text itself is the interactive element.",
    how: "Each heading is split into words and masked letters on the server, and GSAP raises the letters into place. For the weight, the distance from the pointer drives each letter's variable-font weight axis; the loop stops as soon as nothing is moving. The full text stays available to screen readers.",
    tags: ["GSAP", "Variable fonts", "requestAnimationFrame"],
    demo: "type",
    status: "Live",
  },
  {
    id: "C—07",
    file: "components/shell/ThemeToggle.tsx",
    name: "NightShift",
    what: "Light and dark themes with a single switch.",
    why: "Comfort, and it shows craft.",
    how: "The site has two colours, an ink and a paper; the switch swaps them. The View Transitions API opens the new theme as a circle from where you clicked. The choice is saved in your browser and applied before first paint.",
    tags: ["View Transitions API", "CSS"],
    demo: "theme",
    status: "Live",
  },
  {
    id: "C—08",
    file: "components/assistant/AssistantPanel.tsx",
    name: "Ask Okhare",
    what: "An AI assistant on every page that answers questions about my work, my projects and how a build goes.",
    why: "Clients and recruiters get answers without reading everything.",
    how: "On the server, the site's own copy is assembled into the model's instructions, so it can only answer from what the pages say; the price list never reaches it. The answer streams back as it is written and is laid out as text, lists and links to this site, never as HTML. The key stays on the server, behind a rate limit, and no conversation is stored.",
    tags: ["TypeScript", "Claude API", "Streaming", "Prompt caching"],
    demo: "assistant",
    status: "Live",
  },
  {
    id: "C—09",
    file: "components/rebuild/director.ts",
    name: "Rebuild",
    what: "Ask the assistant for something cool and a team of cursors takes this page apart and rebuilds it in front of you, top to bottom.",
    why: "It shows how a page is put together better than a paragraph could, and it is fun.",
    how: "Nothing is a recording. The script reads the live page as layers (frames, words, pictures, controls), hides them, and brings each back in turn: a selection box dragged out, then the words typed along their lines or the picture opened from its middle, using only visibility and clip-path, so the page's own content is never touched. Fourteen cursors on springs are drawn on one canvas; work is shared out a screen at a time and squeezed to a time budget. Escape ends it and the page is exactly as it was. Skipped when your device asks for less motion.",
    tags: ["Canvas", "clip-path", "TypeScript"],
    demo: "rebuild",
    status: "Live",
  },
  {
    id: "C—10",
    file: "lib/flight/flight.ts",
    name: "In 3D",
    what: "The assistant itself, in three dimensions: it lifts out of its mark and the chat box goes with it. You go on talking to it there, and play with it as you do, until you ask for the usual chat box back.",
    why: "A mark you can watch turn in space is one you remember. And it is nice.",
    how: "Its mark is nine dots; given depth that is a cube of twenty-seven, the orange one at its heart, with rings of dust that trail behind it as it moves. There is no 3D library. Plain functions turn a moment, or a held state, into where every dot is on the screen: a curve through waypoints for the path, three rotations, and a perspective divide. Drag it and it turns, and keeps the speed of your hand when you let go, easing back to a slow idle spin; click and it eases between a cube, a ball and an opened cube; scroll or pinch and it comes closer. Arriving, being held and leaving each hand over at the same place, size, angle and speed, so no join shows. The dots are drawn as squares on a canvas, farthest first. The conversation sits beneath it, the same one as in the panel, and the body quickens while an answer is on its way. While it is out the page behind is blurred, the blur spreading from the mark and draining back into it, and the body and the conversation turn to glass. Escape or Back to chat box returns it to its mark.",
    tags: ["Canvas", "3D maths", "TypeScript"],
    demo: "flight",
    status: "Live",
  },
  {
    id: "C—11",
    file: "lib/assistant/colour.ts",
    name: "Wear my colours",
    what: "Name a colour to the assistant and the whole site wears it in place of its orange, on both themes.",
    why: "A design system is only real if one change runs through everything. This lets you make the change yourself.",
    how: "The site already takes its accent from a handful of tokens. For each of the site's two grounds, the script moves your colour only as far as needed to reach 4.5:1 contrast with it, and writes button labels in the ground's own colour, so any colour at all stays readable. It hands them to the stylesheet as custom properties and sets one attribute; the change opens as a circle with the View Transitions API. Switching back removes them.",
    tags: ["CSS custom properties", "Contrast maths", "View Transitions API"],
    demo: "colours",
    status: "Live",
  },
];

export type LabExperiment = {
  id: string;
  name: string;
  status: "Ongoing" | "Stable" | "Archived";
  what: string;
  tags: readonly string[];
  /** What the figure is waiting for, when there is nothing to show yet. */
  awaiting?: string;
};

export const labExperiments: readonly LabExperiment[] = [
  {
    id: "E—01",
    name: "Swarm sandbox",
    status: "Ongoing",
    what: "The full dissertation demo: add drones, block a point, watch the swarm re-route.",
    tags: ["WebGL", "Reinforcement learning"],
  },
];
