---
name: landing-hero-3d
description: Builds and iterates a Three.js hero object against a chosen concept frame. Use when a hero needs a WebGL object or 3D scene, or when a 3D hero looks flat, fake or glitchy. Step 4 of `landing-studio`.
license: MIT
metadata:
  author: patrykmurzyn
  version: "0.1.0"
  status: experimental
---

# Landing hero 3D

Without this, a 3D hero reads as a picture in a circle, its parallax looks like two cardboard cut-outs, its animations leave empty frames, and its layers show their edges at the extremes. All four happened in the run this skill comes from, and the owner saw each one.

## Loop

1. Put the north-star frame (the chosen concept image) next to every screenshot you judge.
2. Build one piece, then capture evidence with `scripts/frames.mjs`: a 20-frame sequence per scene, scroll positions across the pinned range, and a pointer sweep at density 2.
3. Compare with the north star, score yourself from 1 to 10 per area (material, depth, motion, entry, interaction, mobile), and fix the lowest area first.
4. Log each iteration in the run folder (what you asked for, what changed, scores). Stop at 9 or after about six iterations, and report honestly what is still weak.

If a strong coding agent is available (Codex, a subagent), let it write the shaders while you direct and verify. Give it self-contained prompts with file paths, the module contract and the exact effect, then check its output with screenshots, never with its own report.

## Recipe

**Material.** Sell the material, not the shape. For glass: the backdrop refracted and inverted near the rim, Fresnel brightening at grazing angles, curved window reflections that slide as it turns (a round highlight dot reads as a moon), colour dispersion only at the rim, a caustic hot spot plus a dark contact line where it rests, and its light spilling onto the surroundings. Compare a close-up at density 2 with the concept frame.

**Depth inside the object.** At least four layers (sky, far, mid, near) plus separate sprites for anything that moves, each with its own parallax and a slow idle camera drift, so it lives without a pointer. Two layers read as cardboard.

**Coverage.** Compute, don't guess, how far each layer can be sampled: maximum parallax and drift, perspective scale, and the refraction offsets at the rim, which reach beyond the visible circle. Give every full-width layer that much overscan, extended by mirroring its own edge (never sky showing through), and render the inner scene wider than the visible circle so the rim refracts real scenery instead of smearing the last columns. Add a debug flag that paints uncovered samples magenta, and sweep pointer and scroll extremes in every scene until a sweep shows zero magenta pixels. Fill the bottom of the object to its base in every scene.

**Motion.** Each scene is a seamless ambient loop on a free-running clock: five or six movers with different periods between 4 and 20 seconds, at least three visible at any moment, none covering the main character's face. Every frame must work as a poster. One-off events (a breach, a launch) leave empty or waiting frames; the owner rejected them and loved the loop. Give each scene its own kind of motion; a shared effect on every scene reads as a template.

**Scene changes on scroll.** Pin the hero for about 2.6 viewports on desktop and 2 on mobile. Start the first change within the first 15% of the scroll. Make the change one event: a seam or wipe, particles peeling off, a hue shift of the surrounding light and the UI cards updating at its midpoint. It must scrub backwards cleanly. After 600 ms of stillness mid-change, ease to the nearest scene.

**Entry and interaction.** The entry should feel like a spell: the base appears, dust gathers into the outline, then the scene blooms out from its light source while the headline rises line by line. A scanline or a rectangular dot band reads as a scanner. Pointer movement shifts parallax and moves the specular highlight. A click gets a payoff you can see in a still frame (a snow-globe flurry, a flare).

**Around the object.** A flat backdrop kills the depth. Add fine dust with depth and a few out-of-focus motes near the camera, light shafts falling onto the object, glints on its rim and spill on the ground, tinted per scene, and keep the area behind the headline calm.

**Robustness.** Check shader compilation and fall back to a still image with scene buttons on failure, on missing WebGL and under reduced motion. Cap device pixel ratio near 1.75. Stop rendering when the hero is off-screen or the tab is hidden. Draw every scene into its render targets once at load, because first use caused a 150 to 290 ms stall. Keep floating UI cards clear of the headline at every width from 1024 to 2560 and test with a collision check, not by eye.

## Scripts

- `scripts/frames.mjs`: captures frame sequences, scroll positions or pointer sweeps plus `sheet.png`. Run `node scripts/frames.mjs --url <url> --out <dir> [--scroll 0,0.1,0.5,1 | --pointer "0,0.5;1,0.5" | --count 20 --interval 350] [--track "#hero"] [--clip <sel>] [--query debug]`.

Measure frame rate with `landing-perf`, not with requestAnimationFrame deltas.

## Gotchas

- Headless Chromium falls back to software WebGL unless the GPU flags in `frames.mjs` are set. Shaders that compile on the GPU can fail on mobile or in software, so test both.
- Screenshots taken while another agent edits the files catch half-written shaders. Re-run before reporting a compile error.
- A snap-to-scene on idle moves the page between your scroll and your screenshot; give the hero a debug flag that turns snapping off.
- Generated sprites carry their own baked light. Darken or tint them in the shader to sit in the scene's light rather than repainting them.
- Keep any scene the owner praised identical: compare frozen-clock screenshots before and after every engine change.
