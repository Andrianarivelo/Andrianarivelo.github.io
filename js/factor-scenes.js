/**
 * factor-scenes.js - one small drawing to play with for every node of the "vulnerability factors" mobile.
 *
 * HOW A SCENE WORKS
 *   A scene is a function that draws into an SVG of 320 x 200 units and returns how to play with it:
 *     { hint, tap(x, y), slide(fraction), points }
 *       hint    one line of text shown under the drawing
 *       tap     called for a click or a tap, with the position in drawing units
 *       slide   called while the pointer is dragged sideways, with a value from 0 (left) to 1 (right)
 *       points  places a keyboard user can reach with the arrow keys before pressing Enter
 *   js/factors.js owns the pointer and the keyboard and calls these.
 *
 *   Scenes are drawn "from a state": a few numbers describe the picture, a render() function
 *   writes them into the SVG, and animating means tweening those numbers (GSAP) and rendering
 *   again. Without animation (reduced motion) the numbers jump to their final value.
 *
 * WHAT A SCENE MAY SHOW
 *   Only what the card of its node says. Where a figure appears in a drawing (three scenes),
 *   it is the figure of the card, at the level the study reports it, never an interpolation.
 *   The drawings are illustrations: they are not data and they predict nothing about anyone.
 *
 * Usage:  const sketch = new FactorSketch(svg, animate);  const scene = FACTOR_SCENES[slug](sketch);
 *         ... scene.tap(160, 100) ...  sketch.destroy();
 */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // PARAMETERS
  // --------------------------------------------------------------------------
  const W = 320;                      // drawing units (the SVG viewBox is 0 0 320 200)
  const H = 200;
  const C = {                         // matte inks for the autumn explorer
    ink: '#392125', paper: '#fff0cf', white: '#fff5dc', coral: '#ff8b61', jade: '#becb83', pine: '#819856',
    sun: '#ffca69', lilac: '#e6b397', blush: '#ffd0ac', cobalt: '#92aa99', plum: '#aa6c59', sky: '#c5d3b5',
    soil: '#b5794e', haze: '#c69986',
  };
  const NS = 'http://www.w3.org/2000/svg';
  const TAU = Math.PI * 2;
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const lerp = (a, b, t) => a + (b - a) * t;
  /** Deterministic random numbers: the drawings are the same at every visit. */
  const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  // --------------------------------------------------------------------------
  // THE SKETCH: a few helpers to draw and to animate
  // --------------------------------------------------------------------------
  class FactorSketch {
    /**
     * @param {SVGSVGElement} svg  the drawing surface (viewBox 0 0 320 200)
     * @param {boolean} animate    false = no tween, every change is immediate
     */
    constructor(svg, animate) {
      this.svg = svg;
      this.gsap = window.gsap;
      this.patterns = new Map();
      this.definitions = this.node('defs');
      this.animate = Boolean(animate && this.gsap);
      this.render = () => {};         // set by the scene: writes its state into the SVG
      this.running = [];              // tweens and timers to stop when the scene is thrown away
    }

    /** Create an SVG element. */
    node(tag, attributes = {}, parent = this.svg) {
      const element = document.createElementNS(NS, tag);
      Object.keys(attributes).forEach((name) => element.setAttribute(name, attributes[name]));
      parent.appendChild(element);
      return element;
    }

    /** Small irregular ink cuts repeat inside printed shapes only. */
    printed(fill) {
      if (!this.patterns.has(fill)) {
        const id = 'factor-paper-' + fill.slice(1);
        const tile = this.node('pattern', { id, width: 23, height: 19, patternUnits: 'userSpaceOnUse' }, this.definitions);
        this.node('rect', { width: 23, height: 19, fill }, tile);
        this.node('path', { d: 'M3 5l2.4-.8m10 8 1.4-.5M8 16l.8-.2', stroke: C.ink, 'stroke-width': 0.65, opacity: 0.25 }, tile);
        this.node('path', { d: 'M2 12l1-.4M11 3l2.2-.5m6 12 1-.2', stroke: C.white, 'stroke-width': 0.8, opacity: 0.4 }, tile);
        this.patterns.set(fill, 'url(#' + id + ')');
      }
      return this.patterns.get(fill);
    }

    /** Unfilled construction lines use pale ink so they read on the umber chapter. */
    ink(tag, attributes = {}, parent) {
      const printed = attributes.fill && attributes.fill.startsWith('#');
      const style = Object.assign({ fill: 'none', stroke: printed ? C.ink : C.paper,
        'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, attributes);
      if (printed) style.fill = this.printed(attributes.fill);
      return this.node(tag, style, parent);
    }

    g(parent, attributes) { return this.node('g', attributes || {}, parent); }

    /** A cut-paper pebble. Fine engraved cuts give the stone its grain. */
    pebble(radius, colour, parent) {
      const group = this.g(parent);
      const art = this.g(group, { transform: 'scale(' + radius / 12 + ')' });
      this.ink('path', { d: 'M-12 3Q-13-3-7-8q6-6 12-4 7 3 8 11 1 7-5 10-9 5-15 0z', fill: C[colour] }, art);
      this.node('path', { d: 'M-8 4l5 4 5 1M-7 0l3 3m6-11 5 2', fill: 'none', stroke: C.ink, 'stroke-width': 0.85 }, art);
      return group;
    }

    /** A figure plate shared with the gallery in the opening chapter. */
    portrait(radius, colour, id, parent) {
      const group = this.g(parent);
      this.node('use', { href: './assets/img/portrait-studies-b.svg#b' + id,
        x: -radius, y: -radius, width: radius * 2, height: radius * 2, color: colour }, group);
      return group;
    }

    /** A line of small text. */
    label(x, y, text, attributes = {}, parent) {
      const element = this.node('text', Object.assign({ x, y, 'text-anchor': 'middle', 'font-family': '"JetBrains Mono", ui-monospace, monospace', 'font-size': 11, fill: C.paper }, attributes), parent);
      element.textContent = text;
      return element;
    }

    /** Place a group: move, then turn (degrees), then scale. */
    put(element, x, y, rotation = 0, scaleX = 1, scaleY = scaleX) {
      element.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${rotation.toFixed(2)}) scale(${scaleX.toFixed(3)} ${scaleY.toFixed(3)})`);
    }

    /** Animate numbers of a state object, drawing at every step. */
    tween(state, values) {
      if (!this.animate) {
        Object.keys(values).forEach((key) => { if (typeof values[key] === 'number' && !['duration', 'delay'].includes(key)) state[key] = values[key]; });
        this.render();
        if (values.onComplete) values.onComplete();
        return null;
      }
      const tween = this.gsap.to(state, Object.assign({ duration: 0.5, ease: 'power2.out', overwrite: 'auto' }, values, { onUpdate: () => this.render() }));
      this.running.push(tween);
      return tween;
    }

    /** An endless movement (skipped when animation is off). */
    loop(state, values) {
      if (!this.animate) return null;
      const tween = this.gsap.to(state, Object.assign({ repeat: -1, yoyo: true, ease: 'sine.inOut', duration: 2 }, values, { onUpdate: () => this.render() }));
      this.running.push(tween);
      return tween;
    }

    /** Do something a little later (at once when animation is off). */
    later(seconds, action) {
      if (!this.animate) { action(); return; }
      this.running.push(this.gsap.delayedCall(seconds, action));
    }

    /** Stop everything and empty the drawing. */
    destroy() {
      this.running.forEach((item) => item.kill());
      this.running = [];
      while (this.svg.firstChild) this.svg.removeChild(this.svg.firstChild);
    }
  }

  // --------------------------------------------------------------------------
  // THE SCENES (in the order of the mobile)
  // --------------------------------------------------------------------------
  const SCENES = {

    // ---- the root: a balance. Pushes add up, and they go both ways. ----------------------------------
    vulnerability(k) {
      const count = { left: 2, right: 3 };
      const state = { tilt: -2 + (count.right - count.left) * 3, drift: 0 };
      k.ink('path', { d: 'M164 -3Q165 20 159 48', 'stroke-width': 1.6 });
      const mobile = k.g();
      // A wire keeps its shape while the two suspended branches settle under gravity.
      k.ink('path', { d: 'M-103 29Q-50 30-7 5q8-10 13-7 27 5 85 10l14 1', 'stroke-width': 2.4 }, mobile);
      k.ink('ellipse', { cx: 0, cy: 0, rx: 4, ry: 6, fill: C.sun }, mobile);
      const arms = { left: k.g(mobile), right: k.g(mobile) };
      k.ink('path', { d: 'M0 0q1 23-3 31Q13 37 37 27M-3 31q-9-1-20 7', 'stroke-width': 1.3 }, arms.left);
      k.ink('path', { d: 'M0 0q-2 17 2 38-14 3-32 19m32-19q13 8 30 9', 'stroke-width': 1.3 }, arms.right);
      const leaf = (parent, colour) => {
        const group = k.g(parent);
        k.ink('path', { d: 'M0 0C-8-4-18-1-23 7l-4 6 6 1-7 5c12 5 28 1 32-9Q6 4 0 0Z', fill: colour }, group);
        k.node('path', { d: 'M2 1Q-7 10-23 17m11-7-5-3m1 7-4-1m14-7-2 6', fill: 'none', stroke: C.ink, 'stroke-width': 0.9 }, group);
        k.ink('path', { d: 'M1 0Q-2-9-13-13q-4 12 9 17zM0 0Q7-12 16-11q0 11-13 13z', fill: colour }, group);
        k.node('path', { d: 'M1 1l-11-11m12 10 11-9', fill: 'none', stroke: C.ink, 'stroke-width': 0.8 }, group);
        return group;
      };
      // Each visible pendant counts as one influence on its side.
      const places = { left: [[-22, 38, -9], [37, 27, -34], [10, 34, 24], [-10, 34, 56]],
        right: [[1, 53, -12], [-29, 68, 19], [32, 58, 28], [16, 68, -22]] };
      const slots = { left: [], right: [] };
      for (let i = 0; i < 4; i += 1) {
        slots.left.push({ group: leaf(arms.left, i % 2 ? C.sun : '#d3dd9f'), size: i < count.left ? 1 : 0 });
        const hanging = k.g(arms.right);
        const [x, y] = places.right[i];
        k.ink('path', { d: 'M' + (i === 0 ? 2 : i === 1 ? -30 : i === 2 ? 32 : 16) + ' ' + (i === 1 ? 57 : i === 2 ? 47 : 40) + 'L' + x + ' ' + y, 'stroke-width': 1.1 }, hanging);
        const stone = k.pebble(i === 0 ? 17 : 10, i % 2 ? 'blush' : 'coral', hanging);
        k.put(stone, x, y + 7, places.right[i][2]);
        slots.right.push({ group: hanging, size: i < count.right ? 1 : 0 });
      }
      k.label(66, 177, 'protective');
      k.label(254, 177, 'adverse');
      k.render = () => {
        const angle = state.tilt + state.drift;
        k.put(mobile, 159, 48, angle);
        k.put(arms.left, -103, 29, -angle * 0.9);
        k.put(arms.right, 103, 9, -angle * 0.85);
        slots.left.forEach((slot, i) => {
          const [x, y, spin] = places.left[i];
          k.put(slot.group, x, y, spin + state.drift, slot.size);
        });
        slots.right.forEach((slot) => slot.group.setAttribute('opacity', slot.size.toFixed(2)));
      };
      const push = (side) => {
        count[side] = (count[side] + 1) % 5;
        slots[side].forEach((slot, i) => k.tween(slot, { size: i < count[side] ? 1 : 0, duration: 0.3 }));
        k.tween(state, { tilt: -2 + (count.right - count.left) * 3, duration: 1.3, ease: 'elastic.out(1, 0.6)' });
      };
      k.loop(state, { drift: 1.2, duration: 3.8 });
      k.render();
      return { hint: 'Tap a side to change its weight.', points: [[62, 118], [258, 118]], tap: (x) => push(x < W / 2 ? 'left' : 'right') };
    },

    // ---- genetics: a double helix that turns under the finger -------------------------------------------
    genetics(k) {
      const state = { phase: 0 };
      let twist = 0;
      const colours = [C.sun, C.coral, C.jade, C.lilac];
      const rungs = [];
      for (let i = 0; i < 12; i += 1) rungs.push(k.node('line', { stroke: colours[i % 4], 'stroke-width': 6, 'stroke-linecap': 'square' }));
      const back = k.ink('path', { 'stroke-width': 2.4, 'stroke-dasharray': '7 2', opacity: 0.7 });
      const front = k.ink('path', { 'stroke-width': 4 });
      const height = (x, phase) => 42 * Math.sin(((x - 28) / 264) * TAU * 1.5 + phase);
      const strand = (sign, phase) => {
        let d = '';
        for (let x = 28; x <= 292; x += 6) d += `${x === 28 ? 'M' : 'L'}${x} ${(100 + sign * height(x, phase)).toFixed(1)}`;
        return d;
      };
      k.render = () => {
        const phase = state.phase + twist;
        front.setAttribute('d', strand(1, phase));
        back.setAttribute('d', strand(-1, phase));
        rungs.forEach((rung, i) => {
          const x = 39 + i * 22;
          const y = height(x, phase) * 0.84;
          rung.setAttribute('x1', x); rung.setAttribute('x2', x);
          rung.setAttribute('y1', (100 - y).toFixed(1)); rung.setAttribute('y2', (100 + y).toFixed(1));
        });
      };
      k.loop(state, { phase: TAU, duration: 10, ease: 'none', yoyo: false });
      k.render();
      return { hint: 'Drag to turn the helix.', slide: (fraction) => { twist = fraction * TAU * 2; k.render(); } };
    },

    // ---- heredity: twins, identical or fraternal ----------------------------------------------------------
    heredity(k) {
      const variants = [C.coral, C.jade, C.cobalt, C.sun, C.lilac, C.plum];
      const others = [C.jade, C.cobalt, C.coral, C.plum, C.sun, C.lilac];        // another colour for each place
      const differing = [1, 2, 5];                                               // three places out of six: half
      const state = { size: 1 };
      let identical = true;
      const twin = (x) => {
        const group = k.g();
        k.put(group, x, 0);
        k.put(k.portrait(51, C.paper, 1, group), 0, 63);
        const dots = [];
        for (let i = 0; i < 6; i += 1) dots.push(k.ink('circle', { cx: i % 2 ? 13 : -13, cy: 112 + Math.floor(i / 2) * 20, r: 7, 'stroke-width': 2, fill: variants[i] }, group));
        return dots;
      };
      twin(100);
      const second = twin(220);
      const caption = k.label(160, 192, '');
      const paint = () => {
        second.forEach((dot, i) => dot.setAttribute('fill', identical || !differing.includes(i) ? variants[i] : others[i]));
        caption.textContent = identical ? 'identical twins: the same variants' : 'fraternal twins: half in common, on average';
      };
      k.render = () => differing.forEach((i) => second[i].setAttribute('r', (7 * state.size).toFixed(2)));
      paint();
      k.render();
      return {
        hint: 'Tap to compare twins.',
        tap: () => k.tween(state, { size: 0, duration: 0.18, ease: 'power2.in', onComplete: () => { identical = !identical; paint(); k.tween(state, { size: 1, duration: 0.4, ease: 'back.out(3)' }); } }),
      };
    },

    // ---- mutations: a stretch of DNA goes missing, or is doubled ---------------------------------------
    mutations(k) {
      const WIDTH = 30;
      const GAP = 5;
      const copies = [1, 1, 1, 1, 1, 1, 1];                                      // per stretch: 1 normal, 0 missing, 2 doubled
      const items = [];
      k.ink('line', { x1: 16, y1: 92, x2: 304, y2: 92, 'stroke-width': 2, opacity: 0.5 });
      for (let i = 0; i < 7; i += 1) {
        for (let copy = 0; copy < 2; copy += 1) {
          const group = k.g();
          const box = k.ink('rect', { x: -WIDTH / 2, y: -16, width: WIDTH, height: 32, rx: 9, fill: i % 2 ? C.paper : C.sun }, group);
          const letter = k.label(0, 4.5, 'abcdefg'[i], { fill: C.ink, 'font-size': 13, 'font-weight': 700 }, group);
          items.push({ group, box, letter, i, copy, x: 0, size: copy ? 0 : 1 });
        }
      }
      const caption = k.label(160, 152, 'seven stretches of DNA, one copy of each');
      const shown = (item) => item.copy === 0 || copies[item.i] === 2;
      const places = () => {
        const visible = items.filter(shown);
        let x = W / 2 - (visible.length * WIDTH + (visible.length - 1) * GAP) / 2 + WIDTH / 2;
        const place = new Map();
        visible.forEach((item) => { place.set(item, x); x += WIDTH + GAP; });
        return place;
      };
      const arrange = (instant) => {
        const place = places();
        items.forEach((item) => {
          const original = items.find((other) => other.i === item.i && other.copy === 0);
          const x = place.has(item) ? place.get(item) : place.get(original);
          const size = place.has(item) ? 1 : 0;
          if (instant) { item.x = x; item.size = size; } else k.tween(item, { x, size, duration: 0.45, ease: size ? 'back.out(1.6)' : 'power2.in' });
          if (item.copy === 0) {                              // a missing stretch leaves a dashed, empty box
            const missing = copies[item.i] === 0;
            item.box.setAttribute('stroke-dasharray', missing ? '4 5' : 'none');
            item.box.setAttribute('fill-opacity', missing ? 0 : 1);
            item.letter.setAttribute('opacity', missing ? 0.3 : 1);
          }
        });
      };
      k.render = () => items.forEach((item) => k.put(item.group, item.x, 92, 0, item.size));
      arrange(true);
      k.render();
      const points = [];
      places().forEach((x) => points.push([x, 92]));
      return {
        hint: 'Tap a segment to change its copies.',
        points,
        tap: (x) => {
          let nearest = null;
          places().forEach((position, item) => { if (!nearest || Math.abs(position - x) < Math.abs(nearest.x - x)) nearest = { item, x: position }; });
          const i = nearest.item.i;
          copies[i] = { 1: 0, 0: 2, 2: 1 }[copies[i]];
          caption.textContent = ['a stretch is missing: a deletion', 'back to one copy', 'a stretch is doubled: a duplication'][copies[i]];
          arrange(false);
        },
      };
    },

    // ---- epigenetics: marks that keep a gene silent -----------------------------------------------------
    epigenetics(k) {
      const xs = [56, 108, 160, 212, 264];
      k.ink('line', { x1: 18, y1: 148, x2: 302, y2: 148, 'stroke-width': 5 });
      const genes = xs.map((x, i) => {
        k.ink('line', { x1: x, y1: 96, x2: x, y2: 140, 'stroke-width': 2 });
        const rays = k.g();
        for (let r = 0; r < 8; r += 1) {
          const angle = (r / 8) * TAU;
          k.ink('line', { x1: x + Math.cos(angle) * 21, y1: 78 + Math.sin(angle) * 21, x2: x + Math.cos(angle) * 27, y2: 78 + Math.sin(angle) * 27, 'stroke-width': 2 }, rays);
        }
        k.ink('circle', { cx: x, cy: 78, r: 15, fill: C.paper });
        const glow = k.node('circle', { cx: x, cy: 78, r: 13.5, fill: C.sun });
        k.ink('path', { d: 'M' + (x-21) + ' 141l36-2 6 6-4 11-35-1z', fill: C.jade });
        const mark = k.g();
        k.ink('line', { x1: 0, y1: 0, x2: 0, y2: -13, 'stroke-width': 2.5 }, mark);
        k.ink('circle', { cx: 0, cy: -19, r: 6.5, 'stroke-width': 2.5, fill: C.coral }, mark);
        const marked = i === 1 || i === 3;
        return { x, rays, glow, mark, marked, pin: marked ? 1 : 0, light: marked ? 0 : 1 };
      });
      k.label(160, 190, 'the same DNA, read differently');
      k.render = () => genes.forEach((gene) => {
        k.put(gene.mark, gene.x + 12, 141, 0, gene.pin);
        gene.glow.setAttribute('opacity', gene.light.toFixed(3));
        gene.rays.setAttribute('opacity', gene.light.toFixed(3));
      });
      k.render();
      return {
        hint: 'Tap to mark or unmark a gene.',
        points: xs.map((x) => [x, 110]),
        tap: (x) => {
          const gene = genes.reduce((best, candidate) => (Math.abs(candidate.x - x) < Math.abs(best.x - x) ? candidate : best));
          gene.marked = !gene.marked;
          k.tween(gene, { pin: gene.marked ? 1 : 0, light: gene.marked ? 0 : 1, duration: 0.45, ease: gene.marked ? 'back.out(2.5)' : 'power2.out' });
        },
      };
    },

    // ---- environment: a snow globe to shake --------------------------------------------------------------
    environment(k) {
      const random = seeded(7);
      const state = { wobble: 0 };
      const globe = k.g();
      const clip = k.node('clipPath', { id: 'factor-globe' }, k.node('defs'));
      k.node('circle', { cx: 160, cy: 92, r: 68.5 }, clip);
      k.ink('path', { d: 'M108 160 L212 160 L222 186 L98 186 Z', fill: C.coral }, globe);
      k.ink('circle', { cx: 160, cy: 92, r: 70, fill: C.sky }, globe);
      const inside = k.g(globe, { 'clip-path': 'url(#factor-globe)' });
      k.ink('path', { d: 'M80 150 Q160 96 240 150 L240 172 L80 172 Z', fill: C.jade }, inside);
      k.ink('rect', { x: 138, y: 104, width: 30, height: 22, fill: C.paper }, inside);
      k.ink('path', { d: 'M132 105 L153 88 L174 105 Z', fill: C.coral }, inside);
      k.ink('line', { x1: 196, y1: 129, x2: 196, y2: 114 }, inside);
      k.ink('path', { d: 'M195 120l-13-8 4-5-4-4 5-7 1-7 7-5 7 6 2 9 5 5-3 7 1 4z', fill: C.pine }, inside);
      k.node('path', { d: 'M196 126l1-27m0 11-6-7m6 11 6-8', fill: 'none', stroke: C.ink, 'stroke-width': 1.2 }, inside);
      const hill = (x) => { const t = (x - 80) / 160; return 150 - 108 * t * (1 - t); };
      const flakes = [];
      for (let i = 0; i < 30; i += 1) {
        const x = 112 + random() * 96;
        const flake = { x, y: hill(x) - 2 - random() * 5, element: k.node('circle', { r: 2.5, fill: C.white }, inside) };
        flakes.push(flake);
      }
      k.ink('path', { d: 'M118 62 Q128 40 150 34', 'stroke-width': 2.5, stroke: C.white }, globe);
      k.render = () => {
        globe.setAttribute('transform', `rotate(${state.wobble.toFixed(2)} 160 186)`);
        flakes.forEach((flake) => { flake.element.setAttribute('cx', flake.x.toFixed(1)); flake.element.setAttribute('cy', flake.y.toFixed(1)); });
      };
      const shake = () => {
        state.wobble = 8;
        k.tween(state, { wobble: 0, duration: 1.3, ease: 'elastic.out(1.2, 0.2)' });
        flakes.forEach((flake) => {
          const angle = Math.random() * TAU;
          const radius = Math.random() * 56;
          const landing = 112 + Math.random() * 96;
          k.tween(flake, {
            x: 160 + Math.cos(angle) * radius, y: 88 + Math.sin(angle) * radius, duration: 0.35,
            onComplete: () => k.tween(flake, { x: landing, y: hill(landing) - 2 - Math.random() * 5, duration: 1.8 + Math.random() * 1.6, ease: 'sine.in' }),
          });
        });
      };
      k.render();
      k.later(0.5, shake);
      return { hint: 'Tap to shake.', tap: shake };
    },

    // ---- the people around: what the card cites, migration, then the next generation ----------------
    people(k) {
      const state = { journey: 0, first: 0, child: 0, second: 0 };
      let stage = 0;
      k.ink('path', { d: 'M28 161q45-15 96-3t86-1l81-6-38 28q-73-12-114 1-52 8-111-6z', fill: C.sky });
      k.ink('path', { d: 'M-10 204 L-10 138 Q40 112 92 138 Q106 152 102 204 Z', fill: C.jade });
      k.ink('path', { d: 'M330 204 L330 126 Q272 102 228 130 Q212 146 218 204 Z', fill: C.sun });
      k.ink('line', { x1: 34, y1: 126, x2: 34, y2: 112 });
      k.ink('circle', { cx: 34, cy: 102, r: 11, fill: C.pine });
      k.ink('rect', { x: 250, y: 92, width: 16, height: 30, fill: C.paper });
      k.ink('rect', { x: 268, y: 76, width: 18, height: 44, fill: C.lilac });
      k.ink('rect', { x: 288, y: 96, width: 16, height: 24, fill: C.coral });
      k.ink('path', { d: 'M64 126 Q160 34 240 118', 'stroke-width': 2.5, 'stroke-dasharray': '2 8', opacity: 0.6 });
      const traveller = k.g();
      k.portrait(19, C.paper, 18, traveller);
      k.ink('rect', { x: 8, y: 3, width: 12, height: 9, rx: 2, 'stroke-width': 2, fill: C.paper }, traveller);
      k.ink('path', { d: 'M11 3 Q14 -3 17 3', 'stroke-width': 2 }, traveller);
      const child = k.portrait(12, C.blush, 9);
      const first = k.label(160, 20, 'first generation: ×2.7', { 'font-weight': 700 });
      const second = k.label(160, 35, 'their children: ×4.5', { 'font-weight': 700 });
      const unit = k.label(160, 49, 'relative risk of schizophrenia', { 'font-size': 9 });
      const along = (t) => [(1 - t) * (1 - t) * 64 + 2 * (1 - t) * t * 160 + t * t * 240, (1 - t) * (1 - t) * 126 + 2 * (1 - t) * t * 34 + t * t * 118];
      k.render = () => {
        const [x, y] = along(state.journey);
        k.put(traveller, x, y - 11);
        k.put(child, 262, 112, 0, state.child);
        first.setAttribute('opacity', state.first.toFixed(3));
        unit.setAttribute('opacity', state.first.toFixed(3));
        second.setAttribute('opacity', state.second.toFixed(3));
      };
      k.render();
      return {
        hint: 'Tap through the generations.',
        tap: () => {
          stage = (stage + 1) % 3;
          if (stage === 1) k.tween(state, { journey: 1, duration: 1.4, ease: 'power1.inOut', onComplete: () => k.tween(state, { first: 1, duration: 0.4 }) });
          else if (stage === 2) k.tween(state, { child: 1, second: 1, duration: 0.5, ease: 'back.out(2.5)' });
          else k.tween(state, { journey: 0, first: 0, child: 0, second: 0, duration: 0.6 });
        },
      };
    },

    // ---- socioeconomic conditions: money and mind, in both directions -----------------------------
    socioeconomic(k) {
      const state = { money: 1, mood: 1, there: 0, back: 0 };
      const coins = [];
      for (let i = 0; i < 5; i += 1) {
        const group = k.g();
        k.ink('path', { d: 'M-27 0 L-27 7 A27 9 0 0 0 27 7 L27 0', fill: C.sun }, group);
        k.ink('ellipse', { cx: 0, cy: 0, rx: 27, ry: 9, fill: C.sun }, group);
        coins.push(group);
      }
      const sun = k.g();
      for (let r = 0; r < 8; r += 1) {
        const angle = (r / 8) * TAU;
        k.ink('line', { x1: Math.cos(angle) * 19, y1: Math.sin(angle) * 19, x2: Math.cos(angle) * 25, y2: Math.sin(angle) * 25, 'stroke-width': 2.5 }, sun);
      }
      k.ink('circle', { r: 14, fill: C.sun }, sun);
      const cloud = k.ink('path', { d: 'M-26 10 Q-36 10 -36 0 Q-36 -10 -24 -10 Q-20 -22 -6 -20 Q6 -28 18 -18 Q32 -20 34 -6 Q42 -4 40 4 Q38 10 30 10 Z', fill: C.haze });
      k.ink('path', { d: 'M196 159q9-12 22-12l3-9-6-8-3-14 5-10q6-12 21-12 18 2 23 14l-2 16-6 12-8 6 3 7 19 10z', fill: C.blush });
      k.node('path', { d: 'M215 116q4-18 17-17l14 1 8 7-16-2-8 5-8 1-1 6zm6 7 7-4 7 2-7 1-4 4zm20-3 10-3 3 2-7 2-4 3zm-4 3 2 8-6 1 3-3z', fill: C.ink });
      k.node('circle', { cx: 226, cy: 122, r: 2.8, fill: C.ink });
      k.node('circle', { cx: 246, cy: 122, r: 2.8, fill: C.ink });
      const mouth = k.ink('path', { 'stroke-width': 2, stroke: C.ink });
      const there = k.g(undefined, { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
      k.node('path', { d: 'M120 92 Q160 66 198 88 M187 81 L199 89 L186 95' }, there);
      const back = k.g(undefined, { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
      k.node('path', { d: 'M198 166 Q160 188 122 170 M133 177 L121 169 L134 163' }, back);
      k.render = () => {
        coins.forEach((coin, i) => k.put(coin, 84, 160 - i * 12, 0, i === 0 ? 1 : clamp(state.money * 4 - (i - 1), 0, 1)));
        const bright = (state.mood + 1) / 2;
        k.put(sun, 236, 62, 0, bright);
        cloud.setAttribute('transform', `translate(236 64) scale(${(1 - bright).toFixed(3)})`);
        mouth.setAttribute('d', `M224 138 Q236 ${(138 + 9 * state.mood).toFixed(1)} 248 138`);
        [[there, state.there], [back, state.back]].forEach(([arrow, flash]) => {
          arrow.setAttribute('stroke', flash > 0.05 ? C.coral : C.paper);
          arrow.setAttribute('stroke-width', (2.5 + 2.5 * flash).toFixed(2));
        });
      };
      k.render();
      return {
        hint: 'Tap the coins or the portrait.',
        points: [[84, 130], [236, 128]],
        tap: (x) => {
          if (x < W / 2) {                                    // money first, the mind follows
            const rich = state.money < 0.5;
            k.tween(state, { money: rich ? 1 : 0, duration: 0.5 });
            state.there = 1; k.tween(state, { there: 0, duration: 1 });
            k.later(0.45, () => k.tween(state, { mood: rich ? 1 : -1, duration: 0.5 }));
          } else {                                            // the mind first, money follows
            const well = state.mood < 0;
            k.tween(state, { mood: well ? 1 : -1, duration: 0.5 });
            state.back = 1; k.tween(state, { back: 0, duration: 1 });
            k.later(0.45, () => k.tween(state, { money: well ? 1 : 0.25, duration: 0.5 }));
          }
        },
      };
    },

    // ---- pollution: the air of a city, thicker or clearer ------------------------------------------------
    pollution(k) {
      const state = { smog: 0.35, clock: 0 };
      const sun = k.ink('circle', { cx: 262, cy: 42, r: 17, fill: C.sun });
      k.ink('rect', { x: 26, y: 92, width: 14, height: 80, fill: C.paper });
      k.ink('line', { x1: 26, y1: 108, x2: 40, y2: 108, stroke: C.coral, 'stroke-width': 5, 'stroke-linecap': 'butt' });
      [[58, 34, 70, C.plum], [96, 28, 98, C.cobalt], [128, 40, 58, C.paper], [172, 30, 86, C.lilac], [206, 36, 64, C.coral], [246, 32, 46, C.paper]].forEach(([x, width, height, fill]) => {
        k.ink('rect', { x, y: 172 - height, width, height, fill });
        for (let row = 0; row < Math.floor(height / 22); row += 1) k.node('rect', { x: x + width / 2 - 4, y: 172 - height + 10 + row * 22, width: 8, height: 8, fill: fill === C.paper ? C.ink : C.sun, opacity: 0.85 });
      });
      k.ink('line', { x1: 10, y1: 172, x2: 310, y2: 172 });
      const veil = k.node('path', { d: 'M16 90Q62 44 131 52q66-23 160 15l-7 40q-65-21-146-2-73-9-122 17z', fill: '#a77f77' });
      const blobs = [[70, 66, 42, 14], [152, 50, 48, 15], [234, 76, 44, 13], [118, 104, 38, 12], [252, 114, 34, 11]].map(([cx, cy, rx, ry], i) => ({ cx, sign: i % 2 ? 1 : -1, element: k.ink('ellipse', { cx, cy, rx, ry, 'stroke-width': 2, fill: C.haze }) }));
      const puffs = [0, 1, 2].map(() => k.ink('circle', { 'stroke-width': 2, fill: C.paper }));
      k.render = () => {
        sun.setAttribute('opacity', (1 - 0.75 * state.smog).toFixed(3));
        veil.setAttribute('opacity', (0.5 * state.smog).toFixed(3));
        blobs.forEach((blob) => {
          blob.element.setAttribute('cx', (blob.cx + blob.sign * 7 * Math.sin(state.clock * TAU)).toFixed(1));
          blob.element.setAttribute('opacity', state.smog.toFixed(3));
        });
        puffs.forEach((puff, i) => {
          const t = (state.clock * 3 + i / 3) % 1;
          puff.setAttribute('cx', (33 + t * 12).toFixed(1));
          puff.setAttribute('cy', (86 - t * 48).toFixed(1));
          puff.setAttribute('r', (5 + t * 6).toFixed(1));
          puff.setAttribute('opacity', ((1 - t) * (0.25 + 0.75 * state.smog)).toFixed(3));
        });
      };
      k.loop(state, { clock: 1, duration: 9, ease: 'none', yoyo: false });
      k.render();
      return { hint: 'Drag to change the smog.', slide: (fraction) => { state.smog = fraction; k.render(); } };
    },

    // ---- life events: a weight comes down, and lifts again -------------------------------------------
    'life-events'(k) {
      const state = { load: 0, weight: 0 };
      let loaded = false;
      k.ink('line', { x1: 70, y1: 180, x2: 250, y2: 180 });
      const spring = k.ink('polyline', {});
      const platform = k.ink('rect', { x: -44, y: -5, width: 88, height: 10, rx: 4, fill: C.paper });
      const person = k.portrait(18, C.paper, 17);
      const weight = k.g();
      k.ink('path', { d: 'M-16 -22 Q0 -40 16 -22', 'stroke-width': 4 }, weight);
      k.ink('rect', { x: -40, y: -22, width: 80, height: 44, rx: 9, fill: C.plum }, weight);
      k.render = () => {
        const top = 126 + 30 * state.load;                    // the spring shortens under the weight
        let points = `160,180`;
        for (let i = 1; i <= 7; i += 1) points += ` ${160 + (i % 2 ? 18 : -18)},${(180 - ((180 - top - 6) * i) / 8).toFixed(1)}`;
        spring.setAttribute('points', `${points} 160,${(top + 5).toFixed(1)}`);
        k.put(platform, 160, top);
        const squash = 1 - 0.2 * state.load;
        const centre = top - 5 - 17 * squash;
        k.put(person, 160, centre, 0, 1 + 0.14 * state.load, squash);
        k.put(weight, 160, lerp(34, centre - 17 * squash - 22, state.weight));
      };
      k.render();
      return {
        hint: 'Tap to lower or lift the weight.',
        tap: () => {
          loaded = !loaded;
          if (loaded) k.tween(state, { weight: 1, duration: 0.3, ease: 'power2.in', onComplete: () => k.tween(state, { load: 1, duration: 0.8, ease: 'elastic.out(1, 0.45)' }) });
          else { k.tween(state, { weight: 0, duration: 0.5 }); k.tween(state, { load: 0, duration: 1, ease: 'elastic.out(1, 0.3)' }); }
        },
      };
    },

    // ---- development: a lifetime along a line ------------------------------------------------------------
    development(k) {
      const state = { age: 0.3 };
      const stops = ['womb', 'child', 'teen', 'adult', 'elder'];
      k.ink('line', { x1: 30, y1: 154, x2: 290, y2: 154 });
      const labels = stops.map((name, i) => {
        k.ink('line', { x1: 40 + i * 60, y1: 149, x2: 40 + i * 60, y2: 159, 'stroke-width': 2 });
        return k.label(40 + i * 60, 176, name);
      });
      const bubble = k.ink('circle', { r: 27, 'stroke-width': 2, 'stroke-dasharray': '3 5', fill: C.blush });
      const figure = k.g();
      const cane = k.ink('line', { x1: 22, y1: -30, x2: 26, y2: 0 }, figure);
      k.ink('path', { d: 'M-14 -45q13-9 24-1l6 23-5 20-6 2-1-20-4-12-4 18-7 16-8-1 5-24z', fill: C.coral }, figure);
      k.put(k.portrait(20, C.paper, 4, figure), 0, -57);
      const marker = k.pebble(8, 'coral');
      k.render = () => {
        const x = 40 + 240 * state.age;
        const size = state.age <= 0.75 ? lerp(0.3, 1, state.age / 0.75) : 1 - (state.age - 0.75) * 0.5;
        const lean = state.age > 0.75 ? (state.age - 0.75) * 44 : 0;
        k.put(figure, x, 144, lean, size);
        cane.setAttribute('opacity', clamp((state.age - 0.8) * 8, 0, 1).toFixed(3));
        bubble.setAttribute('cx', x.toFixed(1));
        bubble.setAttribute('cy', (144 - 38 * size).toFixed(1));
        bubble.setAttribute('opacity', clamp(1 - state.age / 0.14, 0, 1).toFixed(3));
        k.put(marker, x, 154);
        labels.forEach((label, i) => label.setAttribute('font-weight', Math.round(state.age * 4) === i ? 700 : 400));
      };
      k.render();
      return { hint: 'Drag through a lifetime.', slide: (fraction) => { state.age = fraction; k.render(); } };
    },

    // ---- early-life adversity: a storm passes over a young plant --------------------------------------
    'early-life'(k) {
      const state = { cloud: 0, bend: 0, rain: 0, clock: 0 };
      let busy = false;
      const sun = k.ink('circle', { cx: 262, cy: 44, r: 17, fill: C.sun });
      k.ink('path', { d: 'M36 178 Q160 166 284 178' });
      k.ink('path', { d: 'M122 177 Q160 156 198 177 Z', fill: C.soil });
      const stem = k.ink('path', { 'stroke-width': 4, stroke: C.pine });
      const leaves = [['M0 0 Q-16 -16 -32 -5 Q-15 5 0 0 Z', 0.45], ['M0 0 Q16 -18 32 -7 Q15 5 0 0 Z', 0.7], ['M0 0 Q-8 -22 4 -32 Q12 -16 0 0 Z', 1]].map(([d, at]) => ({ at, element: k.ink('path', { d, 'stroke-width': 2.5, fill: C.jade }) }));
      const rain = [];
      for (let i = 0; i < 8; i += 1) rain.push(k.ink('line', { 'stroke-width': 2, stroke: C.cobalt }));
      const cloud = k.ink('path', { d: 'M-40 12 Q-54 12 -54 0 Q-54 -14 -37 -14 Q-31 -30 -10 -28 Q6 -40 24 -26 Q44 -30 48 -10 Q60 -8 58 4 Q56 14 44 12 Z', fill: C.haze });
      k.render = () => {
        const cloudX = state.cloud <= 1 ? lerp(-70, 150, state.cloud) : lerp(150, 400, state.cloud - 1);
        cloud.setAttribute('transform', `translate(${cloudX.toFixed(1)} 44)`);
        sun.setAttribute('opacity', (1 - 0.8 * Math.min(1, state.cloud) * (state.cloud <= 1 ? 1 : 2 - state.cloud)).toFixed(3));
        // the stem is a curve from the soil to the tip; the wind pushes the tip to the right
        const tip = [160 + 36 * state.bend, 92 + 12 * state.bend];
        const knee = [160 + 2 * state.bend, 128];
        stem.setAttribute('d', `M160 168 Q${knee[0]} ${knee[1]} ${tip[0].toFixed(1)} ${tip[1].toFixed(1)}`);
        leaves.forEach((leaf) => {
          const t = leaf.at;
          const x = (1 - t) * (1 - t) * 160 + 2 * (1 - t) * t * knee[0] + t * t * tip[0];
          const y = (1 - t) * (1 - t) * 168 + 2 * (1 - t) * t * knee[1] + t * t * tip[1];
          leaf.element.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(state.bend * 28 * t).toFixed(1)})`);
        });
        rain.forEach((drop, i) => {
          const x = cloudX - 40 + i * 12;
          const y = 62 + ((state.clock * 110 + i * 29) % 100);
          drop.setAttribute('x1', x.toFixed(1)); drop.setAttribute('y1', y.toFixed(1));
          drop.setAttribute('x2', (x - 5).toFixed(1)); drop.setAttribute('y2', (y + 12).toFixed(1));
          drop.setAttribute('opacity', state.rain.toFixed(3));
        });
      };
      k.loop(state, { clock: 1, duration: 1.1, ease: 'none', yoyo: false });
      k.render();
      return {
        hint: 'Tap to bring the storm.',
        tap: () => {
          if (busy) return;
          busy = true;
          k.tween(state, { cloud: 1, duration: 1, ease: 'power1.inOut', onComplete: () => {
            k.tween(state, { rain: 1, bend: 1, duration: 0.6 });
            k.later(2.2, () => {
              k.tween(state, { rain: 0, duration: 0.4 });
              k.tween(state, { bend: 0, duration: 1.4, ease: 'elastic.out(1, 0.35)' });
              k.tween(state, { cloud: 2, duration: 1.3, ease: 'power1.in', onComplete: () => { state.cloud = 0; busy = false; k.render(); } });
            });
          } });
        },
      };
    },

    // ---- prenatal environment: something knocks from outside ----------------------------------------
    prenatal(k) {
      const state = { clock: 0, dart: 0, ripple: 0, ring: 0, shiver: 0 };
      let active = 0;
      k.ink('circle', { cx: 160, cy: 104, r: 64, fill: C.blush });
      k.node('circle', { cx: 160, cy: 104, r: 52, fill: C.white, opacity: 0.55 });
      const ring = k.ink('circle', { cx: 160, cy: 104, stroke: C.coral });
      k.ink('path', { d: 'M176 122 Q198 124 205 148', 'stroke-width': 2.5 });
      const little = k.g();
      k.ink('path', { d: 'M-14 -8q-5-15 8-19 12-3 16 6l1 7 6 1q8 6 6 17-5 17-20 19-14 1-20-11 5-3 12 3 10 5 14-1l-6-4-6-3 2-5q4-2 9 2l-1-6Q-10 3-14-8Z', fill: C.paper }, little);
      k.ink('path', { d: 'M-9 -3 Q-5 2 -1 -3', 'stroke-width': 2 }, little);
      const germs = [-152, -98, -38, 24, 156].map((degrees) => {
        const group = k.g();
        for (let s = 0; s < 6; s += 1) {
          const angle = (s / 6) * TAU;
          k.ink('line', { x1: Math.cos(angle) * 7, y1: Math.sin(angle) * 7, x2: Math.cos(angle) * 11, y2: Math.sin(angle) * 11, 'stroke-width': 2 }, group);
        }
        k.ink('circle', { r: 7, 'stroke-width': 2, fill: C.jade }, group);
        return { group, angle: (degrees / 360) * TAU };
      });
      const place = (germ, i) => {
        const angle = germ.angle + 0.1 * Math.sin(state.clock * TAU + i * 1.7);
        const radius = i === active ? lerp(90, 73, state.dart) : 90;
        return [160 + Math.cos(angle) * radius, 104 + Math.sin(angle) * radius * 0.94];
      };
      k.render = () => {
        germs.forEach((germ, i) => { const [x, y] = place(germ, i); k.put(germ.group, x, y, state.clock * 360 * (i % 2 ? 1 : -1)); });
        ring.setAttribute('r', lerp(62, 26, state.ripple).toFixed(1));
        ring.setAttribute('opacity', state.ring.toFixed(3));
        k.put(little, 160, 110, Math.sin(state.clock * TAU * 14) * 9 * state.shiver);
      };
      k.loop(state, { clock: 1, duration: 12, ease: 'none', yoyo: false });
      k.render();
      return {
        hint: 'Tap an outside signal.',
        tap: (x, y) => {
          active = germs.reduce((best, germ, i) => { const [gx, gy] = place(germ, i); const [bx, by] = place(germs[best], best); return Math.hypot(gx - x, gy - y) < Math.hypot(bx - x, by - y) ? i : best; }, 0);
          k.tween(state, { dart: 1, duration: 0.3, ease: 'power2.in', onComplete: () => {
            state.ripple = 0; state.ring = 1; state.shiver = 1;
            k.tween(state, { ripple: 1, ring: 0, duration: 0.9 });
            k.tween(state, { shiver: 0, duration: 1.1 });
            k.tween(state, { dart: 0, duration: 0.7, ease: 'power2.out' });
          } });
        },
      };
    },

    // ---- the teenage years: the three ages of the study, and the share of disorders begun by then ---
    teens(k) {
      const DATA = [[14, 34.6], [18, 48.4], [25, 62.5]];       // age, % of mental disorders already begun (the card's reference)
      const ageX = (age) => 40 + (age / 40) * 250;
      const state = { share: DATA[0][1], x: ageX(DATA[0][0]) };
      let index = 0;
      const number = k.label(160, 38, '', { 'font-family': 'Fraunces, Georgia, serif', 'font-size': 30, 'font-weight': 600 });
      const caption = k.label(160, 56, '');
      const dots = [];
      for (let i = 0; i < 40; i += 1) dots.push(k.ink('circle', { cx: 97 + (i % 10) * 14, cy: 76 + Math.floor(i / 10) * 14, r: 5, 'stroke-width': 2 }));
      k.ink('line', { x1: 40, y1: 166, x2: 290, y2: 166 });
      [[0, '0'], [40, '40 years']].forEach(([age, text]) => k.label(ageX(age), 184, text, { 'font-size': 9 }));
      const stops = DATA.map(([age]) => {
        k.ink('line', { x1: ageX(age), y1: 160, x2: ageX(age), y2: 172, 'stroke-width': 2 });
        return k.label(ageX(age), 186, String(age));
      });
      const marker = k.pebble(9, 'coral');
      k.render = () => {
        number.textContent = `${state.share.toFixed(1)} %`;
        const filled = Math.round(state.share / 2.5);         // one dot = 2.5 %
        dots.forEach((dot, i) => dot.setAttribute('fill', i < filled ? C.coral : C.paper));
        k.put(marker, state.x, 166);
        stops.forEach((stop, i) => stop.setAttribute('font-weight', i === index ? 700 : 400));
      };
      const go = (i) => {
        index = i;
        caption.textContent = `of mental disorders have begun by age ${DATA[i][0]}`;
        k.tween(state, { share: DATA[i][1], x: ageX(DATA[i][0]), duration: 0.6 });
      };
      const nearest = (age) => DATA.reduce((best, entry, i) => (Math.abs(entry[0] - age) < Math.abs(DATA[best][0] - age) ? i : best), 0);
      go(0);
      return {
        hint: 'Choose age 14, 18 or 25.',
        points: DATA.map(([age]) => [ageX(age), 150]),
        tap: (x) => go(nearest(((x - 40) / 250) * 40)),
        slide: (fraction) => { const i = nearest(fraction * 40); if (i !== index) go(i); },
      };
    },

    // ---- aging: an hourglass ------------------------------------------------------------------------------
    aging(k) {
      const state = { turn: 0 };
      let fall = 0;                                           // number of the current fall: an older one stops when a new one starts
      const glass = k.g();
      k.ink('path', { d: 'M116 32 L204 32 C204 74 170 86 166 100 C170 114 204 126 204 168 L116 168 C116 126 150 114 154 100 C150 86 116 74 116 32 Z', fill: C.white }, glass);
      // where the grains rest at the bottom: four rows, the widest on the floor
      const floor = [];
      [[158, 5], [146, 4], [134, 3], [122, 2]].forEach(([y, n]) => { for (let i = 0; i < n; i += 1) floor.push([160 + (i - (n - 1) / 2) * 14, y]); });
      const ceiling = floor.map(([x, y]) => [W - x, H - y]).reverse();           // the same pile, in the top bulb, nearest the neck first
      const grains = ceiling.map(([x, y]) => ({ x, y, group: k.pebble(6.5, 'sun', glass) }));
      k.ink('path', { d: 'M104 21l112 2-4 9-103-1z', fill: C.sun }, glass);
      k.ink('path', { d: 'M108 169l104-2 4 11-112 1z', fill: C.sun }, glass);
      k.render = () => {
        glass.setAttribute('transform', `rotate(${state.turn.toFixed(1)} 160 100)`);
        grains.forEach((grain) => k.put(grain.group, grain.x, grain.y));
      };
      const run = () => {
        fall += 1;
        const mine = fall;
        grains.forEach((grain, n) => {
          k.later(0.15 + n * 0.17, () => { if (mine === fall) k.tween(grain, { x: 160, y: 100, duration: 0.22, ease: 'power1.in', onComplete: () => { if (mine === fall) k.tween(grain, { x: floor[n][0], y: floor[n][1], duration: 0.4, ease: 'bounce.out' }); } }); });
        });
      };
      k.render();
      k.later(0.4, run);
      return {
        hint: 'Tap to turn the glass.',
        tap: () => {
          fall += 1;                                          // a tap while the sand is falling: it all lands at once, then the glass turns
          grains.forEach((grain, n) => { if (k.gsap) k.gsap.killTweensOf(grain); grain.x = floor[n][0]; grain.y = floor[n][1]; });
          state.turn = 0;
          k.tween(state, { turn: 180, duration: 0.7, ease: 'power2.inOut', onComplete: () => {
            state.turn = 0;                                   // half a turn of a symmetric glass: the same picture, sand on top
            grains.forEach((grain, n) => { grain.x = ceiling[n][0]; grain.y = ceiling[n][1]; });
            k.render();
            run();
          } });
        },
      };
    },

    // ---- lifestyle: around the day ---------------------------------------------------------------------------
    lifestyle(k) {
      const names = ['eat', 'sleep', 'move', 'take'];
      const state = { angle: 0, s0: 1.3, s1: 1, s2: 1, s3: 1 };
      let turn = 0;
      k.ink('circle', { cx: 160, cy: 96, r: 70, fill: C.paper });
      for (let i = 0; i < 12; i += 1) {
        const angle = (i / 12) * TAU;
        k.ink('line', { x1: 160 + Math.cos(angle) * 62, y1: 96 + Math.sin(angle) * 62, x2: 160 + Math.cos(angle) * 67, y2: 96 + Math.sin(angle) * 67, 'stroke-width': 2 });
      }
      const icons = [k.g(), k.g(), k.g(), k.g()];
      k.ink('circle', { r: 12, 'stroke-width': 2.5, fill: C.white }, icons[0]);                               // a plate
      k.ink('circle', { r: 6, 'stroke-width': 2, fill: C.coral }, icons[0]);
      k.ink('path', { d: 'M4 -12 A12 12 0 1 0 4 12 A16 16 0 0 1 4 -12 Z', 'stroke-width': 2.5, fill: C.sun }, icons[1]);   // a moon
      k.ink('path', { d: 'M-18 -4 L-9 -4 M-20 3 L-11 3', 'stroke-width': 2 }, icons[2]);                      // a marble on the move
      k.ink('path', { d: 'M-7 6l4-13 6 1 1 7 8 3q4 5-4 5l-16 1z', fill: C.lilac }, icons[2]);
      k.ink('path', { d: 'M-9 -10 L9 -10 L6 10 L-6 10 Z', 'stroke-width': 2.5, fill: C.sky }, icons[3]);         // a glass
      const hand = k.g();
      k.ink('line', { x1: 0, y1: 0, x2: 0, y2: -30, 'stroke-width': 4 }, hand);
      k.ink('circle', { r: 6, fill: C.coral }, hand);
      const caption = k.label(160, 190, names[0], { 'font-weight': 700, 'font-size': 12 });
      const spots = [[160, 48], [208, 96], [160, 144], [112, 96]];
      k.render = () => {
        icons.forEach((icon, i) => k.put(icon, spots[i][0], spots[i][1], 0, state[`s${i}`]));
        k.put(hand, 160, 96, state.angle);
      };
      k.render();
      return {
        hint: 'Tap through the day.',
        tap: () => {
          turn += 1;
          caption.textContent = names[turn % 4];
          k.tween(state, { angle: turn * 90, duration: 0.9, ease: 'elastic.out(1, 0.5)' });
          k.tween(state, { s0: turn % 4 === 0 ? 1.3 : 1, s1: turn % 4 === 1 ? 1.3 : 1, s2: turn % 4 === 2 ? 1.3 : 1, s3: turn % 4 === 3 ? 1.3 : 1, duration: 0.4, ease: 'back.out(2)' });
        },
      };
    },

    // ---- nutrition: fill the plate --------------------------------------------------------------------------
    nutrition(k) {
      k.ink('path', { d: 'M40 84 L40 170 M32 84 L32 106 Q32 114 40 114 Q48 114 48 106 L48 84' });              // fork
      k.ink('path', { d: 'M280 170 L280 84 Q292 96 290 124 L280 124', fill: C.white });                          // knife
      k.ink('ellipse', { cx: 160, cy: 124, rx: 96, ry: 38, fill: C.white });
      k.ink('ellipse', { cx: 160, cy: 124, rx: 72, ry: 26, 'stroke-width': 2, opacity: 0.35 });
      const food = (x, y, draw) => { const group = k.g(); draw(group); return { group, x, y, size: 0 }; };
      const foods = [
        food(128, 112, (g) => { k.ink('circle', { r: 13, fill: C.coral }, g); k.ink('path', { d: 'M-6 -11 L0 -15 L6 -11 M0 -15 L0 -9', 'stroke-width': 2.5, stroke: C.pine }, g); }),
        food(178, 104, (g) => { k.ink('ellipse', { cx: -8, cy: 0, rx: 9, ry: 7, 'stroke-width': 2.5, fill: C.pine }, g); k.ink('ellipse', { cx: 9, cy: 3, rx: 9, ry: 7, 'stroke-width': 2.5, fill: C.pine }, g); }),
        food(166, 136, (g) => { k.ink('path', { d: 'M-22 0 Q-4 -15 16 0 Q-4 15 -22 0 Z M16 0 L28 -9 L28 9 Z', 'stroke-width': 2.5, fill: C.lilac }, g); k.node('circle', { cx: -12, cy: -2, r: 2, fill: C.ink }, g); }),
        food(112, 136, (g) => { k.ink('path', { d: 'M-16 6 Q-10 -14 14 -10 Q10 12 -16 6 Z M-16 6 L6 -4', 'stroke-width': 2.5, fill: C.jade }, g); }),
        food(208, 126, (g) => { k.ink('path', { d: 'M-13 9 L-13 -4 Q-13 -13 0 -13 Q13 -13 13 -4 L13 9 Z', 'stroke-width': 2.5, fill: C.sun }, g); }),
      ];
      const words = ['an empty plate', 'a tomato', 'olives', 'fish', 'greens', 'bread: a Mediterranean plate'];
      const caption = k.label(160, 190, '');
      let served = 0;
      k.render = () => foods.forEach((item) => k.put(item.group, item.x, item.y, 0, item.size));
      const serve = () => {
        if (served < foods.length) { k.tween(foods[served], { size: 1, duration: 0.45, ease: 'back.out(2.5)' }); served += 1; } else { foods.forEach((item) => k.tween(item, { size: 0, duration: 0.3 })); served = 0; }
        caption.textContent = words[served];
      };
      serve(); serve();
      return { hint: 'Tap to serve a dish.', tap: serve };
    },

    // ---- sleep: night, day ----------------------------------------------------------------------------------
    sleep(k) {
      const state = { night: 1, clock: 0 };
      const clip = k.node('clipPath', { id: 'factor-window' }, k.node('defs'));
      k.node('rect', { x: 96, y: 18, width: 128, height: 112, rx: 14 }, clip);
      k.node('rect', { x: 96, y: 18, width: 128, height: 112, rx: 14, fill: C.sky });
      const dark = k.node('rect', { x: 96, y: 18, width: 128, height: 112, rx: 14, fill: C.plum });
      const sky = k.g(undefined, { 'clip-path': 'url(#factor-window)' });
      const stars = [[112, 40], [146, 58], [176, 34], [206, 62], [128, 96]].map(([cx, cy]) => k.node('circle', { cx, cy, r: 2.2, fill: C.paper }, sky));
      const sun = k.ink('circle', { r: 15, fill: C.sun }, sky);
      const moon = k.ink('path', { d: 'M5 -15 A15 15 0 1 0 5 15 A20 20 0 0 1 5 -15 Z', fill: C.paper }, sky);
      k.ink('rect', { x: 96, y: 18, width: 128, height: 112, rx: 14 });
      k.ink('path', { d: 'M160 18 L160 130 M96 74 L224 74', 'stroke-width': 2.5 });
      k.ink('ellipse', { cx: 160, cy: 174, rx: 64, ry: 14, fill: C.white });
      k.ink('path', { d: 'M121 167q2-9 10-14 2-16 16-18 15-3 21 9l2 13-4 9 16 5-49 4z', fill: C.paper });
      k.node('path', { d: 'M132 153q2-15 16-15l11 1 6 6-13-2-7 4-6-1-2 8z', fill: C.ink });
      const closed = k.ink('path', { d: 'M141 156 Q145 161 149 156 M153 156 Q157 161 161 156', 'stroke-width': 2, stroke: C.ink });
      const open = k.g();
      k.node('circle', { cx: 145, cy: 156, r: 2.4, fill: C.ink }, open);
      k.node('circle', { cx: 157, cy: 156, r: 2.4, fill: C.ink }, open);
      const snores = [0, 1, 2].map(() => k.label(0, 0, 'z', { 'font-weight': 700 }));
      k.render = () => {
        dark.setAttribute('opacity', state.night.toFixed(3));
        stars.forEach((star) => star.setAttribute('opacity', state.night.toFixed(3)));
        k.put(sun, 130, lerp(50, 158, state.night));
        k.put(moon, 190, lerp(160, 50, state.night));
        closed.setAttribute('opacity', state.night.toFixed(3));
        open.setAttribute('opacity', (1 - state.night).toFixed(3));
        snores.forEach((snore, i) => {
          const t = (state.clock + i / 3) % 1;
          snore.setAttribute('x', (176 + t * 22).toFixed(1));
          snore.setAttribute('y', (148 - t * 34).toFixed(1));
          snore.setAttribute('font-size', (8 + t * 8).toFixed(1));
          snore.setAttribute('opacity', (state.night * (1 - t)).toFixed(3));
        });
      };
      k.loop(state, { clock: 1, duration: 3, ease: 'none', yoyo: false });
      k.render();
      return { hint: 'Tap for night or day.', tap: () => k.tween(state, { night: state.night > 0.5 ? 0 : 1, duration: 0.9, ease: 'power2.inOut' }) };
    },

    // ---- physical activity: keep it moving ------------------------------------------------------------------
    activity(k) {
      const state = { height: 0, squash: 0 };
      let energy = 0;
      let last = 0;
      k.ink('line', { x1: 40, y1: 176, x2: 280, y2: 176 });
      const shadow = k.node('ellipse', { cx: 160, cy: 177, ry: 4, fill: C.ink });
      const ball = k.g();
      k.ink('path', { d: 'M-14 20l5-12-5-5 6-12 8-7 8 3 7 7 9-4 2 4-11 8-9-5-4 7 10 4-2 7-11-2-7-6-3 15z', fill: C.blush }, ball);
      k.ink('path', { d: 'M2-16q-4-9 3-12 6-3 9 3l-1 6-5 5z', fill: C.paper }, ball);
      const lines = k.ink('path', { d: 'M122 150 L104 150 M118 160 L96 160 M122 170 L106 170', 'stroke-width': 2.5 });
      k.render = () => {
        k.put(ball, 160, 156 - state.height, 0, 1 + 0.22 * state.squash, 1 - 0.22 * state.squash);
        shadow.setAttribute('rx', (22 - state.height * 0.12).toFixed(1));
        shadow.setAttribute('opacity', (0.28 - state.height * 0.0016).toFixed(3));
        lines.setAttribute('opacity', clamp(state.height / 60, 0, 1).toFixed(3));
        lines.setAttribute('transform', `translate(0 ${(-state.height).toFixed(1)})`);
      };
      k.render();
      return {
        hint: 'Tap to jump again.',
        tap: () => {
          const now = performance.now();
          energy = Math.min(1, energy * Math.exp(-(now - last) / 1500) + 0.34);     // quick taps build up, pauses let it fade
          last = now;
          k.tween(state, { height: 30 + 84 * energy, duration: 0.3, onComplete: () => k.tween(state, { height: 0, duration: 0.7, ease: 'bounce.out' }) });
          state.squash = 1;
          k.tween(state, { squash: 0, duration: 0.35 });
        },
      };
    },

    // ---- substance use: the two levels the study compares ---------------------------------------------
    'substance-use'(k) {
      const state = { dose: 0 };
      let heavy = false;
      const leaves = [];
      for (let i = 0; i < 5; i += 1) {
        const x = 72 + i * 44;
        k.ink('circle', { cx: x, cy: 62, r: 19, 'stroke-width': 2, 'stroke-dasharray': '3 5', opacity: 0.5 });
        const leaf = k.g();
        k.ink('path', { d: 'M0 17l-3-7-8-4-6-11 11 8-5-13 8 8 3-19 4 18 7-9-4 14 10-7-7 10-8 5z', 'stroke-width': 2.5, fill: C.jade }, leaf);
        k.ink('line', { x1: 0, y1: 17, x2: 0, y2: -8, 'stroke-width': 2 }, leaf);
        leaves.push({ leaf, x });
      }
      k.label(160, 112, 'odds of psychosis', { 'font-size': 9.5 });
      k.ink('rect', { x: 40, y: 122, width: 240, height: 20, rx: 10, fill: C.paper });
      const bar = k.ink('rect', { x: 40, y: 122, height: 20, rx: 10, fill: C.coral });
      const low = k.label(72, 160, 'non-users: 1');
      const high = k.label(222, 160, 'heaviest users: ×3.9', { 'font-weight': 700 });
      k.render = () => {
        leaves.forEach((item, i) => k.put(item.leaf, item.x, 62, 0, clamp(state.dose * 5 - i, 0, 1)));
        bar.setAttribute('width', lerp(240 / 3.9, 240, state.dose).toFixed(1));     // drawn to scale: 1 against 3.9
        high.setAttribute('opacity', state.dose.toFixed(3));
        low.setAttribute('opacity', (1 - 0.6 * state.dose).toFixed(3));
      };
      k.render();
      return { hint: 'Tap to compare use levels.', tap: () => { heavy = !heavy; k.tween(state, { dose: heavy ? 1 : 0, duration: 0.9, ease: 'power2.inOut' }); } };
    },
  };

  window.FactorSketch = FactorSketch;
  window.FACTOR_SCENES = SCENES;
}());
