/**
 * neuron-scene.js - a small network you can play like an instrument.
 *
 * WHAT YOU SEE
 *   Close-up: one neuron turns slowly, its dendrites sway like seaweed, small
 *   synapses blink in different colours. Then the view pulls back: six other
 *   neurons appear, each sending an axon to the first one.
 *
 * WHAT YOU CAN DO
 *   - Click a neuron: it fires. A wave of light runs along its dendrites and a
 *     signal travels down its axon to the neuron in the middle.
 *   - Each signal that arrives charges the middle neuron a little (the ring
 *     around its body). The charge leaks away. Three inputs in quick
 *     succession reach the threshold: the middle neuron fires in turn, all its
 *     synapses light up and it answers some of its neighbours.
 *   - Click the middle neuron to fire it directly.
 *   - Drag to turn the scene. Click empty space (or the button) to zoom.
 *
 * HOW IT WORKS
 *   The geometry is built once, from a fixed random seed: each neuron is a
 *   cell body plus dendrites grown by a branching random walk in 3D. At every
 *   frame the points are only rotated and projected (perspective) onto the
 *   2D canvas, back to front. Cell bodies and contacts reuse the marble
 *   pictures of the site.
 *
 *   The "charge and threshold" rule is the simplest textbook picture of a
 *   neuron (leaky integrate-and-fire). The colours are decoration: they do
 *   not stand for cell types or signals. It is an illustration, not a
 *   reconstruction of real cells.
 *
 * Usage:
 *   const scene = new NeuronScene(wrapper, { onState: ({ fired, wide }) => ... });
 *   scene.setActive(true);     // draw only while visible
 *   scene.begin();             // start the close-up countdown (once)
 *   scene.toggleZoom();
 *
 * Requires GSAP (window.gsap) for its ticker.
 */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // PARAMETERS
  // --------------------------------------------------------------------------
  const CONFIG = {
    seed: 20261130,
    background: [18, 165, 140],        // colour of the chapter, used for the depth haze
    // the neuron in the middle
    main: { primaries: 7, levels: 3, steps: [4, 5, 6, 7], segment: 0.2, radius: 0.07, soma: 0.4, colour: 'paper' },
    // the six neighbours
    others: { count: 6, primaries: 5, levels: 2, steps: [3, 4, 5], segment: 0.24, radius: 0.06, soma: 0.34, ring: 5.2, colours: ['lilac', 'sun', 'blush', 'cobalt', 'ink', 'coral'] },
    palette: { paper: '#f6efe2', lilac: '#c8b8ff', sun: '#ffc531', blush: '#ffc9d6', cobalt: '#4a5cf0', ink: '#15102e', coral: '#ff5436' },
    blink: ['#ff5436', '#ffc531', '#c8b8ff', '#ffc9d6', '#ffffff', '#4a5cf0'],
    spineSpacing: 0.13,                // distance between two synapses along a dendrite
    dust: 70,                          // motes floating in the depth of the scene
    sway: 0.045,                       // amplitude of the slow sway of the dendrites (scene units)
    // the little model
    // Each input adds 1 to the charge, and the charge leaks. The threshold sits between two
    // and three inputs: two are never enough, three are enough if they come within about a second.
    threshold: 2.4,
    leak: 0.62,                        // charge lost per second
    travel: 0.85,                      // seconds for a signal to run along an axon
    wave: 0.75,                        // seconds for the wave of light to run along the dendrites
    refractory: 0.9,                   // seconds during which a neuron cannot fire again
    answers: 3,                        // neighbours answered by the middle neuron when it fires
    spontaneous: [5, 11],              // a neighbour fires by itself every ... seconds
    // camera
    near: 8.4,                         // distance in the close-up
    far: 24,                           // distance when the whole network is visible
    unit: 0.2,                         // size of one scene unit in the close-up, as a fraction of the canvas
    spin: 0.2,                         // radians per second
    maxSpin: 3,                        // fastest spin a flick can give
    pitch: 0.4,
    zoomEase: 1.6,                     // how fast the camera follows a change of view
    firstZoomOut: 2.0,                 // seconds of close-up before the first pull-back
    pixelRatio: 1.5,
  };

  // ---- small 3D helpers ---------------------------------------------------------
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const length = (a) => Math.hypot(a[0], a[1], a[2]);
  const norm = (a) => { const l = length(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  /** Rotate vector v around unit axis k (Rodrigues' formula). */
  const rotate = (v, k, angle) => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return add(add(mul(v, c), mul(cross(k, v), s)), mul(k, dot(k, v) * (1 - c)));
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

  class NeuronScene {
    /**
     * @param {HTMLElement} wrapper element holding the <canvas data-live-canvas>
     * @param {{onState?: function}} options  onState({ fired, wide })
     */
    constructor(wrapper, options = {}) {
      this.wrapper = wrapper;
      this.canvas = wrapper.querySelector('canvas');
      this.context = this.canvas.getContext('2d');
      this.onState = options.onState || (() => {});
      this.active = false;
      this.time = 0;
      this.yaw = 0.6;
      this.pitch = CONFIG.pitch;
      this.yawSpeed = CONFIG.spin;
      this.wide = false;
      this.zoom = 0;                    // 0 = close-up, 1 = whole network
      this.nextSwitch = CONFIG.firstZoomOut;
      this.begun = false;
      this.charge = 0;                  // inputs accumulated by the middle neuron
      this.fired = 0;                   // how many times the middle neuron has fired
      this.signals = [];                // signals travelling along axons
      this.sparks = [];                 // little bursts where a signal arrives
      this.rings = [];                  // ripple around a cell body that fires
      this.hover = -1;
      this.pointer = null;
      this.screen = [];                 // last projected position of every cell body
      this.sprites = {};
      this.tick = this.tick.bind(this);

      this.build();
      Object.keys(CONFIG.palette).forEach((name) => {
        const image = new Image();
        image.onload = () => { this.sprites[name] = image; if (!this.active) this.draw(); };
        image.src = `./assets/img/marble-${name}.webp`;
      });
      this.resize();
      if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(this.canvas);
      this.bindPointer();
    }

    // ------------------------------------------------------------- geometry ----
    /** Grow one cell: returns its branches (lists of points with a radius) around a centre. */
    growCell(random, centre, spec) {
      const unit = () => norm([random() * 2 - 1, random() * 2 - 1, random() * 2 - 1]);
      const branches = [];
      const grow = (start, direction, radius, level, travelled) => {
        const points = [{ p: start, r: radius, d: travelled }];
        let position = start;
        let heading = norm(direction);
        const steps = spec.steps[Math.min(level, spec.steps.length - 1)];
        for (let i = 0; i < steps; i += 1) {
          const outward = norm(sub(position, centre));
          heading = norm(add(add(mul(heading, 0.78), mul(unit(), 0.27)), mul(outward, 0.1)));
          position = add(position, mul(heading, spec.segment));
          points.push({ p: position, r: radius * (1 - 0.3 * ((i + 1) / steps)), d: travelled + (i + 1) * spec.segment });
        }
        // every branch sways around its own axis, with its own rhythm
        branches.push({ points, level, swayAxis: unit(), swayPhase: random() * 6.28, swaySpeed: 0.5 + random() * 0.7 });
        if (level < spec.levels) {
          const side = norm(cross(heading, unit()));
          [1, -1].forEach((sign) => {
            const angle = (0.38 + random() * 0.3) * sign;
            grow(position, rotate(heading, side, angle), radius * 0.56, level + 1, travelled + steps * spec.segment);
          });
        }
      };
      for (let i = 0; i < spec.primaries; i += 1) {
        // primary dendrites leave the cell body in well-spread directions (golden-angle spiral on a sphere)
        const y = 1 - (2 * (i + 0.5)) / spec.primaries;
        const ring = Math.sqrt(1 - y * y);
        const angle = i * 2.39996 + random() * 0.5;
        const direction = norm([Math.cos(angle) * ring, y * 0.85, Math.sin(angle) * ring]);
        grow(add(centre, mul(direction, spec.soma * 0.8)), direction, spec.radius, 0, 0);
      }
      // distances along the dendrites are expressed as a fraction of the longest path (0 = body, 1 = farthest tip)
      const longest = Math.max(...branches.map((branch) => branch.points[branch.points.length - 1].d));
      branches.forEach((branch) => branch.points.forEach((point) => { point.d /= longest; }));
      return branches;
    }

    build() {
      const random = generator(CONFIG.seed);
      const { main, others, palette } = CONFIG;
      const centre = [0, 0, 0];
      const cell = (position, soma, colour, branches) => ({ centre: position, soma, colour, rgb: hexToRgb(palette[colour]), branches, firedAt: -99, nextOwn: 0 });
      const cells = [cell(centre, main.soma, main.colour, this.growCell(random, centre, main))];

      // synapses along the dendrites of the central neuron
      const spines = [];
      cells[0].branches.forEach((branch) => {
        if (branch.level === 0) return;
        let carried = random() * CONFIG.spineSpacing;
        for (let i = 1; i < branch.points.length; i += 1) {
          const a = branch.points[i - 1];
          const b = branch.points[i];
          const axis = sub(b.p, a.p);
          const span = length(axis);
          while (carried < span) {
            const side = norm(cross(axis, [random() - 0.5, random() - 0.5, random() - 0.5]));
            spines.push({
              p: add(add(a.p, mul(axis, carried / span)), mul(side, a.r + 0.035)),
              colour: CONFIG.blink[Math.floor(random() * CONFIG.blink.length)],
              next: random() * 6, glow: 0, d: a.d, branch,
            });
            carried += CONFIG.spineSpacing * (0.6 + random() * 0.8);
          }
          carried -= span;
        }
      });

      // neighbours on a tilted ring, each with an axon ending on the nearest dendrite tip of the central neuron
      const tips = cells[0].branches.filter((branch) => branch.level === main.levels).map((branch) => branch.points[branch.points.length - 1].p);
      const axons = [];
      for (let i = 0; i < others.count; i += 1) {
        const angle = (i / others.count) * Math.PI * 2 + random() * 0.5;
        const radius = others.ring * (0.86 + random() * 0.3);
        const position = [Math.cos(angle) * radius, (i % 2 ? 1 : -1) * (1.5 + random() * 2.1), Math.sin(angle) * radius];
        const colour = others.colours[i % others.colours.length];
        cells.push(cell(position, others.soma, colour, this.growCell(random, position, others)));
        const towards = norm(position);
        const target = tips.reduce((best, tip) => (dot(norm(tip), towards) > dot(norm(best), towards) ? tip : best), tips[0]);
        const wobble = () => [(random() - 0.5) * 2.4, (random() - 0.5) * 2.4, (random() - 0.5) * 2.4];
        const c1 = add(add(position, mul(sub(target, position), 0.3)), wobble());
        const c2 = add(add(position, mul(sub(target, position), 0.72)), mul(wobble(), 0.6));
        const points = [];
        for (let k = 0; k <= 30; k += 1) {
          const t = k / 30;
          const u = 1 - t;
          points.push(add(add(mul(position, u * u * u), mul(c1, 3 * u * u * t)), add(mul(c2, 3 * u * t * t), mul(target, t * t * t))));
        }
        axons.push({ points, colour, rgb: hexToRgb(palette[colour]), flash: 0 });
      }
      // motes of dust give depth to the empty space
      this.dust = Array.from({ length: CONFIG.dust }, () => ({
        p: [(random() - 0.5) * 16, (random() - 0.5) * 12, (random() - 0.5) * 16], size: 0.02 + random() * 0.05, phase: random() * 6.28,
      }));
      this.cells = cells;
      this.spines = spines;
      this.axons = axons;
    }

    // ---------------------------------------------------------------- setup ----
    resize() {
      const width = this.canvas.clientWidth || 600;
      const ratio = Math.min(window.devicePixelRatio || 1, CONFIG.pixelRatio);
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

    /** The visitor is now looking: show the close-up for a moment, then pull back. */
    begin() {
      if (this.begun) return;
      this.begun = true;
      this.nextSwitch = this.time + CONFIG.firstZoomOut;
      this.cells.forEach((cell, index) => { if (index) cell.nextOwn = this.time + 3 + Math.random() * CONFIG.spontaneous[1]; });
    }

    toggleZoom() {
      this.begin();                      // schedules the neighbours, so that they do not all fire at once
      this.wide = !this.wide;
      this.nextSwitch = Infinity;        // once the visitor has chosen a view, the camera stays there
      this.report();
      return this.wide;
    }

    report() {
      this.onState({ fired: this.fired, wide: this.wide });
    }

    // ------------------------------------------------------------ the model ----
    /**
     * Make a cell fire.
     * @param {number} index 0 = the middle neuron, 1..6 = its neighbours
     * @param {boolean} echo true when a neighbour only answers the middle neuron (it then sends nothing back)
     */
    fire(index, echo = false) {
      const cell = this.cells[index];
      if (this.time - cell.firedAt < CONFIG.refractory) return false;
      cell.firedAt = this.time;
      this.rings.push({ cell: index, age: 0 });
      if (index === 0) {
        this.charge = 0;
        this.fired += 1;
        // every synapse lights up as the wave passes, and a few neighbours are answered
        this.spines.forEach((spine) => { spine.bloom = this.time + spine.d * CONFIG.wave; });
        const order = this.axons.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, CONFIG.answers);
        order.forEach((axon, k) => this.signals.push({ axon, t: 0, back: true, delay: 0.15 + k * 0.12 }));
      } else if (!echo) {
        this.signals.push({ axon: index - 1, t: 0, back: false, delay: 0.1 });
      }
      this.report();
      return true;
    }

    /** A signal has reached the end of its axon. */
    arrive(signal) {
      const axon = this.axons[signal.axon];
      const end = signal.back ? axon.points[0] : axon.points[axon.points.length - 1];
      for (let i = 0; i < 7; i += 1) {
        const angle = (i / 7) * Math.PI * 2 + Math.random();
        this.sparks.push({ p: end, angle, age: 0, colour: CONFIG.blink[Math.floor(Math.random() * CONFIG.blink.length)] });
      }
      if (signal.back) { this.fire(signal.axon + 1, true); return; }
      axon.flash = 1;
      this.charge += 1;
      if (this.charge >= CONFIG.threshold) this.fire(0);        // fire() empties the charge
      this.charge = Math.min(this.charge, CONFIG.threshold);    // (it stays full if the cell could not fire yet)
      this.report();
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

    bindPointer() {
      const { canvas } = this;
      let drag = null;
      const place = (event) => {
        const box = canvas.getBoundingClientRect();
        return { x: ((event.clientX - box.left) / box.width) * this.size, y: ((event.clientY - box.top) / box.height) * this.size };
      };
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
        this.yaw += dx * 0.009;
        this.yawSpeed = Math.max(-CONFIG.maxSpin, Math.min(CONFIG.maxSpin, dx * 0.5));   // the scene keeps a little of the push
        if (!drag.touch) this.pitch = Math.min(0.75, Math.max(-0.5, this.pitch + dy * 0.006));
        drag.x = event.clientX;
        drag.y = event.clientY;
      });
      const end = (event) => {
        canvas.classList.remove('is-grabbing');
        if (drag && drag.moved < 6 && event.type === 'pointerup') {
          // a click, not a drag: on a neuron it fires it, on empty space it changes the view
          const hit = this.cellAt(place(event));
          this.begin();
          if (hit >= 0) this.fire(hit); else this.toggleZoom();
        }
        drag = null;
      };
      canvas.addEventListener('pointerup', end);
      canvas.addEventListener('pointercancel', end);
      canvas.addEventListener('pointerleave', () => { this.pointer = null; this.hover = -1; canvas.classList.remove('is-over'); });
    }

    // ------------------------------------------------------------- animation ----
    tick(time, deltaTime) {
      const dt = Math.min(0.05, (deltaTime || 16.7) / 1000);
      this.time += dt;
      // the spin relaxes back to its cruising speed after a push
      this.yawSpeed += (CONFIG.spin - this.yawSpeed) * Math.min(1, dt * 1.5);
      this.yaw += this.yawSpeed * dt;
      // first pull-back, by itself, after a moment of close-up
      if (this.begun && this.time >= this.nextSwitch) { this.wide = true; this.nextSwitch = Infinity; this.report(); }
      this.zoom += ((this.wide ? 1 : 0) - this.zoom) * Math.min(1, dt * CONFIG.zoomEase);

      // the charge of the middle neuron leaks away
      if (this.charge > 0) this.charge = Math.max(0, this.charge - CONFIG.leak * dt);
      // neighbours fire by themselves now and then
      if (this.begun) {
        this.cells.forEach((cell, index) => {
          if (index && this.time >= cell.nextOwn) { cell.nextOwn = this.time + CONFIG.spontaneous[0] + Math.random() * (CONFIG.spontaneous[1] - CONFIG.spontaneous[0]); this.fire(index); }
        });
      }
      // signals travel, sparks fly, ripples spread
      this.signals = this.signals.filter((signal) => {
        if (signal.delay > 0) { signal.delay -= dt; return true; }
        signal.t += dt / CONFIG.travel;
        if (signal.t >= 1) { this.arrive(signal); return false; }
        return true;
      });
      this.sparks.forEach((spark) => { spark.age += dt; });
      this.sparks = this.sparks.filter((spark) => spark.age < 0.6);
      this.rings.forEach((ring) => { ring.age += dt; });
      this.rings = this.rings.filter((ring) => ring.age < 0.9);
      this.axons.forEach((axon) => { axon.flash = Math.max(0, axon.flash - dt * 2.2); });
      // synapses blink at random moments, and bloom when the neuron fires
      this.spines.forEach((spine) => {
        if (this.time >= spine.next) { spine.glow = 1; spine.next = this.time + 1.5 + Math.random() * 7; }
        if (spine.bloom !== undefined && this.time >= spine.bloom) { spine.glow = 1; spine.bloom = undefined; }
        spine.glow = Math.max(0, spine.glow - dt * 1.7);
      });

      this.draw();
      this.hover = this.pointer ? this.cellAt(this.pointer) : -1;
      this.canvas.classList.toggle('is-over', this.hover >= 0);
    }

    // --------------------------------------------------------------- drawing ----
    draw() {
      const c = this.context;
      const { size } = this;
      if (!size) return;
      const eased = this.zoom * this.zoom * (3 - 2 * this.zoom);
      const distance = CONFIG.near + (CONFIG.far - CONFIG.near) * eased;
      const focal = CONFIG.near * CONFIG.unit * size;
      const cy = Math.cos(this.yaw);
      const sy = Math.sin(this.yaw);
      const cp = Math.cos(this.pitch);
      const sp = Math.sin(this.pitch);
      /** Rotate and project a 3D point: returns [x, y, scale, depth]. */
      const project = (p) => {
        const x = p[0] * cy + p[2] * sy;
        const z0 = -p[0] * sy + p[2] * cy;
        const y = p[1] * cp - z0 * sp;
        const z = p[1] * sp + z0 * cp;
        const scale = focal / (z + distance);
        return [size / 2 + x * scale, size / 2 - y * scale, scale, z];
      };
      /** A point of a dendrite, displaced by the slow sway of its branch (more at the tips). */
      const swayed = (branch, point) => {
        const amount = Math.sin(this.time * branch.swaySpeed + branch.swayPhase + point.d * 3) * CONFIG.sway * point.d * (1 + branch.level);
        return [point.p[0] + branch.swayAxis[0] * amount, point.p[1] + branch.swayAxis[1] * amount, point.p[2] + branch.swayAxis[2] * amount];
      };

      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
      c.clearRect(0, 0, size, size);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      const reveal = Math.min(1, eased * 1.6);          // neighbours and axons fade in as the camera pulls back

      // --- dust in the depth
      c.fillStyle = '#f6efe2';
      this.dust.forEach((mote) => {
        const q = project(mote.p);
        if (q[3] + distance < 1) return;
        c.globalAlpha = (0.1 + 0.14 * Math.sin(this.time * 0.8 + mote.phase) ** 2) * (0.4 + 0.6 * reveal);
        c.beginPath();
        c.arc(q[0], q[1], Math.max(0.6, mote.size * q[2]), 0, Math.PI * 2);
        c.fill();
      });
      c.globalAlpha = 1;

      // --- axons: a line, and the contact on the middle neuron
      const projectedAxons = this.axons.map((axon) => axon.points.map(project));
      this.axons.forEach((axon, index) => {
        const projected = projectedAxons[index];
        const width = Math.max(1.3, projected[15][2] * 0.05);
        [[width, 0.45 + 0.5 * reveal]].forEach(([w, alpha]) => {
          c.strokeStyle = haze(axon.rgb, 0.08);
          c.globalAlpha = alpha * (0.5 + 0.5 * reveal);
          c.lineWidth = w;
          c.beginPath();
          projected.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
          c.stroke();
        });
        c.globalAlpha = 1;
        const end = projected[projected.length - 1];
        const knob = Math.max(3, end[2] * 0.1) * (1 + axon.flash * 0.9);
        if (axon.flash > 0.02) {
          c.globalAlpha = axon.flash * 0.55;
          c.fillStyle = '#ffffff';
          c.beginPath();
          c.arc(end[0], end[1], knob * 2.6, 0, Math.PI * 2);
          c.fill();
          c.globalAlpha = 1;
        }
        const sprite = this.sprites[axon.colour];
        if (sprite) c.drawImage(sprite, end[0] - knob, end[1] - knob, knob * 2, knob * 2);
      });

      // --- cells, the farthest first
      this.screen = [];
      const order = this.cells.map((cell, index) => ({ cell, index, centre: project(cell.centre) })).sort((a, b) => b.centre[3] - a.centre[3]);
      order.forEach(({ cell, index, centre }) => {
        const isMain = index === 0;
        const visible = isMain ? 1 : reveal;
        const somaRadius = cell.soma * centre[2];
        this.screen[index] = { x: centre[0], y: centre[1], r: somaRadius, z: centre[3], alpha: visible };
        if (visible <= 0.01) return;
        c.globalAlpha = visible;
        const since = this.time - cell.firedAt;
        const front = since < CONFIG.wave + 0.3 ? since / CONFIG.wave : -1;      // position of the wave of light (0..1), -1 = none
        // dendrites, sorted into three depth layers (back, middle, front) and three widths
        const layers = [[], [], []];
        const lit = [];
        cell.branches.forEach((branch) => {
          let previous = project(swayed(branch, branch.points[0]));
          for (let i = 1; i < branch.points.length; i += 1) {
            const current = project(swayed(branch, branch.points[i]));
            const relative = (previous[3] + current[3]) / 2 - centre[3];
            const layer = relative > 0.35 ? 0 : relative < -0.35 ? 2 : 1;
            layers[layer].push([previous, current, branch.points[i].r]);
            if (front >= 0) {
              const glow = 1 - Math.abs(branch.points[i].d - front) / 0.16;
              if (glow > 0) lit.push([previous, current, branch.points[i].r, glow]);
            }
            previous = current;
          }
        });
        const hovered = index === this.hover;
        const drawLayer = (layer, layerIndex) => {
          const shade = [0.42, 0.2, 0][layerIndex] + (isMain ? 0 : 0.12);
          [[0.045, 1e9], [0.022, 0.045], [0, 0.022]].forEach(([low, high]) => {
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
        // cell body: a marble, with a halo when the pointer is on it
        if (hovered) {
          c.globalAlpha = 0.35;
          c.fillStyle = '#ffffff';
          c.beginPath();
          c.arc(centre[0], centre[1], somaRadius * 1.7, 0, Math.PI * 2);
          c.fill();
          c.globalAlpha = visible;
        }
        const sprite = this.sprites[cell.colour];
        if (sprite) c.drawImage(sprite, centre[0] - somaRadius * 1.1, centre[1] - somaRadius * 1.1, somaRadius * 2.2, somaRadius * 2.2);
        else { c.fillStyle = haze(cell.rgb, 0); c.beginPath(); c.arc(centre[0], centre[1], somaRadius, 0, Math.PI * 2); c.fill(); }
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

      // --- the charge of the middle neuron: a ring that fills up to the threshold
      const middle = this.screen[0];
      if (middle && this.charge > 0.02) {
        const ringRadius = middle.r * 1.45 + 3;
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

      // --- signals: a bright head and a fading tail
      this.signals.forEach((signal) => {
        if (signal.delay > 0) return;
        const projected = projectedAxons[signal.axon];
        const last = projected.length - 1;
        for (let k = 0; k < 6; k += 1) {
          const t = Math.max(0, signal.t - k * 0.035);
          const along = signal.back ? 1 - t : t;
          const q = projected[Math.min(last, Math.max(0, Math.round(along * last)))];
          c.globalAlpha = (1 - k / 6) * (0.4 + 0.6 * reveal);
          c.fillStyle = k ? '#ffc531' : '#ffffff';
          c.beginPath();
          c.arc(q[0], q[1], Math.max(2, q[2] * 0.085) * (1 - k * 0.11), 0, Math.PI * 2);
          c.fill();
        }
      });
      // --- sparks where a signal arrives
      this.sparks.forEach((spark) => {
        const q = project(spark.p);
        const t = spark.age / 0.6;
        const reach = q[2] * 0.5 * t;
        c.globalAlpha = 1 - t;
        c.fillStyle = spark.colour;
        c.beginPath();
        c.arc(q[0] + Math.cos(spark.angle) * reach, q[1] + Math.sin(spark.angle) * reach, Math.max(1.2, q[2] * 0.05 * (1 - t)), 0, Math.PI * 2);
        c.fill();
      });
      c.globalAlpha = 1;

      // --- synapses of the central neuron: small dots, with a coloured halo when they blink
      this.spines.forEach((spine) => {
        const q = project(swayed(spine.branch, spine));
        const r = Math.max(0.9, q[2] * 0.024);
        if (spine.glow > 0.02) {
          c.globalAlpha = spine.glow * 0.45;
          c.fillStyle = spine.colour;
          c.beginPath();
          c.arc(q[0], q[1], r * (2.4 + spine.glow * 3), 0, Math.PI * 2);
          c.fill();
        }
        c.globalAlpha = 0.5 + 0.5 * spine.glow;
        c.fillStyle = spine.glow > 0.02 ? spine.colour : '#f6efe2';
        c.beginPath();
        c.arc(q[0], q[1], r * (1 + spine.glow * 0.8), 0, Math.PI * 2);
        c.fill();
      });
      c.globalAlpha = 1;

      // (the soft round edge, so that nothing is cut by the square frame, is a CSS mask on the canvas: see visit.css)
    }
  }

  window.NeuronScene = NeuronScene;
}());
