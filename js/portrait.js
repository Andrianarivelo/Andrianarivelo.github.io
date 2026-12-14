/**
 * portrait.js - the portrait as a toy: a jigsaw first, then marbles that change colours.
 *
 * The photograph is sampled on a square grid. Each cell becomes one marble
 * that knows its home position, so the face is readable at rest.
 *
 * 1. PUZZLE   The marble picture is cut into jigsaw pieces lying on the table.
 *             With a mouse: drag a piece home (it snaps), or click it and it goes
 *             by itself. With a finger: tap a piece. Nobody is ever stuck: after a
 *             few idle seconds the remaining pieces place themselves, and the
 *             "solve it" button, any look button or Enter do it at once.
 * 2. LOOKS    Once assembled, the marbles come alive: the pointer pushes them and
 *             a spring brings each one home. A click (or Enter / Space) goes to
 *             the next look, the colours changing in a wave from the click:
 *
 *   marbles    one coloured marble per cell (the colour of the photo there)
 *   pop art    four flat loud colours chosen by the brightness, several palettes
 *   op art     a coloured square per cell with a contrasting shape inside, and a
 *              bulge that follows the pointer (in the manner of Victor Vasarely)
 *   halftone   cream dots on ink, their size follows the brightness
 *   photo      the plain photograph
 *
 * Usage:
 *   const portrait = new MarblePortrait(element, { onMode: (label) => ... });
 *   portrait.assemble();        // throw the jigsaw pieces on the table (once)
 *   portrait.setActive(true);   // run the animation loop only while visible
 *
 * Optional controls are looked for in the closest [data-portrait-wrap]:
 *   [data-portrait-hint]    one line of text explaining the current state
 *   [data-portrait-solve]   button that finishes the puzzle
 *   [data-look="..."]       buttons: puzzle, marbles, pop, vasarely, halftone, photo
 *
 * Requires GSAP (window.gsap) for its ticker.
 */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // PARAMETERS
  // --------------------------------------------------------------------------
  const CONFIG = {
    // ---- marbles ----
    grid: 46,               // marbles per side (desktop)
    gridSmall: 34,          // marbles per side when the portrait is narrower than 320 px
    spring: 0.085,          // pull towards the home position
    damping: 0.80,          // velocity kept at each frame
    reach: 0.20,            // radius of the pointer influence, fraction of the portrait width
    push: 3.2,              // strength of the repulsion
    lens: 0.17,             // radius of the photo lens, fraction of the portrait width
    ease: 0.14,             // how fast size and colour follow a change of look
    wave: 26,               // frames the colour wave needs to cross the whole portrait
    // pop art and op art work with "tones": the brightness stretched between the darkest and the
    // lightest parts of the FACE, measured in this window (fractions of the picture). What is lighter
    // than the face (wall, coat) becomes one flat light tone, which keeps the background quiet.
    toneWindow: { left: 0.24, right: 0.76, top: 0.16, bottom: 0.74 },
    toneRange: [0.03, 0.93],  // percentiles of the brightness in that window mapped to tone 0 and tone 1
    ink: [21, 16, 46],
    paper: [246, 239, 226],
    sun: [255, 197, 49],

    // ---- jigsaw ----
    puzzle: {
      pieces: 4,            // pieces per side (desktop): 4 x 4 = 16
      piecesSmall: 3,       // pieces per side when the portrait is narrower than 320 px
      texture: 'marbles',   // what is printed on the pieces: 'marbles' or 'photo'
      tab: 0.1,             // size of the knobs (0.1 is the classic jigsaw shape)
      jitter: 0.04,         // irregularity of the cuts
      seed: 11,             // the cut is the same at every visit
      looseScale: 0.64,     // size of a piece lying on the table (1 = in place)
      looseTilt: 0.42,      // largest tilt of a lying piece, radians
      spread: 0.88,         // how far from the centre the pieces are laid out (1 = whole frame)
      snap: 0.42,           // a piece released closer than this to its place snaps in (in piece sides)
      guide: 0.16,          // opacity of the faint picture under the pieces
      patience: 8,          // idle seconds before the puzzle finishes itself (0 = never)
      every: 0.24,          // seconds between two self-placed pieces
      settle: 1.1,          // seconds between the last piece and the marbles coming alive
    },

    // ---- looks, in the order of the clicks ----
    looks: [
      { family: 'marbles' },
      { family: 'pop', palette: 'marilyn' },
      { family: 'pop', palette: 'pool' },
      { family: 'pop', palette: 'acid' },
      { family: 'vasarely', palette: 'vega' },
      { family: 'vasarely', palette: 'folklore' },
      { family: 'halftone' },
      { family: 'photo' },
    ],
    names: { puzzle: 'puzzle', marbles: 'marbles', pop: 'pop art', vasarely: 'op art', halftone: 'halftone', photo: 'photo' },
    hints: {
      puzzle: 'a puzzle. drag the pieces home, or click one and it finds its place.',
      puzzleTouch: 'a puzzle. tap a piece and it finds its place.',
      marbles: 'made of marbles. push them around, click to change the colours.',
      pop: 'pop art. click again for other colours.',
      vasarely: 'op art, after Vasarely. move over it, click to change.',
      halftone: 'halftone. the dots grow with the light.',
      photo: 'the photograph. click to start again.',
    },

    // ---- pop art: four flat colours from dark to light, picked by the brightness ----
    pop: {
      radius: 0.47,         // marble radius, fraction of a cell (a little ground shows between them)
      // where one colour gives way to the next, as shares of the face window sorted from dark to light:
      // the darkest 15 % (hair, brows, beard) get the first colour, the next 21 % the second (skin in the
      // shade), then the third (skin in the light); the lightest 20 % and all that is lighter (wall, coat) the last
      steps: [0.15, 0.36, 0.80],
      soft: 0.02,           // half width of the blend around a step (0 = hard steps)
      // the head, as an oval in fractions of the picture: outside it the picture fades to the lightest
      // colour over `fade` oval radii, which gives the flat background of a screen print (null = no fading).
      // Tuned for the current photograph: move it if the photograph changes.
      spot: { x: 0.48, y: 0.54, rx: 0.27, ry: 0.43, fade: 0.3 },
      palettes: {
        marilyn: { ground: '#15102e', tones: ['#2a1a8a', '#ff2e93', '#ffd23f', '#fff6d6'] },
        acid: { ground: '#1b0b3a', tones: ['#3a0ca3', '#12a58c', '#b8f35a', '#fdf7c3'] },
        soup: { ground: '#15102e', tones: ['#1d1135', '#e4002b', '#ff9f1c', '#fff8ec'] },
        pool: { ground: '#15102e', tones: ['#03045e', '#00a6d6', '#ff7b00', '#ffe9c7'] },
        // one palette per quarter of the picture, clockwise from top left (loud, but the face is harder to read)
        quartet: { ground: '#15102e', quarters: ['marilyn', 'pool', 'acid', 'soup'] },
      },
    },

    // ---- op art: a square per cell, a contrasting shape inside, a bulge under the pointer ----
    vasarely: {
      strength: 1.15,       // how much the bulge magnifies its centre under the pointer (0 = flat, 1.5 = the most that stays tidy)
      rest: 0.5,            // the same when the pointer is away and the bulge wanders by itself (the face must stay readable)
      radius: 0.46,         // radius of the bulge, fraction of the portrait width
      tile: 0.47,           // half side of a square, fraction of a cell
      shapeMin: 0.13,       // inner shape radius in the darkest cell, fraction of a cell
      shapeGain: 0.24,      // what the brightness adds to it
      shapeWhite: 0.12,     // how much white is mixed in the colour of the shape
      palettes: {
        // colours glide along the diagonals
        vega: { field: 'diagonal', cycles: 2, colours: ['#1f3cff', '#7b2ff7', '#ff2e63', '#ff8a00', '#ffd400', '#12c48b'] },
        // concentric square rings, circles and squares in turn
        folklore: { field: 'rings', ring: 3, colours: ['#e63946', '#f4a261', '#ffd166', '#06d6a0', '#118ab2', '#8338ec'] },
      },
    },
  };

  // --------------------------------------------------------------------------
  // SMALL HELPERS
  // --------------------------------------------------------------------------
  /** '#rrggbb' -> [r, g, b] */
  const rgb = (hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  /** Linear blend of two colours. */
  const mix = (from, to, amount) => [0, 1, 2].map((channel) => from[channel] + (to[channel] - from[channel]) * amount);
  /** [r, g, b] -> 'rgb(r,g,b)' */
  const css = (colour) => `rgb(${colour[0] | 0},${colour[1] | 0},${colour[2] | 0})`;
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const smoothstep = (value) => { const t = clamp(value, 0, 1); return t * t * (3 - 2 * t); };
  /** Small seeded generator (mulberry32): the same seed always gives the same cut. */
  function seeded(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6D2B79F5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /** Colour at a position (any real number) of a cyclic list of colours, blended between neighbours. */
  function cyclic(colours, position) {
    const count = colours.length;
    const at = ((position % 1) + 1) % 1 * count;
    const index = Math.floor(at);
    return mix(colours[index % count], colours[(index + 1) % count], at - index);
  }

  // colour tables are written as '#rrggbb' above for readability and converted once here
  const POP = {};
  Object.entries(CONFIG.pop.palettes).forEach(([name, palette]) => {
    POP[name] = { ground: rgb(palette.ground), tones: palette.tones ? palette.tones.map(rgb) : null, quarters: palette.quarters || null };
  });
  const OP = {};
  Object.entries(CONFIG.vasarely.palettes).forEach(([name, palette]) => { OP[name] = { ...palette, colours: palette.colours.map(rgb) }; });
  const WHITE = [255, 255, 255];

  /**
   * Pop art: the flat colour of a marble, from its rank (0 = darkest of the face, 1 = lightest).
   * The steps are hard, with a narrow blend so that the borders do not flicker.
   * @param {number[][]} tones  colours from dark to light (one more than CONFIG.pop.steps)
   * @param {number} rank
   */
  function posterise(tones, rank) {
    const { steps, soft } = CONFIG.pop;
    let level = 0;
    while (level < steps.length && rank >= steps[level]) level += 1;
    const colour = tones[Math.min(level, tones.length - 1)];
    if (soft <= 0) return colour;
    if (level < steps.length && steps[level] - rank < soft) {            // just under the next step
      return mix(colour, tones[Math.min(level + 1, tones.length - 1)], smoothstep(0.5 - (steps[level] - rank) / (2 * soft)));
    }
    if (level > 0 && rank - steps[level - 1] < soft) {                    // just over the previous step
      return mix(tones[level - 1], colour, smoothstep(0.5 + (rank - steps[level - 1]) / (2 * soft)));
    }
    return colour;
  }

  /**
   * One cut between two neighbouring jigsaw pieces: three Bezier curves drawing a knob.
   * Returned as 10 points (start, then 3 x [control, control, end]), in puzzle units
   * (one piece = 1). Both neighbours use the same points, one of them backwards.
   *
   * @param {number} x0,y0  start of the cut
   * @param {number} x1,y1  end of the cut
   * @param {number} side   +1 or -1: on which side of the cut the knob sticks out
   * @param {function} random  seeded generator, for the small irregularities
   */
  function cut(x0, y0, x1, y1, side, random) {
    const t = CONFIG.puzzle.tab;
    const j = CONFIG.puzzle.jitter;
    const wobble = () => (random() * 2 - 1) * j;
    const [a, b, c, d, e] = [wobble(), wobble(), wobble(), wobble(), wobble()];
    const alongX = x1 - x0;
    const alongY = y1 - y0;
    const acrossX = -alongY * side;                    // the normal of the cut
    const acrossY = alongX * side;
    const point = (along, across) => [x0 + alongX * along + acrossX * across, y0 + alongY * along + acrossY * across];
    return [
      point(0, 0),
      point(0.2, a), point(0.5 + b + d, -t + c), point(0.5 - t + b, t + c),
      point(0.5 - 2 * t + b - d, 3 * t + c), point(0.5 + 2 * t + b - d, 3 * t + c), point(0.5 + t + b, t + c),
      point(0.5 + b + d, -t + c), point(0.8, e), point(1, 0),
    ];
  }

  /** Append a cut to a path, forwards or backwards. `shift` moves it into the coordinates of the piece. */
  function trace(path, points, backwards, shiftX, shiftY) {
    const p = backwards ? points.slice().reverse() : points;
    for (let index = 1; index < 10; index += 3) {
      path.bezierCurveTo(p[index][0] - shiftX, p[index][1] - shiftY, p[index + 1][0] - shiftX, p[index + 1][1] - shiftY, p[index + 2][0] - shiftX, p[index + 2][1] - shiftY);
    }
  }

  // --------------------------------------------------------------------------
  // THE PORTRAIT
  // --------------------------------------------------------------------------
  class MarblePortrait {
    /**
     * @param {HTMLElement} element  wrapper holding the <img> and the <canvas>
     * @param {{onMode?: function(string)}} options  onMode receives the label of the current state
     */
    constructor(element, options = {}) {
      this.element = element;
      this.wrap = element.closest('[data-portrait-wrap]') || element.parentElement;
      this.image = element.querySelector('img');
      this.canvas = element.querySelector('canvas');
      this.context = this.canvas.getContext('2d');
      this.texture = document.createElement('canvas');     // the picture printed on the jigsaw pieces
      this.onMode = options.onMode || (() => {});
      this.name = this.image.alt || 'Portrait';

      // state
      this.phase = 'waiting';     // waiting -> puzzle -> settling -> looks
      this.look = 0;              // index in CONFIG.looks
      this.wanted = 0;            // look to show once the puzzle is done
      this.dots = [];
      this.pieces = [];
      this.order = [];            // drawing order of the pieces, the last one is on top
      this.count = 0;             // pieces per side
      this.drag = null;           // { piece, offsetX, offsetY, startX, startY, travel }
      this.tap = null;            // same, for a finger
      this.hover = null;
      this.idle = 0;              // seconds without any action on the puzzle
      this.since = 0;             // seconds since the last self-placed piece
      this.seam = 1;              // opacity of the cuts (fades when the puzzle is done)
      this.timer = 0;
      this.pointer = { x: -9999, y: -9999, inside: false };
      this.lens = 0;              // current lens radius (eased)
      this.photo = 0;             // opacity of the full photo (eased)
      this.bulge = 0;             // strength of the op art bulge (eased, 0..1)
      this.bulgeX = 0;
      this.bulgeY = 0;
      this.grip = 0;              // how much the pointer holds the bulge (eased, 0..1)
      this.ground = CONFIG.ink.slice();
      this.groundGoal = CONFIG.ink;
      this.settle = 0;            // frames during which colours and sizes are still changing
      this.tiles = false;         // true while some op art squares are visible
      this.clock = 0;
      this.swallowClick = false;
      this.active = false;
      this.ready = false;
      this.touch = window.matchMedia('(hover: none)').matches;
      this.tick = this.tick.bind(this);

      // ---- interactions on the portrait itself ----
      element.classList.add('is-puzzle');
      element.setAttribute('role', 'button');
      element.setAttribute('tabindex', '0');
      element.addEventListener('pointerdown', (event) => this.down(event));
      element.addEventListener('pointermove', (event) => this.move(event));
      element.addEventListener('pointerup', (event) => this.up(event));
      element.addEventListener('pointercancel', () => this.cancel());
      element.addEventListener('pointerleave', () => { this.pointer.inside = false; this.setHover(null); });
      element.addEventListener('click', () => {
        if (this.swallowClick) { this.swallowClick = false; return; }     // that click belonged to the puzzle
        this.next(this.pointer.x, this.pointer.y);
      });
      element.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        if (this.phase === 'puzzle') this.solve(); else this.next();
      });

      // ---- optional controls next to the portrait ----
      this.hintText = this.wrap.querySelector('[data-portrait-hint]');
      this.solveButton = this.wrap.querySelector('[data-portrait-solve]');
      this.lookButtons = Array.from(this.wrap.querySelectorAll('[data-look]'));
      if (this.solveButton) this.solveButton.addEventListener('click', () => this.solve());
      this.lookButtons.forEach((button) => button.addEventListener('click', () => this.choose(button.dataset.look)));

      const start = () => { this.build(); this.ready = true; this.sync(); this.draw(); };
      // A cached image can call sync immediately, so initialize controls first.
      // The <img> is lazy: force it, then sample it as soon as it is decoded
      this.image.loading = 'eager';
      if (this.image.complete && this.image.naturalWidth) start();
      else this.image.addEventListener('load', start, { once: true });

      let resizeTimer = 0;
      window.addEventListener('resize', () => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => { if (this.ready && this.element.clientWidth !== this.size) { this.build(); this.draw(); } }, 200);
      });
      window.__portrait = this;   // used by the tests in tools/
    }

    // ------------------------------------------------------------------------
    // CONSTRUCTION
    // ------------------------------------------------------------------------
    /** Sample the photograph, create one marble per cell, cut the jigsaw. Called again when the size changes. */
    build() {
      const width = this.element.clientWidth || 400;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      this.size = width;
      this.canvas.width = Math.round(width * ratio);
      this.canvas.height = Math.round(width * ratio);
      this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
      this.texture.width = this.canvas.width;
      this.texture.height = this.canvas.height;
      this.ratio = ratio;

      const grid = width < 320 ? CONFIG.gridSmall : CONFIG.grid;
      const sampler = document.createElement('canvas');
      sampler.width = grid;
      sampler.height = grid;
      const sample = sampler.getContext('2d', { willReadFrequently: true });
      sample.drawImage(this.image, 0, 0, grid, grid);     // the browser averages each cell for us
      const pixels = sample.getImageData(0, 0, grid, grid).data;

      const cell = width / grid;
      this.cell = cell;
      this.grid = grid;
      this.dots = [];
      for (let row = 0; row < grid; row += 1) {
        for (let column = 0; column < grid; column += 1) {
          const offset = (row * grid + column) * 4;
          const colour = [pixels[offset], pixels[offset + 1], pixels[offset + 2]];
          const homeX = (column + 0.5) * cell;
          const homeY = (row + 0.5) * cell;
          this.dots.push({
            column, row, homeX, homeY,
            x: homeX, y: homeY, vx: 0, vy: 0,
            colour,
            brightness: (0.2126 * colour[0] + 0.7152 * colour[1] + 0.0722 * colour[2]) / 255,
            tone: 0,                         // brightness stretched between the dark and the light of the face (set below)
            rank: 0,                         // share of the face that is darker than this marble (set below)
            // what is drawn now ...
            radius: cell * 0.5, shown: colour.slice(), fill: css(colour),
            tile: CONFIG.ink.slice(), tileFill: css(CONFIG.ink), tileAlpha: 0,
            square: false, gloss: true, scale: 1,
            // ... and what the current look asks for
            goalRadius: cell * 0.5, goal: colour, goalTile: CONFIG.ink, goalTileAlpha: 0, goalSquare: false, goalGloss: true,
            wait: 0,                         // frames before this marble starts to change (the wave)
          });
        }
      }
      // tones: the brightness stretched between the darkest and the lightest parts of the face
      const face = CONFIG.toneWindow;
      const sorted = this.dots
        .filter((dot) => dot.column >= grid * face.left && dot.column < grid * face.right && dot.row >= grid * face.top && dot.row < grid * face.bottom)
        .map((dot) => dot.brightness).sort((a, b) => a - b);
      const low = sorted[Math.floor(sorted.length * CONFIG.toneRange[0])];
      const high = sorted[Math.floor(sorted.length * CONFIG.toneRange[1])];
      this.dots.forEach((dot) => {
        dot.tone = clamp((dot.brightness - low) / Math.max(0.05, high - low), 0, 1);
        // rank: position of this brightness in the sorted list (binary search)
        let from = 0;
        let to = sorted.length;
        while (from < to) { const half = (from + to) >> 1; if (sorted[half] < dot.brightness) from = half + 1; else to = half; }
        dot.rank = from / sorted.length;
      });
      this.bulgeX = width / 2;
      this.bulgeY = width / 2;

      const count = width < 320 ? CONFIG.puzzle.piecesSmall : CONFIG.puzzle.pieces;
      if (count !== this.count) this.cutPieces(count, this.phase === 'waiting' ? 'below' : 'home');
      this.print();
      this.applyLook(null);
    }

    /**
     * Cut the picture into count x count jigsaw pieces and lay them out.
     * Positions are fractions of the portrait width, so that they survive a resize.
     * @param {number} count  pieces per side
     * @param {'below'|'home'} from  where the pieces start: out of sight under the frame, or in place
     */
    cutPieces(count, from) {
      const random = seeded(CONFIG.puzzle.seed);
      this.count = count;
      // the cuts: horizontal[r][c] runs under row r-1, vertical[r][c] runs left of column c
      const horizontal = [];
      const vertical = [];
      for (let row = 0; row <= count; row += 1) {
        horizontal.push([]);
        vertical.push([]);
        for (let column = 0; column <= count; column += 1) {
          const inside = (index) => index > 0 && index < count;
          horizontal[row].push(inside(row) && column < count ? cut(column, row, column + 1, row, random() < 0.5 ? 1 : -1, random) : null);
          vertical[row].push(inside(column) && row < count ? cut(column, row, column, row + 1, random() < 0.5 ? 1 : -1, random) : null);
        }
      }
      this.pieces = [];
      for (let row = 0; row < count; row += 1) {
        for (let column = 0; column < count; column += 1) {
          // outline, clockwise from the top left corner, in units of one piece and centred on the piece
          const centreX = column + 0.5;
          const centreY = row + 0.5;
          const path = new Path2D();
          const edge = (points, backwards, endX, endY) => {
            if (points) trace(path, points, backwards, centreX, centreY);
            else path.lineTo(endX - centreX, endY - centreY);
          };
          path.moveTo(-0.5, -0.5);
          edge(horizontal[row][column], false, column + 1, row);
          edge(vertical[row][column + 1], false, column + 1, row + 1);
          edge(horizontal[row + 1][column], true, column, row + 1);
          edge(vertical[row][column], true, column, row);
          path.closePath();
          const homeX = centreX / count;
          const homeY = centreY / count;
          this.pieces.push({
            column, row, path, homeX, homeY,
            x: homeX, y: homeY, angle: 0, scale: 1,          // where it is drawn now
            goalX: homeX, goalY: homeY, goalAngle: 0, goalScale: 1,
            placed: false, home: false, delay: 0, flash: 0,
          });
        }
      }
      this.scatter(from);
    }

    /** Lay the pieces on the table: one per square of the frame, never on its own place, tilted and smaller. */
    scatter(from) {
      const { count, pieces } = this;
      const settings = CONFIG.puzzle;
      // a random order of the squares in which no piece gets its own square
      let squares = pieces.map((piece, index) => index);
      for (let attempt = 0; attempt < 50; attempt += 1) {
        for (let index = squares.length - 1; index > 0; index -= 1) {
          const other = Math.floor(Math.random() * (index + 1));
          [squares[index], squares[other]] = [squares[other], squares[index]];
        }
        if (squares.every((square, index) => square !== index)) break;
      }
      pieces.forEach((piece, index) => {
        const square = squares[index];
        const squareX = ((square % count) + 0.5) / count;
        const squareY = (Math.floor(square / count) + 0.5) / count;
        const wander = () => (Math.random() - 0.5) * 0.3 / count;
        piece.goalX = 0.5 + (squareX - 0.5) * settings.spread + wander();
        piece.goalY = 0.5 + (squareY - 0.5) * settings.spread + wander();
        piece.goalAngle = (0.3 + 0.7 * Math.random()) * settings.looseTilt * (Math.random() < 0.5 ? -1 : 1);
        piece.goalScale = settings.looseScale;
        piece.placed = false;
        piece.home = false;
        piece.flash = 0;
        piece.delay = 0.1 + Math.random() * 0.5;
        if (from === 'below') {
          piece.x = 0.1 + Math.random() * 0.8;
          piece.y = 1.25 + Math.random() * 0.5;
          piece.angle = (Math.random() - 0.5) * 3;
          piece.scale = settings.looseScale;
        } else {
          piece.x = piece.homeX; piece.y = piece.homeY; piece.angle = 0; piece.scale = 1;
        }
      });
      this.order = pieces.slice().sort(() => Math.random() - 0.5);
      this.idle = -1.2;         // the time the pieces need to land does not count as idle
      this.since = 0;
      this.seam = 1;
    }

    /** Draw the picture printed on the jigsaw pieces (the marbles at rest, or the photo) on its own canvas. */
    print() {
      const context = this.texture.getContext('2d');
      const { size, cell } = this;
      context.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
      if (CONFIG.puzzle.texture === 'photo') { context.drawImage(this.image, 0, 0, size, size); return; }
      context.fillStyle = css(CONFIG.ink);
      context.fillRect(0, 0, size, size);
      const radius = cell * 0.5;
      this.dots.forEach((dot) => {
        context.fillStyle = css(dot.colour);
        context.beginPath();
        context.arc(dot.homeX, dot.homeY, radius, 0, Math.PI * 2);
        context.fill();
      });
      if (radius > 2.4) {
        context.fillStyle = 'rgba(255,255,255,0.3)';
        this.dots.forEach((dot) => {
          context.beginPath();
          context.arc(dot.homeX - radius * 0.3, dot.homeY - radius * 0.32, radius * 0.24, 0, Math.PI * 2);
          context.fill();
        });
      }
    }

    // ------------------------------------------------------------------------
    // PUBLIC CONTROLS
    // ------------------------------------------------------------------------
    /** Throw the jigsaw pieces on the table (first time the portrait is seen). */
    assemble() {
      if (this.phase !== 'waiting') return;
      this.phase = 'puzzle';
      this.sync();
    }

    /** Start or stop the animation loop. */
    setActive(active) {
      if (active === this.active || !window.gsap) return;
      this.active = active;
      if (active) window.gsap.ticker.add(this.tick);
      else window.gsap.ticker.remove(this.tick);
    }

    /** Finish the puzzle: the loose pieces fly home one after the other. */
    solve() {
      if (this.phase === 'waiting') this.phase = 'puzzle';
      if (this.phase !== 'puzzle') return;
      this.release();
      let rank = 0;
      this.order.slice().reverse().forEach((piece) => {
        if (piece.placed) return;
        this.place(piece);
        piece.delay = rank * 0.05;
        rank += 1;
      });
    }

    /** Break the picture into pieces again. */
    shuffle() {
      if (!this.ready) return;
      this.release();
      this.phase = 'puzzle';
      this.wanted = 0;
      this.photo = 0;
      this.lens = 0;
      this.element.classList.add('is-puzzle');
      this.scatter('home');
      this.sync();
    }

    /**
     * Button of a family of looks: finishes the puzzle if needed, shows the first look of
     * the family, or the next one of the same family when it is already on.
     * @param {string} family  puzzle, marbles, pop, vasarely, halftone or photo
     */
    choose(family) {
      if (family === 'puzzle') { this.shuffle(); return; }
      const members = CONFIG.looks.map((look, index) => (look.family === family ? index : -1)).filter((index) => index >= 0);
      if (!members.length) return;
      if (this.phase !== 'looks') {            // the puzzle is not finished: finish it, then show that look
        this.wanted = members[0];
        this.solve();
        return;
      }
      const position = members.indexOf(this.look);
      this.setLook(members[(position + 1) % members.length]);
    }

    /** Go to the next look. The colours change in a wave that starts at (x, y), in portrait pixels. */
    next(x, y) {
      if (this.phase !== 'looks') return;
      this.setLook((this.look + 1) % CONFIG.looks.length, x, y);
    }

    /** Show one look of CONFIG.looks. */
    setLook(index, x, y) {
      this.look = index;
      const inside = x >= 0 && x <= this.size && y >= 0 && y <= this.size;
      this.applyLook(inside ? { x, y } : { x: this.size / 2, y: this.size / 2 });
      this.sync();
    }

    // ------------------------------------------------------------------------
    // LOOKS: what each marble should become
    // ------------------------------------------------------------------------
    /**
     * Compute, for every marble, the colour, size and square the current look asks for.
     * @param {{x:number,y:number}|null} origin  where the wave of change starts; null = change at once
     */
    applyLook(origin) {
      const { cell, grid, size } = this;
      const look = CONFIG.looks[this.look];
      const middle = (grid - 1) / 2;
      this.groundGoal = CONFIG.ink;
      this.dots.forEach((dot) => {
        // defaults: a plain marble with the colour of the photo
        dot.goal = dot.colour;
        dot.goalRadius = cell * 0.5;
        dot.goalTileAlpha = 0;
        dot.goalSquare = false;
        dot.goalGloss = look.family === 'marbles';

        if (look.family === 'halftone') {
          dot.goal = CONFIG.paper;
          dot.goalRadius = cell * (0.1 + 0.52 * dot.brightness ** 0.85);
        } else if (look.family === 'pop') {
          let palette = POP[look.palette];
          this.groundGoal = palette.ground;
          if (palette.quarters) {                           // one palette per quarter, clockwise from top left
            const right = dot.column > middle;
            const bottom = dot.row > middle;
            palette = POP[palette.quarters[bottom ? (right ? 2 : 3) : (right ? 1 : 0)]];
          }
          let rank = dot.rank;
          const spot = CONFIG.pop.spot;
          if (spot) {                                       // quiet background: lighter and lighter away from the head
            const away = Math.hypot((dot.homeX / size - spot.x) / spot.rx, (dot.homeY / size - spot.y) / spot.ry);
            rank += (1 - rank) * smoothstep((away - 1) / spot.fade);
          }
          dot.goal = posterise(palette.tones, rank);
          dot.goalRadius = cell * CONFIG.pop.radius;
        } else if (look.family === 'vasarely') {
          const palette = OP[look.palette];
          let squareColour;
          let shapeColour;
          if (palette.field === 'rings') {                  // concentric square rings of flat colours
            const ring = Math.floor(Math.max(Math.abs(dot.column - middle), Math.abs(dot.row - middle)) / palette.ring);
            squareColour = palette.colours[ring % palette.colours.length];
            shapeColour = palette.colours[(ring + 3) % palette.colours.length];
            dot.goalSquare = ring % 2 === 1;
          } else {                                          // colours gliding along the diagonals
            const position = ((dot.column + dot.row) / (2 * grid)) * palette.cycles;
            squareColour = cyclic(palette.colours, position);
            shapeColour = cyclic(palette.colours, position + 0.5);
          }
          // the face stays readable because the square, its shape and the size of the shape all follow the photo:
          // dark places are nearly ink, light places get the full colour and a large pale shape
          dot.goalTile = mix(CONFIG.ink, squareColour, 0.1 + 0.9 * dot.tone ** 1.2);
          dot.goal = mix(CONFIG.ink, mix(shapeColour, WHITE, CONFIG.vasarely.shapeWhite), 0.3 + 0.7 * dot.tone);
          dot.goalRadius = cell * (CONFIG.vasarely.shapeMin + CONFIG.vasarely.shapeGain * dot.tone);
          dot.goalTileAlpha = 1;
        }
        dot.wait = origin ? Math.round((Math.hypot(dot.homeX - origin.x, dot.homeY - origin.y) / size) * CONFIG.wave) : 0;
        if (!origin) this.finishDot(dot);
      });
      if (origin) this.settle = Math.round(CONFIG.wave * 1.5) + 70;
      else { this.settle = 0; this.ground = this.groundGoal.slice(); }
      this.tiles = this.tiles || look.family === 'vasarely';
    }

    /** Put a marble at once in the state the current look asks for. */
    finishDot(dot) {
      dot.radius = dot.goalRadius;
      dot.shown = dot.goal.slice();
      dot.fill = css(dot.shown);
      dot.tile = dot.goalTile.slice();
      dot.tileFill = css(dot.tile);
      dot.tileAlpha = dot.goalTileAlpha;
      dot.square = dot.goalSquare;
      dot.gloss = dot.goalGloss;
    }

    /** Update the texts and buttons around the portrait. */
    sync() {
      const puzzling = this.phase !== 'looks';
      const family = puzzling ? 'puzzle' : CONFIG.looks[this.look].family;
      let label = CONFIG.names[family];
      if (puzzling) {
        label += ` ${this.pieces.filter((piece) => piece.placed).length} / ${this.pieces.length}`;
      } else {
        const members = CONFIG.looks.filter((look) => look.family === family);
        if (members.length > 1) label += ` ${members.indexOf(CONFIG.looks[this.look]) + 1} / ${members.length}`;
      }
      this.onMode(label);
      if (this.hintText) this.hintText.textContent = CONFIG.hints[puzzling && this.touch ? 'puzzleTouch' : family];
      if (this.solveButton) this.solveButton.hidden = this.phase !== 'puzzle' && this.phase !== 'waiting';
      this.lookButtons.forEach((button) => {
        const on = button.dataset.look === family;
        button.classList.toggle('is-on', on);
        button.setAttribute('aria-pressed', String(on));
      });
      this.element.setAttribute('aria-label', puzzling
        ? `${this.name}, as a jigsaw puzzle. Activate to solve it.`
        : `${this.name}, drawn with marbles. Activate to change its colours.`);
    }

    // ------------------------------------------------------------------------
    // POINTER
    // ------------------------------------------------------------------------
    /**
     * Pointer position in the coordinates of the portrait (pixels, before its rotation).
     * The frame is tilted by CSS and by the scroll animation, so the bounding box is not enough.
     */
    locate(event) {
      const box = this.element.getBoundingClientRect();
      const style = window.getComputedStyle(this.element);
      let angle = 0;
      if (style.rotate && style.rotate !== 'none') angle += (parseFloat(style.rotate) || 0) * Math.PI / 180;
      if (style.transform && style.transform !== 'none') {
        const matrix = new DOMMatrixReadOnly(style.transform);
        angle += Math.atan2(matrix.b, matrix.a);
      }
      // a rotation around the centre keeps the centre of the bounding box where it was
      const fromCentreX = event.clientX - (box.left + box.width / 2);
      const fromCentreY = event.clientY - (box.top + box.height / 2);
      const cos = Math.cos(-angle);
      const sin = Math.sin(-angle);
      return { x: fromCentreX * cos - fromCentreY * sin + this.size / 2, y: fromCentreX * sin + fromCentreY * cos + this.size / 2 };
    }

    /** The loose piece under a point (portrait pixels), the one on top first. */
    pieceAt(x, y) {
      const side = this.size / this.count;
      for (let index = this.order.length - 1; index >= 0; index -= 1) {
        const piece = this.order[index];
        if (piece.placed || piece.delay > 0) continue;
        const fromX = x - piece.x * this.size;
        const fromY = y - piece.y * this.size;
        const cos = Math.cos(-piece.angle);
        const sin = Math.sin(-piece.angle);
        const localX = (fromX * cos - fromY * sin) / (piece.scale * side);
        const localY = (fromX * sin + fromY * cos) / (piece.scale * side);
        if (Math.abs(localX) <= 0.6 && Math.abs(localY) <= 0.6) return piece;       // the square plus half a knob
      }
      return null;
    }

    setHover(piece) {
      if (piece === this.hover) return;
      this.hover = piece;
      this.element.style.cursor = this.drag ? 'grabbing' : (piece ? 'grab' : '');
    }

    down(event) {
      if (event.button > 0) return;
      const at = this.locate(event);
      Object.assign(this.pointer, at, { inside: true });
      this.swallowClick = this.phase !== 'looks';          // in the puzzle a click is never "next look"
      if (this.phase !== 'puzzle') return;
      this.idle = 0;
      const piece = this.pieceAt(at.x, at.y);
      if (!piece) return;
      const grip = { piece, offsetX: at.x - piece.x * this.size, offsetY: at.y - piece.y * this.size, startX: event.clientX, startY: event.clientY, travel: 0 };
      if (event.pointerType === 'mouse') {
        // a mouse drags; a finger only taps, so that a vertical swipe keeps scrolling the page
        this.drag = grip;
        this.order.splice(this.order.indexOf(piece), 1);
        this.order.push(piece);
        piece.goalScale = 1;
        piece.goalAngle = 0;
        try { this.element.setPointerCapture(event.pointerId); } catch (error) { /* the pointer is already gone */ }
        this.element.style.cursor = 'grabbing';
      } else {
        this.tap = grip;
      }
    }

    move(event) {
      const at = this.locate(event);
      Object.assign(this.pointer, at, { inside: true });
      const grip = this.drag || this.tap;
      if (grip) grip.travel = Math.max(grip.travel, Math.hypot(event.clientX - grip.startX, event.clientY - grip.startY));
      if (this.drag) {
        const piece = this.drag.piece;
        this.idle = 0;
        piece.x = clamp((at.x - this.drag.offsetX) / this.size, 0.04, 0.96);
        piece.y = clamp((at.y - this.drag.offsetY) / this.size, 0.04, 0.96);
        piece.goalX = piece.x;
        piece.goalY = piece.y;
      } else if (this.phase === 'puzzle' && event.pointerType === 'mouse') {
        this.setHover(this.pieceAt(at.x, at.y));
      }
    }

    up(event) {
      if (this.tap) {                                       // a finger: a tap sends the piece home
        if (this.tap.travel < 12) this.place(this.tap.piece);
        this.tap = null;
        return;
      }
      if (!this.drag) return;
      const { piece, travel } = this.drag;
      const settings = CONFIG.puzzle;
      const gap = Math.hypot(piece.x - piece.homeX, piece.y - piece.homeY) * this.count;       // in piece sides
      if (gap < settings.snap || travel < 6) {
        this.place(piece);                                  // close enough, or a plain click: it goes home
      } else {                                              // dropped elsewhere: it lies down again
        piece.goalScale = settings.looseScale;
        piece.goalAngle = (Math.random() - 0.5) * settings.looseTilt;
      }
      this.release(event);
      this.setHover(this.pieceAt(this.pointer.x, this.pointer.y));
    }

    /** The browser took the gesture back (a scroll, for instance). */
    cancel() {
      this.tap = null;
      if (this.drag) {
        this.drag.piece.goalScale = CONFIG.puzzle.looseScale;
        this.release();
      }
    }

    /** Let go of the piece in hand, if any. */
    release(event) {
      if (!this.drag) return;
      if (event) { try { this.element.releasePointerCapture(event.pointerId); } catch (error) { /* already released */ } }
      this.drag = null;
      this.element.style.cursor = '';
    }

    /** Send a piece to its place. */
    place(piece) {
      if (piece.placed) return;
      piece.placed = true;
      piece.goalX = piece.homeX;
      piece.goalY = piece.homeY;
      piece.goalAngle = 0;
      piece.goalScale = 1;
      piece.delay = 0;
      this.idle = Math.min(this.idle, 0);
      if (this.hover === piece) this.setHover(null);
      this.sync();
    }

    // ------------------------------------------------------------------------
    // ANIMATION
    // ------------------------------------------------------------------------
    /** One animation frame: move things, then draw. Called by the GSAP ticker (time in s, delta in ms). */
    tick(time, delta) {
      if (!this.ready) return;
      const step = clamp((delta || 16.7) / 1000, 0.001, 0.05);
      this.clock += step;
      if (this.phase === 'looks') this.tickLooks();
      else this.tickPuzzle(step);
      this.draw();
    }

    /** The jigsaw: pieces glide to where they should be; the puzzle finishes itself when nobody plays. */
    tickPuzzle(step) {
      const settings = CONFIG.puzzle;
      if (this.phase === 'waiting') return;
      if (this.phase === 'settling') {                      // done: the cuts fade, then the marbles come alive
        this.timer -= step;
        this.seam = clamp(this.timer / settings.settle, 0, 1);
        if (this.timer <= 0) this.wake();
        return;
      }
      let done = true;
      const held = this.drag && this.drag.piece;
      this.pieces.forEach((piece) => {
        if (piece.delay > 0) { piece.delay -= step; done = false; return; }
        const rate = 1 - Math.exp(-step * (piece.placed ? 10 : 6.5));
        if (piece !== held) {
          piece.x += (piece.goalX - piece.x) * rate;
          piece.y += (piece.goalY - piece.y) * rate;
        }
        piece.angle += (piece.goalAngle - piece.angle) * rate * 1.4;
        piece.scale += (piece.goalScale - piece.scale) * rate * 1.4;
        piece.flash *= Math.exp(-step * 3.2);
        if (piece.placed && !piece.home && Math.hypot(piece.x - piece.homeX, piece.y - piece.homeY) < 0.004) {
          // arrived: it clicks in, and goes under the pieces that are still loose
          Object.assign(piece, { x: piece.homeX, y: piece.homeY, angle: 0, scale: 1, home: true, flash: 1 });
          this.order.splice(this.order.indexOf(piece), 1);
          this.order.unshift(piece);
        }
        if (!piece.home) done = false;
      });
      if (done) {
        this.phase = 'settling';
        this.timer = settings.settle;
        this.element.classList.remove('is-puzzle');
        this.sync();
        return;
      }
      // nobody plays: the puzzle finishes itself, one piece at a time
      this.idle += step;
      if (settings.patience > 0 && this.idle > settings.patience && !this.drag) {
        this.since += step;
        const loose = this.pieces.filter((piece) => !piece.placed);
        if (loose.length && this.since >= settings.every) {
          this.since = 0;
          const idle = this.idle;
          this.place(loose[Math.floor(Math.random() * loose.length)]);
          this.idle = idle;                                 // a self-placed piece is not an action of the visitor
        }
      }
    }

    /** The puzzle is done: hand over to the live marbles, in the look that was asked for. */
    wake() {
      this.phase = 'looks';
      this.look = 0;
      this.dots.forEach((dot) => { dot.x = dot.homeX; dot.y = dot.homeY; dot.vx = 0; dot.vy = 0; dot.scale = 1; });
      this.applyLook(null);                                 // exactly the picture that was printed on the pieces
      if (CONFIG.puzzle.texture === 'photo') this.photo = 1;
      if (this.wanted) this.setLook(this.wanted);
      this.wanted = 0;
      this.sync();
    }

    /** The marbles: springs, pointer push or bulge, and the wave of a change of look. */
    tickLooks() {
      const { pointer, size } = this;
      const family = CONFIG.looks[this.look].family;
      const op = family === 'vasarely';
      const pushing = pointer.inside && family !== 'photo' && !op;
      const reach = size * CONFIG.reach;

      // op art: a bulge under the pointer, or wandering slowly when the pointer is away
      this.bulge += ((op ? 1 : 0) - this.bulge) * 0.1;
      const bulgeGoalX = pointer.inside ? pointer.x : size * (0.5 + 0.16 * Math.cos(this.clock * 0.55));
      const bulgeGoalY = pointer.inside ? pointer.y : size * (0.46 + 0.12 * Math.sin(this.clock * 0.8));
      this.bulgeX += (bulgeGoalX - this.bulgeX) * 0.14;
      this.bulgeY += (bulgeGoalY - this.bulgeY) * 0.14;
      this.grip += ((pointer.inside ? 1 : 0) - this.grip) * 0.08;      // 0: the bulge wanders, 1: it is under the pointer
      const strength = (CONFIG.vasarely.rest + (CONFIG.vasarely.strength - CONFIG.vasarely.rest) * this.grip) * this.bulge;
      const bulgeRadius = size * CONFIG.vasarely.radius;
      const changing = this.settle > 0;

      this.dots.forEach((dot) => {
        // where the marble wants to be, and how big it is drawn there
        let goalX = dot.homeX;
        let goalY = dot.homeY;
        let scale = 1;
        if (strength > 0.01) {
          const fromX = dot.homeX - this.bulgeX;
          const fromY = dot.homeY - this.bulgeY;
          const t = Math.hypot(fromX, fromY) / bulgeRadius;
          if (t < 1) {
            // radial map r -> r * (1 + k (1 - t)^2): the centre is magnified, the rim keeps its place
            const gain = 1 + strength * (1 - t) * (1 - t);
            const radial = gain - 2 * strength * t * (1 - t);       // derivative of the map: the stretch along the radius
            goalX = this.bulgeX + fromX * gain;
            goalY = this.bulgeY + fromY * gain;
            scale = Math.sqrt(gain * Math.max(0.3, radial));
          }
        }
        dot.scale += (scale - dot.scale) * 0.2;
        let ax = (goalX - dot.x) * CONFIG.spring;
        let ay = (goalY - dot.y) * CONFIG.spring;
        if (pushing) {
          const dx = dot.x - pointer.x;
          const dy = dot.y - pointer.y;
          const distance = Math.hypot(dx, dy) || 0.001;
          if (distance < reach) {
            const force = ((reach - distance) / reach) * CONFIG.push;
            ax += (dx / distance) * force;
            ay += (dy / distance) * force;
          }
        }
        dot.vx = (dot.vx + ax) * CONFIG.damping;
        dot.vy = (dot.vy + ay) * CONFIG.damping;
        dot.x += dot.vx;
        dot.y += dot.vy;

        // size and colour ease towards the current look, each marble when the wave reaches it
        if (!changing) return;
        if (dot.wait > 0) { dot.wait -= 1; return; }
        dot.square = dot.goalSquare;
        dot.gloss = dot.goalGloss;
        dot.radius += (dot.goalRadius - dot.radius) * CONFIG.ease;
        dot.tileAlpha += (dot.goalTileAlpha - dot.tileAlpha) * CONFIG.ease;
        for (let channel = 0; channel < 3; channel += 1) {
          dot.shown[channel] += (dot.goal[channel] - dot.shown[channel]) * CONFIG.ease;
          if (dot.goalTileAlpha) dot.tile[channel] += (dot.goalTile[channel] - dot.tile[channel]) * CONFIG.ease;
        }
        dot.fill = css(dot.shown);
        if (dot.goalTileAlpha) dot.tileFill = css(dot.tile);
      });
      if (changing) {
        this.settle -= 1;
        if (this.settle === 0) {                            // the wave has passed: everything is exactly at its goal
          this.dots.forEach((dot) => this.finishDot(dot));
          this.tiles = op;
        }
      }
      for (let channel = 0; channel < 3; channel += 1) this.ground[channel] += (this.groundGoal[channel] - this.ground[channel]) * 0.1;
      this.lens += ((pushing ? size * CONFIG.lens : 0) - this.lens) * 0.18;
      this.photo += ((family === 'photo' ? 1 : 0) - this.photo) * 0.12;
    }

    // ------------------------------------------------------------------------
    // DRAWING
    // ------------------------------------------------------------------------
    draw() {
      const { context, size } = this;
      context.fillStyle = css(this.phase === 'looks' ? this.ground : CONFIG.ink);
      context.fillRect(0, 0, size, size);
      if (this.phase === 'looks') this.drawLooks();
      else this.drawPuzzle();
    }

    /** The jigsaw: a faint picture as a guide, the pieces in place, then the loose ones on top. */
    drawPuzzle() {
      const { context, size, count } = this;
      const settings = CONFIG.puzzle;
      const side = size / count;
      const settling = this.phase === 'settling';
      context.globalAlpha = settling ? 1 : settings.guide;
      context.drawImage(this.texture, 0, 0, size, size);
      context.globalAlpha = 1;
      const held = this.drag && this.drag.piece;
      this.order.forEach((piece) => {
        const unit = piece.scale * side;                    // pixels per piece side
        context.save();
        context.translate(piece.x * size, piece.y * size);
        context.rotate(piece.angle);
        context.scale(unit, unit);
        if (!piece.home) {                                  // a loose piece casts a shadow on what lies under it
          context.save();
          context.translate(0.035, 0.05);
          context.fillStyle = 'rgba(8,5,22,0.4)';
          context.fill(piece.path);
          context.restore();
        }
        if (!settling) {
          context.save();
          context.clip(piece.path);
          context.drawImage(this.texture, -(piece.column + 0.5), -(piece.row + 0.5), count, count);
          context.restore();
        }
        // the cut: cream, sun yellow for the piece in hand or under the pointer, a flash when it clicks in
        const lit = piece === held || piece === this.hover;
        const edge = lit ? CONFIG.sun : mix(CONFIG.paper, CONFIG.sun, piece.flash);
        context.globalAlpha = (settling ? this.seam : 1) * (piece.home ? 0.55 + 0.45 * piece.flash : 0.95);
        context.strokeStyle = css(edge);
        context.lineWidth = (lit ? 2.4 : 1.3 + 2 * piece.flash) / unit;
        context.lineJoin = 'round';
        context.stroke(piece.path);
        context.restore();
      });
      context.globalAlpha = 1;
    }

    /** The marbles in their current look, the photo over them when asked, the lens under the pointer. */
    drawLooks() {
      const { context, size, cell } = this;
      if (this.photo < 0.98) {
        if (this.tiles) {                                   // op art: the squares first
          const half = cell * CONFIG.vasarely.tile;
          this.dots.forEach((dot) => {
            if (dot.tileAlpha < 0.02) return;
            const reach = half * dot.scale;
            context.globalAlpha = dot.tileAlpha;
            context.fillStyle = dot.tileFill;
            context.fillRect(dot.x - reach, dot.y - reach, reach * 2, reach * 2);
          });
          context.globalAlpha = 1;
        }
        this.dots.forEach((dot) => {
          const radius = Math.max(0.2, dot.radius * dot.scale);
          context.fillStyle = dot.fill;
          if (dot.square && dot.tileAlpha > 0.5) {          // op art: a square inside the square
            const reach = radius * 0.88;
            context.fillRect(dot.x - reach, dot.y - reach, reach * 2, reach * 2);
            return;
          }
          context.beginPath();
          context.arc(dot.x, dot.y, radius, 0, Math.PI * 2);
          context.fill();
          if (dot.gloss && radius > 2.4) {                  // a small highlight turns a disc into a marble
            context.fillStyle = 'rgba(255,255,255,0.3)';
            context.beginPath();
            context.arc(dot.x - radius * 0.3, dot.y - radius * 0.32, radius * 0.24, 0, Math.PI * 2);
            context.fill();
          }
        });
      }
      if (this.photo > 0.02) {
        context.globalAlpha = this.photo;
        context.drawImage(this.image, 0, 0, size, size);
        context.globalAlpha = 1;
      }
      if (this.lens > 2) {                                  // the lens shows the real photograph under the pointer
        context.save();
        context.beginPath();
        context.arc(this.pointer.x, this.pointer.y, this.lens, 0, Math.PI * 2);
        context.clip();
        context.drawImage(this.image, 0, 0, size, size);
        context.restore();
        context.strokeStyle = css(CONFIG.paper);
        context.lineWidth = 3;
        context.beginPath();
        context.arc(this.pointer.x, this.pointer.y, this.lens, 0, Math.PI * 2);
        context.stroke();
      }
    }
  }

  MarblePortrait.CONFIG = CONFIG;       // read by the tests in tools/
  window.MarblePortrait = MarblePortrait;
}());
