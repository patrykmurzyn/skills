---
name: landing-critique
description: Reviews a running landing page as an independent critic from screenshots and real interactions, and returns scores and ranked fixes. Use when a landing page needs an honest outside review. Step 5 of `landing-studio`.
license: MIT
metadata:
  author: patrykmurzyn
  version: "0.1.0"
  status: experimental
---

# Landing critique

A builder reviewing its own page scores it high and checks what it already believes; in the source run the builder said 8.9 and an independent critic, working from evidence, said 8.3 and found the problems the owner later named. Run this in a fresh context that did not build the page, and edit no project files.

## Evidence first

1. Read the brief, decisions and latest owner feedback in the run folder, and open the north-star concept frame and the owner's references.
2. Capture with `scripts/shots.mjs` at desktop and mobile, then again with `--reduced`. Add `--scroll-frames` for the rhythm of the whole page.
3. Exercise every interaction for real with Playwright: hover the cards, play each demo to completion with mouse or touch input, open the accordion, submit the form, scroll fast through every animated band, click the hero object.
4. For a pinned 3D hero, judge a frame sequence across the pin and one full scene change (load `landing-hero-3d` for `frames.mjs` if you don't have it), never a single still.
5. Grep the source: copy that should live in the dictionary but sits in code, banned words from the brand, dead links, leftover debug handles.

## Judge

Score against a top studio's work for this product, not against the previous round:

- **Hero:** material realism, scene changes, entry, composition next to the references, interaction payoff, mobile. Give each a sub-score.
- **After the hero:** does the wonder carry through? Name every section that reads as a template, every repeated opener, every image used more than twice, and the page length in viewports.
- **Truth:** contradictions between sections (tiers, promises, FAQ, product), invented social proof, unflagged placeholder claims.
- **Breakage:** console errors, failed requests, horizontal overflow, focus visibility, reduced-motion path, tap targets under 44 px, text over 11 px only.

When something is already excellent, say so and leave it off the fix list.

## Report

Write `CRITIQUE-<n>.md` from [the template](assets/critique.md): overall score, hero sub-scores, a score per section, then at most 40 fixes ranked P0 (broken), P1 (biggest gains towards 9) and P2 (polish). Each fix names the file or section, what is wrong with evidence (a screenshot path or a measurement) and what good looks like. Return the scores and the top dozen fixes.

## Scripts

- `scripts/shots.mjs`: screenshots per viewport and section plus `report.json` with errors, failed requests, overflow and page length. Run `node scripts/shots.mjs --url <url> --out <dir> [--viewports desktop,mobile] [--reduced] [--scroll-frames] [--sheet]`; exit 1 means the report lists problems.

## Gotchas

- Playwright's full-page screenshot breaks on pinned and fixed layouts (repeated or missing blocks). Use per-section shots or `--scroll-frames` instead.
- A WebGL error seen while another agent is editing may be a half-written file. Reproduce it on a clean load before ranking it P0.
- Smooth-scroll libraries move the page after your scroll command; wait for the settle time before each shot, as the script does.
- Frame rate is not your job here: report jank you saw and hand measurement to `landing-perf`.
