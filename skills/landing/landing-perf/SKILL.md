---
name: landing-perf
description: Finds and removes scroll jank on animation-heavy pages by tracing real frame costs under CPU throttling. Use when a page or section lags while scrolling, or before handing off a WebGL or parallax page. Step 7 of `landing-studio`.
license: MIT
metadata:
  author: patrykmurzyn
  version: "0.1.0"
  status: experimental
---

# Landing perf

A requestAnimationFrame probe in headless Chrome reports "60 FPS" because vsync caps it, while frames of 10 to 20 ms of main-thread work stutter on the owner's machine. That is exactly how lag reached the owner in the source run. Measure the work per frame with a trace instead.

## Measure

1. Run `scripts/scroll-trace.mjs` for each section (`--selector "#id"`) at `--cpu 4` and `--cpu 6`, and once for the whole page with `--uncapped`.
2. Rank sections by `frameCost.p95` and `over16_7ms`, then by `mainMs.style`, `counts.paints` and `gpuMsPerFrame`. A section is healthy when p95 stays under 12 ms at `--cpu 6` with no frame over 16.7 ms.
3. For the worst offender, re-run with `--keep` and open the trace in DevTools Performance to find the call site. Read the main-thread flame chart for purple style recalculation and green paint under your scroll, not under your code.

## Usual causes, most common first

| Symptom in the summary | Cause | Fix |
| --- | --- | --- |
| style ms high while nothing changes on screen | infinite CSS animations off-screen or under `opacity: 0` still restyle every frame | pause with a class set by an IntersectionObserver (and after fade-outs) |
| style recalcs about one per frame in one section | a CSS custom property written every frame on a big subtree | write transforms on the moving element only, and only when the value changes |
| GPU ms high in a band of moving tiles | `backdrop-filter` or `filter` on moving elements | solid tints on moving things; blur only on static cards |
| many layers, high layerize ms | `transform-style: preserve-3d` or `will-change` on every tile | one layer per moving row, none per tile |
| paints spike when the cursor rests | hover transitions firing as content slides under a still pointer | disable hover effects while scrolling; apply them to the hovered element only |
| jittery velocity effects | a second rAF loop reading scroll before the smooth-scroll library updates | drive everything from the smooth-scroll library's tick |
| one 150 ms or longer frame at the first scene change | first use of a WebGL render target or shader | render every scene once at load |
| repaint on every scroll frame of a big image | parallax on an image without its own layer | `will-change: transform` on that image only |

## Prove it

- Before and after tables per section from the same script and flags. Run each condition twice: the machine's load swings single runs by up to two times.
- Visual identity: screenshots at a frozen clock and fixed scroll positions, before and after, compared pixel by pixel. A fix that changes the look is a design change, so ask first.
- In the hand-off, say what headless traces cannot prove: the owner's display refresh rate, GPU, extensions and other tabs. Give the owner this check: DevTools, Rendering, Frame Rendering Stats; Performance with CPU 4× slowdown while scrolling top to bottom; red or yellow frames point at the section to report.

## Scripts

- `scripts/scroll-trace.mjs`: wheel-scrolls through a section or the page while tracing, and writes a JSON summary. Run `node scripts/scroll-trace.mjs --url <url> [--selector "#id"] --label <name> --out <dir> [--cpu 4|6] [--uncapped] [--hz 120] [--keep]`.

## Gotchas

- `rafDelta` in the summary is the misleading number; it is kept only to show the gap. Decide on `frameCost`.
- Headless runs report the page as always visible, so tab-hidden pausing cannot be tested this way; check the code path instead.
- A fixed full-screen canvas of a few hundred dust motes costs almost nothing; don't remove atmosphere to chase noise under 0.3 ms.
