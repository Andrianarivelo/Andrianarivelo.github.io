/**
 * guide-signals.js - three drawn, animated scenes of the "field guide" chapter.
 *
 * WHAT YOU SEE
 *   1. WHAT DOPAMINE SAYS   (#dopamine-signal)  a bell, a drop, and a simulated dopamine neuron. The reader
 *        rings the bell and watches the burst move from the drop to the bell: reward prediction error.
 *   2. WHAT SEROTONIN SAYS  (#serotonin-signal) the "outlook" (expected near-future reward) drawn as a hill
 *        with a sun riding on it, and a simulated serotonin neuron that follows it and speaks up when it changes.
 *   3. WHEN A DRUG CUTS IN  (#hijack)           two jars filled round after round (a surprise that wears off,
 *        a surprise that does not), and a cart held on a slope by a serotonin brake.
 *
 * WHERE THE NUMBERS COME FROM (nothing is recorded data; every stage says "simulated")
 *   - Dopamine: temporal-difference learning with eligibility traces over a line of time steps
 *     (the account of Schultz, Dayan and Montague, 1997). The firing rate follows the prediction error.
 *   - Serotonin: the model of the interactive summary published by E. Harkin with Harkin et al., 2025:
 *     a value signal (expected future reward, discounted) read by a neuron with strong adaptation.
 *     The five settings of that page are reproduced here unchanged (CONFIG.value.presets).
 *   - Drug: the rule of Redish, 2004: the drug adds to the error a part that learning cannot cancel.
 *     The brake illustrates Li et al., 2021 (mice); it shows a direction, not a measured size.
 *
 * HOW IT IS STARTED
 *   js/guide.js calls GuideSignals.create(section, still) once. Each scene draws itself in the <svg data-signal-svg>
 *   of its section, plays by itself while it is on screen, and stops playing as soon as the reader presses a button.
 *   With reduced motion (still = true) nothing moves: a press shows the finished picture at once.
 *
 * Requires GSAP (window.gsap). The models (GuideSignals.models) need no page and are checked by tools/signals_check.mjs.
 */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // PARAMETERS (safe to change)
  // --------------------------------------------------------------------------
  const CONFIG = {
    colours: { paper: '#f6efe2', night: '#1b1333', gold: '#ffcb49', rose: '#ff9eae', sky: '#8fd3ff', coral: '#ff7a5c', lilac: '#c8b8ff', dim: '#998a9f' },
    stage: { wide: 720, narrow: 430, high: 400, narrowBelow: 700 },   // drawing units; the narrow drawing is used under `narrowBelow` px
    rpe: {
      window: [-0.9, 3.3],          // seconds shown, the bell rings at 0
      rewardAt: 2,                  // seconds between the bell and the drop
      step: 0.1,                    // length of one time step of the learner, seconds
      gamma: 0.99,                  // discount per step
      lambda: 0.97,                 // how far back one error teaches (eligibility trace)
      alpha: 0.32,                  // learning rate
      baseline: 5,                  // spikes per second without news
      burst: 72,                    // spikes per second added by an error of +1
      burstLasts: 0.22,             // seconds
      pauseLasts: 0.42,             // seconds of silence for an error of -1
      rows: 7,                      // trials kept on the stage
      sweep: 2.5,                   // seconds one trial takes on the stage
      sweepFast: 1.25,              // the same during the training of the story
      story: ['surprise', 'surprise', 'pair', 'pair', 'pair', 'pair', 'pair', 'pair', 'pair', 'pair', 'pair', 'pair', 'omit'],
      rest: 0.7,                    // pause between two trials of the story, seconds
      seed: 11,
    },
    value: {
      step: 0.01,                   // seconds (as in the published summary)
      spikesPerUnit: 7,             // spikes per second drawn for a model rate of 1 (illustration only)
      sweep: 3.2,                   // seconds one run takes on the stage
      dwell: 4.2,                   // reading time before the story moves on
      // The settings below are those of the author's page, key for key.
      presets: {
        ramp: { multiplier: 1, interTrialInterval: 30, trialDuration: 5, rewardDuration: 1, discountingTimescale: 2, adaptationStrength: 0.5, adaptationTimescale: 1.5, baselineFiringRate: 0 },
        bell: { multiplier: 1, interTrialInterval: 30, trialDuration: 3, rewardDuration: 1, discountingTimescale: 10, adaptationStrength: 3, adaptationTimescale: 1.5, baselineFiringRate: 0 },
        surprise: { multiplier: 1, interTrialInterval: 30, trialDuration: 0, rewardDuration: 0.5, discountingTimescale: 10, adaptationStrength: 3, adaptationTimescale: 1.5, baselineFiringRate: 0 },
        unpleasantSurprise: { multiplier: -1, interTrialInterval: 30, trialDuration: 0, rewardDuration: 0.5, discountingTimescale: 10, adaptationStrength: 3, adaptationTimescale: 1.5, baselineFiringRate: 1 },
        unpleasantAnnounced: { multiplier: -1, interTrialInterval: 30, trialDuration: 3, rewardDuration: 1, discountingTimescale: 10, adaptationStrength: 3, adaptationTimescale: 1.5, baselineFiringRate: 1 },
      },
      // What each button plays: one or two runs. A first run stays on the stage as a pale ghost to compare with.
      scenes: {
        ramp: [{ preset: 'ramp' }],
        bell: [{ preset: 'bell' }],
        surprise: [{ preset: 'bell', ghost: true, rewardDuration: 0.5 }, { preset: 'surprise' }],
        unpleasant: [{ preset: 'unpleasantAnnounced' }],
      },
      order: ['ramp', 'bell', 'surprise', 'unpleasant'],
      seed: 5,
    },
    hijack: {
      alpha: 0.3,                   // learning rate of both jars
      worth: 1,                     // what the reward is worth (the dashed line on the jars)
      surge: 0.28,                  // the part of the error that the drug adds and learning cannot cancel
      rounds: 16,                   // rounds played
      every: 0.75,                  // seconds between two rounds
      shown: 8,                     // errors kept under each jar
    },
  };

  const gsap = window.gsap;
  const $ = (selector, scope) => (scope || document).querySelector(selector);
  const $$ = (selector, scope) => Array.from((scope || document).querySelectorAll(selector));

  // --------------------------------------------------------------------------
  // 1. THE MODELS (no page needed)
  // --------------------------------------------------------------------------
  /** A small repeatable random generator (mulberry32): the same seed draws the same spikes. */
  function randomFrom(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6D2B79F5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Temporal-difference learner. After the bell, time is a line of steps; each step carries one weight,
   * the reward expected from there on. Before the bell nothing is expected (the bell cannot be foreseen).
   */
  function createLearner() {
    const steps = Math.round(CONFIG.rpe.rewardAt / CONFIG.rpe.step);
    return { weights: new Float64Array(steps), trials: 0 };
  }

  /**
   * Play one trial and learn from it.
   * @param {{weights: Float64Array, trials: number}} learner
   * @param {{bell: boolean, drop: boolean}} trial
   * @returns {{errors: {t: number, d: number}[], expects: {t: number, v: number}[], atBell: number, atDrop: number}}
   *   errors: prediction error at each moment (seconds from the bell); expects: the expectation over time.
   */
  function learnTrial(learner, trial) {
    const R = CONFIG.rpe;
    const w = learner.weights;
    const n = w.length;
    const errors = [];
    const expects = [{ t: R.window[0], v: 0 }];
    const reward = trial.drop ? 1 : 0;
    let atBell = 0;
    let atDrop = reward;
    if (!trial.bell) {                                   // nothing announced it: the whole reward is an error
      errors.push({ t: R.rewardAt, d: reward });
      expects.push({ t: R.window[1], v: 0 });
      return { errors, expects, atBell, atDrop };
    }
    atBell = R.gamma * w[0];                             // the bell itself: expectation jumps from nothing to w[0]
    errors.push({ t: 0, d: atBell });
    expects.push({ t: 0, v: 0 });
    const trace = new Float64Array(n);                   // which past steps are still "eligible" to learn
    for (let i = 0; i < n; i += 1) {
      expects.push({ t: i * R.step, v: w[i] }, { t: (i + 1) * R.step, v: w[i] });
      for (let k = 0; k < n; k += 1) trace[k] *= R.gamma * R.lambda;
      trace[i] += 1;
      const last = i === n - 1;
      const error = (last ? reward : 0) + (last ? 0 : R.gamma * w[i + 1]) - w[i];
      if (last) atDrop = error; else errors.push({ t: (i + 1) * R.step, d: error });
      for (let k = 0; k < n; k += 1) w[k] += R.alpha * error * trace[k];
    }
    errors.push({ t: R.rewardAt, d: atDrop });
    expects.push({ t: R.rewardAt, v: 0 }, { t: R.window[1], v: 0 });
    learner.trials += 1;
    return { errors, expects, atBell, atDrop };
  }

  /** Spike times of the simulated dopamine neuron for one trial: baseline, bursts for positive errors, pauses for negative ones. */
  function dopamineSpikes(errors, random) {
    const R = CONFIG.rpe;
    const dt = 0.005;
    const spikes = [];
    for (let t = R.window[0]; t < R.window[1]; t += dt) {
      let rate = R.baseline;
      let silence = 0;
      for (const { t: at, d } of errors) {
        const since = t - at - 0.06;                     // the neuron answers a little after the event
        if (d > 0 && since >= 0 && since < R.burstLasts) rate += R.burst * d * Math.sin(Math.PI * since / R.burstLasts);
        if (d < 0 && since >= 0 && since < R.pauseLasts) silence = Math.max(silence, Math.min(1, -d * 1.4));
      }
      if (random() < rate * (1 - silence) * dt) spikes.push(t);
    }
    return spikes;
  }

  /** Value just before the cue: what an unpredictable future trial is worth on average (author's formula). */
  function restingValue(interTrialInterval, trialDuration, timescale) {
    return (timescale / (interTrialInterval + timescale)) * Math.exp(-trialDuration / timescale);
  }

  /**
   * Value and firing rate of the serotonin model for one trial, on a time axis whose zero is the start of the reward.
   * Value: 1 at the start of the reward, discounted exponentially before it, falling back while the reward is consumed.
   * Neuron: rate = gain x value - strength x adaptation, never below zero; adaptation follows the rate slowly.
   * @param {object} p        a preset of CONFIG.value.presets
   * @param {number} from     first second shown (negative: before the reward)
   * @param {number} to       last second shown
   * @returns {{time: number[], value: number[], rate: number[], cueAt: number|null, rewardEnds: number}}
   */
  function serotoninTrial(p, from, to) {
    const dt = CONFIG.value.step;
    const rest = restingValue(p.interTrialInterval, p.trialDuration, p.discountingTimescale);
    const fall = (1 - rest) / (1 - Math.exp(-p.rewardDuration / p.discountingTimescale));
    const time = [];
    const value = [];
    const rate = [];
    const gain = 1 + p.adaptationStrength;
    let adaptation = 0;
    for (let i = 0; from + i * dt <= to + 1e-9; i += 1) {
      const t = from + i * dt;
      let v = rest;                                                              // before the cue and after the reward
      if (t >= -p.trialDuration && t <= 0) v = Math.exp(t / p.discountingTimescale);                      // waiting
      else if (t > 0 && t <= p.rewardDuration) v = fall * (1 - Math.exp((t - p.rewardDuration) / p.discountingTimescale)) + rest;
      const drive = v * p.multiplier + p.baselineFiringRate;
      let r;
      if (i === 0) { r = Math.max(0, drive); adaptation = drive; }               // start at rest, fully adapted
      else {
        r = Math.max(0, gain * drive - p.adaptationStrength * adaptation);
        adaptation += dt * (r - adaptation) / p.adaptationTimescale;
      }
      time.push(t); value.push(drive); rate.push(r);
    }
    return { time, value, rate, cueAt: p.trialDuration > 0 ? -p.trialDuration : null, rewardEnds: p.rewardDuration };
  }

  /**
   * Two learners side by side, round after round (Redish, 2004, reduced to one step).
   * Natural reward: error = worth - expectation, so the error wears off as the expectation catches up.
   * Drug: the same error plus a surge that cannot be cancelled: error = max(worth - expectation + surge, surge).
   * @returns {{natural: {error: number, expects: number}[], drug: {error: number, expects: number}[]}}
   */
  function hijackRounds(rounds = CONFIG.hijack.rounds) {
    const H = CONFIG.hijack;
    const natural = [];
    const drug = [];
    let a = 0;
    let b = 0;
    for (let round = 0; round < rounds; round += 1) {
      const errorA = H.worth - a;
      a += H.alpha * errorA;
      natural.push({ error: errorA, expects: a });
      const errorB = Math.max(H.worth - b + H.surge, H.surge);
      b += H.alpha * errorB;
      drug.push({ error: errorB, expects: b });
    }
    return { natural, drug };
  }

  const models = { randomFrom, createLearner, learnTrial, dopamineSpikes, restingValue, serotoninTrial, hijackRounds };

  // --------------------------------------------------------------------------
  // 2. DRAWING HELPERS
  // --------------------------------------------------------------------------
  const NS = 'http://www.w3.org/2000/svg';
  /** Create an SVG element with attributes, append it to a parent, return it. */
  function el(name, attributes, parent) {
    const node = document.createElementNS(NS, name);
    Object.entries(attributes || {}).forEach(([key, value]) => node.setAttribute(key, value));
    if (parent) parent.appendChild(node);
    return node;
  }
  /** A <text> element. */
  function label(string, attributes, parent) {
    const node = el('text', attributes, parent);
    node.textContent = string;
    return node;
  }
  /** "M x y L x y ..." through a list of [x, y] points. */
  const through = (points) => points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const C = CONFIG.colours;
  const SHAPES = {
    bell: 'M-11 7Q-11 -9 0 -12Q11 -9 11 7L14.5 11H-14.5Z',
    drop: 'M0 -14C7 -4 9.5 2 9.5 6A9.5 9.5 0 1 1 -9.5 6C-9.5 2 -7 -4 0 -14Z',
    puff: 'M-14 -7q5 -5 10 0t10 0t8 -1M-12 1q5 -5 10 0t10 0t6 -1M-14 9q5 -5 10 0t10 0t8 -1',
    star: 'M0 -10Q1.5 -1.5 10 0Q1.5 1.5 0 10Q-1.5 1.5 -10 0Q-1.5 -1.5 0 -10Z',
    petal: 'M0 -1.4C-11 -10 -10 3 -3 3C-7 12 4 11 3 3C12 5 10 -7 3 -4Q3 -9 0 -8Q-4 -9 0 -1.4Z',
  };


  /**
   * A small drawn mouse, seen from the side, looking right. It is the reader's stand-in: it shows on its
   * face what the model has just computed. Nothing is decided here; the scenes tell it what to do.
   */
  class Mouse {
    constructor(parent, x, y) {
      this.group = el('g', { transform: `translate(${x} ${y}) scale(1.2)`, class: 'sig-mouse' }, parent);
      this.body = el('g', {}, this.group);
      this.ears = el('g', {}, this.body);
      el('circle', { cx: -9, cy: -13, r: 9, fill: '#ffc9d6', class: 'sig-fur' }, this.ears);
      el('circle', { cx: 4, cy: -15, r: 9.5, fill: '#ffc9d6', class: 'sig-fur' }, this.ears);
      el('path', { d: 'M-19 3Q-19 -13 0 -12Q13 -10 24 4Q13 15 0 15Q-19 15 -19 3Z', fill: C.paper, class: 'sig-fur' }, this.body);
      this.tongue = el('path', { d: 'M19 9q5 6 8 0', fill: C.rose, class: 'sig-fur', opacity: 0 }, this.body);
      el('circle', { cx: 24, cy: 4, r: 2.7, fill: C.coral }, this.body);
      this.eye = el('ellipse', { cx: 8, cy: -1, rx: 2.5, ry: 2.5, fill: C.night }, this.body);
      el('path', { d: 'M17 7l11 5M18 5l12 0', fill: 'none', class: 'sig-ink sig-ink--thin' }, this.body);
      this.mark = label('', { x: 4, y: -30, class: 'sig-mark-word' }, this.group);
      this.level = 0.5;
    }

    /** Ears and chin follow a mood between 0 (low) and 1 (high). */
    mood(level, seconds = 0.3) {
      this.level = Math.max(0, Math.min(1, level));
      const pose = { rotation: 26 - 44 * this.level, svgOrigin: '-2 -4' };
      if (gsap && seconds) gsap.to(this.ears, { ...pose, duration: seconds, ease: 'power2.out', overwrite: 'auto' });
      else if (gsap) gsap.set(this.ears, pose);
      else this.ears.setAttribute('transform', `rotate(${pose.rotation} -2 -4)`);
    }

    /** A sign above the head ("!" or "?"), or none. */
    sign(word, colour, atOnce) {
      this.mark.textContent = word;
      this.mark.setAttribute('fill', colour || C.paper);
      if (gsap && word && !atOnce) gsap.fromTo(this.mark, { scale: 0.2, autoAlpha: 0, svgOrigin: '4 -30' }, { scale: 1, autoAlpha: 1, duration: 0.35, ease: 'back.out(3)' });
    }

    /** Back to a neutral face; any movement in progress is stopped. */
    reset() {
      if (gsap) {
        gsap.killTweensOf([this.body, this.ears, this.tongue, this.mark]);
        gsap.set(this.body, { x: 0, y: 0 });
        gsap.set(this.mark, { scale: 1, autoAlpha: 1 });
        gsap.set(this.tongue, { scaleY: 1 });
      }
      this.sign('');
      this.tongue.setAttribute('opacity', 0);
      this.mood(0.5, 0);
    }

    /**
     * One reaction. 'perk' ears up at good news, 'joy' a jump, 'sip' the tongue comes out, 'sad' droop,
     * 'flinch' pulls back. With `atOnce` the end pose is set without movement (finished pictures).
     */
    react(kind, atOnce) {
      if (kind === 'perk') { this.mood(1, atOnce ? 0 : 0.25); this.sign('!', C.gold, atOnce); }
      if (kind === 'sad') { this.mood(0, atOnce ? 0 : 0.5); this.sign('?', C.sky, atOnce); }
      if (kind === 'sip') this.tongue.setAttribute('opacity', 1);
      if (atOnce || !gsap) return;
      if (kind === 'joy') gsap.fromTo(this.body, { y: 0 }, { y: -11, duration: 0.2, ease: 'power2.out', yoyo: true, repeat: 3 });
      if (kind === 'sip') gsap.fromTo(this.tongue, { scaleY: 0.3, svgOrigin: '23 9' }, { scaleY: 1, duration: 0.14, yoyo: true, repeat: 4 });
      if (kind === 'flinch') gsap.fromTo(this.body, { x: 0 }, { x: -7, duration: 0.09, yoyo: true, repeat: 5 });
      if (kind === 'sad') gsap.to(this.body, { y: 3, duration: 0.5, ease: 'power2.out' });
    }
  }

  /**
   * The frame shared by the dopamine and the serotonin stage: three bands on a time axis.
   *   band "world"   what happens (bell, drop)        band "middle"  what is expected
   *   band "neuron"  what the neuron does
   * Everything that belongs to the trial being played is put in `live`, which is uncovered from left
   * to right by a clip rectangle that follows the playhead.
   */
  class Frame {
    constructor(svg, { id, window: span, titles, neuronColour }) {
      this.svg = svg;
      this.narrow = window.innerWidth < CONFIG.stage.narrowBelow;
      this.W = this.narrow ? CONFIG.stage.narrow : CONFIG.stage.wide;
      this.H = CONFIG.stage.high;
      this.span = span;
      this.left = 26;
      this.right = this.W - 16;
      svg.setAttribute('viewBox', `0 0 ${this.W} ${this.H}`);
      svg.replaceChildren();
      this.bands = { world: [34, 104], middle: [140, 214], neuron: [250, 384] };
      const defs = el('defs', {}, svg);
      const clip = el('clipPath', { id: `${id}-reveal` }, defs);
      this.cover = el('rect', { x: 0, y: 0, width: 0, height: this.H }, clip);
      // hand hatching for the areas: slanted strokes of uneven weight, one pattern per colour
      this.hatch = (colour) => {
        const key = `${id}-hatch-${colour.slice(1)}`;
        if (!defs.querySelector(`#${key}`)) {
          const pattern = el('pattern', { id: key, width: 9, height: 9, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(38)' }, defs);
          el('rect', { width: 9, height: 9, fill: colour, opacity: 0.2 }, pattern);
          el('path', { d: 'M1 0V9M5.5 0V9', stroke: colour, 'stroke-width': 1.5, opacity: 0.85 }, pattern);
          el('path', { d: 'M3.2 0V9', stroke: colour, 'stroke-width': 0.6, opacity: 0.6 }, pattern);
        }
        return `url(#${key})`;
      };
      // band titles and their ground lines
      Object.entries(this.bands).forEach(([key, [top, bottom]]) => {
        label(titles[key], { x: this.left, y: top - 12, class: 'sig-band' }, svg);
        el('path', { d: `M${this.left} ${bottom}H${this.right}`, class: 'sig-ground' }, svg);
      });
      label('simulated', { x: this.right, y: this.bands.neuron[0] - 12, class: 'sig-band sig-band--end' }, svg);
      this.marks = el('g', {}, svg);                      // dotted lines at the bell and at the drop
      this.ghost = el('g', { class: 'sig-ghost' }, svg);  // an earlier run, kept pale
      this.past = el('g', {}, svg);                       // earlier trials
      this.live = el('g', { 'clip-path': `url(#${id}-reveal)` }, svg);
      this.icons = el('g', {}, svg);
      this.head = el('path', { d: `M0 ${this.bands.world[0] - 6}V${this.bands.neuron[1]}`, class: 'sig-head' }, svg);
      this.stamps = el('g', {}, svg);
      // the neuron: a small cell body with three branches, at the left of its band
      const [top, bottom] = this.bands.neuron;
      this.cell = el('g', { transform: `translate(${this.left + 24} ${(top + bottom) / 2 + 4})`, class: 'sig-cell' }, svg);
      el('path', { d: 'M-7 -7L-17 -19M-17 -19l-7 -2M-17 -19l1 -9M-9 5L-20 13M-20 13l-4 8M-20 13l-8 -2M-2 -10L2 -25M2 -25l-5 -7M2 -25l6 -6M10 1H30', fill: 'none', class: 'sig-ink' }, this.cell);
      this.soma = el('path', { d: 'M-10 -6Q0 -14 9 -5Q14 1 8 8Q0 13 -8 8Q-14 1 -10 -6Z', fill: neuronColour, class: 'sig-soma' }, this.cell);
      this.cellX = this.left + 62;                        // traces start to the right of the cell
      this.mouse = new Mouse(svg, this.left + 24, this.bands.world[1] - 24);
    }

    /** Horizontal place of a moment (seconds). */
    x(t) { return this.cellX + ((t - this.span[0]) / (this.span[1] - this.span[0])) * (this.right - this.cellX); }

    /** Vertical place of a value between 0 (ground of the band) and `top` (its ceiling). */
    y(band, value, top = 1) { const [a, b] = this.bands[band]; return b - (value / top) * (b - a); }

    /** A drawn object of the world band, with a dotted line below it down to the neuron band. */
    icon(shape, t, { fill, className = '' } = {}) {
      const x = this.x(t);
      el('path', { d: `M${x.toFixed(1)} ${this.bands.world[1]}V${this.bands.neuron[1]}`, class: 'sig-mark' }, this.marks);
      const group = el('g', { transform: `translate(${x.toFixed(1)} ${this.bands.world[1] - 30})`, class: `sig-icon ${className}` }, this.icons);
      const inner = el('g', {}, group);
      el('path', { d: SHAPES[shape], fill: fill || 'none', class: shape === 'puff' ? 'sig-ink sig-ink--lilac' : 'sig-ink' }, inner);
      if (shape === 'bell') el('circle', { cx: 0, cy: 14.5, r: 3, fill: C.paper }, inner);
      return inner;
    }

    /** Words stamped on the stage at a moment (a verdict). */
    stamp(words, t, colour) {
      const x = Math.min(this.right - 6, Math.max(this.cellX + 4, this.x(t)));
      const anchor = x > this.W * 0.7 ? 'end' : x < this.W * 0.36 ? 'start' : 'middle';
      const node = label(words, { x, y: this.bands.neuron[0] + 14, class: 'sig-stamp', fill: colour, 'text-anchor': anchor, transform: `rotate(-4 ${x} ${this.bands.neuron[0] + 14})` }, this.stamps);
      return node;
    }

    /** Uncover the live group up to a moment and move the playhead there. */
    reveal(t) {
      const x = this.x(t);
      this.cover.setAttribute('width', Math.max(0, x).toFixed(1));
      this.head.setAttribute('transform', `translate(${x.toFixed(1)} 0)`);
    }

    clear() { [this.marks, this.ghost, this.past, this.live, this.icons, this.stamps].forEach((group) => group.replaceChildren()); }
  }

  /** What every scene shares: one caption at a time, buttons, play by itself while on screen. */
  class Scene {
    constructor(root, still) {
      this.root = root;
      this.still = still;
      this.svg = $('[data-signal-svg]', root);
      this.says = $$('[data-say]', root);
      this.buttons = $$('[data-run]', root);
      this.active = false;
      this.touched = false;
      this.timeline = null;
      this.buttons.forEach((button) => button.addEventListener('click', () => {
        this.touched = true;
        this.wait?.kill();
        this.press(button.dataset.run);
      }));
      let timer = 0;
      let narrow = window.innerWidth < CONFIG.stage.narrowBelow;
      window.addEventListener('resize', () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          const now = window.innerWidth < CONFIG.stage.narrowBelow;
          if (now !== narrow) { narrow = now; this.redraw(); }
        }, 250);
      });
    }

    /** Show the caption with this key and mark the button that led to it. */
    say(key, pressed) {
      this.says.forEach((node) => node.classList.toggle('is-on', node.dataset.say === key));
      if (pressed !== undefined) this.buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.run === pressed)));
    }

    /** Called when the scene enters or leaves the window. */
    setActive(active) {
      if (active === this.active) return;
      this.active = active;
      if (this.still) return;
      if (this.timeline) { if (active) this.timeline.resume(); else this.timeline.pause(); }
      if (active && !this.touched && !this.timeline) this.next();
      if (!active) this.wait?.kill();
    }

    /** Call `then` after `seconds`, unless the scene leaves the window or the reader takes over. */
    later(seconds, then) {
      this.wait?.kill();
      if (!gsap || this.still) return;
      this.wait = gsap.delayedCall(seconds, () => { if (this.active) then(); });
    }

    press() {}
    next() {}
    redraw() {}
  }

  // --------------------------------------------------------------------------
  // 3. WHAT DOPAMINE SAYS: reward prediction error
  // --------------------------------------------------------------------------
  class RpeScene extends Scene {
    constructor(root, still) {
      super(root, still);
      this.random = randomFrom(CONFIG.rpe.seed);
      this.learner = createLearner();
      this.rows = [];              // the trials on the stage: { kind, spikes }
      this.kind = null;
      this.storyAt = 0;
      this.redraw();
      if (still) this.press('pair-learned');
    }

    redraw() {
      this.timeline?.kill();
      this.timeline = null;
      this.frame = new Frame(this.svg, {
        id: 'rpe', window: CONFIG.rpe.window, neuronColour: C.gold,
        titles: { world: 'what happens', middle: 'what is expected', neuron: 'a dopamine neuron, trial after trial' },
      });
      this.drawRows();
    }

    /** One tick per spike, one row per trial; the newest row is the brightest. */
    drawRows(into = this.frame.past, rows = this.rows) {
      const F = this.frame;
      into.replaceChildren();
      rows.forEach((row, index) => {
        const y = F.bands.neuron[0] + 42 + index * 12.5;
        const d = row.spikes.map((t) => `M${F.x(t).toFixed(1)} ${y}v8`).join('');
        el('path', { d, class: 'sig-tick', stroke: C.gold, opacity: (0.35 + 0.65 * ((index + 1) / rows.length)).toFixed(2) }, into);
      });
    }

    /** The reader's buttons. */
    press(run) {
      if (run === 'forget') {
        this.learner = createLearner();
        this.rows = [];
        this.kind = null;
        this.timeline?.kill();
        this.timeline = null;
        this.frame.clear();
        this.frame.reveal(CONFIG.rpe.window[0]);
        this.say('forgot', 'forget');
        return;
      }
      if (run === 'pair-learned') {                       // the still picture: train silently, then show one trial
        for (let i = 0; i < 12; i += 1) learnTrial(this.learner, { bell: true, drop: true });
        this.kind = 'pair';
        for (let i = 0; i < 5; i += 1) {                  // five trained trials already on the stage
          const { errors } = learnTrial(this.learner, { bell: true, drop: true });
          this.rows.push({ kind: 'pair', spikes: dopamineSpikes(errors, this.random) });
        }
        this.play('pair', true);
        return;
      }
      this.play(run, this.still);
    }

    /** The story played while nobody touches the scene. */
    next() {
      const story = CONFIG.rpe.story;
      if (this.storyAt >= story.length) {                 // start again with a neuron that knows nothing
        this.storyAt = 0;
        this.learner = createLearner();
      }
      const kind = story[this.storyAt];
      this.storyAt += 1;
      this.play(kind, false, kind === 'pair' && this.learner.trials > 1 && this.learner.trials < 9);
    }

    /**
     * Play one trial.
     * @param {'surprise'|'pair'|'omit'} kind   drop alone, bell then drop, bell and no drop
     * @param {boolean} atOnce                  draw the finished trial without animation
     * @param {boolean} fast                    shorter sweep (training trials of the story)
     */
    play(kind, atOnce = false, fast = false) {
      const R = CONFIG.rpe;
      const F = this.frame;
      this.timeline?.kill();                              // an interrupted trial is dropped: its row is already kept
      this.timeline = null;
      if (kind !== this.kind) this.rows = [];
      this.kind = kind;
      const trial = { bell: kind !== 'surprise', drop: kind !== 'omit' };
      const knew = trial.bell ? this.learner.weights[this.learner.weights.length - 1] : 0;   // expectation just before the drop
      const result = learnTrial(this.learner, trial);
      const spikes = dopamineSpikes(result.errors, this.random);

      // ---- the stage for this trial ----
      F.clear();
      this.drawRows();
      const bell = trial.bell ? F.icon('bell', 0, { fill: C.gold }) : null;
      const drop = F.icon('drop', R.rewardAt, trial.drop ? { fill: C.sky } : { className: 'sig-icon--absent' });
      const row = this.rows.length;
      const y = F.bands.neuron[0] + 42 + Math.min(row, R.rows - 1) * 12.5;
      if (row >= R.rows) { this.rows.shift(); this.drawRows(); }
      el('path', { d: through(result.expects.map(({ t, v }) => [F.x(t), F.y('middle', Math.max(0, Math.min(1.05, v)), 1.1)])) + `V${F.bands.middle[1]}H${F.x(R.window[0]).toFixed(1)}Z`, class: 'sig-area', fill: F.hatch(C.gold) }, F.live);
      el('path', { d: spikes.map((t) => `M${F.x(t).toFixed(1)} ${y}v8`).join(''), class: 'sig-tick sig-tick--new', stroke: C.gold }, F.live);
      this.rows.push({ kind, spikes });

      // ---- the words ----
      let key;
      if (kind === 'surprise') key = 'surprise';
      else if (kind === 'omit') key = knew > 0.5 ? 'omission' : 'nothing';
      else key = knew < 0.3 ? 'early' : knew < 0.8 ? 'moving' : 'learned';
      this.say(key, kind);
      const verdicts = [];
      if (result.atBell > 0.45) verdicts.push(['good news!', 0, C.gold]);
      if (result.atDrop > 0.45) verdicts.push(['better than expected', R.rewardAt, C.gold]);
      else if (result.atDrop < -0.45) verdicts.push(['worse than expected', R.rewardAt, C.sky]);
      else if (trial.drop && trial.bell) verdicts.push(['as expected', R.rewardAt, C.dim]);

      // what the mouse shows: ears up at a bell it has learnt, a jump at a surprise, a droop when the drop is missing
      const faces = [];
      if (trial.bell && result.atBell > 0.45) faces.push(['perk', 0]);
      if (trial.drop) faces.push(['sip', R.rewardAt]);
      if (result.atDrop > 0.45) faces.push(['joy', R.rewardAt]);
      if (result.atDrop < -0.45) faces.push(['sad', R.rewardAt]);
      F.mouse.reset();
      const finish = () => {
        verdicts.forEach(([words, t, colour]) => F.stamp(words, t, colour));
        faces.forEach(([face]) => F.mouse.react(face, true));
        F.reveal(R.window[1]);
      };
      if (atOnce || !gsap) { finish(); return; }

      // ---- the sweep ----
      const duration = fast ? R.sweepFast : R.sweep;
      const at = (t) => duration * (t - R.window[0]) / (R.window[1] - R.window[0]);
      const clock = { t: R.window[0] };
      const timeline = gsap.timeline({ paused: !this.active, onComplete: () => {
        this.timeline = null;
        if (!this.touched) this.later(kind === 'omit' ? 4.5 : R.rest, () => this.next());
      } });
      timeline.to(clock, { t: R.window[1], duration, ease: 'none', onUpdate: () => F.reveal(clock.t) }, 0);
      if (bell) timeline.fromTo(bell, { rotation: -24, svgOrigin: '0 -12' }, { rotation: 0, duration: 0.9, ease: 'elastic.out(1.2, 0.25)' }, at(0));
      if (trial.drop) timeline.fromTo(drop, { y: -34, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.3, ease: 'power2.in' }, Math.max(0, at(R.rewardAt) - 0.3))
        .to(drop, { scaleY: 0.8, scaleX: 1.15, transformOrigin: '50% 100%', duration: 0.09, yoyo: true, repeat: 1 }, at(R.rewardAt));
      verdicts.forEach(([words, t, colour]) => {
        timeline.add(() => {
          const node = F.stamp(words, t, colour);
          gsap.from(node, { scale: 0.4, autoAlpha: 0, transformOrigin: '50% 50%', duration: 0.4, ease: 'back.out(2.6)' });
          gsap.fromTo(F.soma, { scale: 1.5, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.5, ease: 'power2.out' });
        }, at(t) + 0.12);
      });
      faces.forEach(([face, t]) => timeline.add(() => F.mouse.react(face), at(t) + 0.05));
      this.timeline = timeline;
    }
  }

  // --------------------------------------------------------------------------
  // 4. WHAT SEROTONIN SAYS: the outlook, read by a neuron that adapts
  // --------------------------------------------------------------------------
  class ValueScene extends Scene {
    constructor(root, still) {
      super(root, still);
      this.storyAt = 0;
      this.current = CONFIG.value.order[0];
      this.show(this.current, true);      // drawn at once, so that the stage has its size before it is played
    }

    redraw() { this.show(this.current, true); }
    press(run) { this.show(run, this.still); }
    next() {
      const order = CONFIG.value.order;
      this.show(order[this.storyAt % order.length], false);
      this.storyAt += 1;
    }

    /** Play the one or two runs of a button; an earlier run stays as a pale ghost. */
    show(name, atOnce) {
      const V = CONFIG.value;
      this.timeline?.kill();
      this.timeline = null;
      this.current = name;
      const runs = V.scenes[name].map((run) => ({ ...run, p: { ...V.presets[run.preset], ...(run.rewardDuration ? { rewardDuration: run.rewardDuration } : {}) } }));
      const longest = Math.max(...runs.map((run) => run.p.trialDuration));
      const span = [-(longest + 1), Math.max(...runs.map((run) => run.p.rewardDuration)) + 1.4];
      const unpleasant = runs[0].p.multiplier < 0;
      const F = new Frame(this.svg, {
        id: 'value', window: span, neuronColour: C.rose,
        titles: { world: 'what happens', middle: 'the outlook: how good the near future looks', neuron: 'a serotonin neuron' },
      });
      this.frame = F;
      const traces = runs.map((run) => serotoninTrial(run.p, span[0], span[1]));
      const top = Math.max(1.2, ...traces.flatMap((trace) => trace.rate)) * 1.08;      // one scale for value and rate, as on the author's page
      const random = randomFrom(V.seed);
      this.say(name, name);

      /** Draw one run in a group; returns the objects that the sweep animates. */
      const draw = (run, trace, into) => {
        const points = (series, band, ceiling) => trace.time.filter((_, i) => i % 4 === 0).map((t, k) => [F.x(t), F.y(band, Math.max(0, series[k * 4]), ceiling)]);
        const hill = points(trace.value, 'middle', 1.25);
        el('path', { d: through(hill) + `V${F.bands.middle[1]}H${F.x(span[0]).toFixed(1)}Z`, class: 'sig-area', fill: F.hatch(unpleasant ? C.lilac : C.rose) }, into);
        el('path', { d: through(hill), class: 'sig-line', stroke: C.paper }, into);
        el('path', { d: through(points(trace.rate, 'neuron', top)), class: 'sig-line sig-line--bold', stroke: C.rose }, into);
        const spikes = [];
        trace.time.forEach((t, i) => { if (random() < trace.rate[i] * V.spikesPerUnit * V.step) spikes.push(t); });
        el('path', { d: spikes.map((t) => `M${F.x(t).toFixed(1)} ${F.bands.neuron[1] - 11}v8`).join(''), class: 'sig-tick', stroke: C.rose }, into);
        return hill;
      };

      // icons of the world band: the bell of an announced run, then the drop (or the puff of air)
      const bells = runs.filter((run) => run.p.trialDuration > 0).map((run) => F.icon('bell', -run.p.trialDuration, { fill: C.gold, className: run.ghost ? 'sig-icon--ghost' : '' }));
      const treat = F.icon(unpleasant ? 'puff' : 'drop', 0, unpleasant ? {} : { fill: C.sky });
      const sun = el('g', {}, F.icons);
      el('path', { d: 'M0 -17V-12.5M12 -12L8.8 -8.8M17 0H12.5M-12 -12L-8.8 -8.8M-17 0H-12.5', fill: 'none', class: 'sig-ink sig-ink--thin', stroke: unpleasant ? C.lilac : C.gold }, sun);
      el('circle', { r: 8.5, class: 'sig-sun', fill: unpleasant ? C.lilac : C.gold }, sun);
      const highest = Math.max(...traces.flatMap((trace) => trace.value));
      const lowest = Math.min(...traces.flatMap((trace) => trace.value));
      const place = (hill, t) => {                           // put the sun on the hill at a moment
        const x = F.x(t);
        const index = Math.max(0, Math.min(hill.length - 1, Math.round((x - hill[0][0]) / ((hill[hill.length - 1][0] - hill[0][0]) / (hill.length - 1)))));
        sun.setAttribute('transform', `translate(${x.toFixed(1)} ${(hill[index][1] - 13).toFixed(1)})`);
        // the ears of the mouse follow the outlook of the run being played
        const now = traces[main].value[Math.max(0, Math.min(traces[main].value.length - 1, Math.round((t - span[0]) / V.step)))];
        F.mouse.mood((now - lowest) / Math.max(1e-9, highest - lowest), 0);
      };

      const hills = [];
      runs.forEach((run, index) => { if (run.ghost) hills[index] = draw(run, traces[index], F.ghost); });
      const main = runs.findIndex((run) => !run.ghost);
      hills[main] = draw(runs[main], traces[main], F.live);
      const words = { ramp: ['closer, better', -1.2], bell: ['a burst, then a plateau', -1.6], surprise: ['bigger when unannounced', 0.5], unpleasant: ['it fires as the bad moment passes', 0.9] }[name];
      if (atOnce || !gsap) {
        F.reveal(span[1]);
        place(hills[main], span[1]);
        F.stamp(words[0], words[1], unpleasant ? C.lilac : C.rose);
        return;
      }

      // ---- the sweep: a ghost run is already there, the main run is uncovered from left to right ----
      const clock = { t: span[0] };
      const at = (t) => V.sweep * (t - span[0]) / (span[1] - span[0]);
      const timeline = gsap.timeline({ paused: !this.active, onComplete: () => {
        this.timeline = null;
        if (!this.touched) this.later(V.dwell, () => this.next());
      } });
      timeline.to(clock, { t: span[1], duration: V.sweep, ease: 'none', onUpdate: () => { F.reveal(clock.t); place(hills[main], clock.t); } }, 0);
      bells.forEach((bell, index) => {
        const announced = runs.filter((run) => run.p.trialDuration > 0)[index];
        if (!announced.ghost) timeline.fromTo(bell, { rotation: -24, svgOrigin: '0 -12' }, { rotation: 0, duration: 0.9, ease: 'elastic.out(1.2, 0.25)' }, at(-announced.p.trialDuration));
      });
      timeline.fromTo(treat, { y: -30, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.3, ease: 'power2.in' }, Math.max(0, at(0) - 0.3));
      timeline.add(() => F.mouse.react(unpleasant ? 'flinch' : 'sip'), at(0) + 0.05);
      timeline.add(() => {
        const node = F.stamp(words[0], words[1], unpleasant ? C.lilac : C.rose);
        gsap.from(node, { scale: 0.4, autoAlpha: 0, transformOrigin: '50% 50%', duration: 0.4, ease: 'back.out(2.6)' });
        gsap.fromTo(F.soma, { scale: 1.5, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.5, ease: 'power2.out' });
      }, at(words[1]) + 0.2);
      this.timeline = timeline;
    }
  }

  // --------------------------------------------------------------------------
  // 5. WHEN A DRUG CUTS IN: two jars, and a brake
  // --------------------------------------------------------------------------
  class HijackScene extends Scene {
    constructor(root, still) {
      super(root, still);
      this.brakeSvg = $('[data-brake-svg]', root);
      this.rounds = hijackRounds();
      this.round = 0;
      this.braked = true;
      this.drawJars();
      this.drawBrake();
      if (still) { this.round = this.rounds.natural.length; this.fill(); }
    }

    /** Two jars: the level is the expectation, the dashed line is what the reward is worth. */
    drawJars() {
      const svg = this.svg;
      svg.setAttribute('viewBox', '0 0 400 330');
      svg.replaceChildren();
      const defs = el('defs', {}, svg);
      this.jars = [['natural', 108, 'a drop of juice', C.sky], ['drug', 292, 'a drug', C.coral]].map(([key, cx, name, colour]) => {
        const top = 74;
        const bottom = 214;
        const worthY = bottom - 92;                      // level of an expectation of 1
        const clip = el('clipPath', { id: `jar-${key}` }, defs);
        el('path', { d: `M${cx - 40} ${top}V${bottom - 14}Q${cx - 40} ${bottom} ${cx - 26} ${bottom}H${cx + 26}Q${cx + 40} ${bottom} ${cx + 40} ${bottom - 14}V${top}Z` }, clip);
        label(name, { x: cx, y: 34, class: 'sig-jar-name' }, svg);
        const level = el('rect', { x: cx - 40, y: bottom, width: 80, height: 0, fill: colour, 'clip-path': `url(#jar-${key})`, class: 'sig-liquid' }, svg);
        const spill = el('path', { d: '', fill: colour, class: 'sig-liquid' }, svg);
        el('path', { d: `M${cx - 46} ${top - 2}H${cx - 40}V${bottom - 14}Q${cx - 40} ${bottom} ${cx - 26} ${bottom}H${cx + 26}Q${cx + 40} ${bottom} ${cx + 40} ${bottom - 14}V${top - 2}H${cx + 46}`, class: 'sig-ink sig-ink--bold' }, svg);
        el('path', { d: `M${cx - 50} ${worthY}H${cx + 50}`, class: 'sig-worth' }, svg);
        const stars = el('g', {}, svg);
        label('expectation', { x: cx, y: bottom + 22, class: 'sig-band sig-band--mid' }, svg);
        return { key, cx, top, bottom, worthY, level, spill, stars, colour };
      });
      label('what it', { x: 200, y: this.jars[0].worthY - 2, class: 'sig-band sig-band--mid' }, svg);
      label('is worth', { x: 200, y: this.jars[0].worthY + 11, class: 'sig-band sig-band--mid' }, svg);
      label('the surprise, round after round', { x: 200, y: this.jars[0].bottom + 86, class: 'sig-band sig-band--mid' }, svg);
      label('simulated', { x: 392, y: 322, class: 'sig-band sig-band--end' }, svg);
      this.count = label('', { x: 8, y: 322, class: 'sig-band' }, svg);
      this.fill();
    }

    /** Draw the jars as they are after `this.round` rounds. */
    fill(animate = false) {
      const H = CONFIG.hijack;
      this.jars.forEach((jar) => {
        const history = this.rounds[jar.key].slice(0, this.round);
        const expects = history.length ? history[history.length - 1].expects : 0;
        const full = (jar.bottom - jar.top) / (jar.bottom - jar.worthY);            // expectation that reaches the rim
        const height = Math.min(expects, full) * (jar.bottom - jar.worthY) / H.worth;
        const over = Math.max(0, expects - full);
        const set = { attr: { y: jar.bottom - height, height } };
        if (animate && gsap) gsap.to(jar.level, { ...set, duration: 0.45, ease: 'power2.out' }); else gsap ? gsap.set(jar.level, set) : (jar.level.setAttribute('y', jar.bottom - height), jar.level.setAttribute('height', height));
        // what does not fit runs down both sides and gathers at the foot
        const run = Math.min(1, over * 1.6);
        const pool = Math.min(46, over * 60);
        jar.spill.setAttribute('d', over <= 0 ? '' :
          `M${jar.cx - 46} ${jar.top - 2}Q${jar.cx} ${(jar.top - 2 - 26 * run).toFixed(1)} ${jar.cx + 46} ${jar.top - 2}Z` +
          `M${jar.cx - 52} ${jar.top - 3}h7v${(run * 120).toFixed(1)}q-3.5 8 -7 0Z` +
          `M${jar.cx + 45} ${jar.top - 3}h7v${(run * 96).toFixed(1)}q-3.5 8 -7 0Z` +
          `M${jar.cx - 44 - pool} ${jar.bottom + 5}q${44 + pool} -${(7 + pool * 0.3).toFixed(1)} ${88 + 2 * pool} 0Z`);
        jar.stars.replaceChildren();
        history.slice(-H.shown).forEach((entry, index, shown) => {
          const size = 0.16 + 1.05 * Math.sqrt(Math.max(0, Math.min(1.2, entry.error)));     // area follows the surprise
          const x = jar.cx - ((shown.length - 1) / 2 - index) * 18.5;
          el('path', { d: SHAPES.star, fill: C.gold, class: 'sig-star', transform: `translate(${x.toFixed(1)} ${jar.bottom + 52}) scale(${size.toFixed(2)})`, opacity: (0.4 + 0.6 * (index + 1) / shown.length).toFixed(2) }, jar.stars);
        });
      });
      this.count.textContent = this.round ? `round ${this.round}` : '';
      this.say(this.round < 4 ? 'start' : 'apart');
    }

    /** The cart on its slope: a serotonin petal holds the rope. */
    drawBrake() {
      const svg = this.brakeSvg;
      svg.setAttribute('viewBox', '0 0 400 330');
      svg.replaceChildren();
      const slope = (s) => [44 + s * 322, 92 + s * 158];   // a point of the slope, s from 0 (top) to 1 (foot)
      this.slope = slope;
      el('path', { d: through([slope(0), slope(1)]) + 'H44Z', class: 'sig-hill' }, svg);
      el('path', { d: through([slope(0), slope(1)]), class: 'sig-ink sig-ink--bold' }, svg);
      const [lx, ly] = slope(0.7);
      el('path', { d: `M${lx} ${ly}v-58`, class: 'sig-worth' }, svg);
      label('compulsive use', { x: lx + 4, y: ly - 62, class: 'sig-band' }, svg);
      const [px, py] = slope(0.02);
      el('path', { d: `M${px} ${py}v-50`, class: 'sig-ink sig-ink--bold' }, svg);
      this.rope = el('path', { d: '', class: 'sig-rope' }, svg);
      this.cart = el('g', {}, svg);
      const body = el('g', { transform: 'rotate(26.2)' }, this.cart);
      el('rect', { x: -26, y: -34, width: 52, height: 24, rx: 5, fill: C.coral, class: 'sig-ink' }, body);
      el('circle', { cx: -15, cy: -6, r: 6, fill: C.night, class: 'sig-ink' }, body);
      el('circle', { cx: 15, cy: -6, r: 6, fill: C.night, class: 'sig-ink' }, body);
      el('path', { d: SHAPES.star, fill: C.gold, class: 'sig-star', transform: 'translate(-42 -16) scale(1.15)' }, body);
      el('path', { d: 'M-66 -23h9M-71 -16h11M-66 -9h9', fill: 'none', class: 'sig-ink' }, body);
      this.knot = el('path', { d: SHAPES.petal, fill: C.rose, class: 'sig-star' }, svg);
      el('path', { d: SHAPES.star, fill: C.gold, class: 'sig-star', transform: 'translate(52 288) scale(0.8)' }, svg);
      label('dopamine pushes', { x: 66, y: 292, class: 'sig-band' }, svg);
      el('path', { d: SHAPES.petal, fill: C.rose, class: 'sig-star', transform: 'translate(52 312) scale(0.8)' }, svg);
      label('serotonin holds', { x: 66, y: 316, class: 'sig-band' }, svg);
      label('in mice', { x: 392, y: 322, class: 'sig-band sig-band--end' }, svg);
      this.at = 0.34;
      this.placeCart();
    }

    /** Put the cart at `this.at` along the slope and stretch (or drop) the rope. */
    placeCart() {
      const [x, y] = this.slope(this.at);
      const [px, py] = this.slope(0.02);
      this.cart.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      if (this.braked) {
        const [hx, hy] = [x - 8, y - 38];                   // where the rope holds the cart (its upper corner)
        this.rope.setAttribute('d', `M${px} ${py - 46}L${hx.toFixed(1)} ${hy.toFixed(1)}`);
        this.knot.setAttribute('transform', `translate(${((px + hx) / 2).toFixed(1)} ${((py - 46 + hy) / 2).toFixed(1)}) scale(1.3)`);
      } else {
        this.rope.setAttribute('d', `M${px} ${py - 46}q12 20 5 40`);
        this.knot.setAttribute('transform', `translate(${px + 16} ${py - 2}) rotate(70) scale(1.1)`);
      }
    }

    /** Hold or release the cart. */
    setBrake(braked, atOnce) {
      this.braked = braked;
      this.roll?.kill();
      const goal = braked ? 0.34 : 0.9;
      $$('[data-brake-say]', this.root).forEach((node) => node.classList.toggle('is-on', (node.dataset.brakeSay === 'on') === braked));
      const button = $('[data-run="brake"]', this.root);
      if (button) { button.setAttribute('aria-pressed', String(!braked)); button.textContent = braked ? 'take the serotonin rise away' : 'give the serotonin rise back'; }
      if (atOnce || !gsap) { this.at = goal; this.placeCart(); return; }
      this.roll = gsap.to(this, { at: goal, duration: braked ? 0.9 : 1.6, ease: braked ? 'power2.out' : 'power2.in', onUpdate: () => this.placeCart() });
    }

    press(run) {
      if (run === 'brake') {                              // the brake is a separate drawing: the jars go on filling
        this.setBrake(!this.braked, this.still);
        if (this.active) this.later(CONFIG.hijack.every, () => this.next());
        return;
      }
      this.round = 0;                                     // "again": empty both jars and replay the rounds
      this.fill();
      if (this.still) { this.round = this.rounds.natural.length; this.fill(); return; }
      this.touched = false;
      this.later(0.4, () => this.next());
    }

    next() {
      if (this.round >= this.rounds.natural.length) return;
      this.round += 1;
      this.fill(true);
      this.later(CONFIG.hijack.every, () => this.next());
    }

    setActive(active) {
      if (active === this.active) return;
      this.active = active;
      if (this.still) return;
      if (active) this.next(); else this.wait?.kill();
    }

    redraw() {}
  }

  // --------------------------------------------------------------------------
  // 6. START
  // --------------------------------------------------------------------------
  let scenes = null;

  /**
   * Create the three scenes (once).
   * @param {HTMLElement} section  the chapter (#guide)
   * @param {boolean} still        true with reduced motion: finished pictures, no movement
   */
  function create(section, still = false) {
    if (scenes) return scenes;
    scenes = {};
    const build = { rpe: RpeScene, value: ValueScene, hijack: HijackScene };
    $$('[data-signal]', section).forEach((root) => {
      const Kind = build[root.dataset.signal];
      if (!Kind || !$('[data-signal-svg]', root)) return;
      root.classList.add('is-live');
      const scene = new Kind(root, still);
      scenes[root.dataset.signal] = scene;
      if (!still && 'IntersectionObserver' in window) {
        new IntersectionObserver((entries) => scene.setActive(entries[entries.length - 1].intersectionRatio > 0.35), { threshold: [0, 0.35, 0.7] }).observe($('.signal__stage', root) || root);
      }
    });
    if (scenes.hijack) scenes.hijack.setBrake(true, true);
    window.__signals = scenes;      // used by the tests in tools/
    return scenes;
  }

  const api = { create, models, CONFIG };
  if (typeof window !== 'undefined') window.GuideSignals = api;
}());
