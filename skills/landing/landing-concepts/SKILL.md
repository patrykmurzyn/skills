---
name: landing-concepts
description: Generates and curates concept images and consistent production art for a landing page before code, from hero frames and characters to layered scenes and marks. Use when a page should be designed as pictures first. Steps 1 and 3 of `landing-studio`.
license: MIT
metadata:
  author: patrykmurzyn
  version: "0.1.0"
  status: experimental
---

# Landing concepts

Without this, an agent imagines one direction and codes it, so the owner never sees alternatives, and generated art drifts off-model, repeats one palette or arrives as flat images that cannot move.

## Explore (before the owner picks)

1. Read the brief and look at every reference image. Write down what to take from each (composition, material, light, type) and what to ignore.
2. Write an exploration matrix and generate it in one batch:
   - **Hero frames, 6, 16:9:** the hero object in its world with headline and button placed. Vary one axis per frame: environment, object treatment, base or stand, palette accent, camera distance. Keep everything else fixed so the frames compare.
   - **Character sheets, one per style:** each candidate character on a plain background, front and three-quarter view. If the product is personal (a child, a pet, a family), show a clearly visible, friendly face.
   - **One tall page concept:** section rhythm only, not detail.
3. Look at every image at full size. Write `concepts/REVIEW.md`: file, one-line description, score from 1 to 10, one reason of at most 20 words. Rank within each group, mark one top pick, and say why the runners-up lost.
4. Present the top picks as images with the recommendation marked. In gated mode, wait for the owner; in delegated mode, the advisor rules. The chosen hero frame becomes the north star that every later screenshot is judged against.

## Produce (after the pick)

1. **Consistency:** pass the chosen character sheet or frame as a reference on every generation, and gate each result against it. Off-model results are regenerated (two retries, then keep the best and say so).
2. **Variety across a set:** vary time of day, palette, weather and composition (close-up, wide, action, two characters). Make sure adjacent items differ. Allow at most a third of a set at night. In the source run, a set of all-night navy-and-gold tiles and four night tales both read as one picture repeated.
3. **Layered scenes** for anything that moves in depth (a scene inside the hero object, a parallax backdrop):
   - Generate the full composed scene first. Then generate each layer as an isolated, transparent version of that scene's element, passing the full scene as the reference, so light and style match.
   - Layers: `sky` (opaque), `far`, `mid`, `near` (transparent), plus every moving element as its own sprite (a rocket, a whale, a kite). Paint no particles, smoke, snow or light rays into the art; the engine adds those.
   - The ground or water layer is opaque down to the bottom edge, and every full-width layer runs wider than the visible area (about 1.3 times), so parallax never reveals an edge.
   - Recompose the layers yourself at rest and shifted both ways, and check alpha edges zoomed on dark and light grounds.
4. **Backdrop plates** for the hero: the world without the hero object and without text, with a quiet area where the headline sits and a centre that survives a 9:16 mobile crop.
5. **Marks and logos:** generate a flat one-colour mark as an image, then trace it to SVG (`potrace` on a thresholded bitmap). Hand-drawn SVG marks look amateur.
6. Optimise for the web (WebP, with alpha where needed, sized to the largest display size × 2) and write `assets/MANIFEST.md`: file, what it is, size, alpha, where it is used, score, and anchor points in image pixels for anything the engine animates (pivots, waterline, nozzle, face).

## Scripts

- `scripts/codex-img.sh`: generates one image with Codex's built-in image tool and copies it to `--out`. Run `bash scripts/codex-img.sh --out <png> --prompt-file <txt> [--aspect "16:9 landscape"] [--transparent] [--ref <img>]...`.
- `scripts/codex-img-batch.sh`: runs a TSV of jobs, four at a time. Run `bash scripts/codex-img-batch.sh <jobs.tsv>`; `--help` shows the columns.

If your agent has its own image tool, use it and keep the same files and review.

## Prompts

Write each prompt as art direction: subject, composition for the final crop, lens and camera height, light source and time of day, materials, palette, and what must stay empty for text. Name the reference images' role ("style and character reference, not an edit target"). Ask for no text, no logos and no watermarks.

## Gotchas

- Codex's image tool takes no output path or size: aspect is set in words ("16:9 landscape", "4:5 portrait"), results are about 1.6 megapixels (16:9 comes out near 1672×941), and ratios beyond about 3:1 fail.
- `codex exec -i` accepts several files and swallows a prompt placed after it; the script sends the prompt on stdin.
- One image takes 30 to 65 seconds, and tall or dense frames up to 100. Four parallel jobs work; more start failing.
- Transparent backgrounds work when asked for explicitly; still check the edges on a dark background, where halos show.
- Small text inside generated images is gibberish and headlines carry words you did not approve. Treat every word in an image as placeholder.
- A cut-out sprite that was masked out of a larger image keeps a faint halo; generate sprites on their own instead.
