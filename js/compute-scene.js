/**
 * compute-scene.js - "Computation": one simulated cohort, four steps of analysis.
 *
 * WHAT IT DOES
 *   Sixty marbles are sixty individuals. The same marbles travel through four
 *   pictures, one per step of an analysis:
 *     1. measure  a table: one column per individual, nine measures (three at
 *                 each scale: molecules, circuits, behavior)
 *     2. link     a ring of the nine measures; a line joins two measures of
 *                 different scales when they are correlated in the cohort
 *     3. group    a map (principal components) on which k-means looks for
 *                 profiles, step by step; the reader chooses how many
 *     4. predict  a small neural network learns to place each individual
 *                 between resilient and vulnerable; one lane for the individuals
 *                 it trained on, one for those it never saw; the outcomes can be
 *                 shuffled as a control
 *   Pointing at a marble (or tapping it) follows that individual in every step.
 *
 * HOW IT WORKS
 *   The cohort is SIMULATED from a fixed seed (see CONFIG and buildCohort): two
 *   hidden traits per individual, three profiles, nine noisy measures, and a
 *   liability that crosses a threshold for the "vulnerable" outcome, as in the
 *   toy model of chapter 02. Nothing else is drawn in advance: the correlations,
 *   the principal axes, the k-means steps, the silhouettes and the training of
 *   the network are computed in the browser by the functions of section 2,
 *   which are also exposed as ComputeScene.maths so that tools can check them
 *   against reference implementations.
 *
 *   The texts of the four steps live in the page (index.html), one
 *   <li data-compute-step> each, so they are readable without JavaScript.
 *
 * Usage:
 *   const scene = new ComputeScene(wrapper);
 *   scene.setActive(true);   // draw only while visible
 *   scene.begin();           // start the story (once)
 *   scene.goTo(2);           // 0 measure, 1 link, 2 group, 3 predict
 *
 * Requires GSAP (window.gsap) for its ticker.
 */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. PARAMETERS
  // --------------------------------------------------------------------------
  const CONFIG = {
    // ---- the simulated cohort ------------------------------------------------
    seed: 7,                    // change it and the whole cohort changes
    individuals: 60,
    heldOut: 20,                // individuals the network never sees while it learns
    scales: [                   // three measures per scale, named M1..M3, C1..C3, B1..B3
      { id: 'molecules', label: 'molecules', letter: 'M' },
      { id: 'circuits', label: 'circuits', letter: 'C' },
      { id: 'behavior', label: 'behavior', letter: 'B' },
    ],
    profiles: [                 // where each profile sits on the two hidden traits, and its share of the cohort
      { centre: [-1.25, -0.55], share: 0.4 },
      { centre: [1.2, -0.75], share: 0.33 },
      { centre: [0.15, 1.35], share: 0.27 },
    ],
    spread: 0.62,               // how much individuals of one profile differ on the hidden traits
    loadings: [                 // how much each measure follows hidden trait 1 and hidden trait 2
      [0.9, 0.1], [0.6, -0.5], [-0.2, 0.8],     // M1, M2, M3
      [0.8, 0.3], [-0.6, 0.4], [0.1, 0.9],      // C1, C2, C3
      [0.7, 0.2], [-0.5, -0.6], [0.3, 0.8],     // B1, B2, B3
    ],
    noise: 0.7,                 // measurement noise added to every measure
    liability: { weights: [0.95, 0.6], noise: 0.55, share: 0.3 },   // share = fraction above the threshold

    // ---- the analysis ----------------------------------------------------------
    link: { minimum: 0.25 },    // weaker correlations are not drawn
    kmeans: { groups: 3, choices: [2, 3, 4, 5], restarts: 80, maxSteps: 40, stepSeconds: 0.85, firstStart: 9 },   // firstStart: seed of the first animated run
    network: { hidden: 5, rate: 0.5, decay: 0.002, passes: 400, seconds: 5.5 },

    // ---- the story -------------------------------------------------------------
    autoplay: [6, 9, 11],       // seconds spent on steps 1, 2, 3 before the next one starts by itself
    demoSeconds: 1.5,           // step 4, nobody pointed at: time on each individual shown to the network

    // ---- the look --------------------------------------------------------------
    aspect: 0.8,                // height / width of the stage
    pixelRatio: 2,
    colours: {
      ink: '#15102e', paper: '#f6efe2', coral: '#ff5436', jade: '#12a58c',
      high: '#ffc531',          // a value above the mean, a positive correlation or weight
      low: '#7cc4ff',           // a value below the mean, a negative correlation or weight
      zero: '#2a2150',          // a value at the mean
      node: '#221a45',
    },
    // groups found by k-means: never coral or jade, which mean vulnerable and resilient on this site
    groups: ['#ffc531', '#7cc4ff', '#c8b8ff', '#ff9ed0', '#f6efe2'],
    ease: 6.5,                  // how fast marbles glide to their place (1 / seconds)
  };

  const MEASURES = CONFIG.scales.length * 3;
  const STEPS = ['measure', 'link', 'group', 'predict'];

  // --------------------------------------------------------------------------
  // 2. THE MATHS (pure functions, no drawing)
  // --------------------------------------------------------------------------
  /** Small seeded random generator (mulberry32): the same seed gives the same numbers on every machine. */
  function randomSource(seed) {
    let a = seed >>> 0;
    return function next() {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** One draw from a standard normal distribution (Box-Muller). */
  function normal(random) {
    let u = 0;
    while (u === 0) u = random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random());
  }

  /** Shuffle an array in place (Fisher-Yates) and return it. */
  function shuffle(list, random) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 1) s += a[i] * b[i]; return s; };
  const squaredDistance = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 1) s += (a[i] - b[i]) ** 2; return s; };

  /** Apply per-measure means and sample SDs fitted only on the reference rows. */
  function standardize(rows, reference) {
    const means = reference[0].map((_, j) =>
      reference.reduce((sum, row) => sum + row[j], 0) / reference.length);
    const scales = means.map((mean, j) => Math.sqrt(
      reference.reduce((sum, row) => sum + (row[j] - mean) ** 2, 0) / (reference.length - 1)
    ) || 1);
    return rows.map(row => row.map((value, j) => (value - means[j]) / scales[j]));
  }

  /**
   * Simulate the cohort.
   * Each individual gets a profile, two hidden traits around the centre of that profile,
   * nine measures (a mix of the two traits plus noise, then z-scored column by column),
   * a liability (another mix of the traits plus noise) and an outcome: liability above
   * the threshold that leaves `liability.share` of the cohort on the vulnerable side.
   * @returns {{X: number[][], predictionX: number[][], profile: number[], liability: number[], outcome: number[], heldOut: boolean[]}}
   */
  function buildCohort(config) {
    const random = randomSource(config.seed);
    const n = config.individuals;
    // profiles, in shares, then mixed so that neighbours in the table are unrelated
    const profile = [];
    config.profiles.forEach((p, index) => {
      const count = index === config.profiles.length - 1 ? n - profile.length : Math.round(p.share * n);
      for (let i = 0; i < count; i += 1) profile.push(index);
    });
    shuffle(profile, random);

    const traits = profile.map((p) => config.profiles[p].centre.map((c) => c + config.spread * normal(random)));
    const raw = traits.map((u) => config.loadings.map((w) => dot(w, u) + config.noise * normal(random)));

    const liability = traits.map((u) => dot(config.liability.weights, u) + config.liability.noise * normal(random));
    const sorted = liability.slice().sort((a, b) => a - b);
    const threshold = sorted[Math.round(n * (1 - config.liability.share)) - 1];
    const outcome = liability.map((l) => (l > threshold ? 1 : 0));

    // held-out individuals: drawn at random within each outcome, so that both lanes hold both outcomes
    const heldOut = new Array(n).fill(false);
    [1, 0].forEach((value) => {
      const members = shuffle(outcome.map((o, i) => i).filter((i) => outcome[i] === value), random);
      const take = Math.round(members.length * (config.heldOut / n));
      members.slice(0, take).forEach((i) => { heldOut[i] = true; });
    });
    const X = standardize(raw, raw);  // Measures, correlations and groups describe the whole cohort.
    const predictionX = standardize(raw, raw.filter((_, i) => !heldOut[i]));
    return { X, predictionX, profile, liability, outcome, heldOut };
  }

  /** Pearson correlation between every pair of columns of X (columns are already z-scored). */
  function correlations(X) {
    const n = X.length;
    const r = [];
    for (let a = 0; a < MEASURES; a += 1) {
      r.push([]);
      for (let b = 0; b < MEASURES; b += 1) {
        let s = 0;
        for (let i = 0; i < n; i += 1) s += X[i][a] * X[i][b];
        r[a].push(s / (n - 1));
      }
    }
    return r;
  }

  /**
   * The two first principal axes of X, by power iteration on the covariance matrix
   * (after the first axis is found, its share is removed from the matrix: deflation).
   * @returns {{axes: number[][], explained: number[]}} unit vectors and their share of the total variance
   */
  function principalAxes(X) {
    const C = correlations(X);   // z-scored columns: covariance = correlation
    const total = C.reduce((s, row, i) => s + row[i], 0);
    const axes = [];
    const explained = [];
    for (let k = 0; k < 2; k += 1) {
      let v = new Array(MEASURES).fill(0).map((_, i) => 1 + 0.1 * i);
      let value = 0;
      for (let iteration = 0; iteration < 500; iteration += 1) {
        const w = C.map((row) => dot(row, v));
        value = Math.sqrt(dot(w, w));
        v = w.map((x) => x / value);
      }
      // a fixed sign, so that the map does not flip from one machine to the next
      const biggest = v.reduce((best, x, i) => (Math.abs(x) > Math.abs(v[best]) ? i : best), 0);
      if (v[biggest] < 0) v = v.map((x) => -x);
      axes.push(v);
      explained.push(value / total);
      for (let a = 0; a < MEASURES; a += 1) for (let b = 0; b < MEASURES; b += 1) C[a][b] -= value * v[a] * v[b];
    }
    return { axes, explained };
  }

  /** For each row of X, the index of the nearest centre. */
  function nearest(X, centres) {
    return X.map((row) => {
      let best = 0;
      let bestDistance = Infinity;
      centres.forEach((centre, c) => {
        const d = squaredDistance(row, centre);
        if (d < bestDistance) { bestDistance = d; best = c; }
      });
      return best;
    });
  }

  /**
   * k-means (Lloyd's algorithm), keeping every step for the animation.
   * history[0] holds the starting centres; each next entry holds the centres moved to the mean
   * of their group, and the new groups. It stops when no individual changes group.
   * Two ways to start: "spread" (k-means++: the first centre at random, the next ones preferably
   * far from those already chosen), or plain: k individuals drawn at random. The plain start
   * is the one shown on screen, because it has further to travel.
   * @returns {{centres: number[][], groups: number[]}[]}
   */
  function kmeans(X, k, random, maxSteps, spread = true) {
    let centres;
    if (spread) {
      centres = [X[Math.floor(random() * X.length)].slice()];
      while (centres.length < k) {
        const d = X.map((row) => Math.min(...centres.map((c) => squaredDistance(row, c))));
        let target = random() * d.reduce((s, x) => s + x, 0);
        let pick = 0;
        while (pick < X.length - 1 && target > d[pick]) { target -= d[pick]; pick += 1; }
        centres.push(X[pick].slice());
      }
    } else {
      centres = shuffle(X.map((row, i) => i), random).slice(0, k).map((i) => X[i].slice());
    }
    const history = [{ centres, groups: nearest(X, centres) }];
    for (let step = 0; step < maxSteps; step += 1) {
      const last = history[history.length - 1];
      const moved = last.centres.map((centre, c) => {
        const members = X.filter((row, i) => last.groups[i] === c);
        if (!members.length) return centre.slice();   // an empty group keeps its centre
        return centre.map((_, j) => members.reduce((s, row) => s + row[j], 0) / members.length);
      });
      const groups = nearest(X, moved);
      history.push({ centres: moved, groups });
      if (groups.every((g, i) => g === last.groups[i])) break;
    }
    return history;
  }

  /** Sum of squared distances between each individual and the centre of its group. */
  function inertia(X, centres, groups) {
    return X.reduce((s, row, i) => s + squaredDistance(row, centres[groups[i]]), 0);
  }

  /**
   * Mean silhouette: for each individual, (b - a) / max(a, b), with a = mean distance to its own
   * group and b = mean distance to the nearest other group. Near 1: well separated groups. Near 0: overlap.
   */
  function silhouette(X, groups, k) {
    const n = X.length;
    let total = 0;
    for (let i = 0; i < n; i += 1) {
      const sums = new Array(k).fill(0);
      const counts = new Array(k).fill(0);
      for (let j = 0; j < n; j += 1) {
        if (j === i) continue;
        sums[groups[j]] += Math.sqrt(squaredDistance(X[i], X[j]));
        counts[groups[j]] += 1;
      }
      const own = groups[i];
      if (counts[own] === 0) continue;   // alone in its group: silhouette 0 by convention
      const a = sums[own] / counts[own];
      let b = Infinity;
      for (let c = 0; c < k; c += 1) if (c !== own && counts[c] > 0) b = Math.min(b, sums[c] / counts[c]);
      total += (b - a) / Math.max(a, b);
    }
    return total / n;
  }

  /** Best of several k-means runs (lowest inertia), with its silhouette. Every other run uses the plain start. */
  function bestGrouping(X, k, seed, restarts, maxSteps) {
    let best = null;
    for (let run = 0; run < restarts; run += 1) {
      const history = kmeans(X, k, randomSource(seed + 101 * run), maxSteps, run % 2 === 0);
      const last = history[history.length - 1];
      const value = inertia(X, last.centres, last.groups);
      if (!best || value < best.inertia) best = { inertia: value, groups: last.groups, centres: last.centres };
    }
    best.silhouette = silhouette(X, best.groups, k);
    return best;
  }

  /**
   * A very small neural network: 9 inputs, one hidden layer (tanh), one output (sigmoid).
   * Trained by plain gradient descent on the whole training set at each pass (cross-entropy
   * loss plus a small weight decay).
   */
  class TinyNetwork {
    constructor(inputs, hidden, random) {
      this.inputs = inputs;
      this.hidden = hidden;
      this.w1 = Array.from({ length: hidden }, () => Array.from({ length: inputs }, () => (0.6 * normal(random)) / Math.sqrt(inputs)));
      this.b1 = new Array(hidden).fill(0);
      this.w2 = Array.from({ length: hidden }, () => 0.3 * normal(random));
      this.b2 = 0;
    }

    /** @returns {{hidden: number[], output: number}} activations for one individual */
    forward(x) {
      const hidden = this.w1.map((weights, h) => Math.tanh(dot(weights, x) + this.b1[h]));
      const output = 1 / (1 + Math.exp(-(dot(this.w2, hidden) + this.b2)));
      return { hidden, output };
    }

    /** One pass over the training set. @returns {number} mean cross-entropy before the update */
    train(X, y, rate, decay) {
      const n = X.length;
      const g1 = this.w1.map((row) => row.map(() => 0));
      const gb1 = this.b1.map(() => 0);
      const g2 = this.w2.map(() => 0);
      let gb2 = 0;
      let loss = 0;
      for (let i = 0; i < n; i += 1) {
        const { hidden, output } = this.forward(X[i]);
        loss -= y[i] ? Math.log(Math.max(output, 1e-9)) : Math.log(Math.max(1 - output, 1e-9));
        const delta = output - y[i];   // derivative of the loss with respect to the input of the sigmoid
        gb2 += delta;
        for (let h = 0; h < this.hidden; h += 1) {
          g2[h] += delta * hidden[h];
          const back = delta * this.w2[h] * (1 - hidden[h] * hidden[h]);
          gb1[h] += back;
          for (let j = 0; j < this.inputs; j += 1) g1[h][j] += back * X[i][j];
        }
      }
      for (let h = 0; h < this.hidden; h += 1) {
        this.w2[h] -= rate * (g2[h] / n + decay * this.w2[h]);
        this.b1[h] -= rate * (gb1[h] / n);
        for (let j = 0; j < this.inputs; j += 1) this.w1[h][j] -= rate * (g1[h][j] / n + decay * this.w1[h][j]);
      }
      this.b2 -= rate * (gb2 / n);
      return loss / n;
    }
  }

  /**
   * Area under the ROC curve: the chance that a vulnerable individual gets a higher score than a
   * resilient one (0.5 = no better than a coin, 1 = perfect). Used by the tests only, never shown.
   */
  function auc(scores, labels) {
    let wins = 0;
    let pairs = 0;
    for (let i = 0; i < scores.length; i += 1) {
      if (!labels[i]) continue;
      for (let j = 0; j < scores.length; j += 1) {
        if (labels[j]) continue;
        pairs += 1;
        if (scores[i] > scores[j]) wins += 1;
        else if (scores[i] === scores[j]) wins += 0.5;
      }
    }
    return pairs ? wins / pairs : NaN;
  }

  /** Convex hull of 2D points (Andrew's monotone chain), counter-clockwise. */
  function hull(points) {
    const sorted = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (sorted.length < 3) return sorted;
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (list) => {
      const out = [];
      list.forEach((p) => {
        while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
        out.push(p);
      });
      out.pop();
      return out;
    };
    return half(sorted).concat(half(sorted.slice().reverse()));
  }

  // --------------------------------------------------------------------------
  // 3. SMALL DRAWING HELPERS
  // --------------------------------------------------------------------------
  const clamp = (x, low, high) => Math.max(low, Math.min(high, x));
  const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
  const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  const css = (rgb, alpha = 1) => `rgba(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}, ${alpha})`;

  const RGB = {};
  Object.keys(CONFIG.colours).forEach((name) => { RGB[name] = toRgb(CONFIG.colours[name]); });
  const GROUPS = CONFIG.groups.map(toRgb);

  /** Colour of a z-score, or of any signed value once divided by its scale: blue below zero, yellow above. */
  function signed(value, scale = 2) {
    const t = clamp(value / scale, -1, 1);
    return t >= 0 ? mix(RGB.zero, RGB.high, t) : mix(RGB.zero, RGB.low, -t);
  }

  // --------------------------------------------------------------------------
  // 4. THE SCENE
  // --------------------------------------------------------------------------
  class ComputeScene {
    /** @param {HTMLElement} wrapper element holding the canvas, the step buttons, the options and the texts */
    constructor(wrapper) {
      this.wrapper = wrapper;
      this.canvas = wrapper.querySelector('.compute__canvas');
      this.context = this.canvas.getContext('2d');
      this.items = Array.from(wrapper.querySelectorAll('[data-compute-step]'));
      this.tabs = wrapper.querySelector('.compute__tabs');
      this.options = Array.from(wrapper.querySelectorAll('[data-compute-opt]'));

      // ---- the whole analysis of the cohort, done once -------------------------
      const cohort = buildCohort(CONFIG);
      this.cohort = cohort;
      this.n = cohort.X.length;
      this.r = correlations(cohort.X);
      this.pca = principalAxes(cohort.X);
      this.scores = cohort.X.map((row) => this.project(row));
      const along = (axis) => this.scores.map((s) => s[axis]);
      this.extent = { x0: Math.min(...along(0)), x1: Math.max(...along(0)), y0: Math.min(...along(1)), y1: Math.max(...along(1)) };
      // pairs of measures taken at different scales, strongest correlation first
      this.links = [];
      for (let a = 0; a < MEASURES; a += 1) {
        for (let b = a + 1; b < MEASURES; b += 1) {
          if (Math.floor(a / 3) !== Math.floor(b / 3) && Math.abs(this.r[a][b]) >= CONFIG.link.minimum) this.links.push({ a, b, r: this.r[a][b] });
        }
      }
      this.links.sort((p, q) => Math.abs(q.r) - Math.abs(p.r));
      this.separation = null;          // silhouette for each number of groups on offer: see separate()

      // ---- state -------------------------------------------------------------------
      this.active = false;
      this.started = false;
      this.auto = true;                // the steps follow each other until the visitor takes over
      this.step = 0;
      this.previous = -1;              // step we are leaving (its picture fades out)
      this.stepTime = 0;               // seconds since the current step started
      this.time = 0;
      this.hover = -1;                 // individual under the pointer
      this.pinned = -1;                // individual chosen by a click or a tap
      this.node = -1;                  // measure under the pointer (step 2)
      this.nodePinned = -1;
      this.groupsWanted = CONFIG.kmeans.groups;
      this.starts = 0;                 // how many times k-means was restarted (changes its starting centres)
      this.trainings = 0;
      this.shuffled = false;
      this.km = null;
      this.fit = null;
      this.demo = { index: 0, since: 0 };
      this.focusSince = 0;
      this.lastFocus = -1;
      this.dots = cohort.X.map((row, i) => ({ x: 0, y: 0, r: 1, tx: 0, ty: 0, tr: 1, colour: RGB.paper.slice(), target: RGB.paper, jitter: 0, wait: 0, index: i }));
      const scatter = randomSource(CONFIG.seed + 5);
      this.dots.forEach((d) => { d.jitter = scatter() * 2 - 1; });
      this.tick = this.tick.bind(this);

      this.buildControls();
      this.startKmeans();
      this.startTraining();
      this.resize();
      if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(this.canvas);
      this.bindPointer();
      this.show(0);
      // labels are drawn with the fonts of the page: draw again once they are there
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!this.active) this.draw(); });
    }

    // ----------------------------------------------------------------- setup ----
    /** Position of one individual (or of a centre) on the two principal axes. */
    project(row) {
      return [dot(row, this.pca.axes[0]), dot(row, this.pca.axes[1])];
    }

    /** One button per step, and the buttons of the options row. */
    buildControls() {
      this.buttons = this.items.map((item, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'compute__tab';
        button.setAttribute('role', 'tab');
        button.setAttribute('aria-controls', item.id = 'analysis-' + index);
        button.addEventListener('keydown', event => {
          const last = this.items.length - 1;
          const next = { ArrowRight:(index + 1) % (last + 1), ArrowLeft:(index + last) % (last + 1), Home:0, End:last }[event.key];
          if (next === undefined) return;
          event.preventDefault();
          this.buttons[next].focus();
          this.buttons[next].click();
        });
        button.textContent = item.dataset.label || STEPS[index];
        button.addEventListener('click', () => { this.auto = false; this.goTo(index); });
        this.tabs.appendChild(button);
        return button;
      });
      this.groupButtons = Array.from(this.wrapper.querySelectorAll('[data-compute-k]'));
      this.groupButtons.forEach((button) => {
        button.addEventListener('click', () => { this.auto = false; this.setGroups(Number(button.dataset.computeK)); });
      });
      // the bars of those buttons need many runs of k-means: see separateSoon() and separate()
      const act = (name, run) => {
        const button = this.wrapper.querySelector(`[data-compute-action="${name}"]`);
        if (button) button.addEventListener('click', () => { this.auto = false; run(button); });
        return button;
      };
      act('restart', () => { this.starts += 1; this.startKmeans(); });
      act('train', () => { this.trainings += 1; this.startTraining(); });
      this.shuffleButton = act('shuffle', () => this.setShuffled(!this.shuffled));
      this.syncControls();
    }

    /**
     * How well separated the groups are, for each number of groups on offer (best of many runs of
     * k-means, then the mean silhouette). Each button gets a small bar of that height. Computed once.
     */
    separate() {
      if (this.separation) return;
      const partial = this.partial || {};
      CONFIG.kmeans.choices.forEach((k) => {
        if (!(k in partial)) partial[k] = bestGrouping(this.cohort.X, k, CONFIG.seed, CONFIG.kmeans.restarts, CONFIG.kmeans.maxSteps).silhouette;
      });
      this.separation = partial;
      const best = Math.max(...Object.values(this.separation));
      this.groupButtons.forEach((button) => {
        const value = this.separation[Number(button.dataset.computeK)] || 0;
        button.style.setProperty('--s', String(clamp(value / best, 0.08, 1)));
        button.title = `silhouette ${value.toFixed(2)}`;
      });
    }

    /**
     * The same computation spread over a few moments, one number of groups at a time, so that the
     * page never stalls: started when the visitor arrives on the panel, long before step 3.
     */
    separateSoon() {
      if (this.separation || this.partial) return;
      this.partial = {};
      const waiting = CONFIG.kmeans.choices.slice();
      const next = () => {
        if (this.separation) return;                 // step 3 was opened meanwhile: separate() finished the job
        const k = waiting.shift();
        this.partial[k] = bestGrouping(this.cohort.X, k, CONFIG.seed, CONFIG.kmeans.restarts, CONFIG.kmeans.maxSteps).silhouette;
        if (waiting.length) setTimeout(next, 120); else this.separate();
      };
      setTimeout(next, 500);
    }

    /** Buttons and texts follow the state. */
    syncControls() {
      this.groupButtons.forEach((button) => {
        const on = Number(button.dataset.computeK) === this.groupsWanted;
        button.classList.toggle('is-on', on);
        button.setAttribute('aria-pressed', String(on));
      });
      if (this.shuffleButton) {
        this.shuffleButton.classList.toggle('is-on', this.shuffled);
        this.shuffleButton.setAttribute('aria-pressed', String(this.shuffled));
        this.shuffleButton.textContent = this.shuffled ? 'real outcomes' : 'shuffle the outcomes';
      }
    }

    /** Show the text, the tab and the options of a step. */
    show(step) {
      this.items.forEach((item, index) => {
        item.classList.toggle('is-current', index === step);
        this.buttons[index].classList.toggle('is-on', index === step);
        this.buttons[index].tabIndex = index === step ? 0 : -1;
        this.buttons[index].setAttribute('aria-selected', String(index === step));
      });
      this.options.forEach((option) => { option.hidden = Number(option.dataset.computeOpt) !== step; });
    }

    resize() {
      const width = this.canvas.clientWidth || 500;
      const ratio = Math.min(window.devicePixelRatio || 1, CONFIG.pixelRatio);
      this.canvas.width = Math.round(width * ratio);
      this.canvas.height = Math.round(width * CONFIG.aspect * ratio);
      this.W = this.canvas.width;
      this.H = this.canvas.height;
      this.ratio = ratio;
      this.unit = this.W / 100;                                   // one percent of the width
      this.font = Math.max(9.5 * ratio, 1.9 * this.unit);          // never smaller than 9.5 px on screen
      this.measure();
      this.place();
      this.dots.forEach((d) => { d.x = d.tx; d.y = d.ty; d.r = d.tr; });
      if (!this.active) this.draw();
    }

    /** Geometry of the four pictures, from the size of the canvas. */
    measure() {
      const { W, H, unit, n } = this;
      // 1. the table: one column per individual, three blocks of three rows
      const table = { x0: 0.19 * W, x1: 0.965 * W, y0: 0.235 * H, y1: 0.955 * H, gap: 0.022 * H, dotY: 0.175 * H };
      table.column = (table.x1 - table.x0) / n;
      table.row = (table.y1 - table.y0 - 2 * table.gap) / MEASURES;
      table.rowY = (j) => table.y0 + j * table.row + Math.floor(j / 3) * table.gap;
      // 2. the ring of measures: molecules on the left, circuits top right, behavior bottom right
      const ring = { cx: 0.5 * W, cy: 0.465 * H, radius: 0.31 * H, node: 3.3 * unit, stripY: 0.935 * H, x0: 0.05 * W, x1: 0.95 * W };
      ring.angle = (j) => ([180, -60, 60][Math.floor(j / 3)] + ((j % 3) - 1) * 25) * (Math.PI / 180);
      ring.at = (j) => [ring.cx + ring.radius * Math.cos(ring.angle(j)), ring.cy + ring.radius * Math.sin(ring.angle(j))];
      // 3. the map
      const map = { x0: 0.06 * W, x1: 0.94 * W, y0: 0.14 * H, y1: 0.91 * H };
      map.cx = (map.x0 + map.x1) / 2;
      map.cy = (map.y0 + map.y1) / 2;
      const { extent } = this;
      map.scale = Math.min((map.x1 - map.x0) / (extent.x1 - extent.x0), (map.y1 - map.y0) / (extent.y1 - extent.y0)) * 0.92;
      map.at = (score) => [map.cx + (score[0] - (extent.x0 + extent.x1) / 2) * map.scale, map.cy - (score[1] - (extent.y0 + extent.y1) / 2) * map.scale];
      map.origin = map.at([0, 0]);
      // 4. the network and the two lanes
      const net = { inputX: 0.14 * W, hiddenX: 0.46 * W, outputX: 0.78 * W, outputY: 0.3575 * H, inputR: 1.45 * unit, hiddenR: 1.9 * unit, outputR: 3.3 * unit };
      net.inputY = (j) => (0.15 + j * 0.047 + Math.floor(j / 3) * 0.02) * H;
      net.hiddenY = (h) => (0.19 + h * (0.335 / (CONFIG.network.hidden - 1))) * H;
      net.namesY = 0.618 * H;
      net.lanes = [{ y: 0.7425 * H, labelY: 0.675 * H, label: 'seen in training' }, { y: 0.8825 * H, labelY: 0.815 * H, label: 'never seen by the network' }];
      net.laneHalf = 0.03 * H;
      net.endsY = 0.962 * H;
      net.x0 = 0.07 * W;
      net.x1 = 0.93 * W;
      net.chart = { x0: 0.66 * W, x1: 0.95 * W, y0: 0.135 * H, y1: 0.215 * H };
      this.layout = { table, ring, map, net };
    }

    setActive(active) {
      if (active === this.active || !window.gsap) return;
      this.active = active;
      if (active) { this.clock = performance.now(); window.gsap.ticker.add(this.tick); } else window.gsap.ticker.remove(this.tick);
    }

    /** Start the story, once, when the visitor can really see the scene. */
    begin() {
      if (this.started) return;
      this.started = true;
      this.separateSoon();
      this.goTo(0);
    }

    // ----------------------------------------------------------------- steps ----
    /** Go to a step (0 measure, 1 link, 2 group, 3 predict) and replay its animation. */
    goTo(step, instant = false) {
      const next = clamp(step, 0, STEPS.length - 1);
      this.previous = next === this.step ? -1 : this.step;
      this.step = next;
      this.stepTime = 0;
      this.node = -1;
      this.nodePinned = -1;
      if (next === 2) { this.separate(); this.startKmeans(); }
      if (next === 3) this.startTraining();
      this.show(next);
      this.place();
      this.dots.forEach((d, i) => { d.wait = instant ? 0 : i * 0.006; });
      if (instant) this.finish();
      if (!this.active) this.draw();
    }

    /** Jump to the end of every animation of the current step (used for the still pictures and by the tests). */
    finish() {
      this.stepTime = 100;
      this.previous = -1;
      this.focusSince = this.time - 10;   // the wave through the network has passed
      if (this.step === 2) { this.km.clock = 100; this.km.shown = this.km.history.length - 1; this.km.at = this.km.history[this.km.shown].centres.map((c) => this.layout.map.at(this.project(c))); }
      if (this.step === 3) { this.fit.wait = 0; this.learn(CONFIG.network.passes); }
      this.place();
      this.dots.forEach((d) => { d.wait = 0; d.x = d.tx; d.y = d.ty; d.r = d.tr; d.colour = d.target.slice(); });
      this.draw();
    }

    /** Choose how many groups k-means looks for, and run it again. */
    setGroups(k) {
      if (!CONFIG.kmeans.choices.includes(k)) return;
      this.groupsWanted = k;
      this.startKmeans();
      this.syncControls();
    }

    /** Run k-means from new starting centres and keep its steps for the animation. */
    startKmeans() {
      const k = this.groupsWanted;
      const history = kmeans(this.cohort.X, k, randomSource(CONFIG.kmeans.firstStart + 31 * this.starts + k), CONFIG.kmeans.maxSteps, false);
      // clock < 0: the marbles are still travelling to the map, the centres are not there yet
      this.km = { k, history, shown: 0, clock: this.stepTime < 1 ? -1.1 : -0.25, at: null, trail: history[0].centres.map(() => []) };
    }

    /** Real outcomes, or the same outcomes dealt at random to the individuals (the control). */
    setShuffled(shuffled) {
      this.shuffled = shuffled;
      this.startTraining();
      this.syncControls();
    }

    /** A new, untrained network; it learns while step 4 is on screen. */
    startTraining() {
      const { cohort } = this;
      const labels = this.shuffled ? shuffle(cohort.outcome.slice(), randomSource(CONFIG.seed + 977 + this.trainings)) : cohort.outcome;
      const network = new TinyNetwork(MEASURES, CONFIG.network.hidden, randomSource(CONFIG.seed + 13 * this.trainings + 3));
      const seen = cohort.X.map((row, i) => i).filter((i) => !cohort.heldOut[i]);
      this.fit = {
        network, labels, pass: 0, owed: 0, losses: [], done: false,
        wait: this.stepTime < 1 ? 1.2 : 0.4,                      // let the marbles reach the lanes first
        X: seen.map((i) => cohort.predictionX[i]), y: seen.map((i) => labels[i]),
        output: cohort.predictionX.map((row) => network.forward(row).output),
      };
      this.sortLanes();
    }

    /** Let the network make some passes over its training set. */
    learn(passes) {
      const { fit } = this;
      for (let p = 0; p < passes && fit.pass < CONFIG.network.passes; p += 1) {
        fit.losses.push(fit.network.train(fit.X, fit.y, CONFIG.network.rate, CONFIG.network.decay));
        fit.pass += 1;
      }
      fit.output = this.cohort.predictionX.map((row) => fit.network.forward(row).output);
      fit.done = fit.pass >= CONFIG.network.passes;
      this.sortLanes();
    }

    /**
     * Place of each individual in its lane: the lane is sorted by the answer of the network,
     * lowest on the left. fit.place[i] goes from 0 (left end) to 1 (right end).
     */
    sortLanes() {
      const { fit, cohort } = this;
      fit.place = new Array(this.n).fill(0.5);
      [false, true].forEach((held) => {
        const members = cohort.outcome.map((o, i) => i).filter((i) => cohort.heldOut[i] === held).sort((a, b) => fit.output[a] - fit.output[b]);
        members.forEach((i, position) => { fit.place[i] = (position + 0.5) / members.length; });
      });
    }

    /** Where every marble should be, and in which colour, for the current step. */
    place() {
      const { table, ring, map, net } = this.layout;
      const { step, n, unit } = this;
      const small = Math.min(table.column * 0.42, 1.05 * unit);
      this.dots.forEach((d, i) => {
        if (step === 0) {
          d.tx = table.x0 + (i + 0.5) * table.column; d.ty = table.dotY; d.tr = small; d.target = RGB.paper;
        } else if (step === 1) {
          d.tx = ring.x0 + ((i + 0.5) * (ring.x1 - ring.x0)) / n; d.ty = ring.stripY; d.tr = small; d.target = RGB.paper;
        } else if (step === 2) {
          const [x, y] = map.at(this.scores[i]);
          d.tx = x; d.ty = y; d.tr = 1.15 * unit;
          d.target = this.km.clock >= 0 ? GROUPS[this.km.history[this.km.shown].groups[i]] : RGB.paper;
        } else {
          const lane = net.lanes[this.cohort.heldOut[i] ? 1 : 0];
          d.tx = net.x0 + this.fit.place[i] * (net.x1 - net.x0); d.ty = lane.y + d.jitter * net.laneHalf * 0.8; d.tr = 1.02 * unit;
          d.target = this.fit.labels[i] ? RGB.coral : RGB.jade;
        }
      });
    }

    /** The individual to follow: under the pointer first, else the one chosen by a click. */
    focus() {
      return this.hover >= 0 ? this.hover : this.pinned;
    }

    /** One-line state, for the tests in tools/. */
    state() {
      const { fit, km, cohort } = this;
      this.separate();
      const split = (held) => cohort.outcome.map((o, i) => i).filter((i) => cohort.heldOut[i] === held);
      const score = (held) => auc(split(held).map((i) => fit.output[i]), split(held).map((i) => fit.labels[i]));
      return {
        step: STEPS[this.step], auto: this.auto, focus: this.focus(), links: this.links.length,
        explained: this.pca.explained, separation: this.separation,
        groups: km.k, kmeansSteps: km.history.length - 1, kmeansShown: km.shown, settled: km.clock >= 0 && km.shown === km.history.length - 1,
        pass: fit.pass, trained: fit.done, shuffled: this.shuffled, loss: fit.losses[fit.losses.length - 1],
        aucSeen: score(false), aucUnseen: score(true),
        dots: this.dots.map((d) => [d.x / this.W, d.y / this.H]),
      };
    }

    // --------------------------------------------------------------- pointer ----
    /** Individual under a point of the canvas (in the table: anywhere in its column), or -1. */
    individualAt(point) {
      const { table } = this.layout;
      if (this.step === 0 && point.y > table.dotY - 2 * this.unit && point.y < table.y1 && point.x >= table.x0 && point.x < table.x1) {
        return Math.floor((point.x - table.x0) / table.column);
      }
      let best = -1;
      let bestDistance = Infinity;
      this.dots.forEach((d, i) => {
        const distance = Math.hypot(d.x - point.x, d.y - point.y);
        if (distance < Math.max(d.r * 2.2, 9 * this.ratio) && distance < bestDistance) { best = i; bestDistance = distance; }
      });
      return best;
    }

    /** Measure under a point of the canvas (step 2 only), or -1. */
    measureAt(point) {
      if (this.step !== 1) return -1;
      const { ring } = this.layout;
      for (let j = 0; j < MEASURES; j += 1) {
        const [x, y] = ring.at(j);
        if (Math.hypot(x - point.x, y - point.y) < ring.node * 1.25) return j;
      }
      return -1;
    }

    bindPointer() {
      const { canvas } = this;
      let down = null;
      const locate = (event) => {
        const box = canvas.getBoundingClientRect();
        return { x: ((event.clientX - box.left) / box.width) * this.W, y: ((event.clientY - box.top) / box.height) * this.H };
      };
      canvas.addEventListener('keydown', event => {
        const { key } = event;
        if (key === 'Escape') this.pinned = this.nodePinned = -1;
        else if (key === 'ArrowLeft' || key === 'ArrowRight') {
          this.pinned = (Math.max(0, this.pinned) + (key === 'ArrowLeft' ? -1 : Number(this.pinned >= 0)) + this.n) % this.n;
          this.nodePinned = -1;
        } else if (this.step === 1 && (key === 'ArrowUp' || key === 'ArrowDown')) {
          this.nodePinned = (Math.max(0, this.nodePinned) + (key === 'ArrowUp' ? -1 : Number(this.nodePinned >= 0)) + MEASURES) % MEASURES;
          this.pinned = -1;
        } else return;
        event.preventDefault();
        this.hover = this.node = -1;
        this.auto = false;
        this.draw();
      });
      canvas.addEventListener('pointerdown', (event) => { down = { x: event.clientX, y: event.clientY }; this.auto = false; });
      canvas.addEventListener('pointermove', (event) => {
        if (event.pointerType === 'touch') return;   // a finger scrolls the page: it chooses by tapping
        const point = locate(event);
        this.hover = this.individualAt(point);
        this.node = this.hover < 0 ? this.measureAt(point) : -1;
        canvas.classList.toggle('is-over', this.hover >= 0 || this.node >= 0);
        if (!this.active) this.draw();
      });
      canvas.addEventListener('pointerleave', () => { this.hover = -1; this.node = -1; canvas.classList.remove('is-over'); if (!this.active) this.draw(); });
      canvas.addEventListener('pointerup', (event) => {
        if (!down || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 8) { down = null; return; }
        down = null;
        const point = locate(event);
        const individual = this.individualAt(point);
        const measure = individual < 0 ? this.measureAt(point) : -1;
        if (individual >= 0) this.pinned = this.pinned === individual ? -1 : individual;
        else if (measure >= 0) this.nodePinned = this.nodePinned === measure ? -1 : measure;
        else { this.pinned = -1; this.nodePinned = -1; }
        if (!this.active) this.draw();
      });
    }

    // ------------------------------------------------------------------ time ----
    tick() {
      const now = performance.now();
      const dt = Math.min(0.05, (now - this.clock) / 1000);
      this.clock = now;
      this.advance(dt);
      this.draw();
    }

    /** Move everything forward by dt seconds. */
    advance(dt) {
      this.time += dt;
      this.stepTime += dt;
      if (this.previous >= 0 && this.stepTime > 0.55) this.previous = -1;

      // the story plays by itself until the visitor touches something (and waits while they point at a marble)
      if (this.auto && this.started && this.step < STEPS.length - 1 && this.hover < 0 && this.stepTime > CONFIG.autoplay[this.step]) this.goTo(this.step + 1);

      // step 3: k-means, one step at a time
      if (this.step === 2) {
        const { km } = this;
        const { map } = this.layout;
        km.clock += dt;
        if (km.clock >= 0) {
          const wanted = Math.min(km.history.length - 1, Math.floor(km.clock / CONFIG.kmeans.stepSeconds));
          km.shown = wanted;
          const goal = km.history[km.shown].centres.map((c) => map.at(this.project(c)));
          if (!km.at) km.at = goal.map((p) => p.slice());
          const k = 1 - Math.exp(-dt * 9);
          km.at.forEach((p, c) => {
            p[0] += (goal[c][0] - p[0]) * k;
            p[1] += (goal[c][1] - p[1]) * k;
            const trail = km.trail[c];
            const last = trail[trail.length - 1];
            if (!last || Math.hypot(last[0] - p[0] / this.W, last[1] - p[1] / this.H) > 0.004) trail.push([p[0] / this.W, p[1] / this.H]);
          });
        }
      }

      // step 4: the network learns
      if (this.step === 3 && !this.fit.done) {
        const { fit } = this;
        fit.wait -= dt;
        if (fit.wait <= 0) {
          fit.owed += (CONFIG.network.passes / CONFIG.network.seconds) * dt;
          const passes = Math.floor(fit.owed);
          fit.owed -= passes;
          if (passes) this.learn(passes);
        }
      }
      if (this.step === 3 && this.time - this.demo.since > CONFIG.demoSeconds) this.demo = { index: (this.demo.index + 7) % this.n, since: this.time };

      // the individual being followed: remember since when, for the wave through the network
      const focus = this.step === 3 && this.focus() < 0 ? this.demo.index : this.focus();
      if (focus !== this.lastFocus) { this.lastFocus = focus; this.focusSince = this.time; }

      // marbles glide to their place and take their colour
      this.place();
      const k = 1 - Math.exp(-dt * CONFIG.ease);
      this.dots.forEach((d) => {
        if (d.wait > 0) { d.wait -= dt; return; }
        d.x += (d.tx - d.x) * k;
        d.y += (d.ty - d.y) * k;
        d.r += (d.tr - d.r) * k;
        for (let c = 0; c < 3; c += 1) d.colour[c] += (d.target[c] - d.colour[c]) * k;
      });
    }

    // --------------------------------------------------------------- drawing ----
    draw() {
      const { context: ctx, W, H } = this;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const arrive = smooth(this.stepTime / 0.5);
      const pictures = [this.drawMeasure, this.drawLink, this.drawGroup, this.drawPredict];
      if (this.previous >= 0) pictures[this.previous].call(this, 1 - arrive, 100);
      pictures[this.step].call(this, this.previous >= 0 ? arrive : 1, this.stepTime);
      this.drawDots();
      this.drawFrame();
    }

    /** Text in the label font. */
    text(string, x, y, { align = 'left', base = 'middle', colour = RGB.paper, alpha = 1, scale = 1, weight = 500 } = {}) {
      const ctx = this.context;
      ctx.font = `${weight} ${Math.round(this.font * scale)}px "JetBrains Mono", ui-monospace, Consolas, monospace`;
      ctx.textAlign = align;
      ctx.textBaseline = base;
      ctx.fillStyle = css(colour, alpha);
      ctx.fillText(string, x, y);
    }

    /** A small sign for each scale: a ring of atoms, a spike, a path walked. */
    glyph(scale, x, y, size, alpha) {
      const ctx = this.context;
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = css(RGB.paper, alpha);
      ctx.fillStyle = css(RGB.paper, alpha);
      ctx.lineWidth = Math.max(1.2 * this.ratio, size * 0.11);
      ctx.beginPath();
      if (scale === 0) {
        for (let i = 0; i < 6; i += 1) {
          const a = (Math.PI / 3) * i - Math.PI / 2;
          ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * size * 0.62, Math.sin(a) * size * 0.62);
        }
        ctx.closePath();
        ctx.moveTo(size * 0.54, -size * 0.31);
        ctx.lineTo(size * 0.98, -size * 0.56);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(size * 0.98, -size * 0.56, size * 0.15, 0, Math.PI * 2);
        ctx.fill();
      } else if (scale === 1) {
        ctx.moveTo(-size, size * 0.3);
        ctx.lineTo(-size * 0.3, size * 0.3);
        ctx.lineTo(-size * 0.08, -size * 0.75);
        ctx.lineTo(size * 0.16, size * 0.62);
        ctx.lineTo(size * 0.34, size * 0.3);
        ctx.lineTo(size, size * 0.3);
        ctx.stroke();
      } else {
        ctx.moveTo(-size, size * 0.45);
        ctx.bezierCurveTo(-size * 0.4, -size * 1.1, -size * 0.1, size * 1.2, size * 0.75, -size * 0.35);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(size * 0.75, -size * 0.35, size * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    /** Step 1: the table of measures. One column per individual, yellow above the mean, blue below. */
    drawMeasure(alpha, time) {
      const { context: ctx, unit } = this;
      const { table } = this.layout;
      const focus = this.focus();
      const gap = Math.min(0.6 * this.ratio, table.column * 0.12);
      // the cells arrive column by column, like a reading head crossing the cohort
      const head = time * (this.n / 1.5);
      for (let i = 0; i < this.n; i += 1) {
        const shown = clamp((head - i) / 5, 0, 1);
        if (shown <= 0) continue;
        const dim = focus >= 0 && focus !== i ? 0.3 : 1;
        for (let j = 0; j < MEASURES; j += 1) {
          ctx.fillStyle = css(signed(this.cohort.X[i][j]), alpha * shown * dim);
          ctx.fillRect(table.x0 + i * table.column + gap, table.rowY(j) + gap, table.column - 2 * gap, table.row - 2 * gap);
        }
      }
      if (head < this.n + 5) {
        const x = table.x0 + clamp(head, 0, this.n) * table.column;
        ctx.strokeStyle = css(RGB.paper, alpha * 0.8);
        ctx.lineWidth = 1.5 * this.ratio;
        ctx.beginPath();
        ctx.moveTo(x, table.y0 - unit);
        ctx.lineTo(x, table.y1);
        ctx.stroke();
      }
      if (focus >= 0) {
        ctx.strokeStyle = css(RGB.paper, alpha);
        ctx.lineWidth = 1.5 * this.ratio;
        ctx.strokeRect(table.x0 + focus * table.column, table.y0 - 0.4 * unit, table.column, table.y1 - table.y0 + 0.8 * unit);
      }
      // the three scales, on the left
      CONFIG.scales.forEach((scale, s) => {
        const middle = table.rowY(s * 3) + 1.5 * table.row;
        this.glyph(s, 0.095 * this.W, middle - 2.2 * unit, 2 * unit, alpha);
        this.text(scale.label, 0.095 * this.W, middle + 2.6 * unit, { align: 'center', alpha: alpha * 0.9 });
      });
      // legend of the colours, above the table on the left
      const from = 0.095 * this.W - 4.5 * 0.62 * unit;
      for (let i = 0; i < 9; i += 1) {
        ctx.fillStyle = css(signed((i - 4) / 2), alpha);
        ctx.fillRect(from + i * 0.62 * unit, table.dotY - 0.7 * unit, 0.62 * unit + 0.5, 1.4 * unit);
      }
      this.text('−', from - 0.8 * unit, table.dotY, { align: 'right', alpha: alpha * 0.8, weight: 700 });
      this.text('+', from + 9 * 0.62 * unit + 0.8 * unit, table.dotY, { alpha: alpha * 0.8, weight: 700 });
    }

    /** A curve from one measure to another, bent towards the middle of the ring; `part` draws only its beginning. */
    chord(a, b, part) {
      const { ring } = this.layout;
      const ctx = this.context;
      const [x0, y0] = ring.at(a);
      const [x1, y1] = ring.at(b);
      const cx = (x0 + x1) / 2 + (ring.cx - (x0 + x1) / 2) * 0.7;
      const cy = (y0 + y1) / 2 + (ring.cy - (y0 + y1) / 2) * 0.7;
      // first part of a quadratic curve (de Casteljau)
      const ax = x0 + (cx - x0) * part;
      const ay = y0 + (cy - y0) * part;
      const bx = cx + (x1 - cx) * part;
      const by = cy + (y1 - cy) * part;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(ax, ay, ax + (bx - ax) * part, ay + (by - ay) * part);
      ctx.stroke();
    }

    /** Step 2: the ring of measures and the correlations across scales. */
    drawLink(alpha, time) {
      const { context: ctx, unit, W } = this;
      const { ring } = this.layout;
      const focus = this.focus();
      const node = this.node >= 0 ? this.node : this.nodePinned;
      // the links, strongest first
      this.links.forEach((link, order) => {
        const part = smooth((time - 0.35 - order * 0.07) / 0.6);
        if (part <= 0) return;
        const strength = Math.abs(link.r);
        const mine = node < 0 || link.a === node || link.b === node;
        const breathe = 0.85 + 0.15 * Math.sin(this.time * 1.6 + order);
        ctx.strokeStyle = css(link.r > 0 ? RGB.high : RGB.low, alpha * (mine ? (0.3 + 0.7 * strength) * breathe : 0.07));
        ctx.lineWidth = (0.25 + 1.5 * strength) * unit * (mine && node >= 0 ? 1.25 : 1);
        this.chord(link.a, link.b, part);
      });
      // the nine measures
      for (let j = 0; j < MEASURES; j += 1) {
        const [x, y] = ring.at(j);
        const scale = Math.floor(j / 3);
        const pop = smooth((time - j * 0.04) / 0.35);
        const active = node === j;
        const value = focus >= 0 ? this.cohort.X[focus][j] : null;
        ctx.beginPath();
        ctx.arc(x, y, ring.node * pop * (active ? 1.12 : 1), 0, Math.PI * 2);
        ctx.fillStyle = css(value === null ? RGB.node : signed(value), alpha);
        ctx.fill();
        ctx.strokeStyle = css(RGB.paper, alpha * (active ? 1 : 0.75));
        ctx.lineWidth = (active ? 2.2 : 1.4) * this.ratio;
        ctx.stroke();
        const dark = value !== null && Math.abs(value) > 0.9;
        this.text(`${CONFIG.scales[scale].letter}${(j % 3) + 1}`, x, y + 0.1 * unit, { align: 'center', colour: dark ? RGB.ink : RGB.paper, alpha: alpha * pop, weight: 700 });
        // the value of the correlation, next to the other end of each link of the chosen measure
        if (node >= 0 && node !== j && Math.floor(node / 3) !== scale && Math.abs(this.r[node][j]) >= CONFIG.link.minimum) {
          const r = this.r[node][j];
          const away = ring.node * 1.75;
          this.text(`${r > 0 ? '+' : '−'}${Math.abs(r).toFixed(2)}`, x + Math.cos(ring.angle(j)) * away, y + Math.sin(ring.angle(j)) * away,
            { align: 'center', colour: r > 0 ? RGB.high : RGB.low, alpha, weight: 700 });
        }
      }
      // names of the scales, outside the ring
      const names = [
        { x: ring.cx - ring.radius - ring.node - 11 * unit, y: ring.cy, align: 'center' },
        { x: 0.86 * W, y: ring.cy - ring.radius * 0.62, align: 'center' },
        { x: 0.86 * W, y: ring.cy + ring.radius * 0.62, align: 'center' },
      ];
      names.forEach((place, s) => {
        this.glyph(s, place.x, place.y - 2.4 * unit, 2 * unit, alpha);
        this.text(CONFIG.scales[s].label, place.x, place.y + 2.4 * unit, { align: place.align, alpha: alpha * 0.9 });
      });
      // legend, above the row of marbles
      const y = ring.stripY - 5.2 * unit;
      const swatch = (x, colour, width) => { ctx.strokeStyle = css(colour, alpha); ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 3 * unit, y); ctx.stroke(); };
      let x = ring.x0;
      swatch(x, RGB.high, 0.7 * unit);
      this.text('together', x + 4 * unit, y, { alpha: alpha * 0.8, scale: 0.9 });
      x += 4 * unit + this.font * 0.9 * 0.6 * 9.5;
      swatch(x, RGB.low, 0.7 * unit);
      this.text('opposite', x + 4 * unit, y, { alpha: alpha * 0.8, scale: 0.9 });
      this.text('thicker = stronger', W - ring.x0, y, { align: 'right', alpha: alpha * 0.8, scale: 0.9 });
    }

    /** Step 3: the map of individuals and k-means at work. */
    drawGroup(alpha) {
      const { context: ctx, unit, W, H } = this;
      const { map } = this.layout;
      const { km } = this;
      // the two axes of the map
      ctx.strokeStyle = css(RGB.paper, alpha * 0.22);
      ctx.lineWidth = 1 * this.ratio;
      ctx.setLineDash([0.6 * unit, 0.9 * unit]);
      ctx.beginPath();
      ctx.moveTo(map.x0, map.origin[1]); ctx.lineTo(map.x1, map.origin[1]);
      ctx.moveTo(map.origin[0], map.y0); ctx.lineTo(map.origin[0], map.y1);
      ctx.stroke();
      ctx.setLineDash([]);
      this.text('axis 1', map.x1, map.origin[1] + 1.9 * unit, { align: 'right', alpha: alpha * 0.6, scale: 0.9 });
      this.text('axis 2', map.origin[0] + 1.2 * unit, map.y0 + 0.8 * unit, { alpha: alpha * 0.6, scale: 0.9 });
      const kept = Math.round((this.pca.explained[0] + this.pca.explained[1]) * 100);
      this.text(`2 axes keep ${kept} % of the differences between individuals`, 0.03 * W, 0.955 * H, { alpha: alpha * 0.7, scale: 0.9 });
      if (km.clock < 0 || !km.at) return;

      const settled = km.shown === km.history.length - 1;
      const since = km.clock - km.shown * CONFIG.kmeans.stepSeconds;
      const groups = km.history[km.shown].groups;
      // once settled: a soft shape around each group
      if (settled) {
        const grow = smooth(since / 0.6);
        km.at.forEach((centre, c) => {
          const outline = hull(this.dots.filter((d, i) => groups[i] === c).map((d) => [d.tx, d.ty]));
          if (outline.length < 3) return;
          ctx.beginPath();
          outline.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
          ctx.closePath();
          ctx.fillStyle = css(GROUPS[c], alpha * 0.13 * grow);
          ctx.strokeStyle = css(GROUPS[c], alpha * 0.13 * grow);
          ctx.lineWidth = 5.5 * unit;
          ctx.fill();
          ctx.stroke();
        });
      }
      // a spoke from each individual to the centre of its group
      ctx.lineWidth = 1 * this.ratio;
      this.dots.forEach((d, i) => {
        const centre = km.at[groups[i]];
        ctx.strokeStyle = css(GROUPS[groups[i]], alpha * (settled ? 0.16 : 0.34));
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(centre[0], centre[1]);
        ctx.stroke();
      });
      // the centres, with the path they have travelled
      const pop = smooth(km.clock / 0.3);
      km.at.forEach((centre, c) => {
        const trail = km.trail[c];
        ctx.strokeStyle = css(GROUPS[c], alpha * 0.8);
        ctx.lineWidth = 1.3 * this.ratio;
        ctx.setLineDash([0.5 * unit, 0.7 * unit]);
        ctx.beginPath();
        trail.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0] * W, p[1] * H));
        ctx.stroke();
        ctx.setLineDash([]);
        const size = 1.9 * unit * pop;
        ctx.fillStyle = css(RGB.ink, alpha);
        ctx.strokeStyle = css(GROUPS[c], alpha);
        ctx.lineWidth = 2.4 * this.ratio;
        ctx.beginPath();
        ctx.moveTo(centre[0], centre[1] - size);
        ctx.lineTo(centre[0] + size, centre[1]);
        ctx.lineTo(centre[0], centre[1] + size);
        ctx.lineTo(centre[0] - size, centre[1]);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
    }

    /** Step 4: the network, its error while it learns, and the two lanes of individuals. */
    drawPredict(alpha) {
      const { context: ctx, unit, W, H } = this;
      const { net } = this.layout;
      const { fit } = this;
      const network = fit.network;
      const followed = this.focus() >= 0 ? this.focus() : this.demo.index;
      const wave = this.time - this.focusSince;                      // the signal crosses the network in half a second
      const lit = [smooth(wave / 0.18), smooth((wave - 0.2) / 0.2), smooth((wave - 0.42) / 0.2)];
      const input = this.cohort.predictionX[followed];
      const { hidden, output } = network.forward(input);

      // the two lanes: a line from resilient (left) to vulnerable (right)
      net.lanes.forEach((lane) => {
        const gradient = ctx.createLinearGradient(net.x0, 0, net.x1, 0);
        gradient.addColorStop(0, css(RGB.jade, alpha * 0.3));
        gradient.addColorStop(1, css(RGB.coral, alpha * 0.3));
        ctx.fillStyle = gradient;
        ctx.beginPath();
        const pad = 1 * unit;
        if (ctx.roundRect) ctx.roundRect(net.x0 - 2 * unit, lane.y - net.laneHalf - pad, net.x1 - net.x0 + 4 * unit, 2 * (net.laneHalf + pad), 1.2 * unit);
        else ctx.rect(net.x0 - 2 * unit, lane.y - net.laneHalf - pad, net.x1 - net.x0 + 4 * unit, 2 * (net.laneHalf + pad));
        ctx.fill();
        this.text(lane.label, net.x0 - 2 * unit, lane.labelY, { alpha: alpha * 0.9, scale: 0.9, weight: 700 });
      });
      this.text('colour: what really happened', net.x1 + 2 * unit, net.lanes[0].labelY, { align: 'right', alpha: alpha * 0.7, scale: 0.9 });
      this.text('← lower predicted risk', net.x0 - 2 * unit, net.endsY, { colour: [80, 214, 187], alpha, scale: 0.9, weight: 700 });
      this.text('higher predicted risk →', net.x1 + 2 * unit, net.endsY, { align: 'right', colour: RGB.coral, alpha, scale: 0.9, weight: 700 });

      // the connections: thick = heavy weight, yellow = positive, blue = negative
      let heaviest = 0.2;
      network.w1.forEach((row) => row.forEach((w) => { heaviest = Math.max(heaviest, Math.abs(w)); }));
      network.w2.forEach((w) => { heaviest = Math.max(heaviest, Math.abs(w)); });
      const wire = (x0, y0, x1, y1, weight, glow) => {
        const strength = Math.abs(weight) / heaviest;
        ctx.strokeStyle = css(weight > 0 ? RGB.high : RGB.low, alpha * (0.06 + 0.6 * strength) * (0.55 + 0.45 * glow));
        ctx.lineWidth = (0.12 + 0.75 * strength) * unit;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      };
      for (let h = 0; h < network.hidden; h += 1) {
        for (let j = 0; j < MEASURES; j += 1) wire(net.inputX, net.inputY(j), net.hiddenX, net.hiddenY(h), network.w1[h][j], lit[1]);
        wire(net.hiddenX, net.hiddenY(h), net.outputX, net.outputY, network.w2[h], lit[2]);
      }
      // the units
      const unitAt = (x, y, radius, colour, glow) => {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fillStyle = css(mix(RGB.node, colour, glow), alpha);
        ctx.fill();
        ctx.strokeStyle = css(RGB.paper, alpha * 0.8);
        ctx.lineWidth = 1.3 * this.ratio;
        ctx.stroke();
      };
      for (let j = 0; j < MEASURES; j += 1) unitAt(net.inputX, net.inputY(j), net.inputR, signed(input[j]), lit[0]);
      for (let h = 0; h < network.hidden; h += 1) unitAt(net.hiddenX, net.hiddenY(h), net.hiddenR, signed(hidden[h], 1), lit[1]);
      unitAt(net.outputX, net.outputY, net.outputR, mix(RGB.jade, RGB.coral, output), lit[2]);
      // names: the three scales in front of the inputs, the layers under them
      CONFIG.scales.forEach((scale, s) => this.glyph(s, 0.06 * W, net.inputY(s * 3 + 1), 1.7 * unit, alpha));
      const under = net.namesY;
      this.text('9 measures', net.inputX, under, { align: 'center', alpha: alpha * 0.7, scale: 0.9 });
      this.text('5 hidden units', net.hiddenX, under, { align: 'center', alpha: alpha * 0.7, scale: 0.9 });
      this.text('1 answer', net.outputX, under, { align: 'center', alpha: alpha * 0.7, scale: 0.9 });
      // from the answer down to the marble of the individual being shown
      const marble = this.dots[followed];
      ctx.strokeStyle = css(RGB.paper, alpha * 0.55 * lit[2]);
      ctx.lineWidth = 1.2 * this.ratio;
      ctx.setLineDash([0.5 * unit, 0.8 * unit]);
      ctx.beginPath();
      ctx.moveTo(net.outputX, net.outputY + net.outputR);
      ctx.bezierCurveTo(net.outputX, net.outputY + 16 * unit, marble.x, marble.y - 14 * unit, marble.x, marble.y - marble.r * 1.6);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = css(RGB.paper, alpha * lit[2]);
      ctx.lineWidth = 1.6 * this.ratio;
      ctx.beginPath();
      ctx.arc(marble.x, marble.y, marble.r * 1.7, 0, Math.PI * 2);
      ctx.stroke();

      // the error of the network on its training set, pass after pass
      const { chart } = net;
      this.text('error', chart.x0 - 1.2 * unit, (chart.y0 + chart.y1) / 2, { align: 'right', alpha: alpha * 0.7, scale: 0.9 });
      ctx.strokeStyle = css(RGB.paper, alpha * 0.25);
      ctx.lineWidth = 1 * this.ratio;
      ctx.beginPath();
      ctx.moveTo(chart.x0, chart.y0); ctx.lineTo(chart.x0, chart.y1); ctx.lineTo(chart.x1, chart.y1);
      ctx.stroke();
      if (fit.losses.length > 1) {
        const top = Math.max(fit.losses[0], 0.7);
        ctx.strokeStyle = css(RGB.paper, alpha);
        ctx.lineWidth = 1.6 * this.ratio;
        ctx.beginPath();
        fit.losses.forEach((loss, p) => {
          const x = chart.x0 + (p / (CONFIG.network.passes - 1)) * (chart.x1 - chart.x0);
          const y = chart.y1 - (Math.min(loss, top) / top) * (chart.y1 - chart.y0);
          ctx[p ? 'lineTo' : 'moveTo'](x, y);
        });
        ctx.stroke();
      }
    }

    /** The sixty marbles, the same in every step. */
    drawDots() {
      const { context: ctx } = this;
      const focus = this.focus();
      this.dots.forEach((d, i) => {
        const big = i === focus ? 1.7 : 1;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * big, 0, Math.PI * 2);
        ctx.fillStyle = css(d.colour, focus >= 0 && i !== focus && this.step < 2 ? 0.45 : 1);
        ctx.fill();
        if (d.r * big > 3.2 * this.ratio) {   // a glint, when the marble is big enough to carry one
          ctx.beginPath();
          ctx.arc(d.x - d.r * big * 0.32, d.y - d.r * big * 0.34, d.r * big * 0.26, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
          ctx.fill();
        }
      });
      if (focus < 0) return;
      const d = this.dots[focus];
      ctx.strokeStyle = css(RGB.paper);
      ctx.lineWidth = 1.6 * this.ratio;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r * 1.7 + 1.6 * this.ratio, 0, Math.PI * 2);
      ctx.stroke();
      // its number, above it (or under it when there is no room above)
      const above = d.y > 0.16 * this.H + this.font * 2;
      const x = clamp(d.x, this.font * 2.6, this.W - this.font * 2.6);
      this.text(`no. ${focus + 1}`, x, d.y + (above ? -1 : 1) * (d.r * 1.7 + this.font * 0.95), { align: 'center', weight: 700 });
    }

    /** What the step is doing, top left; a reminder that the data are simulated, top right. */
    drawFrame() {
      const { W, H, unit } = this;
      const { km, fit } = this;
      let status = `${this.n} individuals × ${MEASURES} measures`;
      if (this.step === 1) status = `${this.links.length} correlations across scales`;
      if (this.step === 2) {
        if (km.clock < 0) status = 'a map of the cohort';
        else if (km.shown === km.history.length - 1) status = `k-means: ${km.k} groups, settled in ${Math.max(1, km.shown)} step${km.shown > 1 ? 's' : ''}`;
        else status = `k-means: ${km.k} groups, step ${km.shown + 1}`;
      }
      if (this.step === 3) {
        const about = this.shuffled ? 'outcomes shuffled: ' : '';
        status = fit.done ? `${about}trained, ${fit.pass} passes` : `${about}learning, pass ${fit.pass} of ${CONFIG.network.passes}`;
        if (W / this.ratio < 370) {
          const prefix = this.shuffled ? 'shuffled / ' : '';
          status = fit.done ? prefix + 'trained' : prefix + 'pass ' + fit.pass + '/' + CONFIG.network.passes;
        }
      }
      this.text(status, 0.03 * W, 0.062 * H, { weight: 700 });
      // badge
      const label = W / this.ratio < 370 ? 'simulated' : 'simulated data';
      const ctx = this.context;
      ctx.font = `700 ${Math.round(this.font * 0.9)}px "JetBrains Mono", ui-monospace, Consolas, monospace`;
      const width = ctx.measureText(label).width + 2.4 * unit;
      const height = this.font * 1.9;
      const x = 0.97 * W - width;
      const y = 0.062 * H - height / 2;
      ctx.strokeStyle = css(RGB.paper, 0.7);
      ctx.lineWidth = 1.2 * this.ratio;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, width, height, height / 2); else ctx.rect(x, y, width, height);
      ctx.stroke();
      this.text(label, x + width / 2, 0.062 * H + 0.1 * unit, { align: 'center', scale: 0.9, weight: 700, alpha: 0.85 });
    }
  }

  // the maths, for the checks in tools/ (compare with reference implementations)
  ComputeScene.maths = { CONFIG, randomSource, normal, buildCohort, correlations, principalAxes, kmeans, inertia, silhouette, bestGrouping, TinyNetwork, auc, hull };
  window.ComputeScene = ComputeScene;
}());
