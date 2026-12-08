---
name: landing-sections
description: Plans and builds landing-page sections around a strong hero so the page keeps its atmosphere. Use when planning a landing page's structure, or when sections after the hero look generic or too long. Steps 2 and 4 of `landing-studio`.
license: MIT
metadata:
  author: patrykmurzyn
  version: "0.1.0"
  status: experimental
---

# Landing sections

Without this, the page collapses after the hero: every section opens the same way, cards on a flat background read as a template, claims contradict each other between sections and the page runs to 19 viewports.

## Plan

Write `PLAN.md` before any section code:

1. **Arc:** four or five beats (for example wonder, play, meet the characters, trust and decide, linger), and which section carries each.
2. **Sections in order**, each with a one-line reason to exist. Cut what doesn't earn its place. Leave out testimonials, ratings and logo walls until real ones exist.
3. **Per section:** purpose, an ASCII layout sketch, the one interaction or motion, the imagery it needs (feed this list to `landing-concepts`) and the copy keys.
4. **Length target:** about 15 viewports on desktop and under 19 on mobile. Count them in the plan.
5. **Copy:** the full draft in the project's dictionary format, in the UI language. Check that promises match across sections (what each price tier includes, what the FAQ says, what the product section shows). In the source run, the cheapest tier lacked the dedication card and the film that the hero copy promised to every order.

## Build

1. **Scaffold first:** one module and one stylesheet per section, a page shell with stable section ids, the design tokens and the copy loader. Then write the ownership map into the run folder's `STATUS.md`.
2. **Parallel builders:** split sections between at most two or three builders by file. Shared files (dictionary, global styles, page shell) take small targeted edits, re-read right before each edit, and new shared helpers are announced in `STATUS.md` before use.
3. **One continuous atmosphere:** make sections transparent over one fixed background layer that carries light pools placed per section, a faint reprise of the hero world and sparse slow dust. Per-section background colours and divider lines make the page feel like stacked slides.
4. **Vary the openers:** alternate the heading position, size and presence of the small label above it, and set at least one headline over an image. Thirteen identical "label, giant headline, lead, cards" openers was the critic's biggest complaint.
5. **Make demos real:** an interactive demo (a game, a configurator) must work with mouse, touch and keyboard, and be verified by scripted input, not by a screenshot of its first state.
6. **Honest page:**
   - Mark placeholder prices and unconfirmed claims with a small dot and one legend line.
   - Every link goes somewhere, a stub page if necessary.
   - Show one primary button per screen.
   - Hide empty copy slots until the dictionary has loaded, so buttons don't flash blank.
7. **Mixed styles need a rule:** when photoreal and illustrated art appear on one page, give each a domain (for example "the scene lives in the object, the story lives on screens and paper") and state it once in the copy.

After each build round, hand the page to `landing-critique` and cut decoration from any section it calls a template, rather than adding more.

## Gotchas

- Glass and blur effects that look premium in a still frame cost GPU time on every scroll frame when the element moves or sits over moving content. Use them on static cards only, and have `landing-perf` check.
- Looping CSS animations keep recalculating style off-screen and under `opacity: 0`. Pause them with a class set by an IntersectionObserver.
- The same hero image reused in five sections reads as filler. Track where each image appears.
