/**
 * neuron-scene.js - a neuron that turns, twinkles and belongs to a network.
 *
 * WHAT YOU SEE
 *   Close-up: one neuron turns slowly. Small synapses on its dendrites blink
 *   in different colours. After a couple of seconds the camera pulls back and
 *   six other neurons appear, each sending an axon to the first one. Little
 *   signals travel along the axons and make the contact flash on arrival.
 *   Drag to turn the scene, click (or tap) to zoom in or out.
 *
 * HOW IT WORKS
 *   The geometry is built once, from a fixed random seed: each neuron is a
 *   cell body plus dendrites grown by a branching random walk in 3D. At every
 *   frame the points are only rotated and projected (perspective) onto the
 *   2D canvas, back to front. Cell bodies and contacts reuse the marble
 *   pictures of the site.
 *
 *   The colours are decoration: they do not stand for cell types or signals.
 *   It is an illustration, not a reconstruction of real cells.
 *
 * Usage:
 *   const scene = new NeuronScene(wrapper);
 *   scene.setActive(true);     // draw only while visible
 *   scene.begin();             // start the close-up countdown (once), when the panel is well on screen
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
    // camera
    near: 8.4,                         // distance in the close-up
    far: 24,                           // distance when the whole network is visible
    unit: 0.2,                         // size of one scene unit in the close-up, as a fraction of the canvas
    spin: 0.22,                        // radians per second
    maxSpin: 3,                        // fastest spin a flick can give
    pitch: 0.4,
    zoomEase: 1.6,                     // how fast the camera follows a change of view
    firstZoomOut: 2.0,                 // seconds of close-up before the first pull-back
    stay: { wide: 10, close: 6 },      // seconds in each view when nobody interacts
    restAfterClick: 14,                // seconds without automatic change after a click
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
    /** @param {HTMLElement} wrapper element holding the <canvas data-live-canvas> */
    constructor(wrapper) {
      this.wrapper = wrapper;
      this.canvas = wrapper.querySelector('canvas');
      this.context = this.canvas.getContext('2d');
      this.active = false;
      this.time = 0;
      this.yaw = 0.6;
      this.pitch = CONFIG.pitch;
      this.yawSpeed = CONFIG.spin;
      this.wide = false;
      this.zoom = 0;                    // 0 = close-up, 1 = whole network
      this.nextSwitch = CONFIG.firstZoomOut;
      this.begun = false;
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
      const grow = (start, direction, radius, level) => {
        const points = [{ p: start, r: radius }];
        let position = start;
        let heading = norm(direction);
        const steps = spec.steps[Math.min(level, spec.steps.length - 1)];
        for (let i = 0; i < steps; i += 1) {
          const outward = norm(sub(position, centre));
          heading = norm(add(add(mul(heading, 0.78), mul(unit(), 0.27)), mul(outward, 0.1)));
          position = add(position, mul(heading, spec.segment));
          points.push({ p: position, r: radius * (1 - 0.3 * ((i + 1) / steps)) });
        }
        branches.push({ points, level });
        if (level < spec.levels) {
          const side = norm(cross(heading, unit()));
          [1, -1].forEach((sign) => {
            const angle = (0.38 + random() * 0.3) * sign;
            grow(position, rotate(heading, side, angle), radius * 0.56, level + 1);
          });
        }
      };
      for (let i = 0; i < spec.primaries; i += 1) {
        // primary dendrites leave the cell body in well-spread directions (golden-angle spiral on a sphere)
        const y = 1 - (2 * (i + 0.5)) / spec.primaries;
        const ring = Math.sqrt(1 - y * y);
        const angle = i * 2.39996 + random() * 0.5;
        const direction = norm([Math.cos(angle) * ring, y * 0.85, Math.sin(angle) * ring]);
        grow(add(centre, mul(direction, spec.soma * 0.8)), direction, spec.radius, 0);
      }
      return branches;
    }

    build() {
      const random = generator(CONFIG.seed);
      const { main, others, palette } = CONFIG;
      const centre = [0, 0, 0];
      const cells = [{ centre, soma: main.soma, colour: main.colour, rgb: hexToRgb(palette[main.colour]), branches: this.growCell(random, centre, main) }];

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
              next: random() * 6, glow: 0,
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
        cells.push({ centre: position, soma: others.soma, colour, rgb: hexToRgb(palette[colour]), branches: this.growCell(random, position, others) });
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
        axons.push({ points, colour, rgb: hexToRgb(palette[colour]), period: 2.6 + random() * 3.2, offset: random() * 5, flash: 0, last: 0, phase: 0 });
      }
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
    }

    bindPointer() {
      const { canvas } = this;
      let drag = null;
      canvas.addEventListener('pointerdown', (event) => {
        drag = { x: event.clientX, y: event.clientY, moved: 0, touch: event.pointerType === 'touch' };
        if (!drag.touch) canvas.setPointerCapture(event.pointerId);
        canvas.classList.add('is-grabbing');
      });
      canvas.addEventListener('pointermove', (event) => {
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
        if (drag && drag.moved < 6 && event.type === 'pointerup') {   // a click, not a drag: change the view
          this.begun = true;
          this.wide = !this.wide;
          this.nextSwitch = this.time + CONFIG.restAfterClick;
        }
        drag = null;
      };
      canvas.addEventListener('pointerup', end);
      canvas.addEventListener('pointercancel', end);
    }

    // ------------------------------------------------------------- animation ----
    tick(time, deltaTime) {
      const dt = Math.min(0.05, (deltaTime || 16.7) / 1000);
      this.time += dt;
      // the spin relaxes back to its cruising speed after a push
      this.yawSpeed += (CONFIG.spin - this.yawSpeed) * Math.min(1, dt * 1.5);
      this.yaw += this.yawSpeed * dt;
      // automatic change of view when nobody interacts
      if (this.begun && this.time >= this.nextSwitch) {
        this.wide = !this.wide;
        this.nextSwitch = this.time + (this.wide ? CONFIG.stay.wide : CONFIG.stay.close);
      }
      this.zoom += ((this.wide ? 1 : 0) - this.zoom) * Math.min(1, dt * CONFIG.zoomEase);

      // synapses blink at random moments
      this.spines.forEach((spine) => {
        if (this.time >= spine.next) { spine.glow = 1; spine.next = this.time + 1.5 + Math.random() * 7; }
        spine.glow = Math.max(0, spine.glow - dt * 1.7);
      });
      // signals travel along the axons; the contact flashes when one arrives
      this.axons.forEach((axon) => {
        const phase = ((this.time + axon.offset) % axon.period) / axon.period;
        if (phase < axon.last) axon.flash = 1;
        axon.last = phase;
        axon.phase = phase;
        axon.flash = Math.max(0, axon.flash - dt * 2.2);
      });
      this.draw();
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

      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
      c.clearRect(0, 0, size, size);
      c.lineCap = 'round';
      c.lineJoin = 'round';

      // --- axons first (they pass behind most things), back to front is not needed for thin lines
      const reveal = Math.min(1, eased * 1.6);          // neighbours and axons fade in as the camera pulls back
      this.axons.forEach((axon) => {
        const projected = axon.points.map(project);
        c.strokeStyle = haze(axon.rgb, 0.08);
        c.globalAlpha = 0.45 + 0.5 * reveal;
        c.lineWidth = Math.max(1.3, projected[15][2] * 0.05);
        c.beginPath();
        projected.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
        c.stroke();
        c.globalAlpha = 1;
        // travelling signal
        const index = Math.min(projected.length - 1, Math.floor(axon.phase * (projected.length - 1)));
        const q = projected[index];
        const r = Math.max(2.2, q[2] * 0.075);
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(q[0], q[1], r, 0, Math.PI * 2);
        c.fill();
        // contact on the central neuron: a small marble that flashes on arrival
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
      const order = this.cells.map((cell, index) => ({ cell, index, depth: project(cell.centre)[3] })).sort((a, b) => b.depth - a.depth);
      order.forEach(({ cell, index }) => {
        const isMain = index === 0;
        const visible = isMain ? 1 : reveal;
        if (visible <= 0.01) return;
        c.globalAlpha = visible;
        const centre = project(cell.centre);
        // dendrites, sorted into three depth layers (back, middle, front) and three widths
        const layers = [[], [], []];
        cell.branches.forEach((branch) => {
          let previous = project(branch.points[0].p);
          for (let i = 1; i < branch.points.length; i += 1) {
            const current = project(branch.points[i].p);
            const relative = (previous[3] + current[3]) / 2 - centre[3];
            const layer = relative > 0.35 ? 0 : relative < -0.35 ? 2 : 1;
            layers[layer].push([previous, current, branch.points[i].r]);
            previous = current;
          }
        });
        const drawLayer = (layer, layerIndex) => {
          const shade = [0.42, 0.2, 0][layerIndex] + (isMain ? 0 : 0.12);
          c.strokeStyle = haze(cell.rgb, shade);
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
            c.lineWidth = Math.max(0.9, width / count);
            c.stroke();
          });
        };
        drawLayer(layers[0], 0);
        drawLayer(layers[1], 1);
        // cell body: a marble
        const somaRadius = cell.soma * centre[2];
        const sprite = this.sprites[cell.colour];
        if (sprite) c.drawImage(sprite, centre[0] - somaRadius * 1.1, centre[1] - somaRadius * 1.1, somaRadius * 2.2, somaRadius * 2.2);
        else { c.fillStyle = haze(cell.rgb, 0); c.beginPath(); c.arc(centre[0], centre[1], somaRadius, 0, Math.PI * 2); c.fill(); }
        drawLayer(layers[2], 2);
        c.globalAlpha = 1;
      });

      // --- synapses of the central neuron: small dots, with a coloured halo when they blink
      this.spines.forEach((spine) => {
        const q = project(spine.p);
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

      // --- soft round edge: nothing is cut by the square frame
      const fade = c.createRadialGradient(size / 2, size / 2, size * 0.4, size / 2, size / 2, size * 0.5);
      fade.addColorStop(0, 'rgba(0,0,0,1)');
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalCompositeOperation = 'destination-in';
      c.fillStyle = fade;
      c.fillRect(0, 0, size, size);
      c.globalCompositeOperation = 'source-over';
    }
  }

  window.NeuronScene = NeuronScene;
}());
