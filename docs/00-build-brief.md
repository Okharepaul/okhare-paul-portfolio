# Okhare Paul — Personal Portfolio Website: Build Brief (living doc)

Kept in the project so the build session's decisions sit next to the code.
Source of truth for copy: "Okhare Paul — Website Copy, Page by Page" (17 Nov 2026).

## Status
- First build (17 Nov 2026): reference structure with an original design layer (swarm hero, flight chart, orange band).
- **Rebuild (17 Nov 2026):** Paul asked for the reference (christendijoux.com) matched exactly in design,
  structure, animation and loader, with his own content, as the base to edit from.
- **Edit round 1 (17 Nov 2026):** Paul's first corrections on top of the rebuild. See "Edit round 1" below.
- **Edit round 2 (17 Nov 2026):** the "hire me" button. **Edit round 3 (19 Nov 2026):** project thumbnails
  and screen recordings. **Edit round 4 (19 Nov 2026):** dot hover, the project reel, the home five.
  **Edit round 5 (19 Nov 2026):** the page transition and the project stack, after vanholtz.co.
  **Edit round 6 (19 Nov 2026):** the 3D arrival (first screen only). **Edit round 7 (19 Nov 2026):** Start a
  project, the estimator. **Edit round 8 (19 Nov 2026, current):** Meet the developer, the lit portrait.
  Each has its own section below.

## Run it
- `npm run dev` — dev server (preview entry `okhare-paul`, port 3500).
- `npm run build` then `npx next start -p 3510 -H 0.0.0.0` — production (preview entry `okhare-paul-prod`).
- `npm test` · `npm run lint` · `npm run typecheck`.
- `node scripts/build-land-mask.mjs` — regenerates the globe's land mask (only if the globe data needs changing).
- `node scripts/build-project-media.mjs` — rebuilds the project thumbnails and recordings in `public/projects`
  from the originals (needs ffmpeg). See "Edit round 3".

## How it was matched
Measured from the live reference: layout recipes, type sizes, spacing, timings and easings. Everything is rebuilt in
this repo's own code. No reference code, text, images or shaders were copied; every image here is drawn in code.

### Stack
Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · GSAP (ScrollTrigger, CustomEase) · Lenis · raw WebGL.

### Type
Big Shoulders Display (display, variable weight), Geist (body), Geist Mono (labels), all SIL OFL, as on the reference.
Unbounded 900 is used only for the wide hero wordmark (the reference uses a wordmark image there).

### Colour
Two-colour system like the reference: an ink ground and a paper foreground, everything else an opacity of paper.
- Dark: ink #171717, paper #DEDEDE. Light: swapped. The DK | LT switch sits where the reference has its FR | EN switch.
- Orange #F25623 is the single accent. Since edit round 1 it is used more freely: see "Edit round 1".
- #4D4D4D is in the palette but currently unused; hairlines are paper at 12% / 28%.

### Motion (reference timings)
- Loader: boot log + counter 000 → 86 (0.9s), waits for fonts, → 100 (0.5s); contents fly up; panel clips away upwards (1.1s).
- Letters: rise from a mask, 1.15s `expo.out`, 0.022s stagger; hero letters start when the loader lifts.
- Proximity weight: letter weight follows the pointer (hero 250–800, footer name 120–900).
- Hero items: 3D arrival since edit round 6. Blocks: fade up 40px, 0.9s `power4.out` on scroll; on a page's first screen they take the 3D arrival.
- Scroll-lit lead paragraph (0.38 → 1 opacity per word), counters with leading zeros.
- Marquee band driven by scroll velocity (speed, skew, direction).
- Pinned journey globe and pinned horizontal projects track (large screens).
- Page transitions: replaced in edit round 5 (elements leave, the ground closes, the next page opens).
- Custom cursor: dot + lagging reticle, `data-cursor` labels, `data-magnetic` buttons.
- Reduced motion: all of the above switch off and content simply shows.

## Where it still differs from the reference
- **Not built:** the star-hunt easter egg and mini-game, the Konami "negative mode", the chatbot ("Ask Okhare" is
  planned), the cookie banner (this site sets no cookies), the mobile pixel "Read more" expander, and the search and
  language filter on the project index.
- **Content-driven differences:** the hero's second line cycles through four words (the reference has three fixed
  lines); the contact form keeps the extra fields from the copy doc (what you need, budget, timeline); project
  figures are procedural drawings until real screens are supplied.
- **Lab copy** was updated to describe what is on the site now (DitherHero, Journey globe, Cursor, Kinetic type), so
  it no longer matches the copy doc's SwarmField / TraceCursor / RouteLines entries. The swarm lives on in the Lab
  sandbox and the Swarm Routing case study.
- New sentences not in the copy doc: the hero strip line, the journey note, the "Let's talk" contact sub-heading.

## Edit round 1 (17 Nov 2026)
What Paul asked for, and how each was done.
- **Nav spacing:** the number and the label sit 12px apart. (The old gap never applied: the link carried two
  `display` classes.)
- **More orange:** the hero's cycling line is outlined in orange; "See projects" is the orange button (`.btn-accent`);
  "Paul" is orange in the header, the hero info bar, the hero wordmark and the footer name. Also orange: nav and
  section numbers, registration crosses, the marquee stars, result numbers, list numbers, text selection, the Lab
  button, hover states on project cards and the "next project" band.
  - `--accent` is the brand orange for fills and large type. `--accent-text` is for small orange text: the brand
    orange on dark, a deeper #B03A12 on the light theme, because #F25623 on #DEDEDE is only 2.6:1.
- **Globe:** turns on its own, can be dragged (mouse or finger, with momentum), and swings back to follow the route
  whenever scroll moves the traveller. Land around Nigeria and the British Isles, plus a scatter of other dots, is
  orange. The route now starts in **Benin City, Edo** (where Paul is from); the BEng in Ado-Ekiti stays in the copy.
- **Service pictures:** Paul's four images, backgrounds removed (`public/services/*.webp`). The two line-art ones
  (AI head, cloud globe) are stored as a shape only and painted in the foreground colour, so they suit both themes.
  Paul listed the 4th image twice (web and brands); the unused 3rd image (orange figure) was used for brands.
  Paul confirmed the orange figure for brands (17 Nov 2026).
  **Owner still to confirm he holds the rights to these four images before launch.**
- **Dot reveal:** each service picture resolves out of the hero's 9px dots as it scrolls into view (`DotImage`).
- **Selected projects:** figures rest as coarse pixels and resolve on hover/focus, breaking up again on leave
  (`PixelFigure mode="hover"`); on touch screens they resolve while on screen.
- **Dots across the site:** `DotField` puts drifting clusters and scatters of the hero's dots behind the About
  heading, each service picture, Skills, Experience, Results, the Projects intro, the Lab band, Contact and the head
  of every inner page.
- **Experience:** every role lists the skills applied. **Education:** six MSc modules with what each covered.
  The skill lists were written from Paul's dictation and the copy doc; **owner to strike anything that does not apply.**
  "PySkate" in the dictation was taken to mean scikit-learn.
- **Projects (12, Paul's order):** Swarm Routing, Obsiryn, AXIG, Pod, Gilmore, Datum, Jerrie Bones, Nova Adeyemi,
  Mary & Paul, Delivery Drone, Mini Bank, E-commerce App. Home page shows Pod, Nova Adeyemi, Jerrie Bones, Gilmore,
  Obsiryn, and Datum (added 19 Nov 2026 at Paul's request; the footer's project links follow the same list).
  Beeshop and Trading Systems were dropped from the list; Lumora is now Gilmore.
  - Thumbnails: put the file in `public/projects/` and set `thumb` on the entry in `src/content/projects.ts`.
  - The new entries carry one honest line each. Gilmore, Datum and Jerrie Bones are labelled "Studio project" until
    Paul says which are client work.
- **Favicon:** the mark alone, no box: black when the browser is in light mode, light gray in dark mode.
- **Meet the developer:** an orange button under the About text, leading to `/meet-the-developer` (a holding
  page then; built in edit round 8).

## Edit round 2 (17 Nov 2026): the "hire me" button
Paul asked for a button that takes visitors to a "let me build your website / store / app" page, placed at
strategic points first; the page itself comes later. Wording and link live in `hire` in `src/content/site.ts`
(label "Start a project", `/start-a-project`, a holding page that is not indexed and points to the contact form).
Placements:
- Header, right of the nav (screens 1280px and wider) and at the top of the mobile menu.
- Hero card: a line under the two buttons ("A website, store or app to build? Start a project").
- A full-width band (`HireBand`: "Let me build yours") straight after the four services on the home page, under
  the list on the project index, and at the end of every case study before "Next project".
- Contact section, under the intro text. Footer, under the site description.
The label, the band heading and its sentence are new copy, not from the copy doc: owner to edit freely.

## Edit round 3 (19 Nov 2026): project thumbnails and screen recordings
Paul asked for the thumbnails and videos made in his other project chats to be collected, attached to the home
page cards, played on each project page where the picture was, and shown on every row of the full list.
- **Originals:** copied (not moved) from each project's `showcase` folder into
  `Downloads\Project Thumbnails and Videos\<Project>` — Datum, Gilmore, Jerrie Bones, Mary & Paul, Nova Adeyemi,
  Obsiryn, Pod App, Pod Website. 45 files, every size and version that existed.
- **Web copies:** `scripts/build-project-media.mjs` writes three files per project into `public/projects`:
  `<slug>.webp` (thumbnail, 1600px), `<slug>.mp4` (whole recording, 1080p) and `<slug>-preview.mp4` (540p, starts
  after the recorded site's loading screen). 28 MB in all. Where a project had two recordings, the newer
  20-second one (with the cursor) was used. Nova Adeyemi has two thumbnails; the plain portrait is used, the
  helmet "burn" version is in Downloads.
- **Home page cards:** each of the six shows its thumbnail, pixelated at rest and sharp on hover, as before.
- **Project page:** the recording plays in place of the picture: silent, looping, only while on screen, with a
  Play / Pause button and a progress line. It waits to be played when the visitor has reduced motion on. The
  frame is never wider than lets the whole 16:9 recording fit on screen. Phones get the lighter 540p copy.
- **Full list (/projects):** every row has a picture column. With a mouse the clip plays over the thumbnail while
  the row is hovered or focused; on touch screens it plays for five seconds when the row reaches the middle of
  the screen (it starts unasked, so it must stop by itself). One clip runs at a time, nothing downloads until
  it plays, and it stays still with reduced motion or data saving on. Projects with no media yet keep their
  code-drawn plate. Below 1280px the Focus column is hidden, below 1024px the Year column too.
- **Pod is now two entries:** Paul supplied separate media for the app and the website, so "Pod Website" was
  added after "Pod" (13 projects). **Owner to confirm, or say to fold it back into one Pod entry.**
- **Still no media:** Swarm Routing (live demo instead), AXIG (diagrams), Delivery Drone, Mini Bank,
  E-commerce App.
- To add or replace media: put the files in a folder under the originals folder, add a line to `MEDIA` in the
  script, run it, and set `thumb`, `video`, `preview` on the entry in `src/content/projects.ts`.

## Edit round 4 (19 Nov 2026): dot hover, the project reel, the home five
Paul's corrections after seeing round 3. Where this section and round 3 disagree, this one is current.
- **Cursor:** on the light theme the ring round the cursor is the brand orange (2px, not blended; when it grows
  to show a word it fills orange). The dark theme is unchanged.
- **Home page projects:** exactly five, in Paul's order: Pod Website, Nova Adeyemi, Gilmore, Jerrie Bones,
  Mary & Paul. (Pod the app, Obsiryn and Datum left the home page; they are still in the full list.)
- **Hover effect (`DotThumb`):** the coarse pixel blocks are gone. At rest each thumbnail is a halftone on the
  site's 9px dot lattice, in the foreground colour with a few orange dots; the dots draw whichever of the
  picture's tones is rarer, so pale and dark designs both stay mostly open ground. On hover or keyboard focus a
  wave crosses the picture from where the pointer came in: each dot swells into a square of the picture's
  colour, then gives way to the picture. Leaving runs it backwards (0.9s each way). On touch screens it resolves
  while the card is on screen. Pictures are fetched only as they come near the screen.
- **Full list:** E-commerce App removed (12 projects). The education section still mentions the module.
- **Swarm Routing thumbnail:** a still of the live demo on its own project page, taken in the browser
  (`public/projects/swarm-routing.webp`; a PNG copy is in the Downloads folder under "Swarm Routing"). It has no
  recording; the project page still shows the live demo.
- **The project reel (`ProjectReel`):** the rows with a small picture beside the name are replaced. Each project
  is now a large framed picture and its words, in three arrangements taken in turn (picture left, picture right,
  picture centred). As an entry scrolls in, the picture is uncovered from one side and resolves out of dots; it
  drifts slightly against the page; a giant outlined number drifts behind. The title reaches over the edge of
  the picture and stays readable on any picture and either theme (it is drawn in "difference"). Hover or focus
  plays the clip, tints the frame orange and nudges the arrow. On phones the entries stack, the pictures still
  resolve from dots, and the five-second clip rule from round 3 still applies. With reduced motion nothing
  moves and everything is simply shown. Projects with no picture (AXIG, Delivery Drone, Mini Bank) show their
  code-drawn plate in the same frame.
- **Pod stays as two entries** (Paul put "Pod Code Base website" first on the home page).

## Edit round 5 (19 Nov 2026): page transition and project stack, after vanholtz.co
Paul sent vanholtz.co and asked for its page transition exactly, and for the full project list to come out the
way that site's hero titles do, in type that suits this site, with thumbnails on hover only. The reference was
studied for its motion (angles, timings, easing curves, order of events), read from its live styles and measured
in the browser; everything here is this site's own code, text and pictures. Where this section and round 4
disagree about the full list, this one is current.
- **Page transition (`PageTransition`, replaces the rising panel):** on a link to another page, what is on screen
  leaves first, each kind of thing in its own way: pictures settle back to 90% and fade (1s, ease 0.23, 1, 0.32,
  1), headings slide 50px left and fade, lines of text swing shut on their left edge (35 degrees) and fade. The
  ground colour closes over the page in the last half second, the page changes at one second, and the ground
  opens again in half a second while the new page's own entrances play. The header stays where it is throughout.
  A case study's picture has a cover that shrinks away to the top as the page arrives (0.7s after 0.3s) and comes
  back down as it leaves. Reduced motion: links simply navigate.
- **Project stack (`ProjectStack`, replaces the reel from round 4):** the twelve titles as one tall list seen in
  perspective (`perspective: 100vw`, 400vw on phones). Each title is a plane hinged on its right edge and swung 45
  degrees away, right-aligned, with its number and year and an orange slash beside it. Type: Unbounded 900, the
  wide face already used for the hero wordmark, at 9.6vw (7.4vw from 768 to 1320px, 13vw on small phones).
  - Arriving: the whole stage drops in from above (2s) while each title swings open from 100 to 45 degrees,
    bottom title first, top title last (starts spread from 0.2s to 0.9s).
  - Hover or keyboard focus: the title turns to 35 degrees and empties to an outline.
  - Choosing one: it turns face-on as an outline; a quarter second later the others swing shut to 114 degrees and
    fade, bottom first; at 1.25s the chosen title shrinks to 70% and fades; the stage lifts a quarter of the
    screen; the case study arrives at 2s. Measured against the reference, the two logs agree to within a frame.
  - Leaving by any other link: the same cascade in half the time, inside the standard one-second exit.
- **Thumbnails on hover only (`StackPreview`):** nothing shows until a title is hovered or focused. Then its
  picture swings in beside the list, hinged on its left edge to mirror the titles and level with the title that
  called it; it resolves out of the site's dots, and its clip starts once it has. The page's own heading steps
  back while a picture is showing. Large screens only; on phones the list has no pictures.
- **Page head:** the big "Index" title, label and counters now sit in a column pinned beside the stack (above it
  on small screens), so the stack is the first thing on the page.
- `scripts`, media files and the home page are unchanged.

## Edit round 6 (19 Nov 2026): the 3D arrival
Paul liked round 5 and asked for the arriving page to match it: elements should "come up into the screen" from
depth, the way the stack's titles are tilted and swing. The first version applied it to scrolling as well; Paul
corrected that the same day: **3D on arrival only, scrolling exactly as it was before.** What follows is the
corrected state.
- **The pose (`src/lib/entrance.ts`):** an arriving element starts unseen, 140px back in the screen and tilted
  away on one edge. Wide things (a line, a row, a heading) lie back 72 degrees on their bottom edge and stand up.
  Tall or boxy things (pictures, cards) are doors: hinged on the side nearer the edge of the screen, swung 68
  degrees away. Each rises in 1.5s (ease 0.22, 1, 0.36, 1), one after another (0.07s apart, less when many).
- **What gets it (`Motion.tsx`, `arriveAndReveal`):** only what is on the first screen as a page arrives: the
  marked blocks there, every other picture and line of text there (found automatically), the hero's items, and
  first-screen headings, which tip up while their letters rise. After a change of page it waits a third of a
  second, until the ground has opened, so it is seen.
- **Scrolling is as it was before this round:** below the first screen, marked blocks (`.reveal`,
  `data-reveal`) fade up 40px in 0.9s (`power4.out`) as they come into view, headings only have their letters
  rise, and everything else is simply there. Nothing tilts on scroll.
- **Left out on purpose** (`data-enter="none"`): the hero (its items have the same arrival, timed to the loader),
  the journey globe, the marquee band and the project stack, which run their own motion.
- Reduced motion: nothing is tilted or hidden. Print: everything is shown flat.
- Safeguards: the page is kept unseen for the few frames before the poses are set, so a hard reload never shows
  it flat first; a click away mid-arrival finishes the arrival on the spot before the exit starts; and if any of
  the wiring fails, everything is simply shown. Anything inside a Suspense boundary needs `data-enter="none"`
  (the CV's print button has it), because React claims it later than the rest of the page.

## Edit round 7 (19 Nov 2026): Start a project, the estimator
The holding page at `/start-a-project` is now a guided estimate. Asked for by the owner: step by step, first
"what are we building?", then the questions that kind of project needs, ending in an itemised estimate in pounds
that looks like the site, says what each line covers and why it is charged, and sets the running costs apart.

- **Flow (`components/start/QuoteWizard.tsx`):** one question per screen. Six kinds of project (website,
  e-commerce store, web application, AI automation, chatbot, brand & design); each has its own size and feature
  questions, then the shared ones (look, launch, timeline). A receipt beside the questions gains a line with
  every answer and the total counts up. The last answer plays a four-line "building" beat, then the estimate.
- **Motion:** a question's words stand up from their bottom edge and its tiles swing in like doors from the side
  being headed towards (the page-arrival pose, reused); the old question leaves the other way. Tiles lean
  towards the pointer and flood with the foreground colour from the point pressed. Receipt rows slide in and a
  changed price flashes orange. The estimate is uncovered from the top like paper from a printer. Reduced
  motion: none of it; the building beat is skipped.
- **The estimate (`QuoteSheet.tsx`):** the site's inverted band with the logo and "Estimate" + number
  (`OP-EST-YYMM-NNNN`), who it is for (typed by the visitor, optional), every line with "covers" and "why",
  subtotal, priority surcharge, total in the orange block, the 60/40 payment split, the visitor's answers, notes
  and sign-off. "Save as PDF" prints only the sheet, on white. "Send it to Paul" posts the estimate as text to
  the existing contact endpoint; while that is not connected it says so and offers the same text as an email.
- **"Yours to own" (the running-costs panel):** the owner's rule, stated on every estimate inside a dashed orange
  border: the price is for the work; domains, hosting beyond a free plan, payment fees, AI usage and anything
  else that renews or bills by use are paid by the client direct to the provider, in the client's name, with
  nothing added. Which costs are listed depends on the answers.
- **Where the prices come from (`content/quote.ts`):** the owner's invoice OP-2611-0473 is the only price list he
  has issued. Figures marked `INVOICE` are taken from it unchanged (the store's core lines, brand kit £250,
  admin dashboard £350, launch support £250, the 60/40 split). Everything marked `DRAFT` was scaled from those
  by the build session and **needs the owner's confirmation**: all website, web application, automation and
  chatbot figures, the size multipliers, the feature add-ons, signature motion £350, copywriting £200, the £100
  set-up fee, priority +20% and the 30-day validity. The store answers that match the invoice reproduce its
  total less the domain line (£3,525), which a test pins.
- **Not used from the invoice:** the client's name, the referrer's name and the bank details. None of them is on
  the site or in the code.
- **Engine (`lib/quote.ts`, tested):** pure functions. Until a size is chosen a project is priced at its
  smallest, so the running figure starts at the tile's "From" price and only grows. Scaled prices round to £5.
- Phones: the question list collapses to the progress bar, tiles become a list, the action bar is pinned with the
  running figure above the buttons, and each line of the estimate becomes a slip (number and price, then the
  work across the full width). Checked at 1440, 375 and 320 wide, both themes; print checked by applying the
  print rules on screen, not through a real print dialog.

## Edit round 8 (19 Nov 2026): Meet the developer, the lit portrait
The holding page at `/meet-the-developer` is now the real page. Asked for by the owner: the portrait from his
"Hero image replacement sources" chat as the centre of attraction, the "video" of the light going round playing
on load, a hint that the pointer steers the light, the best motion on the site, in the site's own look.

- **Where the portrait comes from:** the owner's own artifact "Light control portrait" (claude.ai, 19 Nov 2026):
  61 photographs of one sitting, 696 x 864, the light 6 degrees further round in each (-180 behind, 0 in front,
  +180 behind again). They are in `public/portrait/f00.webp` to `f60.webp` (converted from the artifact's JPEGs,
  1.7 MB in all). **The chat itself could not be opened** (it needs a claude.ai sign-in in the browser pane), so
  the original video file was not used: the opening "video" is these same frames played in order. **The owner
  confirmed the same day that the frames are the right source.**
- **The interaction (`components/meet/LightPortrait.tsx`, maths in `lib/portrait.ts`, tested):** as in the
  owner's prototype. The pointer's place across the portrait sets the light between -150 and +150 degrees
  (edges behind, centre in front); it follows a hand at rate 5.5 and falls back at 1.6; neighbouring frames are
  cross-faded on a canvas. Added here: on load the light goes once round (6.4s); left alone it falls back behind
  the sitter and then circles slowly (20s a turn, lingering in front); a finger drags it (the page still scrolls
  up and down over the picture); the left and right arrow keys move it and Home/End put it behind (the picture
  is a slider for assistive technology, and holds still while it has keyboard focus); the frame leans a little
  towards the pointer. Phones load every second frame (31) and visitors who ask for less data every third; the
  cross-fade covers the gaps.
- **What shows where the light is:** a small orange lamp on a dashed ring under the bust (it passes behind the
  picture when the light is behind), and a readout above the picture ("Front left -048").
- **One lamp lights everything:** the name is set either side of the portrait, OKHARE tucked over its left edge
  and inverted where it crosses it, PAUL in orange. Each letter is filled as far as the lamp reaches it and is
  an outline otherwise, so with the light behind the sitter the name is an outline like the silhouette.
- **The story (wide screens, motion allowed):** the portrait is pinned. As the page scrolls it slides from the
  middle to the left, the name parts and leaves, and five chapters pass on the right: the engineer, the
  researcher, the developer, the founder, the designer. Each holds the light at its own angle (-108, -66, -30,
  0, +54), so the light comes round the face as the story is read; it glides between chapters. The prologue
  before them (-138) is nearly a silhouette. The picture can still be steered by hand at any point.
- **Phones and tablets:** portrait first (it plays and can be dragged), then the name, then the chapters, each
  with a small still of the portrait lit at its angle. Nothing is pinned.
- **Reduced motion:** the portrait stands lit from the front, pinned on the left on wide screens with the name
  in the right column; it still answers the pointer and the keys, without easing. Nothing plays on its own.
- **Below the story:** "How I work" (the CV's three strengths), "Off the clock" (the CV's interests), "On paper"
  (the CV's profile line, the profile box, the resume buttons), then the hire band.
- **Copy (`content/meet.ts`):** the copy doc has no page of this name. Every sentence about the owner is taken
  unchanged from copy already on the site (About, the path, the CV page). Composed for this page, for the owner
  to reword: the chapter titles, "In a different light", "How I work", "Off the clock", "On paper", the hints
  under the portrait and the page description. The interests were already on the CV page; they are the only
  off-duty facts on the site and nothing was added to them.
- The page is now indexed and in the sitemap; the header's "About" is marked current on it.
- In the markup the heading comes before the portrait, so a keyboard or screen reader meets it first; the
  stylesheet puts the portrait first on phones and lifts the words above the pinned portrait on wide screens.
- **Checked (production build, Chrome):** 1440, 1024, 768, 375 and 320 wide, both themes, no sideways scroll; a
  first visit (with the loader) and arriving by the About button; the scroll hand-off and each chapter's light;
  pointer, touch-style and keyboard steering; reduced motion (simulated); console clean. Lighthouse on a phone
  profile: accessibility 97, best practices 100, SEO 100 (the misses are the header's theme switch and words
  that are dim until scrolled to, both site-wide). 158 tests, typecheck and lint pass; a code review found
  nothing critical and its findings were fixed. **Not checked:** a real phone, Safari or Firefox, a real
  screen reader, and loading speed (Lighthouse performance was not run).

### Round 8, owner's corrections (19 Nov 2026, same day)
Paul liked the page and changed two things. This is the current state and replaces what is said above where they differ.
- **The light at rest:** after the opening pass the light no longer circles and no longer falls back to the
  silhouette. The opening pass brings it from behind, round the left to the front, a little past it (+30) and
  back to rest in front (5.6s). From then on it stays in front and only drifts a little to the left and a little
  to the right (up to 9 degrees: a slow swing with a smaller, quicker one on top), "to make it look like the
  picture is actually alive"; the frame turns a touch with it. Letting go of the portrait returns it to the
  front. Held at a chapter's angle it drifts half as much. Reduced motion: no drift.
- **The ring and lamp:** shown for the opening pass only. They fade as the light settles and are not shown
  again (not while steering, not in the chapters); Paul found them unprofessional as a permanent feature. The
  readout above the picture stays.

### Round 8, second corrections (19 Nov 2026, same day)
Paul changed the light again. **This is the current state** and replaces the first corrections and the original
description where they differ.
- **The name is not lit.** OKHARE and PAUL are solid, in the page's colour and the accent, whatever the light
  does. (OKHARE is still tucked over the picture's edge and inverted where it crosses it; letters still thicken
  near the pointer, as on the home page.) The per-letter lighting was removed from the code.
- **At the top of the page the light circles the portrait continuously** (`LightPortrait`, 9s a turn, lingering
  in front and hurrying round the back), starting from behind as the picture opens. The ring and lamp show for
  the first turn only, then go for good.
- **Once the page is scrolled** (more than 24px) the circling stops and the portrait is simply lit from the
  front: "how it should look like in the end". It keeps a small drift (half of the 9 degrees) so it is not frozen.
- **While the page is moving the light is thrown aside by the scroll** (`scrollSwing` in `lib/portrait.ts`, driven
  from `MeetScene`): right when scrolling down, left when scrolling up, further the faster the scroll (up to
  150 degrees), and back to the front as the page comes to rest. This applies on phones too, while the portrait
  is on screen.
- **Gone with this:** the chapters no longer hold the light at their own angles, so their "Light -108" notes,
  the "keep scrolling" line and the small lit stills on phones were removed. The portrait's caption still names
  the chapter being read, and its number still lights up.
- Reduced motion: unchanged (lit from the front, nothing moves on its own).

### Round 8, third correction (19 Nov 2026): the light must move smoothly
Paul saw the light "tick", worst where it comes from the left to the middle of the face. Cause, measured on
the frames: they are 6 degrees apart on paper but not to the eye. Frames 3 to 8 and 52 to 57 are all but
identical, and frame 8 to 9 changes about twenty times as much; the lighting also turns a corner at frames 8,
15, 30, 45 and 52. Stepping through them evenly stalled, then lurched. Fixed in `lib/portrait.ts` (tested):
- **Even pace to the eye:** the measured change between each pair of frames is built in (`FRAME_CHANGE`), and
  everything that moves the light (circling, steering, the scroll swing, returning to rest) now moves along that
  measure (`travelAtFrame` / `frameAtTravel`), so the picture changes by the same amount every moment.
- **Rounded corners:** the picture drawn is an average over a short stretch either side of the light's place
  (`softBlend`, five samples), so it no longer changes direction abruptly at those frames.
- **No jolts:** the circling comes up to speed over 1.8s whenever it starts; one turn is now about 10s.
- Measured on the frames, before and after: fastest moment 2.4x the average pace down to 1.1x; slowest 0.09x up
  to about 0.8x; sharpest change of direction five times smaller. In Chrome at 60 frames a second, 90% of frames
  are within 0.74x to 1.22x of the average pace.
- If the frames are ever replaced, re-measure `FRAME_CHANGE` (mean absolute difference between neighbours).

## Still open from the first build
- **Meet the developer:** confirm the composed titles and whether "Off the clock" (the CV's interests) stays.
- **Estimator prices:** confirm or replace every `DRAFT` figure in `src/content/quote/` before launch (round 11 split the one file into a folder).
- Contact form needs `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` (see `.env.example`); until then it
  says it is not connected and offers the email link.
- "Download résumé" opens the print dialog until the final CV PDF is supplied.
- Phone number off; LinkedIn and Upwork hidden until URLs are supplied; GitHub points to github.com/Okharepaul (confirm).
- Case studies 04–12 show the index line and a "being written" note (eight of them now have a recording).
- Privacy policy retention period (12 months) and the hosting provider on the legal notice need confirming.
- Before launch: decide how far the design should move from the reference, since it is another developer's portfolio.

## Working rules (unchanged)
- No invented clients, figures or testimonials. No job applications, personal life or trading returns. Prices
  appear only in the Start a project estimator (round 7, at the owner's request); what a named client paid never does.
- Reduced motion, keyboard focus, mobile down to 320px and Lighthouse 90+ are the floor.

## Edit round 9 (20 Nov 2026): corrections across the site

- **Meet the developer.** The portrait has no box: the frame's border, its corner marks and the dark panel behind the picture are gone, so only the photograph arrives. "Off the clock" now reads: building trading algorithms for the forex market; designing AI algorithms for modern-day problems; researching engineering designs (also on the CV page, which shares the list).
- **Smooth scrolling.** One Lenis instance, softer (`SCROLL_LERP` 0.075, wheel 0.9), in-page links glide, and the keyboard glides too (arrows, Page Up/Down, space, Home, End) instead of jumping. Off under reduced motion. Constants in `src/lib/scroll.ts`.
- **Visit site / Coming soon.** `site` on a project: `{ href }` gives a "Visit site" button (home cards, case-study header and a strip above the hire band); `"soon"` gives a dashed "Coming soon" note. Live: Obsiryn (obsiryn.store), Mary & Paul (maryandpaul.vercel.app). Coming soon: Pod, Pod Website. ~~Gilmore, Datum, Jerrie Bones and Nova Adeyemi have no public address on record.~~ Superseded 21 Nov 2026, see below.
- **Confidentiality notices.** `notice` on a project prints a boxed note in the case-study header. AXIG: in development, samples private until the client approves. Pod and Pod Website share one wording (`HELD_NOTICE`): product, audience and link withheld; engineering only.
- **Index.** A hovered title is filled with the page colour and outlined (`paint-order: stroke fill`), so only the outside edge of each letter is drawn. The "Index" block and the stack share one grid cell, so the pinned block leaves with the end of the list and no longer rides into "Let me build yours".
- **Case studies.** All 12 are written in full, from each project's own code and documents; figures are quoted only where the project recorded them. Content split into `src/content/projects/{types,products,sites,research}.ts`. Focus is always a technology (Pod: React Native; Datum: TypeScript; Mary & Paul: Next.js; Delivery Drone: Arduino). Mini Bank is 2024. Captions no longer describe the recording; Delivery Drone and Mini Bank have none.

### Still open after round 9
- Public addresses for Gilmore, Datum, Jerrie Bones, Nova Adeyemi.
- **Delivery Drone:** no report or parts list exists on this machine. The story names the kinds of part (frame, motors, speed controllers, flight controller, Arduino, gimbal, battery) but no model. Owner to send the parts list and any figures.
- **Swarm Routing stack** lists only what the notebook imports and runs. No LLM library is in the code, so none is listed; k-means appears as the label-assignment step inside spectral clustering. The results line (30% / 25% / 15%, 2 to 50 drones) is the dissertation's wording; the saved notebook runs cover 2, 3 and 5 drones.
- **Mini Bank** is described from its source: there is no transaction history in the code, so the page does not claim one.
- Pod's recording and thumbnail are still shown. If the hold covers pictures too, remove `thumb`, `video` and `preview` from both Pod entries.

## Edit round 10 (20 Nov 2026): Meet the developer everywhere, the site's own scroll bar

- **Meet the developer link** (`src/components/ui/MeetLink.tsx`, styles in `src/app/meet-link.css`). Owner's call (20 Nov): no picture, nothing that moves on its own, nothing that spells it out; simple and quiet. Words only, as before (card: "Meet the developer", "Okhare Paul", one line; chip: "Meet the developer"), drawn in the reverse of the page's colours (ash on the dark theme, black on the light one) with one small orange square. On hover an orange fill sweeps in from the left, the square turns to a diamond and the arrow leaves through its corner as the next one follows it in. The face is met on the Meet page. Same style on every Meet link, including Home → About. The "Visit site" button in each case study's closing strip is now an outline button, so the Meet button is the one that stands out there.
- **Where it appears.** Every case study: a card at the top beside the header ("Who built …", above any notice) and a chip in the closing strip beside Visit site. Home: a card in the Selected projects intro panel, the existing button in About, and a chip in the footer. Projects index: a card under the Index block. Lab: a chip in the page head. CV: a chip in the toolbar (hidden in print). The footer chip puts it on every page.
- **Scroll bar** (`src/components/shell/ScrollBar.tsx`, `src/app/scrollbar.css`, maths in `src/lib/scrollbar.ts` with tests). The browser's bar is hidden (only while the site's bar is mounted, so without script the ordinary one stays) and replaced by a 3 px orange thumb riding the right-hand line of the frame. It stretches with scroll speed and eases back; while the page moves or the pointer is over it, a scale of ticks draws in (orange for the distance covered) with a "042%" readout beside the thumb. On arrival a light sweeps down the line and the thumb draws in. Mouse: the thumb fattens on hover, drags, and a click on the line glides there. Touch: a gauge only. Reduced motion: no stretch, no animation. High contrast: thumb in the system highlight colour. It is `aria-hidden`; scrolling by keyboard, wheel and touch is unchanged.
- **Cursor word circle** ("View", "Meet", "Pause"…), owner's request 20 Nov: smoked glass in both themes instead of a solid disc (solid orange in the light theme vanished over orange hovers). Blurs what is behind it (`backdrop-filter: blur(4px) saturate(1.5)`), clearest at the rim and a little denser behind the word, with a bright rim and a sheen; the word is pale. In the light theme the plain hover ring is now black instead of orange, for the same reason. Styles in `globals.css` under "Custom cursor".

## Edit round 11 (20 Nov 2026): the estimator, mobile apps and a full price list

Owner's request: add a mobile app, priced well above a web application, and make every step of every kind of project thorough, adding the things a client would expect to be asked about, each with a price.

- **Files.** `src/content/quote.ts` is now a folder: `shared.ts` (types, shared charges, the Look, Launch and Timeline steps, running costs, terms) and one file per kind of project (`website`, `store`, `mobile`, `webapp`, `automation`, `chatbot`, `brand`), put together in `index.ts`. Imports of `@/content/quote` are unchanged.
- **Mobile app (new, third tile, before Web application).** Core work: discovery £300, app UX/UI design £900, React Native development for iOS and Android £2,200, backend and API £1,200, device testing and beta £450, App Store and Google Play release £400. From £4,160 (up to 8 screens) to £10,180 (40+), about twice a web application at every size (a test pins at least 1.75x). Scope also asks the starting point (a rebuild that keeps users and the store listing, £500) and other platforms (tablets £400, web £900). Its 23 features sit under Accounts, In the app and Business. It has its own Look step (the feel: native or signature motion and haptics, £600) and Launch step (store listing, preview video, landing page, privacy policy, instant updates, accessibility audit, aftercare). New running costs: app store accounts and commission, and metered services such as maps.
- **Every kind of project, step by step.** Features are now grouped (for example Content, Visitors and Connections on a website; Running it, Selling more, and Paying and delivery on a store). Web application scope asks who uses it (own team, the public at £300 for hardening, many businesses at £600 for a multi-tenant setup). Automation scope asks the volume (thousands a month, £250). Brand gains a mobile app design (£700) and strategy, identity and in-use extras.
- **Shared steps.** Look: a brand refresh (£150) between "have" and "need", an Immersive 3D finish (£900), and Design extras (illustration, image sourcing, light and dark themes, clickable prototype, usability testing). Launch (website, store, web app): Going live (set-up, business email, migration and redirects), Words and content (copy, content loading, legal pages) and Visibility and care (search setup, accessibility audit, launch support, 3 months of aftercare). Automation and chatbot have their own launch step (hosting and monitoring, launch support, training and runbook, aftercare). Timeline gains a Delivery question (all at once, or in phases for £150).
- **Unchanged on purpose.** Every `INVOICE` figure, so the small-store answers still reproduce the owner's invoice less the domain line (£3,525). Only the size question scales the build and only the pace question adds a percentage (both pinned by tests).
- **Messages.** With this many answers the estimate text has three lengths: full, brief (no charges) and compact (long lists of picks shown as "6 chosen"). Sending through the contact form (2,000 characters) and the email fallback (900) always fits, with the totals intact. The home contact form gains "Mobile app" as a need, so an app estimate arrives filed as one.
- **After review.** The chatbot's size question is now about how much it has to know (common questions, your documents, a large library), because its old top tier "Take actions" charged again for the bookings and order lookups that are add-ons. Wording that overstated a rule was softened: Apple's sign-in rule, store billing ("in most markets"), over-the-air updates (code and content only; native changes still reviewed), the cookie choice ("to the ICO's guidance, where one is needed"), and VAT. Overlapping lines now point at each other instead of both promising the same thing (app landing page and privacy policy, chat and push, bookings and card payments, schedules and reports, launch testing and accuracy checks). When a step has two must-answer questions, the hint by Continue names the one still waiting. Seven project tiles sit four across on wide screens.
- **Every new figure is DRAFT** and waits for the owner's confirmation, like the rest.

## Edit round 12 (20 Nov 2026): the estimate laid out like the owner's invoice

Owner's request: the finished estimate looked "chunky", with chopped words and a cropped logo. It should follow the layout of his own invoice (OP-2611-0473) exactly, at the invoice's type sizes so it prints on one or two pages, in the site's fonts and colours, with the content changing with the answers.

- **Layout, as on the invoice.** A band with two outlined cards (the mark, "OKHARE PAUL" with PAUL in orange, a rule and "Software engineering & design", three dots; then "ESTIMATE" and its number with a small chevron) over a pill row (email, location, issue date). Then three cards (Prepared for, Project, Estimate details), the striped table (# / Item description / Price / Qty / Total, with a header row in the band's colours), payment beside the totals (method, payee, reference, "bank details with the confirmed quote", then the 60/40 amounts in an inner box; subtotal, any priority uplift styled like the invoice's discount line, a running-costs pill, and the grand total in an orange box), the terms beside the signature, and a footer line.
- **Sizes and type.** Pixel sizes measured from the invoice on an A4 page (794px wide): title 56px, wordmark 16px, labels 10px, card names 19px, item titles 13px, descriptions 11.5px. The site's fonts: Big Shoulders for the title and the total, Unbounded for the wordmark, Geist for text, Geist Mono for labels, and Mrs Saint Delafield (Google Fonts, loaded only on this sheet) for the signature. The mark keeps its own 204:172 proportions, so it is no longer cropped.
- **Colours.** Site tokens only. The band and table head are the page's colours swapped (light ash in the dark theme, black in the light theme and on paper); the orange is the accent; the deeper orange #b03a12 is used for "PAUL" on the light band so it keeps its contrast.
- **Print.** `@page` A4, 9mm by 10mm margins; always the light scheme with exact colours; rows and blocks do not split; the table head repeats on page two; rows sit a little closer on paper. Measured: a 14-line website estimate and a 23-line mobile estimate each fit two pages; one page holds about five lines with the band, cards, totals and terms.
- **Screen.** The sheet is 54rem at most and sits beside the actions only from 1280px; below that the actions follow it. Under 40rem of sheet width (container query) the cards stack and each table line becomes a slip (number and total, then the work).
- **Left out on purpose.** Everything in the invoice that belongs to a real client or account: the billed-to name and place, the referrer, the bank and account number, the NGN figures and the exchange rate. The "why" line under each item and the separate answers summary were dropped so the sheet keeps to one or two pages; the sent message still carries the answers.
- **After review.** Quieter text was darkened in the light theme (and slightly in the dark) to keep WCAG AA contrast. On a phone, each line's price and quantity are hidden from sight but still read out, and the table carries explicit roles so restyled rows stay a table to screen readers. The terms now list every running-cost point instead of picking them by position. The print reset touches only the animated parts, so deliberate opacities survive.
- **Files.** `src/components/start/QuoteSheet.tsx` (rewritten), `src/app/quote-sheet.css` (screen) and `src/app/quote-sheet-print.css` (paper), both new; the old `.quote-*` rules left `start.css`.

## Edit round 13 (21 Nov 2026): "Build your stack", no prices

Owner's request: prices on the page might scare clients off. Take them away and keep only the labels and what each one is. Pitch the page at clients who already know what they want: they build their stack (the build, scope, features, look, launch and timeline), and it ends on "Your build" instead of an estimate, in the same invoice layout, as a PDF. They approve it, then send it to the owner or contact him for more features or details, and it all arrives in his email. The box beside the questions should say "not here?" in a professional way, with a changing line of things that are and are not on the list, and that the client can always reach out.

- **No prices anywhere on the page.** The tiles lost their price hints, the box beside the questions counts parts instead of pounds, and the sheet has no figures. The price list in `src/content/quote` stays as it was, still DRAFT; it is used only on the server, to put a guide figure in the owner's email ("for your eyes only; the client was not shown a price"). Its numbers still ship in the page's JavaScript because the questions and the prices live in the same files; nobody sees them on screen, but splitting them out would be a later job if that matters.
- **The page.** Still at `/start-a-project`, and the site's buttons still say "Start a project". The page heading is now "[ Build your stack ]" with "For when you know what you want · Approve it, send it to me"; the top right says "No prices · No sign-up". The last progress step is "✓ Your build", and the last button is "See my build".
- **The box beside the questions** (`LiveBuild.tsx`, `NotListed.tsx`). "Your stack" with a live part count. Each part lands as a row with where it came from (Core, Scope, Features, Look, Launch, Timeline). Below it, "Not on the list?" cycles word by word through work that is not a tile or sits between them (a browser extension, a booking system for a clinic, a move off WordPress or Wix, a dashboard, a fix for someone else's site, an API, a redesign, something nobody has built yet), with "You can always reach out to me" linking to the contact section. Before anything is chosen, that block is the box's main content. The examples promise nothing: the line says the owner will answer straight whether it is work he takes on. They change every 2.8 s with a Pause button (WCAG 2.2.2); a screen reader hears the whole list once. List in `src/content/quote/stack.ts`.
- **Your build** (`BuildSheet.tsx`). Same invoice layout and sizes as round 12. Title "Your build", number OP-BLD-YYMM-NNNN. Cards: Built by, Project, Build details (number, date, parts, status). Table: # / Item description / Part of / In (a tick where the price was). Rows cover the core work, every add-on, and every decision (for example "Pages: Up to 5 pages"), so the brief is complete. Then "What happens next" (send; reply within two working days, the promise the old sent message made; a call, then price, dates and scope in writing) beside a count of core work and picks, and an orange box with the number of parts and the status. Terms: "This is your brief, not a quote…", changes agreed before they are built, then the running costs and the existing running-cost points. The signature card is now the client's approval: their name is written out in script when they approve.
- **Approve, then send** (`BuildActions.tsx`). 01 Your details (name, email, business). 02 Approve it: an answer tile, "I approve this build", which can be ticked only once there is a name to sign with. 03 Send it to Paul: an optional note, "Send my build to Paul", and "Contact Paul for more details" (which needs the note). Both stay disabled until the build is approved. Changing an answer or starting again clears the approval. On success, "Your build is with me" and the sheet reads "Approved & sent". If sending fails, "Email it to me instead" opens the visitor's mail program with a short version and the link.
- **The endpoint** (`src/app/api/build/route.ts`, `src/lib/build-request.ts`). It uses the same checks as the contact form, now shared in `src/lib/http.ts`: same-site origin, JSON, size cap, five per ten minutes, honeypot. Email goes through the same Resend settings (`RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`), now in `src/lib/email.ts`. The build travels as its code and the server rebuilds it from the content, so only the name, business, note and email are free text (the name and business are single-line, so nothing can be injected into the subject). An unapproved or incomplete build is refused. Reply-to is the client. The email holds who it is from, whether they sent it as it is or have questions, their note, the full build, the guide figure, and a link.
- **The link** (`#build=b1.website.2611-0473.20261121.size-small…`). It carries the kind of project, the option ids, the number and the date, in plain URL-safe text (website at its biggest: under 700 characters with the address). Opening it shows the build as sent, signed "The client" (the link has no name; the email does), with Save as PDF and "Build your own". It uses the part of the address after "#", so it never reaches a server log. Links in the email point at the live site; in development they point at the copy that sent them.
- **Print.** Same rules as round 12. A typical build (16 parts) prints on two pages. Builds of more than about 28 parts run onto a third page; the largest possible one (every add-on on a store, 44 parts) is about 2.6 pages.
- **Removed.** The estimate text and message helpers (`quoteAsText`, `quoteMessage`), the price hint helpers, the estimate number, `VALID_FOR_DAYS`, `quoteNotes`, `LiveEstimate.tsx`. Renamed: `QuoteWizard`, `QuoteSheet` and `QuoteActions` became `BuildWizard`, `BuildSheet` and `BuildActions`.
- **Tests.** `src/lib/build.test.ts` covers parts and sections, no "£" in any build text, the link code round trip for every kind of project at its biggest, rejection of hand-made codes, and the email-link brief fitting 900 characters. `src/app/api/build/route.test.ts` covers sending, asking (the note is needed), refusing unapproved or incomplete builds, header injection, the honeypot, cross-site posts, and the not-configured and provider-failure cases.
- **After review.** Changing a build opened from a link (through the progress bar or "Change an answer") makes it the visitor's own: it is no longer marked sent, the code leaves the address, and it can be approved and sent. Changing the name or business after approving takes the approval away, so the signature always matches what was approved. The email and note are kept by the wizard, so a trip back to the questions does not lose them. After sending, focus moves to "Your build is with me", so a screen reader reads it. Pausing while the example's words are leaving puts them back instead of leaving the line empty. Approval and business errors from the server now show at their fields. Not changed: the rate limit lives in memory, so on serverless hosting each instance counts on its own (as on the contact form).
- **Corrections (PDF).** The mark in the sheet's band printed cut off (head and left arm): the `<use>` of the `mark.svg` symbol had no position, so it started at 0,0 while the frame's view starts at 26,42. It now sits over the same box (`x=26 y=42 width=204 height=172`), and prints whole. The signature printed cut off because its box hid what reached past it, and a script hand reaches well past its letters (loops, tails, swashes). Nothing clips it now: the line is taller, there is room at the sides, and the writing-out animation's mask starts outside the box. Its size comes from the name's length against the card's width (`--sig-chars`, a container query), so a long name is written smaller instead of cut; only names over about forty letters reach the 14px floor and wrap onto a second line. Checked in a real Chrome PDF and at the print width with names of 7, 17, 36 and 78 letters.

## Edit round 14 (21 Nov 2026): the build email, designed like the site

- **Email is connected.** Resend account on the owner's address; a sending-only key ("okharepaul-website") lives in the gitignored `.env.local`. Sender for now: `onboarding@resend.dev`, which only delivers to the account's own address (the owner's inbox, which is all the site sends to). Once okharepaul.site is verified in Resend, change `CONTACT_FROM_EMAIL` to an address on it. The live host needs the same three settings. Free plan: 3,000 emails a month, 100 a day.
- **The build email is designed** (`src/lib/build-email.ts`, parts in `src/lib/email-html.ts`). It follows the build sheet: the black band with the mark and "New build" with its number; a status pill (black "sent as it is", orange "has questions"); a headline saying who sent what; "Reply to <name>" (a mailto with the subject) and "Open the build"; cards for who built it and the build's details; the note on an orange rule; "At a glance"; the striped parts table with "Core" tags filled; the orange count; running costs; the guide figure in a dashed "For your eyes only" box; then "Open the build · save as PDF" and the sheet's footer line. The plain-text version still travels with it.
- **Email rules followed.** Tables and inline styles only; columns that sit side by side at 600px and stack on a phone with or without media queries; no SVG (the mark is a 3x PNG, `scripts/build-email-logo.mjs` → `src/lib/email-logo.ts`, carried inside the email as an inline attachment, `cid:op-mark`, so it shows before the site is live); fonts name the site's faces first (Apple Mail loads them) and close standard faces after (Gmail shows those); `color-scheme: light only`. Everything a visitor typed is escaped; their note keeps its line breaks. The sending time is in UK time; the build's own day is shown as its calendar day.
- **Tests.** `src/lib/build-email.test.ts` covers escaping (script tags, attribute breaks, javascript links), every part in order, send vs ask, the reply link, the note and no-note lines, the guide figure, and the dates. The route test checks the designed version and the attached mark go out with every build.
- **Checked** at 760px and 375px (no sideways scroll) and by sending a real "questions" build, delivered to the owner's inbox.
- **The contact email too** (`src/lib/contact-email.ts`). Same band ("New message", "Re: <need>"), a pill ("Enquiry · Web app"; a job, "Hiring · a role", is orange), "<Name> sent you a message" with what they need in words, "Reply to <name>", a From card and an Enquiry card (need, budget, timeline, sent; "Not given" for what they left out), their message on the orange rule, then the footer line "Contact form · okharepaul.site". The pieces both emails share (pill, opening, person and facts cards, the written block, the closing, UK dates, the reply link) live in `email-html.ts`, so the two stay alike. `src/app/api/contact/route.test.ts` is new: the designed version and the mark go out, typed markup is escaped, nothing is sent when email is not connected, and a line break in the name is turned away. Checked with and without the site's web fonts (as Gmail shows it) and by a real message, delivered.

## Edit round 15 (21 Nov 2026): live links and the View website button

Owner's request: the four client sites now live on his Vercel account get a "View website" button wherever they appear.

- **Links (`src/content/projects/sites.ts`).** Gilmore: gilmore-studio.vercel.app. Datum: datum-product-studio.vercel.app. Jerrie Bones: jerrie-bones.vercel.app. Nova Adeyemi: nova-adeyemi.vercel.app. All checked live (200) on 21 Nov.
- **Wording.** The button reads "View website" (was "Visit site") everywhere: home Selected projects, the case-study header (orange) and the closing strip.
- **Projects index.** No button. A small "View website" button under each title was tried and removed the same day at the owner's request: the index stays titles only, and the button lives on the home cards and the case studies.
- **The portfolio itself** is live at okhare-paul.vercel.app (Vercel project `okhare-paul`, auto-deploys from `main`).

## Round 16 (21 Nov 2026): the site's own domain, theokharepaul.site

okharepaul.site lapsed at Hostinger (expired 4 Nov 2026, auto-renew off, release expected around 23 Jan 2027). The owner bought **theokharepaul.site** on Vercel instead, so domain, DNS, hosting and email all live on Vercel and Resend.

- **Address.** `site.url` is `https://theokharepaul.site` (canonical, Open Graph, sitemap, robots, build links, CV). `www.theokharepaul.site` 308-redirects to it. okhare-paul.vercel.app still works.
- **Email.** theokharepaul.site is verified in Resend (region eu-west-1; DKIM, send/rsend CNAMEs and DMARC `p=none` in Vercel DNS). Sender: `Okhare Paul <hello@theokharepaul.site>`; messages still arrive at the owner's Gmail and replies go to the visitor. There is no inbox at hello@: it only sends.
- **Legal.** The legal notice names Vercel as host; the privacy page names Resend (email) and Vercel (hosting). Retention period still waits on the owner.
- **Domain renewal.** Auto-renew is off on Vercel ($27 a year from Nov 2027); the owner decides whether to turn it on.


## Round 17 (21 Nov 2026, local only, not deployed): animated menu and a theme that follows the clock

- **Small-screen menu.** The panel stays in the page (hidden and `inert` when closed) so it can animate both ways (`src/app/site-menu.css`). Opening: it drops from under the header like a blind, each rule draws across, each page name rises out of its own line one after another, then the two buttons and the place line. Closing runs back, faster. The Menu/Close word rolls over. With reduced motion it simply appears and goes.
- **Theme by time of day.** Light from 07:00 to 18:59 and dark from 19:00 to 06:59, on the visitor's own clock in their own time zone (`src/lib/theme-clock.ts`). The script in `<head>` decides before first paint; `ThemeClock` flips it live at 7 o'clock and re-checks when the tab comes back. The DK/LT switch still works, but a pick holds only until the next 7 o'clock. Old stored picks (plain "dark"/"light") are ignored, so every returning visitor starts on the clock. Where the browser won't store anything (private mode), the pick is kept in memory for the visit so returning to the tab doesn't undo it.
- **Fix (same day): builds never sent on the live site.** `.gitignore` had a bare `build` line, which matched `src/app/api/build/` as well as a top-level output folder, so the "Send to Paul" endpoint was never committed and the live site answered 404 (the page showed "Something went wrong on my side"). The output folders are now anchored (`/build`, `/out`, `/coverage`), the route and its tests are committed, and `src/lib/repo.test.ts` fails if anything under `src` is ever ignored again.

## Round 18 (1 Dec 2026, local only until the owner adds a key): Ask Okhare, the site's AI assistant

The Lab's planned "Ask Okhare" (C—08) is built: a chat assistant on every page that answers questions about the owner, his projects and how a build goes.

- **What it knows.** `src/lib/assistant/knowledge.ts` assembles the model's reference from the content folder at build time: who the owner is, services, career, education, results, skills, every project, the Lab and the list of pages. It can only say what the pages say. Left out on purpose: the price list and the invoice's payment terms (the page shows no figure, so the assistant has none), and the email address. A test fails if any of them gets in.
- **Its rules** (`prompt.ts`). Answer from the reference or say it does not know; never invent clients, figures, dates or availability; never estimate a price; share only what the notice allows on projects under a confidentiality hold; give no email or phone; make no promises for the owner; stay on the owner and his work. It speaks about the owner in the third person and says it is an AI.
- **The model.** Claude, through Anthropic's SDK (`model.ts`). `ANTHROPIC_API_KEY` is required on the live site; The owner chose `claude-haiku-5-5` (cheapest and fastest) as the default; `ASSISTANT_MODEL` can move it to `claude-sonnet-5-5` or `claude-opus-5-5` without a code change. The instructions are sent with prompt caching, effort is low (chat wants speed), and on Sonnet or Opus a question the model's safety checks decline is handed to a fallback model in the same call (Haiku has no such hand-over: a declined question gets a polite refusal). Without a key, the live site answers 503 "not connected" and a development machine gets a labelled stand-in reply.
- **The endpoint** (`/api/assistant`). Same checks as the forms (same site, JSON, size, honeypot), 20 questions per ten minutes per address, at most 24 turns of 600 characters, then the answer streamed as lines of JSON. Nothing is stored on the server.
- **The panel.** A launcher in the bottom corner ("Ask Okhare"; "Ask" on a phone), a card on wide screens and a full-screen sheet on phones. Three starter questions fitted to the page, answers streamed with a caret, follow-up questions as chips, stop, retry, new chat, Esc to close with focus returned. The chat is kept in the tab for the visit (sessionStorage). Replies are never put on the page as HTML: they are read into text, bold, lists and links to this site's own pages only. Screen readers are told once that an answer is coming, then hear it whole. The panel's code loads only when first opened.
- **Its face.** Nine dots (`AssistantMark`), in the site's dot language: breathing at rest, sweeping while it thinks, flickering while it writes. Planned next: a 3D animation of the assistant across the screen, and two more abilities still to be agreed with the owner.
- **Elsewhere.** The privacy page has a section on the assistant (what is sent to Anthropic, nothing stored by the site); the Lab entry is Live with a button that opens it; Back to top moved up to sit above the launcher.
- **Owner to do before it goes live:** create an Anthropic API key, add it to Vercel as `ANTHROPIC_API_KEY`, and set a monthly spend limit in the Anthropic console (the site's own rate limit is a speed bump, not a hard cap).

## Round 19 (1 Dec 2026, local only): "Want to see something cool?", the page rebuilt by cursors

The assistant's second ability, from a reference video the owner sent (a site rebuilding itself with design-tool cursors). Made in this site's own style, not copied: orange selection boxes and a warm, orange-family team of cursors.

- **What happens.** The page clears, the assistant's nine dots appear in the middle with fourteen cursors circling, and they scatter. Then, a screen at a time from the top of the page to the bottom, every layer is put back: frames as outlined boxes, text typed along its lines behind a caret, pictures as crossed placeholders that open from the middle, each with a size label. A bar at the bottom counts agents and layers, with a speed button (1×, 2×, 4×) and End. At the end the page scrolls back to where the visitor was.
- **How.** `components/rebuild`: `collect.ts` reads the live page as layers and hides or shows them with `visibility` and `clip-path` only, so the page's content and its own animations are never touched and putting it back is removing two properties; `director.ts` runs the phases on its own clock; `paint.ts` draws on one canvas. The arithmetic (`lib/rebuild`) is tested: the stops down the page, the pace (one pace from the first screen to the last: the owner asked for the per-screen time limits to go, since they made every screen after the first play faster; a busy screen now simply takes longer, and the whole home page about a minute and a half), the sharing of work between cursors, and the shape of half-typed text.
- **Starting it.** A row in the chat panel, "Want to see something cool?", or typing a request for it ("show me something cool", "rebuild the site"): either starts it without a call to the model. The panel steps aside, and afterwards an answer in the chat says what was done. Escape or End stops it at once and restores the page.
- **Care taken.** Skipped, with an explanation, when the device asks for less motion. The visitor's own scrolling is held while it runs. Layers are measured once per screen, never per frame, so the browser is not made to lay the page out repeatedly. Parts the site animates itself (the hero's rotating words) are hidden by shape so they cannot show through.
- **Lab.** Listed as C—09 "Rebuild".
- Still to come: the 3D animation of the assistant across the screen, and a third ability to be agreed.

## Round 20 (1 Dec 2026, local only): the assistant in 3D

The assistant's first-named ability: "display a 3D animation of itself across the screen".

- **What it is.** The assistant's mark is nine dots, so its body is that mark given depth: a cube of twenty-seven dots joined by fine lines, the orange one at its heart, with three tilted rings of dust that trail behind it as it moves.
- **What happens** (about 11 seconds). The chat panel steps aside and the mark in its header lifts off and gains its depth. It sweeps across the screen, turning three times over the whole flight; comes close in the middle, rounds into a ball, says "Hello. I'm Ask Okhare." and turns towards the pointer; then loops back. The panel returns a second and a half before the end, and the body flattens back onto the header's mark as an answer appears in the chat.
- **How.** `lib/flight/flight.ts`: one pure function of time returns every dot's place on the screen (a curve through waypoints, three rotations, a perspective divide). No 3D library. `components/flight/FlightShow.tsx` draws the squares on a canvas, farthest first, each body dot with a thin edge in the ground colour so it stays clear over dark parts of the page.
- **Starting it.** "See me in 3D", beside "Want to see something cool?" in the panel, or typed ("show yourself", "what do you look like"). No call to the model.
- **Care taken.** It is drawn over the page and takes nothing from it: the page can be read, scrolled and clicked throughout. Escape ends it. Skipped, with an explanation, when the device asks for less motion. Tested: it starts and ends exactly as the flat mark, stays on screen on wide screens and phones, and never jumps between frames.
- **Lab.** Listed as C—10 "In 3D". Still to come: a third ability, to be agreed with the owner.


## Round 21 (1 Dec 2026, local only): three more abilities, and a panel that holds five

The owner asked for all three ideas put to him. None of them calls the model, so they cost nothing to run and do not wait on the key.

- **Wear my colours.** The visitor names a colour (a swatch, a name such as teal, a code such as #2f6fed, or the browser's colour picker) and the whole site wears it in place of its orange. `lib/assistant/colour.ts` moves the colour, for each of the two grounds, only as far as needed to reach 4.5:1 contrast with it, and writes button labels in the ground's own colour, so any colour at all stays readable; tested with black, white and the grounds themselves. `components/assistant/wear.ts` hands them to the stylesheet as custom properties and sets `data-wear` on `<html>`; the change opens as a circle (View Transitions). It lasts until the page is reloaded or "Switch back to orange".
- **The tour.** Two routes down the home page, "I have a project" and "I'm hiring", six stops each, always travelling downwards. One part of the page is lit and the rest dimmed; a card at the foot says what it is, with Back, Next and End, the arrow keys, and a timer that moves it on after nine seconds (paused while the card is hovered or focused; off entirely when the device asks for less motion). Captions (`lib/assistant/tour.ts`) are made only from the site's own copy: the owner's words are quoted as his, and counts and names are read from the same lists the page shows. Started from another page, it goes to the home page first. Five `data-tour` attributes were added to the About section's parts so the stops can find them.
- **Draft my project.** The assistant asks, as buttons in the chat, the questions "Build your stack" cannot go on without (what is being built, then three to six more, the page's own questions and options), then offers "Open my build": a link `…/start-a-project#draft=…` that opens the page with those answers in place, on the first step that has extras to add. Nothing is sent from the chat; the visitor still approves and sends on the page. `lib/build.ts` gained `encodeDraft`, `decodeDraft` and `draftFromHash` (a draft has no reference or date: it has only been begun), and the page drops the link from the address once it has read it.
- **The panel.** "Want to see something cool?" keeps its row; beneath it a row of four: In 3D, My colours, Tour, My project. Each also starts from being asked for in words. The assistant's replies can now carry choices (swatches, routes, answers) and one onward button; `useAbilities.ts` holds those back-and-forths, and the launcher plays whatever needs the whole screen while the panel steps aside. The model's instructions now list the five buttons so it can point visitors to them, and tell it never to act one out in words.
- **Lab.** "Wear my colours" is listed as C—11.

## Round 22 (1 Dec 2026, local only): the 3D assistant stays, and answers to the visitor

The owner asked for the 3D assistant to be interactive, to go home only when the visitor says so, and for everything about it to be smooth.

- **Three parts, no joins.** It ARRIVES (4.6 seconds: out of the mark, a long curve, to rest in the middle of the screen), is HELD for as long as the visitor likes, and LEAVES (3 seconds) when sent home. Each part hands over at the same place, size, angle and speed: it arrives already turning at its idle pace, and tests check the join frame by frame.
- **Held, it answers.** Dragged, it turns with the hand and keeps the hand's speed when let go, easing back to a slow idle spin and then righting itself. Clicked or tapped, it eases between three shapes: the cube, a ball, the cube opened out. The wheel over it, or a pinch, brings it closer or sends it back (0.6 to 1.5 times), eased. It leans a little towards the pointer and rises and falls gently. Arrow keys turn it, Enter changes its shape, plus and minus zoom.
- **The visitor sends it home.** A bar under it says what can be done and carries Reshape and Send home; Escape does the same. It then eases back to its plain shape and a level, whole number of turns while it flies, gives up its depth and lands on the panel's mark as the panel reopens. Pressed a second time on the way, it is simply over.
- **Smooth by construction.** Every eased value moves by an exponential approach worked out from the time since the last frame, so the feel is the same at 30 frames a second as at 120, and a stalled frame cannot fling it. The dust trails by drawing on where the body was up to 0.6 seconds before.
- **The page stays usable.** Only a circle over the body takes the pointer; the wheel there zooms, and everywhere else it still scrolls the page.
- **The chat too.** The conversation now glides to a new message; words arriving inside a message are kept up with at once, since easing after every word would lag.

## Round 23 (2 Dec 2026): building while scrolling, and a chat box that turns into 3D

The owner asked for two corrections, on localhost only until he has seen them.

- **The rebuild scrolls as it builds.** Before, the cursors built a screen, stopped, scrolled, and built again. Now the page moves down slowly the whole time and the cursors work as it goes. `scrollPace` in `lib/rebuild/plan.ts` sets the speed each frame from the unfinished pieces on screen: slow enough that nothing leaves the top before it is built (down to 28 pixels a second, so it never quite stops), up to 420 where there is little to build. The speed itself is eased, quicker to slow than to speed up. `enlist` hands new pieces to whichever cursor is free as they come into view. Still one pace from first screen to last; no time cap.
- **The chat box has a 3D form.** "In 3D" no longer plays a show and comes back: the panel folds away, the assistant's body settles in the upper part of the screen, and the same conversation sits beneath it with its own question box, follow-ups and choices. The visitor goes on asking there for as long as they like. "Back to chat box" (or Escape) sends the body home and the usual panel returns with everything that was said. It is one conversation shown two ways: `AssistantTurns.tsx` and `AssistantComposer.tsx` are shared by both.
- **The body shows what the assistant is doing.** It turns faster and its heart beats harder while an answer is being thought about, a little less while it is being written, and idles otherwise (`energy` in `lib/flight/flight.ts`).
- **Where things live.** The panel holds which form is showing (`box`, `3d`, `returning`); the launcher now only plays what takes the whole screen (the rebuild and the tour), and starting either from 3D ends the 3D form first. With less motion asked for, the chat box stays as it is and says why.
- **Small screens.** The conversation is at most 46% of the screen's height (48% on a phone) and scrolls inside; on a touch screen the question box waits to be tapped, so the keyboard does not cover the body on arrival. Checked at 1280, 375 and 320 pixels, both themes.
- **Blur and glass (added 2 Dec, same round).** The owner asked for everything behind the 3D assistant to blur, so the light is on it, with a glass look and a good way in. A veil over the page blurs and dims it, clearest round the body. It does not fade in: it spreads with a soft edge from the panel's mark as the body leaves it, and drains back into the mark on the way home, a moment before the chat box unfolds from that corner (`--veil-reach`, a registered property, in `assistant.css`). The conversation is a sheet of glass, and the body's squares turn to panes of glass on the way out (thin fill, lit top band, bright rim; the orange heart stays solid and glows) and back to the plain mark before landing. The blurred page still scrolls but cannot be clicked by mistake. Where blur is not supported the conversation keeps a solid ground.

## Round 24 (2 Dec 2026, local only): room to breathe on a phone

The owner found the phone version clogged with text and asked for "Read more" on most of it, on localhost first.

- **What folds.** Below 768 pixels, long copy shows its first few lines, fades out, and a "Read more" button brings the rest; "Show less" puts it away. Folded: the About paragraph on the home page (4 lines), each role's description under Professional experience (3), the story on every case study (5), the Why and How of every Lab component (3), and the profile under "On paper" on Meet the developer (4).
- **What does not.** Headline statements, the scroll-lit chapters on Meet the developer, the numbered lists on case studies, the notices about work still in development, the résumé and the legal pages: they are either the point of the page or documents that should be whole. Wider screens, print and browsers without scripting always show everything.
- **Only when it helps.** A block folds only if at least two lines would be put away (`isWorthFolding` in `lib/read-more.ts`); otherwise it is shown whole with no button. The page arrives already in its final state: the first guess is made from the length of the text (`looksLong`), then measured.
- **How it moves.** The height eases open and shut and the fade on the last line eases with it. Folding a long block takes the reader back to where it starts, so they are not left further down the page. With less motion asked for, both happen at once with no animation.
- **Still all there.** The text is only cut off from view, never removed, so screen readers have all of it; each button says what it opens ("Read more: Why DitherHero"). Nothing is cut until the page's first script has run (it marks `<html>` with `js`), so a browser without scripting shows everything. One known limit: the browser's find-on-page can land on a word in a folded part without opening it.
- **Where it lives.** `components/ui/ReadMore.tsx`, `app/read-more.css`. Checked at 375 and 320 pixels, and at 1280 where nothing changes.
