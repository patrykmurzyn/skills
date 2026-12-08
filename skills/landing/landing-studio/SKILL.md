---
name: landing-studio
description: Runs a picture-first build of a cinematic landing page or homepage with a 3D hero, with the owner choosing at screenshot gates. Use when asked for a landing page, homepage or hero with a wow effect or a 3D centrepiece.
license: MIT
metadata:
  author: patrykmurzyn
  version: "0.1.0"
  status: experimental
---

# Landing studio

Without a process, an agent commits to the first direction it imagines, codes it, grades its own work and hands over a page whose hero is fine and whose sections read as a template. This router runs the build as stages, each in a fresh context, and stops where the owner should choose from pictures.

| Step | Skill | Job | Gate (owner decides) |
| --- | --- | --- | --- |
| 1 | `landing-concepts` | Explore the hero, characters and page rhythm as images | Pick the north-star frame, characters, direction |
| 2 | `landing-sections` (plan) | Section list, narrative, copy, image list | Agree the plan |
| 3 | `landing-concepts` (production) | Final layered assets matching the picks | Spot-check the contact sheet |
| 4 | `landing-hero-3d` and `landing-sections` (build), in parallel | Hero object; everything else | Hero frame sheets |
| 5 | `landing-critique` | Independent scores and a ranked fix list | Approve the fix round |
| 6 | Fix round, then `landing-critique` again | Close the gap to 9/10 | Final review |
| 7 | `landing-perf` | Remove real scroll jank | Hand-off |

Load a stage skill when its step starts, or hand it to the subagent that runs the step. Each stage skill also works alone ("critique this page", "this section lags").

## Modes

- **Gated** (default): stop at every gate, show the images or contact sheets in the chat with your recommendation marked, and wait for the owner's choice.
- **Delegated:** the owner says to decide alone ("do it overnight", "make the choices yourself"). At each gate, send the options and the brief to an advisor (a strong model in a fresh context that only reads and rules, never edits), append its ruling verbatim to `DECISIONS.md`, and continue. Give the advisor the whole `DECISIONS.md` so far: a ruling that reverses an earlier one must name it, because unnamed reversals left a test run with two conflicting rulings and a discarded fix plan. Every hand-off report lists the decisions made this way.

## Run folder

Create `<project>/.landing-run/` (add it to `.gitignore`) or a scratch folder, from [the run-folder template](assets/run-folder.md). It is the only memory shared between stages:

- `BRIEF.md`: the owner's request verbatim plus an English restatement, reference images with what to take from each, project rules (brand, i18n, git, privacy), quality bar.
- `PLAN.md`: from step 2. `DECISIONS.md`: append-only rulings; they override the plan.
- `FEEDBACK-<n>.md`: every owner message about the work, verbatim plus its meaning. It overrides everything before it, and what the owner praised becomes the benchmark that must not change.
- `STATUS.md`: one line per finished hand-off (who, what, where). Parallel workers coordinate here.
- `shots/`: every screenshot set, named by round.

Every subagent prompt starts with "Read BRIEF.md, DECISIONS.md and the latest FEEDBACK first", names the files it owns, and asks for screenshots and an honest self-score in its return.

## Rules

1. **Pictures before code.** No hero or section code before the owner (or advisor) picks a concept frame. Run concepts and the section plan in sequence, not in parallel: in parallel they invent conflicting characters and names that someone must reconcile.
2. **One owner per file.** Before parallel builders start, write the ownership map into `STATUS.md`. Shared files (dictionary, global styles, the page shell) take small targeted edits, re-read right before each edit. Nobody touches another owner's files.
3. **The builder's score is not the score.** After every build round, `landing-critique` runs in a fresh context. In the run this skill comes from, the hero builder scored itself 8.9 and the independent critic 8.3.
4. **"60 FPS" from a headless rAF probe is not evidence.** It is capped by vsync and hid frames of 10 to 20 ms that the owner felt as lag. Run `landing-perf` before hand-off and whenever anyone reports lag.
5. **Owner feedback is binding and literal.** Write `FEEDBACK-<n>.md` before acting. Change only what the feedback names, and prove that what the owner praised is unchanged with screenshots at a frozen clock.
6. **Resume, don't respawn.** For follow-ups on the hero, resume the builder that wrote it: it knows the engine. Start a fresh agent for critique and review.
7. **Ask before spending.** Before the first fan-out, tell the owner the plan: number of agents, rough image count, which steps run unattended. One yes covers the plan; a new fan-out beyond it needs a new yes.
8. **Commit at stage ends.** Checkpoint-commit finished stages on a feature branch, leaving out files a running worker still owns. Push and open pull requests only as the project's git rules say, with the owner's yes.

## Hand-off

End with these parts, in order:

1. The one command and URL to open the page.
2. What to try first (scroll the hero slowly, click the object, play the demo).
3. Decisions made for the owner, and why.
4. **Every brand or product rule the page departs from**: sizes, section order, removed or replaced components, new visual devices. Diff against the brand book and the previous page. In a test run, a headline shrunk below the brand size reached the hand-off unrecorded.
5. What needs the owner (placeholders, prices, claims).
6. Limits stated plainly (where FPS was measured, which scores are self-scores, the added JavaScript weight).

Before reporting, stop every dev and preview server you started and check that its port is free.

## Gotchas

- Image generation and long builds run 30 to 90 minutes per stage. Run workers in the background and wait for their notifications instead of polling.
- Concept images contain generated copy. Never ship text from an image; banned words and fake ratings arrive that way.
- A pinned 3D hero hides problems from still screenshots: judge it from frame sequences across scroll positions, which `landing-hero-3d` produces.
- Placeholder prices and unconfirmed claims stay visibly flagged on the page and listed in the hand-off; never invent reviews, ratings or testimonials.
- Screenshot rounds pile up: one compact test run left a 130 MB run folder. Keep the contact sheets of every round and the raw frames of the latest one only.
