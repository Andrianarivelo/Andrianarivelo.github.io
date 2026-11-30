# Andry Andrianarivelo | Neuroscience of vulnerability

Personal academic website: https://andrianarivelo.github.io/

A scroll-driven, animated single page. Static HTML, CSS and JavaScript, no build step. GitHub Pages serves the `main` branch at `/ (root)` with Jekyll disabled by `.nojekyll`.

## Preview locally

```bash
python -m http.server 8000
```

Open http://localhost:8000/. Any static file server works.

## Where things are

| File | Role |
| --- | --- |
| `index.html` | All the content: hero, the question, toy model, where I look (three scales and computation), path, papers, tools, about, come visit, contact. Edit text and publications here. |
| `css/main.css` | Styles. Design tokens (colours, type, spacing) are at the top. |
| `js/main.js` | Animations (GSAP, ScrollTrigger, SplitText, Lenis). Every tunable value is in the `CONFIG` object at the top. |
| `js/factors.js` | The "vulnerability factors" explorer: a tree of four families (its wood is drawn by `js/factors-tree.js`); every node (root, families, factors) has a card and a drawing. The text of the cards is in `index.html`. |
| `js/factor-scenes.js` | The drawings of that explorer: one small scene to play with per node (tap or drag). Parameters and colours at the top. |
| `js/guide.js` | The "field guide" chapter: the map of the dopamine pathways drawn on a canvas, the ring of the three stages of the addiction cycle, and the figures that count up. The text of every card is in `index.html`. Parameters at the top. |
| `js/toy-model.js` | The crossing. Two factors set the binomial tail counts for a cohort of 100. Click the illustration to break the cliff or reset it after the landing. The river swimmers keep their individual portraits and have four animated strokes in river-swimming.js. Model and animation parameters are at the top. |
| `js/hero-scene.js`, `js/hero-data.js` | The island of the first page: its marbles roll, can be taken with the mouse and dropped (tap on a phone), and take the colour of the valley where they settle. Parameters at the top. The data file (camera of the picture, places of the marbles) is generated from the Blender scene and must not be edited by hand. |
| `js/sequence.js` | Plays the pre-rendered 3D turntables on a canvas. |
| `js/molecule-viewer.js`, `js/molecules-data.js` | The Molecules panel: six molecules to turn by hand. The texts are in `index.html` (one `<li data-molecule>` each); the 3D data file is generated from PubChem records and must not be edited by hand. |
| `js/neuron-scene.js` | The Circuits panel in three levels: a mouse brain (mPFC, NAc, VTA), a circuit of seven neurons of four shapes, and a close-up of one cell. Click a neuron to zoom on it and fire it; + and - step through the levels; a strip shows a simulated recording (membrane potential, calcium). Parameters at the top. |
| `js/behavior-scene.js` | The Behavior panel: a game in an enclosure seen from above. Tools (treat, ball, wheel, new thing, clap, lights, one more animal in or out) make the mice react; the player ticks a list of 13 behaviours. Parameters at the top. |
| `js/compute-scene.js`, `css/compute.css` | The Computation panel: one simulated cohort of sixty individuals (fixed seed, no real data) in four steps: a table of measures, correlations across scales, a map with k-means, a small neural network trained in the browser. Every parameter (cohort, algorithms, colours, timings) is in `CONFIG` at the top; the texts of the steps are in `index.html` (one `<li data-compute-step>` each). The still image `assets/img/compute.webp` is made from the scene itself. |
| `js/portrait.js` | The portrait as a toy: a jigsaw to assemble first (drag, click or tap; it finishes itself when nobody plays), then marbles pushed by the pointer, with a photo lens and eight looks reached by clicking (marbles, three pop art palettes, two op art palettes with a bulge under the pointer, halftone, photo). Parameters and palettes at the top. |
| `js/visit.js` | Animations of the "Come visit us" chapters: Paris map, neighbourhood plan, facade, garden. |
| `css/factors.css` | Styles of the "vulnerability factors" explorer. |
| `css/guide.css` | Styles of the "field guide" chapter. |
| `css/visit.css` | Styles of those chapters, of their drawings and of the portrait. |
| `js/vendor/` | GSAP 3.15.1 and Lenis 1.3.29, vendored (no CDN). |
| `assets/fonts/` | Fraunces, Hanken Grotesk, JetBrains Mono (variable, self-hosted). |
| `assets/img/`, `assets/seq/` | Illustrations rendered in Blender, portrait, logos, turntable frames. |

## Update the content

- **Add a publication**: copy one `<li class="paper">` block in `index.html`, set `data-kind` to `original` or `review`, keep the publisher title and DOI exact.
- **Add a tool**: copy one `<li class="card">` (with logo) or one line of the `<ul class="shelf">` list.
- **Change a colour**: edit the tokens at the top of `css/main.css` and the matching `data-bg` / `data-fg` attributes of the chapter in `index.html`.
- **Change the pacing of an animation**: edit `CONFIG` in `js/main.js` (or in `js/visit.js` for the visit chapters).
- **Maps, facade and garden drawings**: the four inline SVG blocks between `<!-- gen:...:start -->` and `<!-- gen:...:end -->` in `index.html` are generated. Do not edit them by hand: they are rewritten by the generator kept with the project tooling.

## Accessibility and robustness

- The page is a plain readable document without JavaScript.
- With `prefers-reduced-motion`, nothing is pinned or animated on scroll and the text is shown as a static document.
- Keyboard: skip link, visible focus, `Escape` closes the index.
- No cookies, no analytics, no third-party request.

## Licence

Website code: MIT. GSAP is used under the GSAP standard licence, Lenis under MIT, fonts under the SIL Open Font Licence. Portrait, application logos, publications and linked software keep their own rights. See `LICENSE` and `SOURCES.md`.
