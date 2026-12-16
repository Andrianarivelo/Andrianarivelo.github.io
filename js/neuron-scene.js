/**
 * neuron-scene.js - from the mouse brain down to one neuron, with its recording.
 *
 * WHAT YOU SEE
 *   Three levels, one camera:
 *     0. brain    a side view of a mouse brain with three regions: the medial prefrontal
 *                 cortex (mPFC), the nucleus accumbens (NAc) and the ventral tegmental
 *                 area (VTA), and the two pathways that converge on the accumbens.
 *     1. circuit  seven neurons of four shapes: a spiny projection neuron in the middle,
 *                 four pyramidal neurons, one dopamine neuron and one GABA interneuron,
 *                 each sending an axon to the middle one.
 *     2. cell     a close-up of the neuron that was clicked.
 *   Under the scene, a strip shows a SIMULATED recording of the selected neuron, with the
 *   technique the visitor chooses: an electrode (membrane potential, action potentials and
 *   a tick per spike) or calcium imaging (the transients those same spikes give).
 *
 * WHAT YOU CAN DO
 *   - Click a region of the brain: the view dives into it.
 *   - Click a neuron: the camera zooms on it, it fires, and the recording follows it.
 *   - The small + and - buttons step through the three levels.
 *   - Drag to turn the scene. Click empty space in a close-up to step back.
 *
 * THE LITTLE MODEL (made-up numbers, textbook ideas)
 *   - The middle neuron adds up what it receives and leaks (leaky integrate-and-fire).
 *     Each pyramidal input adds one unit; three in quick succession reach the threshold.
 *   - The interneuron removes one unit (inhibition).
 *   - The dopamine neuron never makes the middle neuron fire. A burst of dopamine makes
 *     the next inputs count more for a moment (modulation). In real neurons the effect
 *     depends on the receptor they carry.
 *   - The dopamine neuron fires single spikes at a slow, irregular pace, and bursts.
 *   - Calcium: each spike adds a transient that rises fast and fades slowly, so the
 *     spikes of a burst merge into one large transient.
 *
 * HOW IT WORKS
 *   The geometry is built once from a fixed random seed. Each cell type has its own
 *   growth rule (see CONFIG.types). At every frame the points are rotated around the
 *   camera target and projected (perspective) on the 2D canvas, back to front. The brain
 *   is a flat drawing that scales up around the chosen region while the circuit fades in.
 *   Shapes stand for cell types; colours only tell the cells apart. It is an
 *   illustration: not a reconstruction of real cells, not a recording, not a fitted model.
 *
 * Usage:
 *   const scene = new NeuronScene(wrapper, { onState: (state) => ... });
 *   scene.setActive(true);     // draw only while visible
 *   scene.begin();             // start the story (once): brain first, then the dive
 *   scene.zoomIn(); scene.zoomOut();
 *
 * Requires GSAP (window.gsap) for its ticker.
 */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // PARAMETERS (everything that can be tuned is here)
  // --------------------------------------------------------------------------
  const CONFIG = {
    seed: 20261130,
    background: [18, 165, 140],        // colour of the chapter, used for the depth haze
    palette: { paper: '#f6efe2', lilac: '#c8b8ff', sun: '#ffc531', blush: '#ffc9d6', cobalt: '#4a5cf0', ink: '#15102e', coral: '#ff5436' },
    blink: ['#ff5436', '#ffc531', '#c8b8ff', '#ffc9d6', '#ffffff', '#4a5cf0'],   // colours of the blinking synapses

    // ---- cell types: name, home region, shape, behaviour --------------------------------
    // tree: primaries = dendrites leaving the body, levels = number of forkings,
    //       steps = segments per level, segment = length of one segment (scene units),
    //       keep / wander / out = weight of the previous heading, of chance and of "away from the body",
    //       fork = [smallest angle, random extra] in radians, thin = radius of a child / radius of its parent
    types: {
      spiny: {
        name: 'spiny projection neuron', where: 'NAc', home: 'nac', soma: 0.4, refractory: 0.9, own: null,
        tree: { primaries: 6, radius: 0.07, levels: 3, steps: [4, 5, 6, 7], segment: 0.2, keep: 0.78, wander: 0.27, out: 0.1, fork: [0.38, 0.3], thin: 0.56 },
      },
      pyramidal: {
        name: 'pyramidal neuron', where: 'mPFC', home: 'mpfc', soma: 0.36, refractory: 0.9, own: [2, 4.6],
        apical: { length: 3.3, segment: 0.22, radius: 0.1, obliques: 5, tuft: 3 },    // one thick trunk, side branches, a tuft on top
        oblique: { radius: 0.036, levels: 1, steps: [3, 3], segment: 0.2, keep: 0.8, wander: 0.22, out: 0.03, fork: [0.4, 0.3], thin: 0.7 },
        tuft: { radius: 0.046, levels: 1, steps: [4, 4], segment: 0.2, keep: 0.75, wander: 0.25, out: 0, fork: [0.4, 0.3], thin: 0.66 },
        basal: { count: 5, radius: 0.055, levels: 2, steps: [3, 4, 4], segment: 0.2, keep: 0.78, wander: 0.25, out: 0.12, fork: [0.4, 0.3], thin: 0.6 },
      },
      dopamine: {
        name: 'dopamine neuron', where: 'VTA', home: 'vta', soma: 0.42, stretch: 1.55, refractory: 0.25, own: [2.2, 3.4],
        burst: { spikes: 3, interval: 0.15, chance: 0.22 },                             // a burst now and then
        tree: { primaries: 4, radius: 0.085, levels: 1, steps: [6, 5], segment: 0.24, keep: 0.86, wander: 0.16, out: 0.1, fork: [0.3, 0.25], thin: 0.62 },
      },
      interneuron: {
        name: 'GABA interneuron', where: 'NAc', home: 'nac', soma: 0.27, refractory: 0.5, own: [6, 12],
        tree: { primaries: 6, radius: 0.042, levels: 2, steps: [3, 3, 3], segment: 0.15, keep: 0.62, wander: 0.42, out: 0.06, fork: [0.5, 0.4], thin: 0.7 },
      },
    },
    // ---- the cast: who stands where (angle in degrees around the vertical axis, ring = distance to the middle) ----
    cast: [
      { type: 'spiny', colour: 'paper' },
      { type: 'pyramidal', colour: 'lilac', angle: 15, ring: 5.3, y: -2.3, size: 1 },
      { type: 'pyramidal', colour: 'sun', angle: 100, ring: 5.6, y: -1.5, size: 0.72 },
      { type: 'pyramidal', colour: 'blush', angle: 205, ring: 5.2, y: -2.5, size: 0.95 },
      { type: 'dopamine', colour: 'cobalt', angle: 150, ring: 5.0, y: 2.7 },
      { type: 'interneuron', colour: 'ink', angle: 260, ring: 3.5, y: 2.1 },
      { type: 'pyramidal', colour: 'coral', angle: 300, ring: 5.6, y: -1.7, size: 0.78 },
    ],
    spineSpacing: 0.13,                // distance between two synapses along a dendrite
    dust: 70,                          // motes floating in the depth of the scene
    sway: 0.045,                       // amplitude of the slow sway of the dendrites (scene units)

    // ---- the little model ----------------------------------------------------------------
    // Each pyramidal input adds 1 to the charge, and the charge leaks. The threshold sits between two
    // and three inputs: two are never enough, three are enough if they come within about a second.
    threshold: 2.4,
    leak: 0.62,                        // charge lost per second
    inhibition: 1,                     // charge removed by one input from the interneuron
    dopamine: { perSpike: 0.2, decay: 2.4, floor: 0.36, span: 0.2, gain: 0.6 },   // level added by one spike, time constant (s), level never passed by slow single spikes, range over which the effect grows, extra weight of an input
    travel: 0.85,                      // seconds for a signal to run along an axon
    wave: 0.75,                        // seconds for the wave of light to run along the dendrites

    // ---- camera --------------------------------------------------------------------------
    levels: ['brain', 'circuit', 'cell'],
    far: 27,                           // distance when the whole circuit is visible
    networkCentre: [0, 0.2, 0],        // what the camera looks at on the circuit level
    focusFit: 4.1,                     // close-up distance = radius of the cell x this
    focusMin: 7.2,                     // never closer than this
    unit: 0.218,                         // size of one scene unit at distance 8.4, as a fraction of the canvas
    reference: 8.4,
    nearClip: 1.1,                     // nothing is drawn closer to the camera than this
    spin: 0.2,                         // radians per second
    maxSpin: 3,                        // fastest spin a flick can give
    pitch: 0.4,
    zoomEase: 2.3,                     // how fast the camera follows a change of level
    firstDive: 3.6,                    // seconds on the brain before the first dive
    pixelRatio: 1.5,

    // ---- the brain drawing (units of its own 100 x 64 box, front of the brain on the left) ----
    brain: {
      box: [100, 64],
      // the picture: a clay mouse brain rendered with Blender (blender/scripts/mouse_brain.py). It fills the
      // box exactly; the positions of the regions below come from blender/renders/mouse_brain/regions.json.
      // The flat shapes further down are only drawn if the picture cannot be loaded.
      image: './assets/img/mouse-brain.webp',
      width: 0.74,                     // width of the drawing, as a fraction of the canvas
      dive: 9,                         // how much it grows during the dive
      fill: '#f6efe2',
      shade: '#e8dcc6',
      shapes: [
        // lower brain: ventral forebrain, midbrain, pons, medulla
        { tone: 'shade', d: 'M22 44 C30 50 40 53 48 52 C54 51.5 57 54 62 56 C68 58.5 74 57 78 54 C84 55 92 57 98 60 L99 53 C92 49 86 44 80 40 L60 30 L30 30 Z' },
        // cerebellum
        { tone: 'fill', d: 'M68 34 C66 26 68 17 74 13 C78 10.5 84 11 88 15 C92 19 93.5 26 91 32 C89 37 84 41 79 41.5 C74 42 70 39 68 34 Z' },
        // cerebrum
        { tone: 'fill', d: 'M17 40 C15 30 20 19 30 13.5 C40 8.5 54 8.5 62 13 C68 16.5 71 24 69.5 31 C68.5 35 65 37 62 40 C58 46 50 49 42 49 C34 49 24 47 17 40 Z' },
        // olfactory bulb
        { tone: 'fill', d: 'M19 41 C14 44 6 43 3 38.5 C0.5 34.5 4 29 10 28 C15 27.5 19 30 20.5 34 C21.5 37 21 39.5 19 41 Z' },
      ],
      // faint inner lines: corpus callosum, folds of the cerebellum
      lines: 'M28 28 C35 19.5 52 18.5 60 27 M78 31 L71 21 M78 31 L76.5 13.5 M78 31 L84.5 13.5 M78 31 L90.5 22 M78 31 L90 32.5 M78 31 L83.5 39.5 M78 31 L72 38.5',
      regions: {
        mpfc: { at: [27.3, 22.6], label: 'mPFC', full: 'medial prefrontal cortex', text: [27, 2.6], colour: 'lilac' },
        nac: { at: [34.4, 36], label: 'NAc', full: 'nucleus accumbens', text: [21, 54.5], colour: 'paper' },
        vta: { at: [60.7, 36], label: 'VTA', full: 'ventral tegmental area', text: [64, 57.5], colour: 'cobalt' },
      },
      marker: 2.7,                     // radius of a region marker
      // the two pathways that end in the accumbens (cubic curves: start, two handles, end)
      paths: {
        cortex: { points: [[28.2, 25.7], [26.5, 29], [28.5, 32], [32.2, 33.6]], colour: '#ffc531' },
        dopamine: { points: [[57.5, 36.6], [51, 41], [43, 40.5], [37.7, 36.9]], colour: '#4a5cf0' },
      },
      pulse: 1.1,                      // seconds for a pulse to run along a pathway
      caption: 'mouse brain, side view',
    },

    instruments: {
      spikes: './assets/img/record-pipette.svg?v=glass-tip-1',
      calcium: './assets/img/record-objective.svg?v=quiet-optics-1',
    },

    // ---- the recording strip -------------------------------------------------------------
    trace: {
      window: 9,                       // seconds shown
      text: '#19152e',
      grid: 'rgba(25,21,46,0.46)',
      potential: '#19152e',
      calcium: '#173744',
      wash: 'rgba(247,223,160,0.53)', // pale ink inside the fluorescence envelope
      hatch: 'rgba(23,55,68,0.55)',
      spike: '#802e32',                // vermilion raster impressions
      pen: '#ffcb52',
      lineWidth: 2,                    // CSS pixels
      spikeHeight: 1,                  // the peak of an action potential (row units: 0 = rest, 1 = peak)
      thresholdLevel: 0.42,            // where the threshold of the middle neuron sits in the same units
      afterDip: 0.12,                  // dip after a spike
      afterDipTime: 0.28,              // seconds
      calciumRise: 0.07,               // seconds
      calciumDecay: 1.3,               // seconds
      calciumPerSpike: 0.62,
      noise: 0.016,
    },
  };

  // ---- small 3D helpers ---------------------------------------------------------
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const length = (a) => Math.hypot(a[0], a[1], a[2]);
  const norm = (a) => { const l = length(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
  /** Smooth step: 0 below 0, 1 above 1, an S curve in between. */
  const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
  /** Rotate vector v around unit axis k (Rodrigues' formula). */
  const rotate = (v, k, angle) => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return add(add(mul(v, c), mul(cross(k, v), s)), mul(k, dot(k, v) * (1 - c)));
  };
  /** Two unit vectors perpendicular to the unit vector a (and to each other). */
  const basis = (a) => {
    const e1 = norm(cross(a, Math.abs(a[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1]));
    return [e1, cross(a, e1)];
  };
  /** Deterministic random numbers in [0, 1): the picture is the same at every visit. */
  function generator(seed) {
    let state = seed >>> 0;
    return () => {
      state += 0x6d2b79f5;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  /** Mix a colour with the background (depth haze): amount 0 = pure colour, 1 = background. */
  const haze = (rgb, amount) => `rgb(${rgb.map((v, i) => Math.round(v + (CONFIG.background[i] - v) * amount)).join(',')})`;
  /** A point of a cubic curve given by four 2D points. */
  const cubic = (P, t) => {
    const u = 1 - t;
    return [0, 1].map((k) => u * u * u * P[0][k] + 3 * u * u * t * P[1][k] + 3 * u * t * t * P[2][k] + t * t * t * P[3][k]);
  };
  /** Smooth noise in [-1, 1] that depends only on x: a trace keeps its grain while it scrolls. */
  const grain = (x) => {
    const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    return (hash(i) * (1 - u) + hash(i + 1) * u) * 2 - 1;
  };

  // ============================================================================
  // THE RECORDING STRIP: membrane potential and calcium of the selected neuron
  // ============================================================================
  class RecordingStrip {
    /** @param {HTMLCanvasElement} canvas the strip under the scene */
    constructor(canvas) {
      this.canvas = canvas;
      this.context = canvas.getContext('2d');
      const style = getComputedStyle(canvas);
      this.bodyFont = style.getPropertyValue('--f-body').trim() || 'sans-serif';
      this.displayFont = style.getPropertyValue('--f-display').trim() || 'serif';
      this.resize();
      if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(canvas);
    }

    resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      this.ratio = ratio;
      this.canvas.width = Math.round((this.canvas.clientWidth || 500) * ratio);
      this.canvas.height = Math.round((this.canvas.clientHeight || 100) * ratio);
      if (this.last) this.draw(this.last);
    }

    /**
     * Membrane potential of a cell at time t, without its spikes (row units: 0 = rest, 1 = peak of a spike).
     * The middle neuron shows its charge; every cell dips a little after each of its spikes.
     */
    potential(scene, cell, t) {
      const T = CONFIG.trace;
      let value = grain(t * 38 + cell.index * 91) * T.noise;
      if (cell.index === 0) value += (scene.chargeAt(t) / CONFIG.threshold) * T.thresholdLevel;
      for (let i = cell.spikes.length - 1; i >= 0; i -= 1) {
        const since = t - cell.spikes[i];
        if (since < 0) continue;
        if (since > T.afterDipTime * 5) break;
        value -= T.afterDip * Math.exp(-since / T.afterDipTime);
      }
      return value;
    }

    /** Calcium signal of a cell at time t: every spike adds a transient, fast up, slow down. */
    calcium(cell, t) {
      const T = CONFIG.trace;
      let sum = 0;
      for (let i = cell.spikes.length - 1; i >= 0; i -= 1) {
        const since = t - cell.spikes[i];
        if (since < 0) continue;
        if (since > T.calciumDecay * 6) break;
        sum += T.calciumPerSpike * (1 - Math.exp(-since / T.calciumRise)) * Math.exp(-since / T.calciumDecay);
      }
      // the signal saturates softly, as an indicator does when calcium is high
      return 1 - Math.exp(-sum) + grain(t * 13 + cell.index * 57 + 400) * T.noise * 1.4;
    }

    /**
     * Draw the recording of the selected cell with the technique chosen by the visitor:
     * 'spikes' (an electrode: membrane potential, and one tick per action potential under it)
     * or 'calcium' (imaging: the fluorescence of a calcium indicator).
     * @param {NeuronScene} scene
     */
    draw(scene) {
      this.last = scene;
      const T = CONFIG.trace;
      const c = this.context;
      const cell = scene.cells[scene.selected];
      const electrode = scene.technique === 'spikes';
      const now = scene.time;
      const width = this.canvas.width / this.ratio;
      const height = this.canvas.height / this.ratio;
      const small = width < 285;
      const margin = 4;
      const left = small ? 51 : 65;
      const right = width - 7;
      if (right <= left || height < 36) return;

      // Draw in CSS pixels. The same nine-second window occupies both techniques.
      const top = Math.min(34, height * 0.34);
      const rest = height * (electrode ? 0.72 : 0.88);
      const y = (v) => rest - v * (rest - top);
      const x = (t) => right - (now - t) / T.window * (right - left);
      const value = (t) => electrode ? this.potential(scene, cell, t) : this.calcium(cell, t);
      const sampleCount = Math.ceil((right - left) / 1.5);
      const trace = new Path2D();
      let penY = rest;
      for (let i = 0; i <= sampleCount; i += 1) {
        const fraction = i / sampleCount;
        const px = left + fraction * (right - left);
        penY = y(value(now - (1 - fraction) * T.window));
        if (i === 0) trace.moveTo(px, penY);
        else trace.lineTo(px, penY);
      }

      c.save();
      c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
      c.clearRect(0, 0, width, height);
      c.lineCap = 'round';
      c.lineJoin = 'round';

      // The selected cell's own ink colour links the trace title to its portrait.
      c.beginPath();
      c.ellipse(margin + 5, 11, 4.5, 4, -0.3, 0, 2 * Math.PI);
      c.fillStyle = CONFIG.palette[cell.colour];
      c.fill();
      c.strokeStyle = T.text;
      c.lineWidth = 1.2;
      c.stroke();
      c.fillStyle = T.text;
      c.textBaseline = 'middle';
      c.textAlign = 'right';
      c.font = `550 ${small ? 12 : 14}px ${this.bodyFont}`;
      const stamp = small ? 'Simulated' : `Simulated · ${T.window} s`;
      const titleWidth = right - c.measureText(stamp).width - 26;
      c.fillText(stamp, right, 11);
      c.textAlign = 'left';
      c.font = `italic 550 ${small ? 16 : 19}px ${this.displayFont}`;
      c.fillText(electrode ? 'Membrane potential' : 'Calcium fluorescence', margin + 16, 11, titleWidth);

      // References occupy their own left margin, separate from the data itself.
      c.strokeStyle = T.grid;
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(left, rest);
      c.lineTo(right, rest);
      c.stroke();
      c.font = `550 ${small ? 11 : 13}px ${this.bodyFont}`;
      if (electrode && cell.index === 0) {
        c.fillText('Threshold', margin, y(T.thresholdLevel), left - margin - 4);
        c.setLineDash([2, 5]);
        c.beginPath();
        c.moveTo(left, y(T.thresholdLevel));
        c.lineTo(right, y(T.thresholdLevel));
        c.stroke();
        c.setLineDash([]);
      }

      if (!electrode) {
        // Carve parallel slivers only where the sampled fluorescence has area.
        const area = new Path2D(trace);
        area.lineTo(right, rest);
        area.lineTo(left, rest);
        area.closePath();
        c.fillStyle = T.wash;
        c.fill(area);
        c.save();
        c.clip(area);
        c.strokeStyle = T.hatch;
        c.lineWidth = 0.9;
        c.beginPath();
        for (let px = left - height; px <= right; px += 7) {
          c.moveTo(px, height);
          c.lineTo(px + height * 0.48, top);
        }
        c.stroke();
        c.restore();
        c.fillStyle = T.text;
        c.fillText('Baseline', margin, rest);
      }
      c.strokeStyle = electrode ? T.potential : T.calcium;
      c.lineWidth = T.lineWidth;
      c.stroke(trace);

      if (electrode) {
        // Each ink peak and its coloured raster mark share an actual spike timestamp.
        const peaks = new Path2D();
        const raster = new Path2D();
        const origin = cell.index === 0 ? T.thresholdLevel : 0;
        const rasterY = height * 0.9;
        for (const spike of cell.spikes) {
          if (spike < now - T.window || spike > now) continue;
          const px = x(spike);
          peaks.moveTo(px - 1.2, y(origin));
          peaks.lineTo(px, y(T.spikeHeight));
          peaks.lineTo(px + 1.2, y(-T.afterDip));
          raster.moveTo(px, rasterY - 3.5);
          raster.lineTo(px, rasterY + 3.5);
        }
        c.stroke(peaks);
        c.strokeStyle = T.spike;
        c.lineWidth = 2.8;
        c.stroke(raster);
        c.fillText('Spikes', margin, rasterY);
      }

      // A two-colour pen rides the signal at the actual rightmost sample.
      c.beginPath();
      c.arc(right, penY, 2.7, 0, 2 * Math.PI);
      c.fillStyle = T.pen;
      c.fill();
      c.strokeStyle = T.text;
      c.lineWidth = 1.1;
      c.stroke();
      c.restore();
    }
  }

  // ============================================================================
  // THE SCENE
  // ============================================================================
  class NeuronScene {
    /**
     * @param {HTMLElement} wrapper element holding <canvas data-live-canvas> and <canvas data-neuron-traces>
     * @param {{onState?: function}} options  onState({ level, levelName, selected, name, where, colour, spikes, fired })
     */
    constructor(wrapper, options = {}) {
      this.wrapper = wrapper;
      this.canvas = wrapper.querySelector('[data-live-canvas]');
      this.context = this.canvas.getContext('2d');
      this.onState = options.onState || (() => {});
      this.active = false;
      this.time = 0;
      this.yaw = 0.6;
      this.pitch = CONFIG.pitch;
      this.yawSpeed = 0;
      this.level = 0;                   // the level asked for: 0 brain, 1 circuit, 2 cell
      this.view = 0;                    // where the camera is on its way there (0..2)
      this.anchor = 'nac';              // the region of the brain the dive goes through
      this.selected = 0;                // the cell that is recorded (and framed on level 2)
      this.technique = 'spikes';        // how it is recorded: 'spikes' (electrode) or 'calcium' (imaging)
      this.nextSwitch = Infinity;
      this.begun = false;
      this.charge = 0;                  // inputs accumulated by the middle neuron
      this.dopamine = 0;                // dopamine around the middle neuron (0..1)
      this.fired = 0;                   // how many times the middle neuron has fired
      this.chargeLog = { t: [], v: [] };// the charge over the last seconds, for the recording
      this.signals = [];                // signals travelling along axons
      this.sparks = [];                 // little bursts where a signal arrives
      this.rings = [];                  // ripple around a cell body that fires
      this.pulses = [];                 // signals on the pathways of the brain drawing
      this.flash = { mpfc: 0, nac: 0, vta: 0 };
      this.hover = -1;                  // cell under the pointer
      this.hoverRegion = null;          // region of the brain under the pointer
      this.pointer = null;
      this.screen = [];                 // last projected position of every cell body
      this.regionScreen = {};           // last position of every region marker and label
      this.sprites = {};
      this.tick = this.tick.bind(this);

      this.build();
      this.focusPoint = this.cells[0].focus.slice();
      this.focusDistance = this.cells[0].distance;
      Object.keys(CONFIG.palette).forEach((name) => {
        const image = new Image();
        image.onload = () => { this.sprites[name] = image; if (!this.active) this.draw(); };
        image.src = `./assets/img/marble-${name}.webp`;
      });
      this.instruments = {};
      Object.entries(CONFIG.instruments).forEach(([mode, url]) => {
        const image = new Image();
        image.onload = () => {
          this.instruments[mode] = image;
          if (!this.active) this.draw();
        };
        image.src = url;
      });
      // the picture of the brain; if it cannot be loaded the flat drawing is used instead
      this.brainImage = null;
      this.brainFlat = !CONFIG.brain.image;
      if (CONFIG.brain.image) {
        const picture = new Image();
        picture.onload = () => { this.brainImage = picture; if (!this.active) this.draw(); };
        picture.onerror = () => { this.brainFlat = true; if (!this.active) this.draw(); };
        picture.src = CONFIG.brain.image;
      }
      const traces = wrapper.querySelector('[data-neuron-traces]');
      this.strip = traces ? new RecordingStrip(traces) : null;
      this.resize();
      if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(this.canvas);
      this.bindPointer();
      this.report();
    }

    // ------------------------------------------------------------- geometry ----
    /**
     * Grow one dendrite and its forks. Adds the branches (lists of points with a radius) to the cell.
     * @param {function} random  the seeded generator
     * @param {object} cell      the cell that receives the branches
     * @param {number[]} start   first point
     * @param {number[]} direction first heading
     * @param {number} radius    radius of the first segment
     * @param {number} level     0 for the stem, +1 at every fork
     * @param {number} travelled distance already covered from the cell body
     * @param {object} spec      growth rule (see CONFIG.types)
     * @param {object} extra     { pull: constant drift, shift: added to the level shown, spines: false to leave the stem bare }
     */
    growTree(random, cell, start, direction, radius, level, travelled, spec, extra = {}) {
      const unit = () => norm([random() * 2 - 1, random() * 2 - 1, random() * 2 - 1]);
      const points = [{ p: start, r: radius, d: travelled }];
      let position = start;
      let heading = norm(direction);
      const steps = spec.steps[Math.min(level, spec.steps.length - 1)];
      for (let i = 0; i < steps; i += 1) {
        const outward = norm(sub(position, cell.centre));
        let next = add(add(mul(heading, spec.keep), mul(unit(), spec.wander)), mul(outward, spec.out));
        if (extra.pull) next = add(next, extra.pull);
        heading = norm(next);
        position = add(position, mul(heading, spec.segment));
        points.push({ p: position, r: radius * (1 - 0.3 * ((i + 1) / steps)), d: travelled + (i + 1) * spec.segment });
      }
      const shown = level + (extra.shift || 0);
      // every branch sways around its own axis, with its own rhythm
      cell.branches.push({
        points, level: shown, tip: level === spec.levels, spines: cell.spiny && (extra.spines !== false || level > 0),
        swayAxis: unit(), swayPhase: random() * 6.28, swaySpeed: 0.5 + random() * 0.7,
      });
      if (level < spec.levels) {
        const side = norm(cross(heading, unit()));
        [1, -1].forEach((sign) => {
          const angle = (spec.fork[0] + random() * spec.fork[1]) * sign;
          this.growTree(random, cell, position, rotate(heading, side, angle), radius * spec.thin, level + 1, travelled + steps * spec.segment, spec, extra);
        });
      }
    }

    /** Star-shaped cells (spiny projection neuron, dopamine neuron, interneuron): dendrites in all directions. */
    growStar(random, cell) {
      const spec = cell.spec.tree;
      const stretch = cell.spec.stretch || 1;
      for (let i = 0; i < spec.primaries; i += 1) {
        let direction;
        if (cell.axis && i < 2) {
          // an elongated body: the first two dendrites leave from its two ends
          direction = mul(cell.axis, i ? -1 : 1);
        } else {
          // the others leave in well-spread directions (golden-angle spiral on a sphere)
          const y = 1 - (2 * (i + 0.5)) / spec.primaries;
          const ring = Math.sqrt(1 - y * y);
          const angle = i * 2.39996 + random() * 0.5;
          direction = norm([Math.cos(angle) * ring, y * 0.85, Math.sin(angle) * ring]);
        }
        const reach = cell.axis && i < 2 ? cell.soma * stretch * 0.85 : cell.soma * 0.8;
        this.growTree(random, cell, add(cell.centre, mul(direction, reach)), direction, spec.radius, 0, 0, spec, { spines: false });
      }
    }

    /** Pyramidal cell: one thick apical trunk with side branches and a tuft, and a skirt of basal dendrites. */
    growPyramidal(random, cell, size) {
      const { apical, oblique, tuft, basal } = cell.spec;
      const axis = cell.axis;
      const [e1, e2] = basis(axis);
      const around = (azimuth) => add(mul(e1, Math.cos(azimuth)), mul(e2, Math.sin(azimuth)));
      const unit = () => norm([random() * 2 - 1, random() * 2 - 1, random() * 2 - 1]);
      // --- the apical trunk: nearly straight, thick at the base
      const steps = Math.round((apical.length * size) / apical.segment);
      let position = add(cell.centre, mul(axis, cell.soma * 0.9));
      let heading = axis;
      const trunk = [{ p: position, r: apical.radius, d: 0 }];
      for (let i = 0; i < steps; i += 1) {
        heading = norm(add(add(mul(heading, 0.9), mul(unit(), 0.1)), mul(axis, 0.3)));
        position = add(position, mul(heading, apical.segment));
        trunk.push({ p: position, r: apical.radius * (1 - 0.5 * ((i + 1) / steps)), d: (i + 1) * apical.segment });
      }
      cell.branches.push({ points: trunk, level: 0, tip: false, spines: false, swayAxis: unit(), swayPhase: random() * 6.28, swaySpeed: 0.5 + random() * 0.4 });
      // --- oblique branches along the middle of the trunk
      for (let k = 0; k < apical.obliques; k += 1) {
        const at = trunk[Math.round(steps * (0.2 + 0.5 * ((k + 0.5) / apical.obliques)))];
        const direction = norm(add(mul(around(k * 2.39996 + random()), 0.9), mul(axis, 0.35)));
        this.growTree(random, cell, at.p, direction, oblique.radius, 0, at.d, oblique, { shift: 1 });
      }
      // --- the tuft at the top
      const top = trunk[trunk.length - 1];
      for (let k = 0; k < apical.tuft; k += 1) {
        const direction = norm(add(mul(around((k / apical.tuft) * Math.PI * 2 + random()), 0.75), mul(axis, 0.65)));
        this.growTree(random, cell, top.p, direction, tuft.radius, 0, top.d, tuft, { shift: 1, pull: mul(axis, 0.12) });
      }
      // --- basal dendrites: from the base of the body, down and outwards
      for (let k = 0; k < basal.count; k += 1) {
        const direction = norm(add(mul(around((k / basal.count) * Math.PI * 2 + random() * 0.6), 0.85), mul(axis, -(0.35 + random() * 0.5))));
        this.growTree(random, cell, add(cell.centre, mul(direction, cell.soma * 0.8)), direction, basal.radius, 0, 0, basal, { pull: mul(axis, -0.06) });
      }
    }

    /** Small synapses along the spiny dendrites of a cell. */
    growSpines(random, cell) {
      cell.branches.forEach((branch) => {
        if (!branch.spines) return;
        let carried = random() * CONFIG.spineSpacing;
        for (let i = 1; i < branch.points.length; i += 1) {
          const a = branch.points[i - 1];
          const b = branch.points[i];
          const axis = sub(b.p, a.p);
          const span = length(axis);
          while (carried < span) {
            const side = norm(cross(axis, [random() - 0.5, random() - 0.5, random() - 0.5]));
            cell.spines.push({
              p: add(add(a.p, mul(axis, carried / span)), mul(side, a.r + 0.035)),
              colour: CONFIG.blink[Math.floor(random() * CONFIG.blink.length)],
              next: random() * 6, glow: 0, d: a.d, branch,
            });
            carried += CONFIG.spineSpacing * (0.6 + random() * 0.8);
          }
          carried -= span;
        }
      });
    }

    /** One cell of the cast: its place, its shape, and what the camera needs to frame it. */
    makeCell(random, entry, index) {
      const spec = CONFIG.types[entry.type];
      const angle = ((entry.angle || 0) * Math.PI) / 180;
      const centre = index === 0 ? [0, 0, 0] : [Math.cos(angle) * entry.ring, entry.y, Math.sin(angle) * entry.ring];
      const cell = {
        index, type: entry.type, spec, name: spec.name, where: spec.where, home: spec.home,
        centre, soma: spec.soma, colour: entry.colour, rgb: hexToRgb(CONFIG.palette[entry.colour]),
        spiny: entry.type === 'spiny' || entry.type === 'pyramidal',
        axis: null, branches: [], spines: [],
        firedAt: -99, nextOwn: Infinity, queue: [], spikes: [], count: 0,
      };
      if (entry.type === 'pyramidal') {
        cell.axis = norm([(random() - 0.5) * 0.24, 1, (random() - 0.5) * 0.24]);   // the apical dendrite points up
        this.growPyramidal(random, cell, entry.size || 1);
      } else {
        if (spec.stretch) cell.axis = norm([random() - 0.5, (random() - 0.5) * 0.5, random() - 0.5]);   // long axis of the body
        this.growStar(random, cell);
      }
      // distances along the dendrites become a fraction of the longest path (0 = body, 1 = farthest tip)
      const longest = Math.max(...cell.branches.map((branch) => branch.points[branch.points.length - 1].d));
      cell.branches.forEach((branch) => branch.points.forEach((point) => { point.d /= longest; }));
      if (cell.spiny) this.growSpines(random, cell);
      // what to look at, and from how far, to see the whole cell
      const low = [Infinity, Infinity, Infinity];
      const high = [-Infinity, -Infinity, -Infinity];
      const all = [centre].concat(...cell.branches.map((branch) => branch.points.map((point) => point.p)));
      all.forEach((p) => p.forEach((v, k) => { low[k] = Math.min(low[k], v); high[k] = Math.max(high[k], v); }));
      cell.focus = low.map((v, k) => (v + high[k]) / 2);
      cell.reach = Math.max(...all.map((p) => length(sub(p, cell.focus))));
      cell.distance = Math.max(CONFIG.focusMin, cell.reach * CONFIG.focusFit);
      return cell;
    }

    /** A curved axon between two points (a cubic curve sampled in 31 points). */
    curve(start, c1, c2, end) {
      const points = [];
      for (let k = 0; k <= 30; k += 1) {
        const t = k / 30;
        const u = 1 - t;
        points.push(add(add(mul(start, u * u * u), mul(c1, 3 * u * u * t)), add(mul(c2, 3 * u * t * t), mul(end, t * t * t))));
      }
      return points;
    }

    build() {
      const random = generator(CONFIG.seed);
      const wobble = (amount) => [(random() - 0.5) * amount, (random() - 0.5) * amount, (random() - 0.5) * amount];
      this.cells = CONFIG.cast.map((entry, index) => this.makeCell(random, entry, index));
      const middle = this.cells[0];

      // where axons can end on the middle neuron: the tips of its dendrites, or the middle of a dendrite
      const tips = middle.branches.filter((branch) => branch.tip).map((branch) => branch.points[branch.points.length - 1].p);
      const shafts = middle.branches.filter((branch) => branch.level === 2).map((branch) => branch.points[Math.floor(branch.points.length / 2)].p);
      const nearest = (list, towards) => {
        let best = 0;
        list.forEach((p, i) => { if (dot(norm(p), towards) > dot(norm(list[best]), towards)) best = i; });
        return list.splice(best, 1)[0];
      };
      this.axons = [];
      this.cells.forEach((cell, index) => {
        if (!index) return;
        const towards = norm(cell.centre);
        let start;
        let end;
        let c1;
        let kind;
        if (cell.type === 'pyramidal') {
          // the axon leaves from the base of the body, opposite the apical dendrite, and ends on a distal dendrite
          kind = 'excite';
          start = sub(cell.centre, mul(cell.axis, cell.soma * 0.95));
          end = nearest(tips, towards);
          c1 = add(add(start, mul(cell.axis, -1.5)), add(mul(towards, -1.2), wobble(0.8)));
        } else if (cell.type === 'dopamine') {
          // ends along a dendrite, not at its tip
          kind = 'modulate';
          end = nearest(shafts, towards);
          start = add(cell.centre, mul(norm(sub(end, cell.centre)), cell.soma * 0.9));
          c1 = add(add(start, mul(sub(end, start), 0.3)), wobble(2.4));
        } else {
          // the interneuron ends on the cell body
          kind = 'inhibit';
          end = mul(towards, middle.soma * 1.05);
          start = add(cell.centre, mul(norm(sub(end, cell.centre)), cell.soma * 0.9));
          c1 = add(add(start, mul(sub(end, start), 0.3)), wobble(1.6));
        }
        const c2 = add(add(start, mul(sub(end, start), 0.72)), wobble(1.2));
        cell.axon = this.axons.length;
        this.axons.push({ points: this.curve(start, c1, c2, end), from: index, kind, colour: cell.colour, rgb: cell.rgb, flash: 0 });
      });
      // the axon of the middle neuron leaves the picture: its targets are elsewhere in the brain
      middle.axon = this.axons.length;
      this.axons.push({
        points: this.curve([0.1, -middle.soma * 0.9, 0], [0.5, -3.2, 0.6], [2.6, -6.5, -2.2], [3.6, -11.5, -4]),
        from: 0, kind: 'out', colour: middle.colour, rgb: middle.rgb, flash: 0,
      });
      // motes of dust give depth to the empty space
      this.dust = Array.from({ length: CONFIG.dust }, () => ({
        p: [(random() - 0.5) * 16, (random() - 0.5) * 12, (random() - 0.5) * 16], size: 0.02 + random() * 0.05, phase: random() * 6.28,
      }));
      // the brain drawing
      const B = CONFIG.brain;
      if (window.Path2D) {
        this.brainShapes = B.shapes.map((shape) => ({ path: new Path2D(shape.d), colour: B[shape.tone] }));
        this.brainLines = new Path2D(B.lines);
      }
    }

    // ---------------------------------------------------------------- setup ----
    resize() {
      const width = this.canvas.clientWidth || 600;
      const ratio = Math.min(window.devicePixelRatio || 1, CONFIG.pixelRatio);
      this.ratio = ratio;
      this.cssWidth = width;
      this.canvas.width = Math.round(width * ratio);
      this.canvas.height = Math.round(width * ratio);
      this.size = this.canvas.width;
      if (!this.active) this.draw();
    }

    setActive(active) {
      if (active === this.active || !window.gsap) return;
      this.active = active;
      if (active) window.gsap.ticker.add(this.tick);
      else window.gsap.ticker.remove(this.tick);
    }

    /** The visitor is now looking: show the brain for a moment, then dive into the circuit. */
    begin() {
      if (this.begun) return;
      this.begun = true;
      this.nextSwitch = this.time + CONFIG.firstDive;
      // every cell gets its own first date, so that they do not all fire at once
      this.cells.forEach((cell) => { if (cell.spec.own) cell.nextOwn = this.time + 1.2 + Math.random() * cell.spec.own[1]; });
    }

    /** Go to a level (0 brain, 1 circuit, 2 cell). Returns the level reached. */
    setLevel(level) {
      const target = clamp(Math.round(level), 0, CONFIG.levels.length - 1);
      if (target === 0 && this.level !== 0) this.anchor = this.cells[this.selected].home;   // surface where the cell lives
      this.level = target;
      this.report();
      return target;
    }

    /** One step closer (the + button). */
    zoomIn() {
      this.begin();
      this.nextSwitch = Infinity;        // once the visitor has chosen a view, the camera stays there
      if (this.level === 0) this.anchor = this.cells[this.selected].home;
      return this.setLevel(this.level + 1);
    }

    /** One step back (the - button). */
    zoomOut() {
      this.begin();
      this.nextSwitch = Infinity;
      return this.setLevel(this.level - 1);
    }

    /** Choose the cell that is recorded and framed. */
    select(index) {
      this.selected = index;
      if (this.view < 0.5) {
        // coming from the brain: the camera is not on the circuit yet, so it can start on the cell
        this.focusPoint = this.cells[index].focus.slice();
        this.focusDistance = this.cells[index].distance;
      }
      this.report();
    }

    /** Choose the recording technique shown on the strip: 'spikes' or 'calcium'. */
    setTechnique(name) {
      this.technique = name === 'calcium' ? 'calcium' : 'spikes';
      if (!this.active) this.draw();
      this.report();
    }

    report() {
      const cell = this.cells[this.selected];
      this.onState({
        level: this.level, levelName: CONFIG.levels[this.level], last: CONFIG.levels.length - 1,
        selected: this.selected, name: cell.name, where: cell.where, colour: CONFIG.palette[cell.colour],
        spikes: cell.count, fired: this.fired, technique: this.technique,
      });
    }

    // ------------------------------------------------------------ the model ----
    /** How much one pyramidal input counts right now (more after a burst of dopamine). */
    gain() {
      const D = CONFIG.dopamine;
      return 1 + D.gain * smooth((this.dopamine - D.floor) / D.span);
    }

    /** The charge of the middle neuron at a past time (for the recording). */
    chargeAt(t) {
      const log = this.chargeLog;
      const n = log.t.length;
      if (!n || t <= log.t[0]) return n ? log.v[0] : 0;
      if (t >= log.t[n - 1]) return log.v[n - 1];
      let low = 0;
      let high = n - 1;
      while (high - low > 1) { const mid = (low + high) >> 1; if (log.t[mid] <= t) low = mid; else high = mid; }
      return mix(log.v[low], log.v[high], (t - log.t[low]) / (log.t[high] - log.t[low] || 1));
    }

    /**
     * Ask a cell to fire (a click, or its own rhythm).
     * @param {number} index 0 = the middle neuron, 1..6 = the others
     * @param {boolean} burst a dopamine neuron then fires several spikes in a row
     * @returns {boolean} false if the cell was still recovering from its last spike
     */
    fire(index, burst = false) {
      const cell = this.cells[index];
      if (this.time - cell.firedAt < cell.spec.refractory || cell.queue.length) return false;
      this.spike(index);
      if (burst && cell.spec.burst) {
        for (let k = 1; k < cell.spec.burst.spikes; k += 1) cell.queue.push(this.time + k * cell.spec.burst.interval);
      }
      return true;
    }

    /** One action potential of one cell: light, ripple, a signal down its axon, a mark on its recording. */
    spike(index) {
      const cell = this.cells[index];
      cell.firedAt = this.time;
      cell.count += 1;
      cell.spikes.push(this.time);
      if (cell.spikes.length > 80) cell.spikes.shift();
      this.rings.push({ cell: index, age: 0 });
      this.signals.push({ axon: cell.axon, t: 0, delay: 0.08 });
      this.flash[cell.home] = 1;
      if (index === 0) {
        this.charge = 0;
        this.fired += 1;
        this.logCharge();
      }
      // every synapse of the cell lights up as the wave passes
      cell.spines.forEach((spine) => { spine.bloom = this.time + spine.d * CONFIG.wave; });
      // the same event seen from far away: a pulse on the pathway of the brain drawing
      if (this.view < 0.95 && this.pulses.length < 14) {
        if (cell.type === 'pyramidal') this.pulses.push({ path: 'cortex', t: 0 });
        if (cell.type === 'dopamine') this.pulses.push({ path: 'dopamine', t: 0 });
      }
      this.report();
    }

    /** A signal has reached the end of its axon. */
    arrive(signal) {
      const axon = this.axons[signal.axon];
      if (axon.kind === 'out') return;
      const end = axon.points[axon.points.length - 1];
      for (let i = 0; i < 7; i += 1) {
        const angle = (i / 7) * Math.PI * 2 + Math.random();
        this.sparks.push({ p: end, angle, age: 0, colour: CONFIG.blink[Math.floor(Math.random() * CONFIG.blink.length)] });
      }
      axon.flash = 1;
      if (axon.kind === 'modulate') {
        this.dopamine = Math.min(1, this.dopamine + CONFIG.dopamine.perSpike);
        return;
      }
      if (axon.kind === 'inhibit') {
        this.charge = Math.max(0, this.charge - CONFIG.inhibition);
        this.logCharge();
        return;
      }
      this.charge += this.gain();
      this.logCharge();
      if (this.charge >= CONFIG.threshold) this.fire(0);        // spike() empties the charge
      this.charge = Math.min(this.charge, CONFIG.threshold);    // (it stays full if the cell could not fire yet)
    }

    /** Keep the charge of the last seconds, for the recording of the middle neuron. */
    logCharge() {
      const log = this.chargeLog;
      log.t.push(this.time);
      log.v.push(this.charge);
      if (log.t.length > 1400) { log.t.splice(0, 400); log.v.splice(0, 400); }
    }

    // -------------------------------------------------------------- pointer ----
    /** Index of the cell body under a canvas point (-1 if none). The nearest to the viewer wins. */
    cellAt(point) {
      let best = -1;
      let bestDepth = Infinity;
      this.screen.forEach((s, index) => {
        if (!s || s.alpha < 0.4) return;
        if (Math.hypot(s.x - point.x, s.y - point.y) <= Math.max(s.r * 1.5, this.size * 0.035) && s.z < bestDepth) { best = index; bestDepth = s.z; }
      });
      return best;
    }

    /** Name of the brain region under a canvas point (null if none): its marker or its label. */
    regionAt(point) {
      let found = null;
      Object.keys(this.regionScreen).forEach((name) => {
        const s = this.regionScreen[name];
        const onMarker = Math.hypot(s.x - point.x, s.y - point.y) <= Math.max(s.r * 1.7, this.size * 0.04);
        const onLabel = Math.abs(point.x - s.lx) <= s.lw / 2 && point.y >= s.ly - s.lh * 0.25 && point.y <= s.ly + s.lh;
        if (onMarker || onLabel) found = name;
      });
      return found;
    }

    /** A click (not a drag) on the canvas. */
    click(point) {
      this.begin();
      this.nextSwitch = Infinity;
      if (this.level === 0) {
        // on the brain: dive through the region that was clicked (the accumbens if none was)
        const region = this.regionAt(point);
        this.anchor = region || 'nac';
        if (region === 'mpfc' || region === 'vta') {
          this.select(this.cells.findIndex((cell) => cell.home === region));
          this.setLevel(2);
        } else {
          if (region === 'nac') this.select(0);
          this.setLevel(1);
        }
        return;
      }
      const hit = this.cellAt(point);
      if (hit >= 0) {
        // on a neuron: zoom on it, record it, and make it fire
        this.select(hit);
        this.setLevel(2);
        this.fire(hit, true);
      } else if (this.level === 2) {
        this.setLevel(1);
      }
    }

    bindPointer() {
      const { canvas } = this;
      let drag = null;
      const place = (event) => {
        const box = canvas.getBoundingClientRect();
        return { x: ((event.clientX - box.left) / box.width) * this.size, y: ((event.clientY - box.top) / box.height) * this.size };
      };
      canvas.addEventListener('keydown', event => {
        const key = event.key;
        if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(key)) return;
        event.preventDefault();
        this.begin();
        this.nextSwitch = Infinity;
        if (this.level === 0) this.setLevel(1);
        if (key === 'ArrowLeft' || key === 'ArrowRight') {
          this.select((this.selected + (key === 'ArrowLeft' ? -1 : 1) + this.cells.length) % this.cells.length);
        } else if (key === 'ArrowUp' || key === 'ArrowDown') {
          this.yaw += key === 'ArrowUp' ? .25 : -.25;
        } else {
          this.setLevel(2);
          this.fire(this.selected, true);
        }
      });
      canvas.addEventListener('pointerdown', (event) => {
        drag = { x: event.clientX, y: event.clientY, moved: 0, touch: event.pointerType === 'touch' };
        if (!drag.touch) canvas.setPointerCapture(event.pointerId);
        canvas.classList.add('is-grabbing');
      });
      canvas.addEventListener('pointermove', (event) => {
        this.pointer = place(event);
        if (!drag) return;
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        drag.moved += Math.abs(dx) + Math.abs(dy);
        if (this.level > 0) {
          this.yaw += dx * 0.009;
          this.yawSpeed = clamp(dx * 0.5, -CONFIG.maxSpin, CONFIG.maxSpin);   // the scene keeps a little of the push
          if (!drag.touch) this.pitch = clamp(this.pitch + dy * 0.006, -0.5, 0.75);
        }
        drag.x = event.clientX;
        drag.y = event.clientY;
      });
      const end = (event) => {
        canvas.classList.remove('is-grabbing');
        if (drag && drag.moved < 6 && event.type === 'pointerup') this.click(place(event));
        drag = null;
      };
      canvas.addEventListener('pointerup', end);
      canvas.addEventListener('pointercancel', end);
      canvas.addEventListener('pointerleave', () => {
        this.pointer = null;
        this.hover = -1;
        this.hoverRegion = null;
        canvas.classList.remove('is-over', 'is-zoomable');
      });
    }

    // ------------------------------------------------------------- animation ----
    tick(time, deltaTime) {
      const dt = Math.min(0.05, (deltaTime || 16.7) / 1000);
      this.time += dt;
      // the first dive, by itself, after a moment on the brain
      if (this.begun && this.time >= this.nextSwitch) {
        this.nextSwitch = Infinity;
        if (this.level === 0) { this.anchor = 'nac'; this.setLevel(1); }
      }
      // the camera follows the level asked for, and the cell selected
      this.view += (this.level - this.view) * Math.min(1, dt * CONFIG.zoomEase);
      if (Math.abs(this.level - this.view) < 0.002) this.view = this.level;
      const target = this.cells[this.selected];
      const follow = Math.min(1, dt * 3);
      this.focusPoint = this.focusPoint.map((v, k) => v + (target.focus[k] - v) * follow);
      this.focusDistance += (target.distance - this.focusDistance) * follow;
      // the scene turns (not the flat brain); the spin relaxes back to its cruising speed after a push
      const cruise = CONFIG.spin * smooth(this.view) * (1 - 0.35 * smooth(this.view - 1));
      this.yawSpeed += (cruise - this.yawSpeed) * Math.min(1, dt * 1.5);
      this.yaw += this.yawSpeed * dt;

      // the charge of the middle neuron leaks away, dopamine is cleared
      if (this.charge > 0) this.charge = Math.max(0, this.charge - CONFIG.leak * dt);
      this.dopamine *= Math.exp(-dt / CONFIG.dopamine.decay);
      this.logCharge();
      // cells fire by themselves now and then, each type at its own pace
      this.cells.forEach((cell, index) => {
        while (cell.queue.length && this.time >= cell.queue[0]) { cell.queue.shift(); this.spike(index); }
        if (this.begun && this.time >= cell.nextOwn) {
          const [low, high] = cell.spec.own;
          cell.nextOwn = this.time + low + Math.random() * (high - low);
          this.fire(index, Boolean(cell.spec.burst) && Math.random() < cell.spec.burst.chance);
        }
      });
      // signals travel, sparks fly, ripples spread
      // Delivery can fire the recorded neuron. Keep its outgoing spike in the
      // next frame's queue, alongside all the signals that are still travelling.
      const travelling = this.signals;
      this.signals = [];
      for (const signal of travelling) {
        if (signal.delay > 0) signal.delay -= dt;
        else signal.t += dt / CONFIG.travel;
        if (signal.t >= 1) this.arrive(signal);
        else this.signals.push(signal);
      }
      this.sparks.forEach((spark) => { spark.age += dt; });
      this.sparks = this.sparks.filter((spark) => spark.age < 0.6);
      this.rings.forEach((ring) => { ring.age += dt; });
      this.rings = this.rings.filter((ring) => ring.age < 0.9);
      this.axons.forEach((axon) => { axon.flash = Math.max(0, axon.flash - dt * 2.2); });
      this.pulses.forEach((pulse) => { pulse.t += dt / CONFIG.brain.pulse; });
      this.pulses = this.pulses.filter((pulse) => pulse.t < 1);
      Object.keys(this.flash).forEach((name) => { this.flash[name] = Math.max(0, this.flash[name] - dt * 2.4); });
      // synapses blink at random moments, and bloom when their neuron fires
      this.cells.forEach((cell) => {
        if (!cell.spines.length || (cell.index !== 0 && cell.index !== this.selected)) return;
        cell.spines.forEach((spine) => {
          if (this.time >= spine.next) { spine.glow = 1; spine.next = this.time + 1.5 + Math.random() * 7; }
          if (spine.bloom !== undefined && this.time >= spine.bloom) { spine.glow = 1; spine.bloom = undefined; }
          spine.glow = Math.max(0, spine.glow - dt * 1.7);
        });
      });

      this.draw();
      // what is under the pointer, and the cursor that says what a click would do
      const onBrain = this.level === 0;
      this.hover = this.pointer && !onBrain ? this.cellAt(this.pointer) : -1;
      this.hoverRegion = this.pointer && onBrain ? this.regionAt(this.pointer) : null;
      const again = this.level === 2 && this.hover === this.selected;      // already framed: a click only fires it
      this.canvas.classList.toggle('is-zoomable', onBrain || (this.hover >= 0 && !again));
      this.canvas.classList.toggle('is-over', again);
    }

    // --------------------------------------------------------------- drawing ----
    draw() {
      const c = this.context;
      const { size } = this;
      if (!size) return;
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
      c.clearRect(0, 0, size, size);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      const dive = clamp(this.view, 0, 1);
      const brainAlpha = 1 - smooth((dive - 0.3) / 0.5);
      const reveal = smooth((dive - 0.45) / 0.55);          // the circuit fades in during the dive
      if (reveal > 0.01) this.drawCircuit(c, reveal);
      else this.screen = [];
      if (brainAlpha > 0.01) this.drawBrain(c, brainAlpha, dive);
      else this.regionScreen = {};
      this.drawInstrument(c, reveal);
      if (this.strip) this.strip.draw(this);
    }

    /** The tool sits below the brain overview, then registers with the chosen
     * soma as the camera moves into the circuit. Its glass tip and optical focus
     * share the same registration point in the two original engravings. */
    drawInstrument(c, reveal) {
      const instrument = this.instruments[this.technique];
      if (!instrument) return;
      const optical = this.technique === 'calcium';
      const cell = this.screen[this.selected];
      if (reveal >= 0.995 && !cell) return;
      const { size } = this;
      const zoom = cell ? reveal : 0;
      const x = mix(size * 0.51, cell ? cell.x : 0, zoom);
      const y = mix(size * 0.79, cell ? cell.y : 0, zoom);
      // Approach from the roomier side as the selected cell rotates near an edge.
      const room = smooth((x / size - 0.19) / 0.23);
      const aim = optical ? mix(2.28, 0.93, room) : mix(-2.66, -0.5, room);
      const angle = mix(optical ? 0.43 : -0.16, aim, zoom);
      const length = size * (optical ? mix(0.21, 0.28, zoom) : mix(0.26, 0.43, zoom));
      const scale = length / 200;
      const contact = (!optical && cell) ? cell.r * 0.84 * zoom : 0;
      c.save();
      c.globalAlpha = cell ? mix(1, cell.alpha, zoom) : 1;
      c.translate(x, y);
      c.rotate(angle);
      c.translate(-contact, 0);
      if (optical && zoom > 0.05 && this.strip) {
        // The oval field brightens with the same indicator transient as the strip.
        const fluorescence = this.strip.calcium(this.cells[this.selected], this.time);
        const radius = Math.max(8 * this.ratio, cell.r * 1.38);
        c.beginPath();
        c.ellipse(0, 0, radius * 0.66, radius, 0, 0, Math.PI * 2);
        c.fillStyle = 'rgba(255,244,154,' + (0.10 + 0.27 * clamp(fluorescence, 0, 1)) * zoom + ')';
        c.fill();
      }
      // Keep the objective translucent over neurites while the cell retains its own fluorescence.
      if (optical) c.globalAlpha *= 0.44;
      c.drawImage(instrument, -198 * scale, -44 * scale, length, 88 * scale);
      c.restore();
    }

    /** The flat drawing of the brain. It grows around the chosen region during the dive. */
    drawBrain(c, alpha, dive) {
      const B = CONFIG.brain;
      const { size } = this;
      if (!this.brainShapes) return;
      const grown = Math.exp(Math.log(B.dive) * smooth(dive));
      const scale = (size * B.width / B.box[0]) * grown;
      const anchor = B.regions[this.anchor].at;
      const slide = smooth(dive * 1.5);
      const pivot = [mix(B.box[0] / 2, anchor[0], slide), mix(B.box[1] / 2, anchor[1], slide)];
      const toScreen = (p) => [size / 2 + (p[0] - pivot[0]) * scale, size / 2 + (p[1] - pivot[1]) * scale];
      const px = this.ratio;                                  // one CSS pixel

      c.save();
      c.globalAlpha = alpha;
      c.translate(size / 2, size / 2);
      c.scale(scale, scale);
      c.translate(-pivot[0], -pivot[1]);
      if (this.brainImage) {
        // the rendered picture fills the box of the drawing exactly
        c.drawImage(this.brainImage, 0, 0, B.box[0], B.box[1]);
      } else if (this.brainFlat) {
        // fallback: the four flat shapes with an ink outline, and their faint inner lines
        c.lineWidth = (1.7 * px) / scale;
        c.strokeStyle = '#15102e';
        this.brainShapes.forEach((shape) => {
          c.fillStyle = shape.colour;
          c.fill(shape.path);
          c.stroke(shape.path);
        });
        c.globalAlpha = alpha * 0.3;
        c.lineWidth = (1.2 * px) / scale;
        c.stroke(this.brainLines);
      }
      // the two pathways, with an arrow head on the accumbens side
      c.globalAlpha = alpha;
      Object.keys(B.paths).forEach((name) => {
        const P = B.paths[name].points;
        c.lineWidth = (2 * px) / scale;
        c.strokeStyle = '#15102e';
        c.beginPath();
        c.moveTo(P[0][0], P[0][1]);
        c.bezierCurveTo(P[1][0], P[1][1], P[2][0], P[2][1], P[3][0], P[3][1]);
        c.stroke();
        const before = cubic(P, 0.9);
        const angle = Math.atan2(P[3][1] - before[1], P[3][0] - before[0]);
        const head = (7 * px) / scale;
        c.beginPath();
        c.moveTo(P[3][0], P[3][1]);
        c.lineTo(P[3][0] - Math.cos(angle - 0.5) * head, P[3][1] - Math.sin(angle - 0.5) * head);
        c.moveTo(P[3][0], P[3][1]);
        c.lineTo(P[3][0] - Math.cos(angle + 0.5) * head, P[3][1] - Math.sin(angle + 0.5) * head);
        c.stroke();
      });
      c.restore();

      // pulses on the pathways: the same spikes as in the circuit, seen from far away
      this.pulses.forEach((pulse) => {
        const path = B.paths[pulse.path];
        const q = toScreen(cubic(path.points, pulse.t));
        c.globalAlpha = alpha;
        c.fillStyle = '#15102e';
        c.beginPath();
        c.arc(q[0], q[1], 5.2 * px, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = path.colour;
        c.beginPath();
        c.arc(q[0], q[1], 3.6 * px, 0, Math.PI * 2);
        c.fill();
      });

      // region markers and their labels
      const labels = alpha * (1 - smooth(dive / 0.3));        // the text leaves first
      const full = this.cssWidth >= 430;                      // room for the full names
      const abbreviation = Math.max(13 * px, size * 0.036);
      const small = Math.max(9.5 * px, size * 0.0205);
      this.regionScreen = {};
      Object.keys(B.regions).forEach((name) => {
        const region = B.regions[name];
        const q = toScreen(region.at);
        const hovered = this.hoverRegion === name;
        const breath = 1 + 0.05 * Math.sin(this.time * 2 + q[0]);
        const radius = B.marker * (size * B.width / B.box[0]) * Math.sqrt(grown) * breath * (hovered ? 1.15 : 1);
        const flash = this.flash[name];
        // label: abbreviation, full name under it when there is room, and a thin line to the marker
        const t = toScreen(region.text);
        const above = region.text[1] < region.at[1];
        c.font = `700 ${abbreviation}px "Hanken Grotesk", system-ui, sans-serif`;
        let labelWidth = c.measureText(region.label).width;
        if (labels > 0.01) {
          c.globalAlpha = labels;
          c.textAlign = 'center';
          c.textBaseline = 'top';
          c.fillStyle = '#15102e';
          c.fillText(region.label, t[0], t[1]);
          let bottom = t[1] + abbreviation * 1.05;
          if (full) {
            c.font = `500 ${small}px "JetBrains Mono", ui-monospace, monospace`;
            labelWidth = Math.max(labelWidth, c.measureText(region.full).width);
            c.globalAlpha = labels * 0.85;
            c.fillText(region.full, t[0], bottom);
            bottom += small * 1.25;
          }
          // the leader: from the label to the edge of the marker
          const from = [t[0], above ? bottom + 3 * px : t[1] - 4 * px];
          const gap = Math.hypot(q[0] - from[0], q[1] - from[1]) || 1;
          const to = [q[0] - ((q[0] - from[0]) / gap) * radius * 1.35, q[1] - ((q[1] - from[1]) / gap) * radius * 1.35];
          c.globalAlpha = labels * (hovered ? 1 : 0.7);
          c.strokeStyle = '#15102e';
          c.lineWidth = (hovered ? 1.8 : 1.2) * px;
          c.beginPath();
          c.moveTo(from[0], from[1]);
          c.lineTo(to[0], to[1]);
          c.stroke();
          this.regionScreen[name] = { x: q[0], y: q[1], r: radius, lx: t[0], ly: t[1], lw: labelWidth + 16 * px, lh: bottom - t[1] + 6 * px };
        } else {
          this.regionScreen[name] = { x: q[0], y: q[1], r: radius, lx: -1e6, ly: -1e6, lw: 0, lh: 0 };
        }
        // marker: a light when its neurons fire, an ink ring, a marble
        c.globalAlpha = alpha;
        if (flash > 0.02 || hovered) {
          c.globalAlpha = alpha * Math.max(flash * 0.6, hovered ? 0.35 : 0);
          c.fillStyle = '#ffffff';
          c.beginPath();
          c.arc(q[0], q[1], radius * (1.7 + flash * 0.8), 0, Math.PI * 2);
          c.fill();
          c.globalAlpha = alpha;
        }
        c.fillStyle = '#15102e';
        c.beginPath();
        c.arc(q[0], q[1], radius * 1.16, 0, Math.PI * 2);
        c.fill();
        const sprite = this.sprites[region.colour];
        if (sprite) c.drawImage(sprite, q[0] - radius * 1.08, q[1] - radius * 1.08, radius * 2.16, radius * 2.16);
        else { c.fillStyle = CONFIG.palette[region.colour]; c.beginPath(); c.arc(q[0], q[1], radius, 0, Math.PI * 2); c.fill(); }
      });
      // caption
      if (labels > 0.01) {
        const at = toScreen([81, 3.2]);
        c.globalAlpha = labels * 0.7;
        c.font = `500 ${small}px "JetBrains Mono", ui-monospace, monospace`;
        c.textAlign = 'center';
        c.textBaseline = 'top';
        c.fillStyle = '#15102e';
        c.fillText(B.caption, at[0], at[1]);
      }
      c.globalAlpha = 1;
    }

    /** The seven neurons, their axons and everything that moves on them. */
    drawCircuit(c, reveal) {
      const { size } = this;
      const px = this.ratio;
      // --- the camera: what it looks at, from how far
      const dive = clamp(this.view, 0, 1);
      const close = smooth(this.view - 1);                   // 0 on the circuit, 1 on the cell
      const lookAt = CONFIG.networkCentre.map((v, k) => mix(v, this.focusPoint[k], close));
      // during the dive the circuit comes from far away
      const distance = Math.exp(mix(Math.log(CONFIG.far), Math.log(this.focusDistance), close)) * Math.exp(Math.log(2.6) * (1 - smooth(dive)));
      const focal = CONFIG.reference * CONFIG.unit * size;
      const cy = Math.cos(this.yaw);
      const sy = Math.sin(this.yaw);
      const cp = Math.cos(this.pitch);
      const sp = Math.sin(this.pitch);
      /** Rotate around the point looked at and project: returns [x, y, scale, depth]. Scale 0 = too close to the camera, not drawn. */
      const project = (p) => {
        const dx = p[0] - lookAt[0];
        const dy = p[1] - lookAt[1];
        const dz = p[2] - lookAt[2];
        const x = dx * cy + dz * sy;
        const z0 = -dx * sy + dz * cy;
        const y = dy * cp - z0 * sp;
        const z = dy * sp + z0 * cp;
        if (z + distance < CONFIG.nearClip) return [0, 0, 0, z];
        const scale = focal / (z + distance);
        return [size / 2 + x * scale, size / 2 - y * scale, scale, z];
      };
      /** A point of a dendrite, displaced by the slow sway of its branch (more at the tips). */
      const swayed = (branch, point) => {
        const amount = Math.sin(this.time * branch.swaySpeed + branch.swayPhase + point.d * 3) * CONFIG.sway * point.d * (1 + branch.level);
        return [point.p[0] + branch.swayAxis[0] * amount, point.p[1] + branch.swayAxis[1] * amount, point.p[2] + branch.swayAxis[2] * amount];
      };
      /** Cells fade when they come very close to the camera, so that nothing large crosses the view. */
      const nearFade = (z) => smooth((z + distance - 2.2) / 3.2);

      // --- dust in the depth
      c.fillStyle = '#f6efe2';
      this.dust.forEach((mote) => {
        const q = project(mote.p);
        if (!q[2]) return;
        c.globalAlpha = (0.1 + 0.14 * Math.sin(this.time * 0.8 + mote.phase) ** 2) * reveal;
        c.beginPath();
        c.arc(q[0], q[1], Math.max(0.6, mote.size * q[2]), 0, Math.PI * 2);
        c.fill();
      });
      c.globalAlpha = 1;

      // --- axons: a line, and the contact on the middle neuron
      const projectedAxons = this.axons.map((axon) => axon.points.map(project));
      this.axons.forEach((axon, index) => {
        const projected = projectedAxons[index];
        const leaving = axon.kind === 'out';
        const middle = projected[15];
        const width = Math.max(1.3, middle[2] * (leaving ? 0.06 : 0.05));
        c.strokeStyle = haze(axon.rgb, 0.08);
        c.lineWidth = width;
        // drawn in three parts: the one that leaves the picture fades on its way out
        [[0, 10], [10, 20], [20, 30]].forEach(([from, to], part) => {
          c.globalAlpha = reveal * (leaving ? [0.85, 0.55, 0.22][part] : 0.92);
          c.beginPath();
          let pen = false;
          for (let i = from; i <= to; i += 1) {
            const q = projected[i];
            if (!q[2]) { pen = false; continue; }
            if (pen) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]);
            pen = true;
          }
          c.stroke();
        });
        c.globalAlpha = reveal;
        if (leaving) return;
        // the dopamine axon carries small swellings before its end
        if (axon.kind === 'modulate') {
          c.fillStyle = haze(axon.rgb, 0.04);
          [19, 22, 25, 28].forEach((i) => {
            const q = projected[i];
            if (!q[2]) return;
            c.beginPath();
            c.arc(q[0], q[1], Math.max(1.6, q[2] * 0.055) * (1 + axon.flash * 0.5), 0, Math.PI * 2);
            c.fill();
          });
        }
        const end = projected[projected.length - 1];
        if (!end[2]) return;
        const knob = Math.max(3, end[2] * 0.1) * (1 + axon.flash * 0.9);
        if (axon.flash > 0.02) {
          c.globalAlpha = axon.flash * 0.55 * reveal;
          c.fillStyle = '#ffffff';
          c.beginPath();
          c.arc(end[0], end[1], knob * 2.6, 0, Math.PI * 2);
          c.fill();
          c.globalAlpha = reveal;
        }
        const sprite = this.sprites[axon.colour];
        if (sprite) c.drawImage(sprite, end[0] - knob, end[1] - knob, knob * 2, knob * 2);
      });

      // --- cells, the farthest first
      this.screen = [];
      const order = this.cells.map((cell, index) => ({ cell, index, centre: project(cell.centre) })).sort((a, b) => b.centre[3] - a.centre[3]);
      order.forEach(({ cell, index, centre }) => {
        const isMiddle = index === 0;
        const visible = reveal * nearFade(centre[3]);
        if (!centre[2] || visible <= 0.01) { this.screen[index] = null; return; }
        const somaRadius = cell.soma * centre[2];
        // an elongated body is seen longer or rounder depending on where its axis points
        let stretch = 1;
        let lean = 0;
        if (cell.spec.stretch) {
          const end = project(add(cell.centre, mul(cell.axis, cell.soma)));
          if (end[2]) {
            stretch = 1 + (cell.spec.stretch - 1) * Math.min(1, Math.hypot(end[0] - centre[0], end[1] - centre[1]) / somaRadius);
            lean = Math.atan2(end[1] - centre[1], end[0] - centre[0]);
          }
        }
        this.screen[index] = { x: centre[0], y: centre[1], r: somaRadius * stretch, z: centre[3], alpha: visible };
        c.globalAlpha = visible;
        const since = this.time - cell.firedAt;
        const front = since < CONFIG.wave + 0.3 ? since / CONFIG.wave : -1;      // position of the wave of light (0..1), -1 = none
        // far cells take a little of the colour of the background
        const far = clamp(centre[3] / 16, 0, 0.3) + (isMiddle || index === this.selected ? 0 : 0.08);
        // dendrites, sorted into three depth layers (back, middle, front) and four widths
        const layers = [[], [], []];
        const lit = [];
        cell.branches.forEach((branch) => {
          let previous = project(swayed(branch, branch.points[0]));
          for (let i = 1; i < branch.points.length; i += 1) {
            const current = project(swayed(branch, branch.points[i]));
            if (previous[2] && current[2]) {
              const relative = (previous[3] + current[3]) / 2 - centre[3];
              const layer = relative > 0.35 ? 0 : relative < -0.35 ? 2 : 1;
              layers[layer].push([previous, current, branch.points[i].r]);
              if (front >= 0) {
                const glow = 1 - Math.abs(branch.points[i].d - front) / 0.16;
                if (glow > 0) lit.push([previous, current, branch.points[i].r, glow]);
              }
            }
            previous = current;
          }
        });
        const hovered = index === this.hover;
        const drawLayer = (layer, layerIndex) => {
          const shade = [0.42, 0.2, 0][layerIndex] * 0.9 + far;
          [[0.075, 1e9], [0.045, 0.075], [0.022, 0.045], [0, 0.022]].forEach(([low, high]) => {
            let width = 0;
            let count = 0;
            c.beginPath();
            layer.forEach(([a, b, r]) => {
              if (r < low || r >= high) return;
              c.moveTo(a[0], a[1]);
              c.lineTo(b[0], b[1]);
              width += r * (a[2] + b[2]);
              count += 1;
            });
            if (!count) return;
            const w = Math.max(0.9, width / count);
            c.strokeStyle = haze(cell.rgb, shade);
            if (hovered) {
              // the cell under the pointer glows: a wide, faint stroke under the line
              // (kept for one cell only: wide strokes are the most expensive thing in this scene)
              c.globalAlpha = visible * 0.3;
              c.lineWidth = w * 3;
              c.stroke();
            }
            c.globalAlpha = visible;
            c.lineWidth = w;
            c.stroke();
          });
        };
        drawLayer(layers[0], 0);
        drawLayer(layers[1], 1);
        // a soft light behind the cell body, brighter just after the cell has fired
        const halo = c.createRadialGradient(centre[0], centre[1], somaRadius * 0.5, centre[0], centre[1], somaRadius * 3.4);
        const strength = 0.2 + 0.55 * Math.max(0, 1 - since / 0.9);
        halo.addColorStop(0, `rgba(255,255,255,${strength.toFixed(3)})`);
        halo.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = halo;
        c.beginPath();
        c.arc(centre[0], centre[1], somaRadius * 3.4, 0, Math.PI * 2);
        c.fill();
        if (hovered) {
          c.globalAlpha = 0.35 * visible;
          c.fillStyle = '#ffffff';
          c.beginPath();
          c.arc(centre[0], centre[1], somaRadius * 1.7 * stretch, 0, Math.PI * 2);
          c.fill();
          c.globalAlpha = visible;
        }
        // a pyramidal body tapers into its apical dendrite
        if (cell.type === 'pyramidal') {
          const tip = project(add(cell.centre, mul(cell.axis, cell.soma * 2.3)));
          const reach = tip[2] ? Math.hypot(tip[0] - centre[0], tip[1] - centre[1]) : 0;
          if (reach > somaRadius * 0.6) {
            const ux = (tip[0] - centre[0]) / reach;
            const uy = (tip[1] - centre[1]) / reach;
            const wide = somaRadius * 0.9;
            const narrow = cell.spec.apical.radius * tip[2] * 0.95;
            c.fillStyle = haze(cell.rgb, 0.05 + far);
            c.beginPath();
            c.moveTo(centre[0] - uy * wide, centre[1] + ux * wide);
            c.quadraticCurveTo(centre[0] + ux * reach * 0.5 - uy * wide * 0.55, centre[1] + uy * reach * 0.5 + ux * wide * 0.55, tip[0] - uy * narrow, tip[1] + ux * narrow);
            c.lineTo(tip[0] + uy * narrow, tip[1] - ux * narrow);
            c.quadraticCurveTo(centre[0] + ux * reach * 0.5 + uy * wide * 0.55, centre[1] + uy * reach * 0.5 - ux * wide * 0.55, centre[0] + uy * wide, centre[1] - ux * wide);
            c.closePath();
            c.fill();
          }
        }
        // cell body: a marble (stretched for an elongated body)
        const sprite = this.sprites[cell.colour];
        if (sprite) {
          c.save();
          c.translate(centre[0], centre[1]);
          if (stretch > 1.01) { c.rotate(lean); c.scale(stretch, 1); c.rotate(-lean); }   // stretched along its axis, the highlight stays upright
          c.drawImage(sprite, -somaRadius * 1.1, -somaRadius * 1.1, somaRadius * 2.2, somaRadius * 2.2);
          c.restore();
        } else {
          c.fillStyle = haze(cell.rgb, 0);
          c.beginPath();
          c.ellipse(centre[0], centre[1], somaRadius * stretch, somaRadius, lean, 0, Math.PI * 2);
          c.fill();
        }
        drawLayer(layers[2], 2);
        // the wave of light that runs along the dendrites when the cell fires
        lit.forEach(([a, b, r, glow]) => {
          c.globalAlpha = visible * glow;
          c.strokeStyle = '#ffffff';
          c.lineWidth = Math.max(1.6, r * (a[2] + b[2]) * 1.9);
          c.beginPath();
          c.moveTo(a[0], a[1]);
          c.lineTo(b[0], b[1]);
          c.stroke();
        });
        c.globalAlpha = 1;
      });

      // --- the middle neuron: a ring that fills up to the threshold, and a blue glow while dopamine is high
      const middle = this.screen[0];
      if (middle) {
        const ringRadius = middle.r * 1.45 + 3;
        const boost = (this.gain() - 1) / CONFIG.dopamine.gain;
        if (boost > 0.02) {
          c.globalAlpha = middle.alpha * boost * 0.75;
          c.strokeStyle = '#4a5cf0';
          c.lineWidth = Math.max(4, middle.r * 0.3);
          c.beginPath();
          c.arc(middle.x, middle.y, ringRadius + Math.max(4, middle.r * 0.3), 0, Math.PI * 2);
          c.stroke();
        }
        if (this.charge > 0.02) {
          c.globalAlpha = middle.alpha;
          c.lineWidth = Math.max(3, middle.r * 0.16);
          c.strokeStyle = 'rgba(21,16,46,0.25)';
          c.beginPath();
          c.arc(middle.x, middle.y, ringRadius, 0, Math.PI * 2);
          c.stroke();
          c.strokeStyle = '#ffc531';
          c.beginPath();
          c.arc(middle.x, middle.y, ringRadius, -Math.PI / 2, -Math.PI / 2 + Math.min(1, this.charge / CONFIG.threshold) * Math.PI * 2);
          c.stroke();
        }
      }
      // --- the recorded neuron wears a thin dotted ring
      const recorded = this.screen[this.selected];
      if (recorded && this.selected !== 0) {
        c.globalAlpha = recorded.alpha * 0.85;
        c.strokeStyle = '#f6efe2';
        c.lineWidth = 1.5 * px;
        c.setLineDash([3 * px, 5 * px]);
        c.beginPath();
        c.arc(recorded.x, recorded.y, recorded.r * 1.5 + 4 * px, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);
      }
      // --- ripples around the cells that have just fired
      this.rings.forEach((ring) => {
        const s = this.screen[ring.cell];
        if (!s || s.alpha < 0.05) return;
        const t = ring.age / 0.9;
        c.globalAlpha = (1 - t) * s.alpha;
        c.strokeStyle = '#ffffff';
        c.lineWidth = Math.max(1.5, s.r * 0.22 * (1 - t));
        c.beginPath();
        c.arc(s.x, s.y, s.r * (1.2 + t * 4.5), 0, Math.PI * 2);
        c.stroke();
      });
      c.globalAlpha = 1;

      // --- signals: a bright head and a fading tail, in the colour of what they carry
      const tails = { excite: '#ffc531', modulate: '#8f9bff', inhibit: '#15102e', out: '#f6efe2' };
      this.signals.forEach((signal) => {
        if (signal.delay > 0) return;
        const axon = this.axons[signal.axon];
        const projected = projectedAxons[signal.axon];
        const last = projected.length - 1;
        const fade = axon.kind === 'out' ? 1 - smooth(signal.t * 1.2) : 1;
        for (let k = 0; k < 6; k += 1) {
          const t = Math.max(0, signal.t - k * 0.035);
          const q = projected[Math.min(last, Math.max(0, Math.round(t * last)))];
          if (!q[2]) continue;
          c.globalAlpha = (1 - k / 6) * reveal * fade;
          c.fillStyle = k ? tails[axon.kind] : '#ffffff';
          c.beginPath();
          c.arc(q[0], q[1], Math.max(2, q[2] * 0.085) * (1 - k * 0.11), 0, Math.PI * 2);
          c.fill();
        }
      });
      // --- sparks where a signal arrives
      this.sparks.forEach((spark) => {
        const q = project(spark.p);
        if (!q[2]) return;
        const t = spark.age / 0.6;
        const reach = q[2] * 0.5 * t;
        c.globalAlpha = (1 - t) * reveal;
        c.fillStyle = spark.colour;
        c.beginPath();
        c.arc(q[0] + Math.cos(spark.angle) * reach, q[1] + Math.sin(spark.angle) * reach, Math.max(1.2, q[2] * 0.05 * (1 - t)), 0, Math.PI * 2);
        c.fill();
      });
      c.globalAlpha = 1;

      // --- synapses: always on the middle neuron, and on the selected one in its close-up
      this.cells.forEach((cell) => {
        if (!cell.spines.length) return;
        const s = this.screen[cell.index];
        if (!s) return;
        const shown = cell.index === 0 ? s.alpha : (cell.index === this.selected ? s.alpha * close : 0);
        if (shown < 0.02) return;
        cell.spines.forEach((spine) => {
          const q = project(swayed(spine.branch, spine));
          if (!q[2]) return;
          const r = Math.max(0.9, q[2] * 0.024);
          if (spine.glow > 0.02) {
            c.globalAlpha = spine.glow * 0.45 * shown;
            c.fillStyle = spine.colour;
            c.beginPath();
            c.arc(q[0], q[1], r * (2.4 + spine.glow * 3), 0, Math.PI * 2);
            c.fill();
          }
          c.globalAlpha = (0.5 + 0.5 * spine.glow) * shown;
          c.fillStyle = spine.glow > 0.02 ? spine.colour : '#f6efe2';
          c.beginPath();
          c.arc(q[0], q[1], r * (1 + spine.glow * 0.8), 0, Math.PI * 2);
          c.fill();
        });
      });
      c.globalAlpha = 1;

      // --- the name of the cell under the pointer
      const pointed = this.hover >= 0 ? this.screen[this.hover] : null;
      if (pointed) {
        const cell = this.cells[this.hover];
        const text = `${cell.name} (${cell.where})`;
        const fontSize = Math.max(11 * px, size * 0.021);
        c.font = `600 ${fontSize}px "Hanken Grotesk", system-ui, sans-serif`;
        const w = c.measureText(text).width + fontSize * 1.3;
        const h = fontSize * 1.9;
        const x = clamp(pointed.x, w / 2 + size * 0.1, size - w / 2 - size * 0.1);
        const y = pointed.y - pointed.r * 1.7 - h - 4 * px > size * 0.08 ? pointed.y - pointed.r * 1.7 - h - 4 * px : pointed.y + pointed.r * 1.7 + 4 * px;
        c.globalAlpha = 0.94;
        c.fillStyle = '#f6efe2';
        c.strokeStyle = '#15102e';
        c.lineWidth = 1.5 * px;
        c.beginPath();
        if (c.roundRect) c.roundRect(x - w / 2, y, w, h, h / 2); else c.rect(x - w / 2, y, w, h);
        c.fill();
        c.stroke();
        c.globalAlpha = 1;
        c.fillStyle = '#15102e';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, x, y + h / 2 + px * 0.5);
      }
      // (the soft round edge, so that nothing is cut by the square frame, is a CSS mask on the canvas: see visit.css)
    }
  }

  window.NeuronScene = NeuronScene;
}());
