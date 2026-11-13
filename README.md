# DENNOS forest integration: demo site

A static page that shows a four-sector forest pack integrated into a Godot 4.7 zombie game, with the results
measured. It also has a playable Godot web build in `game/`.

## Deploy

Upload this folder as-is to Vercel, with no build step. `vercel.json` sets `framework: null`, `buildCommand: null`
and `outputDirectory: "."`. It also sends `X-Robots-Tag: noindex, nofollow` on every response, and the page carries
the same robots meta tag.

To preview locally, run `node tools/serve.mjs .` and open http://localhost:4180.

For QA, run `npm install` and then `node tools/qa.mjs .`. It runs 15 checks on desktop and mobile:

- every number renders;
- the demo tabs and the play button work;
- there are no console errors;
- the mobile layout has no horizontal overflow.

## Contents

| Path | What it is |
|---|---|
| `index.html`, `style.css`, `app.js` | The page. Every number comes from `data/summary.json`. |
| `data/summary.json` | Every measurement, collected by `tools/summarize.py` in the kit. |
| `img/` | Screenshots taken from the game itself (software OpenGL, 1280x720). |
| `game/` | Godot 4.7.2 web export: single-threaded, Compatibility renderer, 57 MB. |
| `downloads/forest-audit-tools.zip` | The audit and texture-normalising scripts (Python + numpy). |
| `fonts/` | Barlow and Barlow Semi Condensed, self-hosted (SIL OFL 1.1). |

## Measured

All figures come from Godot 4.7.2 on a 2-core cloud machine.

- **Draw calls.** Over 16 eye-height viewpoints, the median was 6,638 for the raw import and 521 for the
  integrated forest, 12.7x fewer. The worst view was 10,376 against 694.
- **Texture memory.** 32.6 MB raw against 15.6 MB integrated.
- **Physics cost.** Wall time per simulated tick, with the player and 40 zombies, median of 3 runs:
  - Godot Physics with trimesh on everything: 14.6 ms.
  - Godot Physics with simple shapes: 10.7 ms.
  - Jolt with trimesh on everything: 3.4 ms.
  - Jolt with simple shapes: 2.0 ms.
- **Getting stuck.** With trimesh on everything, 34 to 39 of the 40 zombies, and the player, got stuck on ferns
  and leaves. With simple shapes, none did.
- **Seams.**
  - **Raw:** 40 of 80 crossings got stuck on the 35 cm step, and 21,202 of 35,200 downward rays fell through the 18 cm gap.
  - **Integrated:** 320 of 320 crossings succeeded and no ray fell through.
- **Cross-sector zombie paths.**
  - Per-sector navmeshes: 0 of 400.
  - Bordered navmeshes with the default search budget of 4,096 polygons: 331 of 400.
  - Bordered navmeshes with a budget of 16,384: 400 of 400.
- **Exported Linux build, self-test.**
  - Raw import: 8 of 32 materials missing a texture, the player falling, and no zombie with a path.
  - Integrated: 0 of 15 missing, the player on the ground, and 24 of 24 zombies with a path.
- **Draco.** Godot 4.7.2 refuses a GLB that lists `KHR_draco_mesh_compression` as required.
- **Web build.** It boots in headless Chromium using software WebGL 2 and renders the HUD and forest.

## Not measured

- **The client's forest pack.** The test pack is generated; its faults are common ones, not necessarily the
  client's.
- **Frame rates.** Draw calls were counted with a software renderer, so frame times from it mean nothing. No real
  GPU was available.
- **The Windows build on Windows.** It is exported from the same project. The Linux export is the build that was
  tested.
- **The real DENNOS code.** The player, zombies and cabin are stand-ins.
