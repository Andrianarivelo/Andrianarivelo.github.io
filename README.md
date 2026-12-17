# Andry Andrianarivelo | Neuroscience of vulnerability

Personal academic website: https://andrianarivelo.com/

A scroll-driven homepage and a standalone illustrated blog. Static HTML, CSS and JavaScript, no build step. GitHub Pages serves the `main` branch at `/ (root)` with Jekyll disabled by `.nojekyll`.

## Preview locally

```bash
python -m http.server 8000
```

Open http://localhost:8000/. Any static file server works.

## Loading the chapters

The cover uses `css/main.css` and the deferred entry `js/arrival.js`. The latter maps chapter IDs to styles and scripts and prepares the nearby chapters on scroll, focus or fragment navigation. The field guide map stays in `index.html`. Edit the optional chapters in `guide.html`, which also works as a standalone reading page. Keep the static stylesheet list in the homepage noscript block in sync with chapter styles. No generated bundle or Pages workflow is needed.

The responsive prints use AVIF and WebP. Preserve the aspect ratio and registration of transparent layers when updating them. Check for letters outside the subset in `assets/fonts/` when adding other languages.

## Where things are

| File | Role |
| --- | --- |
| `blog/` | The chapter index links to the story collection at `blog/index.html`. Standalone articles live in `blog/empathy.html`, `blog/desire.html`, `blog/smarter.html`, `blog/alcohol.html` and `blog/company.html`. Preserve the original empathy section links when editing the collection. |
| `index.html` | Homepage content: hero, the question, toy model, where I look (three scales and computation), path, papers, tools, about, come visit, contact. Edit text and publications here. |
| `css/main.css` | Styles. Design tokens (colours, type, spacing) are at the top. |
| `js/journey.js`, `css/journey.css` | Original SVG landscapes link the alpine railway to the Seine. The script adds shortcuts for experiments, timeline and maps, connects the typewriter and monitor to their controls and builds each essay’s reading route from its contents links. Keep these links in reading order. |
| `js/main.js` | Animations (GSAP, ScrollTrigger, SplitText, Lenis). Every tunable value is in the `CONFIG` object at the top. |
| `js/factors.js` | The "vulnerability factors" explorer: a tree of four families (its wood is drawn by `js/factors-tree.js`); every node (root, families, factors) has a card and a drawing. The text of the cards is in `index.html`. |
| `js/factor-scenes.js`, `js/factor-stories.js` | Interactive SVG scenes for twenty tree nodes. Six leaves tell human stories and the Substance use leaf switches between four more, each with its own artwork, captions and studies. Use tap, drag, arrow keys or the labelled buttons. |
| `js/guide-route.js`, `css/guide-route.css` | The optional field guide map. `assets/img/field-railway.svg` is the landscape. The track, train and station links are in `index.html`. |
| `js/guide.js` | Field guide controls for the brain pathways, the addiction railway and its recovery branch. The captions are in `guide.html`. |
| `js/toy-model.js` | Same rain, different risks. Stress and support shift water levels in three jars and update the count across 100 fictional people. The illustration uses inline SVG and `assets/img/rain-garden.svg`. |
| `js/guide-acts.js` | Human and mouse messenger maps and the circuit. The human brain uses inline SVG routes. The mouse and cell animations use sampled coordinates in `guide.html`. |
| `js/guide-stories.js`, `css/guide-stories.css` | The radio, population scenes and four research panels. Their canvas clocks run only in view. Each illustration pairs printed artwork with a procedural overlay. |
| `js/guide-burden.js`, `css/guide-burden.css` | The station platform, train passenger and two hotels. The clinical text, articulated passenger, eight sign illustrations and response rates live in `guide.html`. The landscape, platform, flowers, morning train illustrations and hotel fronts are in `assets/img/treatment/`. |
| `js/guide-outcomes.js`, `css/guide-outcomes.css` | Lanterns over the lake, seven paths through the valley, two switches at the flower shop, the evenings on the balcony and the train through two treatment trials. Illustrations are in `assets/img/treatment/` and inline SVG. The first two scenes use `css/guide-stories.css`. |
| `js/guide-portraits.js`, `css/guide.css` | A riverside listening comparison, a garden scene and a self-paced working memory exercise. The animation clock runs only for visible scenes when motion is enabled. |
| `tools/render-guide.py` | Blender source for the TMS coil, boat, branching neurons, signal gauge, shield, sockets, year tiles, stands and figures. The WebP assets are served directly. |
| `css/main.css`, `js/arrival.js` | Opening flight and chapter index. The mouse in `assets/img/sky-pilot.svg` floats above the lake. The train and viaduct share the view of `assets/img/twilight.svg`. The button around the balloon lights the constellation in `index.html`. |
| `js/sequence.js` | Plays pre-rendered 3D turntables on a canvas. Use `data-blend` to interpolate adjacent frames, including across the loop boundary. |
| `assets/img/guide-persona-{listen,garden,sort}.webp` | Three scenes with the same fictional passenger in the schizophrenia chapter. |
| `js/molecule-viewer.js`, `js/molecules-data.js`, `js/protein-ribbon.js` | [Molecules](https://andrianarivelo.com/#molecules) pairs six PubChem conformers with five protein targets. Each model rotates independently until the reader joins them. The viewer loads the ribbon module and selected protein on demand. WebGL and Canvas share the same coordinates. |
| `tools/binding_data.py`, `assets/binding/*.json` | Run `python tools/binding_data.py` with NumPy to regenerate protein traces from the RCSB PDB. Set `BINDING_PDB_DIR` to a directory of cached PDB files to work offline. The Blender script uses the same chain selection and camera. |
| `js/neuron-scene.js` | The Circuits panel in three levels: a mouse brain (mPFC, NAc, VTA), a circuit of seven neurons of four shapes, and a close-up of one cell. Click a neuron to zoom on it and fire it; + and - step through the levels; a strip shows a simulated recording (membrane potential, calcium). Parameters at the top. |
| `js/behavior-scene.js` | The Behavior panel: a game in an enclosure seen from above. Tools (treat, ball, wheel, new thing, clap, lights, one more animal in or out) make the mice react; the player ticks a list of 13 behaviours. Parameters at the top. |
| `js/compute-scene.js`, `css/compute.css` | The Computation panel: one simulated cohort of sixty individuals (fixed seed, no real data) in four steps: a table of measures, correlations across scales, a map with k-means, a small neural network trained in the browser. Every parameter (cohort, algorithms, colours, timings) is in `CONFIG` at the top; the texts of the steps are in `index.html` (one `<li data-compute-step>` each). The still image `assets/img/compute.webp` is made from the scene itself. |
| `js/portrait.js` | The portrait as a toy: a jigsaw to assemble first (drag, click or tap; it finishes itself when nobody plays), then marbles pushed by the pointer, with a photo lens and eight looks reached by clicking (marbles, three pop art palettes, two op art palettes with a bulge under the pointer, halftone, photo). Parameters and palettes at the top. |
| `js/visit.js` | Animations of the "Come visit us" chapters: Paris map, neighbourhood plan, facade, garden. |
| `css/valley.css` | Layout of the scroll-linked night train, twin portraits and interactive tree illustrations. |
| `css/factors.css` | Styles of the "vulnerability factors" explorer. |
| `css/guide.css` | Styles of the "field guide" chapter. |
| `css/guide-acts.css` | Styles of those pictures: layers, name tags, beads (tokens at the top). |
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

## Checking the first visit

At `/` or `/#top`, the header and the sky share the midnight background from the first paint. The cover styles and controls load before the remaining chapters. For a cold-load check, disable the browser cache and delay `gsap.min.js`. The train should already be moving, and the balloon and index should respond to taps. The reduced-motion version keeps the controls and holds the train still.

The field guide at `/#guide` is optional. Scrolling past the map takes readers to `/#path`. Each station opens one topic and `/#guide-tour` opens all four. The folded map at bottom left returns to the choices. The train door at bottom right continues to the research path. Both remove the active guide panels from the scroll sequence.

The train stops beside a station before opening its topic. The full-tour ticket starts at the first station. If you redraw the track in `index.html`, update `platforms` in `js/guide-route.js` with the distance along the SVG path to each stopping point. To test a change of destination, tap another station while the train is moving. Only the last choice should enter browser history.

Test a jump from the index, a direct visit to `/#schizophrenia-treatment` and a return to the map after resizing. A link to an individual experiment should open only its own topic. With reduced motion, the same choices lead to vertically stacked sections.

## Accessibility and robustness

- The page is a plain readable document without JavaScript.
- With `prefers-reduced-motion`, nothing is pinned or animated on scroll and the text is shown as a static document.
- Keyboard: skip link, visible focus, `Escape` closes the index.
- No cookies, no analytics, no third-party request.

## Licence

Website code: MIT. GSAP is used under the GSAP standard licence, Lenis under MIT, fonts under the SIL Open Font Licence. Portrait, application logos, publications and linked software keep their own rights. See `LICENSE` and `SOURCES.md`.

### Field guide: signals and dioramas

Start at `/#meet-heading` to follow the black mouse. The first six stops move from synapses and projections to three experiments on the station platform. The next reel connects the water towers and brake experiment to the addiction cycle. The train circles automatically while the track is visible. Selecting a station holds the train there. A branch at the fourth stop takes it home. Reduced motion keeps the station controls manual.

- `js/guide-signals.js` holds the models only (parameters in `CONFIG` at the top); nothing in it draws.
- `js/guide-mouse.js` poses the joint groups in the mouse SVG. The reaction clock follows the trial, and the leap between stations follows the scroll.
- `js/guide-dioramas.js` animates the signal experiments, switches the three synapses between conditions and controls the water levels. Noradrenaline uses a qualitative illustration. Dopamine and serotonin use the models in `js/guide-signals.js`.
- `js/guide-night.js` draws the station, signal diagrams and engine in SVG. The mouse in `assets/img/night-mouse.svg` wears his teal cap and scarf in every pose. The schematic in `assets/img/night-brain.svg` shares a coordinate system with the interactive projections.
- `css/night-line.css` handles layout, motion and the compact synapse selector. The `assets/img/rail-*.webp` stills let the illustrated trials and the water tower load without scripting.

See `SOURCES.md` for the references and for what is and is not simulated.

### Schizophrenia illustrations

Open `/#schizophrenia-symptoms` to review all eight panels. Compare the human and mouse views at `/#schizophrenia-messengers`. Links to `/#trial-lanterns`, `/#twenty-year-journey`, `/#finding-a-treatment`, `/#beyond-the-voices` and `/#when-symptoms-persist` open the illustrations within the longer panels. Use the same hash with reduced motion enabled to check the static positions and controls.

At `/#hearing-a-voice` compare the two listeners. At `/#rooftop-garden` select the flowers and the watering can. At `/#working-memory` hide the shapes and use the pieces on the table to recall the order. The exercise has no timer or score.

At `/#schizophrenia-treatment` the radio starts with Antipsychotics off. Select a dial to highlight a signal, then select it again to see all three. Switching on reveals the start of treatment and the response controls. Switching off resets the display. With reduced motion the final state appears immediately. Without JavaScript, the explanatory text is available in full.

To re-render the 3D pieces with Blender 4.3, run `blender -b -t 4 -P tools/render-guide.py -- /tmp/pieces` from the repository root. Append a function name such as `neurons` to render just one set. Convert the transparent PNGs to WebP without trimming them. The boat, circuit and cast pieces go in `assets/acts/`. The rest go in `assets/img/burden/`. Join the nine intermediate views with `magick /tmp/pieces/turn-[1-9].png +append -quality 91 assets/img/burden/turn.webp`.

For the TMS illustration, render the `stimulator` set and encode the entire transparent frame as `assets/img/stories/stimulator.webp`. The radio, population scenes, and research chapter start at `/#schizophrenia-treatment`, `/#schizophrenia-numbers`, and `/#circuit-treatments`.

Each `still-*.webp` in `assets/img/stories/` is the transparent canvas layer at its reduced-motion position. To refresh one, open its panel in reduced motion, wait for the fonts and images to load, and export the corresponding canvas with `canvas.toDataURL('image/webp', 0.92)`. Keep its native dimensions. The former Blender outcome stills in `assets/img/burden/` are no longer loaded by the guide.

### Antipsychotics

- At `/#antipsychotic-burden`, choose a topic to start a walk. Tap the platform to replay it. Check the passenger’s feet on the boards, her posture on the bench and the position of the station sign at different widths. Each button’s `aria-controls` points to a note. The corresponding SVG group uses the same name with the prefix `plate-` in place of `rx-`.
- At `/#antipsychotics-daily-life`, tap the illustration to advance or choose a time on the ticket. The three illustrations show the missed stop, the empty carriage and the call from the platform. Arrow keys move between times. The wristwatch and lake reflections are SVG overlays.
- At `/#why-more-research`, choose a response threshold with either button, drag the train or use the arrow keys. Each inn has 100 windows. The script reads both counts from the active note’s `.rx-counts b` elements. The two comparisons are 51 vs 30 and 23 vs 14. Check the difference in the prose whenever changing a rate.
- `data-reel-depth` gives a layer’s signed horizontal travel as a percentage of its width during a slide. The mountains and plants share the reel’s scroll timeline. Test tall screens as well as short ones. The selected note must never change the measured height of the reel.
- With reduced motion each topic shows its final pose immediately and replay is hidden. With scripting off the document shows a resting pose, all eight notes, all three moments of the commute and both comparisons in reading order.

## Script integrity

After changing a script referenced directly from an HTML page, run `python3 tools/page-policy.py` and commit the updated HTML with it. The script refreshes the integrity attributes, versioned script URLs and the Content Security Policy hashes. The local chapter loader fetches its own dependencies. There is no remote build. Inline event handlers and inline executable scripts are blocked. The drawings use inline style properties for their coordinates and colours.

## Publishing readings

Pages serves the checked-in HTML, CSS and JavaScript from main. Run `npm ci` with Node 24, then `npm run build` after changing entry assets. The English and French reading editions can be refreshed with `python3 tools/text-edition.py` using Beautiful Soup 4 before the build. Run `npm run audit` with Chrome available on PATH or set CHROME_PATH.

Use the same UTC committer timestamp for the release label and Git. Run these commands after staging the intended changes.

```sh
export GIT_COMMITTER_DATE="$(date -u +%FT%TZ)"
python3 tools/stamp.py
git add index.html fr/index.html sitemap.xml .well-known/security.txt
git commit
unset GIT_COMMITTER_DATE
```

The stamp uses the latest commit when the timestamp is omitted. Renew the security contact before the expiry in `.well-known/security.txt`.
