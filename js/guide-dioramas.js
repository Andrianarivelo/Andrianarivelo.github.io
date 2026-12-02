/**
 * guide-dioramas.js - the Blender dioramas of the "field guide" chapter, assembled and animated with GSAP.
 *
 * WHAT YOU SEE (every object is a Blender render; see blender/scripts/guide_*.py)
 *   TRAY       six glazed molecules that rock when picked (frames played on a canvas by js/sequence.js)
 *   DOPAMINE   a cream plinth: a mouse, a bell and a spout stand on it; a gold neuron lies on its front face
 *              and its axon runs along the plinth. The simulated recording is PRINTED on that face.
 *              Under the axon, a raster: twelve simulated neurons see each trial. Above it, their histogram.
 *   SEROTONIN  the same plinth with hills: a sun rises behind them as the outlook improves.
 *   DRUG       two jars filled round after round (one picture per round), and a cart held on a ramp.
 *   LOOP       a clay ring with four stations; a marble rolls round it and the track takes the colour
 *              of each stage reached.
 *
 * WHAT IS COMPUTED AND WHAT IS PAINTED
 *   Every number (errors, expectation, firing rates, jar levels) comes from js/guide-signals.js.
 *   Every place of an object comes from js/guide-art-data.js, generated with the renders by
 *   tools/build_guide_art.mjs. All layers of a diorama were taken by one orthographic camera, so moving a
 *   layer sideways by k pixels is exactly moving the object along the plinth.
 *
 * HOW IT IS STARTED
 *   js/guide.js calls GuideDioramas.prepare(section, still) first (tray and loop, which its own code then
 *   drives), then GuideDioramas.create(section, still). A scene loads its pictures only when it comes near
 *   the window, plays by itself while it is on screen and stops as soon as the reader presses a button.
 *   With reduced motion (still = true) nothing moves: every picture is shown finished.
 *
 * Requires GSAP, window.GuideSignals, window.GuideArt and window.ImageSequence.
 */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // PARAMETERS (safe to change)
  // --------------------------------------------------------------------------
  const CONFIG = {
    tank: {                         // the white mouse that plays in the jar of the drug (tools/build_reel_swim.py)
      hopAt: 1,                     // it hops in once this many rounds have been played (the jar is empty before)
      hop: 0.95,                    // seconds of the hop from the plinth into the jar
      apex: 62,                     // how high above the rim it flies (drawing units)
      fps: 12,                      // pictures per second of the paddling
      follow: 0.45,                 // seconds it takes to rise with the level
      splash: 6,                    // drops thrown up when it dives
      nameLift: 112,                // the names of the jars stand this far above the rim (room for the mouse on the dome)
      data: {"frames": 24, "stand": {"src": "./assets/img/art/stage-mouse-tank-stand.webp", "x": 293.25, "y": 246.38, "w": 214.88, "h": 107.25}, "fly": {"src": "./assets/img/art/stage-mouse-tank-fly.webp", "x": 293.25, "y": 246.38, "w": 214.88, "h": 107.25}, "body": {"x": 298.5, "y": 246.75, "w": 164.62, "h": 96.75}, "swim": {"src": "./assets/img/art/stage-mouse-tank-swim.webp", "x": 492.75, "y": 124.88, "w": 139.5, "h": 88.0}, "axis": [562.5, 190.31], "levels": [null, 69.39, 32.57, 6.8, -11.23, -23.86, -35.37, -46.87, -58.38, -69.88, -86.36, -88.32, -90.29, -92.26, -94.23, -96.2, -98.17], "front": {"src": "./assets/img/art/tank-front.webp", "x": 474.38, "y": 97.5, "w": 176.25, "h": 107.62}, "drop": {"src": "./assets/img/art/tank-drop.webp", "x": 555.38, "y": 190.12, "w": 14.25, "h": 14.25}},
    },
    thought: { gap: 30, pad: 30 },   // the cloud that holds the recording: room under it, and around the print (picture pixels)
    rider: {                        // the cart with the mouse on it (tools/build_reel_rider.py), and the molecule that blocks it
      src: './assets/img/art/brake-rider.webp', empty: './assets/img/art/brake-cart-only.webp',
      x: 82.0, y: 42.0, w: 214.5, h: 144.8,
      block: { src: './assets/img/art/serotonin-block.webp', x: 372, y: 128, w: 112, h: 110 },
    },
    narrowBelow: 700,               // under this window width the phone shape of the plinth is used
    near: '700px',                  // a scene loads its pictures when it is this close to the window
    timeFrom: 1.95,                 // the time axis starts this far (scene units) to the right of the mouse
    propScale: { wide: 1, narrow: 0.8 },   // size of the bell, the spout and the cloud on each picture
    padding: { wide: [1, 1.4], narrow: [0.45, 0.9] },   // seconds shown before the bell and after the event (serotonin)
    timeTo: 0.42,                   // and stops this far before the right edge of the plinth
    face: {                         // heights on the front face of the plinth, as fractions from its top
      stamp: 0.115,                 // base line of the stamped verdicts
      bandTop: 0.185, bandBase: 0.475, // the upper band: the histogram of the neurons, or the outlook
      rowsTop: 0.615, rowsBase: 0.945, // the band under the axon: the raster, or the firing rate
    },
    type: {                         // sizes of the words, in picture pixels, for both shapes
      wide: { label: 17.5, stamp: 27, sign: 46 },
      narrow: { label: 23, stamp: 33, sign: 58 },
    },
    sun: { low: -0.5, high: 2.0 },
    drink: { short: 46, go: 0.75, back: 1.15, hop: 7, step: 4, nod: 5, lap: 0.17, laps: 8, stay: 0.7, tongue: { at: { perk: [0.9, 0.5], neutral: [0.9, 0.62], sad: [0.9, 0.72] }, long: 54, wide: 19, down: 50, ink: '#ff8fab' }, left: 0.12 },   // the mouse at the bowl: pixels its nose stops before the middle of the bowl, seconds to go and to walk back, height of a hop and of a backward step, degrees and seconds of half a lap, number of laps, seconds it stays; the tongue: where the mouth is in each picture of the mouse (shares of its width and height), its length and width in pixels, its slope in degrees, its colour; share of the drop left when the mouse has drunk
    skyMargin: 16,                  // pixels of picture kept above the tallest thing shown // height of the sun over the plinth (scene units) for the worst and best outlook
    ink: '#15102e', paper: '#f6efe2', gold: '#ffc531', rose: '#ff8fa3', sky: '#7cc8ff', coral: '#ff5436', lilac: '#8f7fd6',
    print: { gold: '#a86600', rose: '#c2255c', lilac: '#5a45bd' },     // the same colours as ink on cream
    tray: { rock: 3.4, hover: 0.9 },   // seconds of one rocking movement of the picked molecule, and of a hovered one
    marble: './assets/img/marble-coral.webp',
  };

  const gsap = window.gsap;
  const ART = window.GuideArt;
  const SIGNALS = window.GuideSignals;
  const $ = (selector, scope) => (scope || document).querySelector(selector);
  const $$ = (selector, scope) => Array.from((scope || document).querySelectorAll(selector));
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
  /** A layer of a diorama: a trimmed render put back at its place in the frame (plus an optional shift). */
  function picture(sprite, parent, dx = 0, dy = 0) {
    return el('image', { href: sprite.src, x: sprite.x + dx, y: sprite.y + dy, width: sprite.w, height: sprite.h }, parent);
  }
  /** "M x y L x y ..." through a list of [x, y] points. */
  const through = (points) => points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const isNarrow = () => window.innerWidth < CONFIG.narrowBelow;

  /**
   * The part of a plinth picture that is shown, as an SVG viewBox. The renders keep room above the toys for the
   * sun of the serotonin scene; a scene without a sun would show that room as a blank band, so the box starts
   * just above the tallest thing the scene can show (a stand, the sign over the mouse, the sun at its highest).
   * @param {boolean} hills  true for the scene with the hills and the sun
   */
  function stageTallest(hills) {
    const A = ART.stage;
    const shape = isNarrow() ? 'narrow' : 'wide';
    const P = A.shapes[shape];
    const dy = P.origin[1] - A.anchors.origin[1];
    const foot = A.anchors.origin[1] + dy;
    const k = CONFIG.propScale[shape];
    const props = foot - (foot - (Math.min(A.toys.stand.y, A.toys.spout.y, A.toys.cloud.y) + dy)) * k;
    const sign = A.toys.mouse_perk.y + dy - 10 - CONFIG.type[shape].sign * 0.8;
    const sun = hills ? P.origin[1] - CONFIG.sun.high * A.up - A.toys.sun.h / 2 : Infinity;
    return { P, tallest: Math.min(props, sign, sun) };
  }

  /**
   * Where the thought cloud of a stage sits: above the tallest toy. The recording keeps its size
   * and its place from left to right (the dotted lines still fall under the bell and the drop).
   * @returns {{top: number, bottom: number, lift: number}} lift = how far the print moves up
   */
  function thoughtBox(P, tallest) {
    const T = CONFIG.thought;
    const bottom = tallest - T.gap;
    const top = bottom - (P.face[3] - P.face[1]) - 2 * T.pad;
    return { top, bottom, lift: P.face[1] - (top + T.pad) };
  }

  function stageBox(hills) {
    const { P, tallest } = stageTallest(hills);
    const top = Math.floor(thoughtBox(P, tallest).top - CONFIG.skyMargin);     // may be above the render: the sky is the page
    return `0 ${top} ${P.size[0]} ${P.size[1] - top}`;
  }

  /** A cloud around the place of the print: a soft box with round bumps along its top and bottom. */
  function drawCloud(group, face, pad) {
    const left = face.left - pad * 0.3;
    const right = face.right + pad * 0.3;
    const top = face.top - pad;
    const bottom = face.bottom + pad;
    const height = bottom - top;
    const cloud = el('g', { class: 'sig-cloud' }, group);
    el('rect', { x: left, y: top, width: right - left, height, rx: height * 0.3 }, cloud);
    const bumps = Math.max(4, Math.round((right - left) / (height * 0.62)));
    for (let i = 0; i < bumps; i += 1) {
      const x = left + (right - left) * (i + 0.5) / bumps;
      const r = height * (0.17 + 0.06 * ((i * 7) % 3));
      el('circle', { cx: x.toFixed(1), cy: (top + r * 0.2).toFixed(1), r: r.toFixed(1) }, cloud);
      el('circle', { cx: (x + r * 0.5).toFixed(1), cy: (bottom - r * 0.2).toFixed(1), r: (r * 0.8).toFixed(1) }, cloud);
    }
  }

  /** Size of the words around the jars and the ramp, in picture pixels. */
  const noteSize = () => (isNarrow() ? 30 : 23);

  /** The part of the picture of the jars that is shown: from just above their names. */
  function jarsBox() {
    const J = ART.jars;
    const top = Math.floor(J.rim[0][1] - CONFIG.tank.nameLift - noteSize() * 1.25 - CONFIG.skyMargin);      // may be above the render: the sky is the page
    return `0 ${top} ${J.size[0]} ${J.size[1] - top}`;
  }

  /** The part of the picture of the ramp that is shown: from just above the flower and the words over the flag. */
  function brakeBox() {
    const B = ART.brake;
    const top = Math.max(0, Math.floor(Math.min(B.flower.y, B.flagTop[1] - 30 - noteSize() * 0.8) - CONFIG.skyMargin));
    return `0 ${top} ${B.size[0]} ${B.size[1] - top}`;
  }

  // --------------------------------------------------------------------------
  // 1. THE PLINTH OF THE TWO SIGNAL SCENES
  // --------------------------------------------------------------------------
  /**
   * One diorama: the plinth, the neuron on its front face, the toys on its top, and the print on the face.
   * Everything that belongs to the trial being played goes in `live`, uncovered from left to right by a clip
   * rectangle that follows the playhead.
   */
  class Stage {
    /**
     * @param {SVGSVGElement} svg
     * @param {{id: string, span: number[], neuron: 'gold'|'rose', hills: boolean, titles: {top: string[], bottom: string[]}}} options
     */
    constructor(svg, { id, span, neuron, hills, titles }) {
      const A = ART.stage;
      const shape = isNarrow() ? 'narrow' : 'wide';
      const P = A.shapes[shape];
      this.A = A;
      this.P = P;
      this.svg = svg;
      this.span = span;
      this.type = CONFIG.type[shape];
      this.shape = shape;
      this.neuronColour = neuron;
      svg.setAttribute('viewBox', stageBox(hills));
      svg.replaceChildren();
      this.dy = P.origin[1] - A.anchors.origin[1];                          // the toys were photographed with the wide camera
      this.x0 = P.origin[0] + (P.mouseX + CONFIG.timeFrom) * A.ppu;         // left and right ends of the time axis
      this.x1 = P.origin[0] + (P.halfWidth - CONFIG.timeTo) * A.ppu;
      this.face = { left: P.face[0], top: P.face[1], right: P.face[2], bottom: P.face[3], height: P.face[3] - P.face[1] };
      this.wireY = P.soma[1];
      const defs = el('defs', {}, svg);
      this.cover = el('rect', { x: 0, y: 0, width: 0, height: P.size[1] }, el('clipPath', { id: `${id}-reveal` }, defs));
      this.back = el('g', {}, svg);                                         // what rises behind the plinth (the sun)
      picture(P.base, svg);
      if (hills) picture(P.hills, svg);
      // ---- the recording: what the mouse has in mind. It used to be printed on the front face; it is drawn
      //      exactly as before, inside one group that is lifted above the toys, on a cloud ----
      const cloud = thoughtBox(P, stageTallest(hills).tallest);
      this.thought = el('g', { class: 'sig-thought', transform: `translate(0 ${(-cloud.lift).toFixed(1)})` }, svg);
      drawCloud(this.thought, this.face, CONFIG.thought.pad);
      const T = this.thought;
      this.guides = el('g', {}, T);                                       // dotted lines under the bell and the drop
      this.ghost = el('g', { class: 'sig-ghost' }, T);                    // an earlier run, kept pale
      this.past = el('g', {}, T);                                         // earlier trials
      this.live = el('g', { 'clip-path': `url(#${id}-reveal)` }, T);
      this.head = el('path', { d: `M0 ${this.fy(0.04)}V${this.fy(0.96)}`, class: 'sig-head' }, T);
      const textX = P.soma[0] + 0.66 * A.ppu;
      titles.top.forEach((line, index) => label(line, { x: textX, y: this.fy(0.27) + index * this.type.label * 1.25, class: 'sig-band', 'font-size': this.type.label }, T));
      titles.bottom.forEach((line, index) => label(line, { x: textX, y: this.fy(0.75) + index * this.type.label * 1.25, class: 'sig-band', 'font-size': this.type.label }, T));
      label('simulated', { x: textX, y: this.fy(0.105), class: 'sig-band', 'font-size': this.type.label * 0.9 }, T);   // top left corner of the print: free on both pictures
      picture(P.neuron[neuron], T);
      this.pulses = el('g', {}, T);
      this.stamps = el('g', {}, T);
      // ---- the toys on the top ----
      this.toys = el('g', {}, svg);
      const shift = (P.origin[0] - A.anchors.origin[0]) + (P.mouseX - A.anchors.mouse_x) * A.ppu;   // from the wide picture to this one
      this.foot = [A.anchors.mouse_foot[0] + shift, A.anchors.mouse_foot[1] + this.dy];
      this.mouse = el('g', {}, svg);
      this.poses = {};
      ['neutral', 'perk', 'sad'].forEach((pose) => {
        this.poses[pose] = picture(A.toys[`mouse_${pose}`], this.mouse, shift, this.dy);
        this.poses[pose].setAttribute('opacity', pose === 'neutral' ? 1 : 0);
      });
      this.pose = 'neutral';
      // three puffs rise from the head of the mouse to its cloud
      const puffFrom = [this.foot[0] + 1.05 * A.ppu, A.toys.mouse_perk.y + this.dy - 8];
      [0.18, 0.5, 0.86].forEach((t, index) => el('circle', {
        class: 'sig-puff', r: 6 + index * 5,
        cx: (puffFrom[0] + 34 * t).toFixed(1), cy: (puffFrom[1] + (cloud.bottom + 4 - puffFrom[1]) * t).toFixed(1),
      }, svg));
      this.mark = label('', { x: this.foot[0] + 0.5 * A.ppu, y: A.toys.mouse_perk.y + this.dy - 10, class: 'sig-mark-word', 'font-size': this.type.sign }, svg);
    }

    /** Horizontal place of a moment (seconds). */
    x(t) { return this.x0 + ((t - this.span[0]) / (this.span[1] - this.span[0])) * (this.x1 - this.x0); }

    /** Height on the front face, as a fraction from its top (0) to its bottom (1). */
    fy(fraction) { return this.face.top + fraction * this.face.height; }

    /** Height of a value in the upper band of the face (0 = its base line, `top` = its ceiling). */
    bandY(value, top = 1) { const F = CONFIG.face; return this.fy(F.bandBase - (value / top) * (F.bandBase - F.bandTop)); }

    /** Height of a value in the lower band of the face. */
    rowsY(value, top = 1) { const F = CONFIG.face; return this.fy(F.rowsBase - (value / top) * (F.rowsBase - F.rowsTop)); }

    /**
     * Stand toys on the plinth at a moment of the time axis, with a dotted line down the face under them.
     * @returns {{group: SVGGElement, parts: Object<string, SVGImageElement>}} parts by toy name
     */
    prop(names, t, { ghost = false } = {}) {
      const x = this.x(t);
      el('path', { d: `M${x.toFixed(1)} ${this.fy(0.035)}V${this.fy(0.965)}`, class: 'sig-mark' }, this.guides);
      const k = CONFIG.propScale[this.shape];                // smaller toys on the phone picture, scaled around their foot
      const [ox, oy] = [this.A.anchors.origin[0], this.A.anchors.origin[1] + this.dy];
      const group = el('g', { transform: `translate(${(x - ox).toFixed(1)} 0) translate(${ox} ${oy}) scale(${k}) translate(${-ox} ${-oy})`, opacity: ghost ? 0.5 : 1 }, this.toys);
      const parts = {};
      names.forEach((name) => { parts[name] = picture(this.A.toys[name], group, 0, this.dy); });
      return { group, parts };
    }

    /** A point of the toys (hook of the bell, tip of the spout, bowl...) in the coordinates of a prop group. */
    anchor(name) { return [this.A.anchors[name][0], this.A.anchors[name][1] + this.dy]; }

    /** Words stamped on the face at a moment (a verdict). */
    stamp(words, t, colour) {
      if (this.shape === 'narrow') this.stamps.replaceChildren();          // the phone picture has room for one verdict
      const y = this.fy(CONFIG.face.stamp);
      const node = label(words, { x: 0, y, class: 'sig-stamp', fill: colour, 'font-size': this.type.stamp }, this.stamps);
      // the words are measured, then placed: they start under their moment, stay on the plinth,
      // and move to the right of an earlier verdict rather than land on it
      const length = node.getComputedTextLength();
      const last = this.face.right - 18 - length;
      let x = this.shape === 'narrow' ? last : Math.min(last, Math.max(this.x0 + 6, this.x(t) + 8));
      Array.from(this.stamps.children).forEach((other) => {
        if (other === node) return;
        const [from, to] = [Number(other.dataset.from), Number(other.dataset.to)];
        if (x < to + 16 && from < x + length + 16) x = Math.min(last, to + 16);
      });
      node.setAttribute('x', x.toFixed(1));
      node.setAttribute('transform', `rotate(-2 ${x.toFixed(1)} ${y.toFixed(1)})`);
      node.dataset.from = x;
      node.dataset.to = x + length;
      return node;
    }

    /** Uncover the live print up to a moment and move the playhead there. */
    reveal(t) {
      const x = this.x(t);
      this.cover.setAttribute('width', Math.max(0, x).toFixed(1));
      this.head.setAttribute('transform', `translate(${x.toFixed(1)} 0)`);
    }

    /** A volley travels along the axon and the cell body flashes. */
    pulse(colour, count = 6) {
      if (!gsap) return;
      const [sx, sy] = this.P.soma;
      const glow = el('circle', { cx: sx, cy: sy, r: 0.3 * this.A.ppu, fill: colour, opacity: 0.55 }, this.pulses);
      gsap.fromTo(glow, { scale: 0.5, svgOrigin: `${sx} ${sy}` }, { scale: 1.9, opacity: 0, duration: 0.7, ease: 'power2.out', onComplete: () => glow.remove() });
      for (let index = 0; index < count; index += 1) {
        const dot = el('circle', { cx: sx, cy: sy, r: 0.05 * this.A.ppu, fill: '#fff8dc', opacity: 0 }, this.pulses);
        gsap.to(dot, { attr: { cx: this.P.wireEnd[0] }, opacity: 0.95, duration: 0.55, delay: index * 0.045, ease: 'power1.in', onComplete: () => dot.remove() });
      }
    }

    // ---- the mouse: the reader's stand-in, it shows what the model has just computed ----
    /** Change the pose on a squash, so that the cut between two renders is hidden by the movement. */
    setPose(pose, atOnce) {
      if (pose === this.pose) return;
      const swap = () => { Object.entries(this.poses).forEach(([key, image]) => image.setAttribute('opacity', key === pose ? 1 : 0)); };
      this.pose = pose;
      if (atOnce || !gsap) { swap(); return; }
      const origin = `${this.foot[0]} ${this.foot[1]}`;
      gsap.timeline().to(this.mouse, { scaleY: 0.88, scaleX: 1.05, svgOrigin: origin, duration: 0.08, ease: 'power2.in' })
        .add(swap).to(this.mouse, { scaleY: 1, scaleX: 1, svgOrigin: origin, duration: 0.5, ease: 'elastic.out(1.1, 0.4)' });
    }

    /** A sign above the head ("!" or "?"), or none. */
    sign(word, colour, atOnce) {
      this.mark.textContent = word;
      this.mark.setAttribute('fill', colour || CONFIG.paper);
      if (gsap && word && !atOnce) gsap.fromTo(this.mark, { scale: 0.2, autoAlpha: 0, transformOrigin: '50% 100%' }, { scale: 1, autoAlpha: 1, duration: 0.4, ease: 'back.out(3)' });
    }

    /** One reaction: 'perk', 'joy' (a bounce), 'sip' (a nod), 'sad', 'flinch'. `atOnce` sets the end pose only. */
    react(kind, atOnce, x, drop) {
      if (kind === 'drink') { this.drink(x, atOnce, drop); return; }
      if (kind === 'perk') { this.setPose('perk', atOnce); this.sign('!', CONFIG.gold, atOnce); }
      if (kind === 'sad') { this.setPose('sad', atOnce); this.sign('?', CONFIG.sky, atOnce); }
      if (atOnce || !gsap) return;
      const origin = `${this.foot[0]} ${this.foot[1]}`;
      if (kind === 'joy') gsap.fromTo(this.mouse, { scaleY: 1, scaleX: 1 }, { scaleY: 1.13, scaleX: 0.95, svgOrigin: origin, duration: 0.16, ease: 'power2.out', yoyo: true, repeat: 3 });
      if (kind === 'sip') gsap.fromTo(this.mouse, { rotation: 0 }, { rotation: 3.5, svgOrigin: origin, duration: 0.14, yoyo: true, repeat: 3 });
      if (kind === 'flinch') gsap.fromTo(this.mouse, { x: 0 }, { x: -9, duration: 0.07, yoyo: true, repeat: 5 });
    }

    /** Pose from a mood between 0 (low) and 1 (high), with a margin so that it does not flicker. */
    /**
     * The mouse goes and drinks: it trots until its nose is over the bowl (x = middle of the bowl, in the picture),
     * laps three times, stays a moment, then trots back. `atOnce` leaves it at the bowl (the finished picture).
     */
    drink(x, atOnce, drop) {
      this.setPose('perk', true);
      this.sign('');
      const box = this.poses.perk.getBBox();
      if (!this.tongue) {                                   // drawn once, at the mouth, inside the mouse: it moves with it
        const T = CONFIG.drink.tongue;
        // a small round tongue with a soft line down its middle. It is drawn BEHIND the picture of the mouse and starts
        // inside its muzzle: only what passes the lip is seen, so it comes out of the mouth with no gap
        const w = T.wide / 2;
        this.tongueLick = el('g', {});
        this.mouse.insertBefore(this.tongueLick, this.mouse.firstChild);
        this.tongue = el('g', { opacity: 0 }, this.tongueLick);
        el('path', { d: `M0 ${-w * 0.7}C${T.long * 0.5} ${-w * 0.8} ${T.long - w} ${-w} ${T.long - w} 0S${T.long * 0.5} ${w * 0.8} 0 ${w * 0.7}Z`, fill: T.ink, stroke: '#e0607f', 'stroke-width': 1.3, 'stroke-linejoin': 'round' }, this.tongue);
        el('path', { d: `M${T.long * 0.3} 0H${T.long - w * 1.9}`, fill: 'none', stroke: '#ffc2d1', 'stroke-width': 2, 'stroke-linecap': 'round' }, this.tongue);
      }
      const mouth = () => {                                 // the mouth of the face the mouse shows at that moment
        const T = CONFIG.drink.tongue;
        const face = this.poses[this.pose] ? this.pose : 'perk';
        const shown = this.poses[face].getBoundingClientRect();        // on screen: the picture carries its own shift
        const at = T.at[face] || T.at.perk;
        const point = this.svg.createSVGPoint();
        point.x = shown.left + shown.width * at[0];
        point.y = shown.top + shown.height * at[1];
        const here = point.matrixTransform(this.mouse.getScreenCTM().inverse());   // the same place, in the drawing of the mouse
        this.tongueLick.setAttribute('transform', `translate(${here.x.toFixed(1)} ${here.y.toFixed(1)}) rotate(${T.down})`);
      };
      const reach = Math.max(0, x - CONFIG.drink.short - (box.x + box.width));    // how far the nose is from the bowl
      if (!gsap || atOnce) { if (gsap) { if (this.trip) this.trip.kill(); gsap.killTweensOf(this.mouse); gsap.set(this.mouse, { x: reach, y: 0, rotation: 0 }); } this.away = true; return; }
      const D = CONFIG.drink;
      const origin = [this.foot[0] + box.width * 0.42, this.foot[1]].join(' ');     // it nods around its front paws
      this.away = true;
      if (this.trip) this.trip.kill();                       // a walk back that was still going on
      gsap.killTweensOf(this.mouse);
      const leave = D.go + D.lap * 2 * D.laps + D.stay;       // when it starts to walk back
      this.trip = gsap.timeline()
        .to(this.mouse, { x: reach, duration: D.go, ease: 'power1.inOut' }, 0)
        .to(this.mouse, { y: -D.hop, duration: D.go / 6, ease: 'power1.out', yoyo: true, repeat: 5 }, 0)
        .to(this.mouse, { rotation: D.nod, svgOrigin: origin, duration: D.lap, ease: 'sine.inOut', yoyo: true, repeat: D.laps * 2 - 1 }, D.go)
        // a change of face that was under way would finish after this one: the drinking face is put back once it is over
        .add(() => { this.pose = 'perk'; Object.entries(this.poses).forEach(([key, image]) => image.setAttribute('opacity', key === 'perk' ? 1 : 0)); }, 0.12)
        .add(mouth, D.go)
        .set(this.tongue, { opacity: 1, scaleX: 0.45, svgOrigin: '0 0' }, D.go)
        .to(this.tongue, { scaleX: 1, duration: D.lap, ease: 'sine.inOut', yoyo: true, repeat: D.laps * 2 - 1 }, D.go)   // out at every lap
        .set(this.tongue, { opacity: 0 }, leave - D.stay)
        .add(() => { if (drop) gsap.to(drop, { scale: D.left, opacity: 0.25, transformOrigin: '50% 100%', duration: D.lap * 2 * D.laps, ease: 'none' }); }, D.go)   // the drop goes down
        .add(this.walkBack(), leave);
    }

    /** The mouse walks BACKWARD to its place, in small steps, still facing the bowl. Returns the timeline. */
    walkBack() {
      const D = CONFIG.drink;
      return gsap.timeline()
        .to(this.mouse, { x: 0, duration: D.back, ease: 'none' }, 0)
        .to(this.mouse, { rotation: 0, duration: 0.15 }, 0)
        .to(this.mouse, { y: -D.step, duration: D.back / 12, ease: 'sine.out', yoyo: true, repeat: 11 }, 0)
        .add(() => { this.away = false; this.setPose('neutral'); });
    }

    /** Seconds until the mouse is back at its place (0 if it is there). The automatic story waits that long. */
    tripLeft() {
      return this.trip && this.trip.isActive() ? this.trip.duration() - this.trip.time() + 0.35 : 0;
    }

    mood(level, atOnce) {
      if (this.away) return;                                 // the mouse is at the bowl: it keeps its face
      if (level > 0.68) this.setPose('perk', atOnce);
      else if (level < 0.3) this.setPose('sad', atOnce);
      else if (level > 0.38 && level < 0.6) this.setPose('neutral', atOnce);
    }

    /** Neutral mouse, no sign, every movement in progress stopped. */
    resetMouse() {
      const far = gsap && this.away && Math.abs(Number(gsap.getProperty(this.mouse, 'x'))) > 4;     // still at the bowl
      if (gsap) {
        if (this.trip) this.trip.kill();
        gsap.killTweensOf([this.mouse, this.mark]);
        gsap.set(this.mouse, far ? { scaleX: 1, scaleY: 1 } : { x: 0, scaleX: 1, scaleY: 1, rotation: 0 });
        gsap.set(this.mark, { scale: 1, autoAlpha: 1 });
      }
      if (this.tongue && gsap) { gsap.killTweensOf(this.tongue); gsap.set(this.tongue, { opacity: 0 }); }
      if (far) { this.sign(''); this.trip = this.walkBack(); return; }      // it walks back, it does not jump back
      this.sign('');
      this.away = false;
      if (gsap) gsap.set(this.mouse, { y: 0 });
      this.setPose('neutral', true);
    }

    /** Empty the stage of everything that belongs to a trial. */
    clear() {
      [this.guides, this.ghost, this.past, this.live, this.toys, this.stamps, this.pulses, this.back].forEach((group) => group.replaceChildren());
      this.resetMouse();
    }
  }

  // --------------------------------------------------------------------------
  // 2. WHAT EVERY SCENE SHARES
  // --------------------------------------------------------------------------
  class Scene {
    constructor(root, still) {
      this.root = root;
      this.still = still;
      this.svg = $('[data-signal-svg]', root);
      this.says = $$('[data-say]', root);
      this.buttons = $$('[data-run]', root);
      this.active = false;
      this.touched = false;
      this.awake = false;
      this.timeline = null;
      this.buttons.forEach((button) => button.addEventListener('click', () => {
        this.wake();
        this.touched = true;
        this.wait?.kill();                                  // the next step of the automatic story must not override this press
        this.press(button.dataset.run);
      }));
      let timer = 0;
      let narrow = isNarrow();
      window.addEventListener('resize', () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => { if (isNarrow() !== narrow) { narrow = isNarrow(); if (this.awake) this.redraw(); } }, 250);
      });
    }

    /** Load the pictures and draw the scene (once), when it comes near the window. */
    wake() {
      if (this.awake) return;
      this.awake = true;
      this.build();
    }

    /** Show the caption with this key and mark the button that led to it. */
    say(key, pressed) {
      this.says.forEach((node) => node.classList.toggle('is-on', node.dataset.say === key));
      if (pressed !== undefined) this.buttons.forEach((button) => { if (button.hasAttribute('aria-pressed')) button.setAttribute('aria-pressed', String(button.dataset.run === pressed)); });
    }

    /** Called when the scene enters or leaves the window. */
    setActive(active) {
      if (active === this.active) return;
      this.active = active;
      if (active) this.wake();
      if (this.still) return;
      if (this.timeline) { if (active) this.timeline.resume(); else this.timeline.pause(); }
      if (active && !this.touched && !this.timeline) this.next();
      if (!active) this.wait?.kill();
    }

    /** Call `then` after `seconds`, unless the scene leaves the window. */
    later(seconds, then) {
      this.wait?.kill();
      if (!gsap || this.still) return;
      this.wait = gsap.delayedCall(seconds, () => { if (this.active) then(); });
    }

    build() {}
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
      this.svg.setAttribute('viewBox', stageBox(false));                       // the stage has its shape before its pictures
      this.random = SIGNALS.models.randomFrom(SIGNALS.CONFIG.rpe.seed);
      this.learner = SIGNALS.models.createLearner();
      this.rows = [];              // the raster of the trial on the stage: one spike train per neuron
      this.psth = [];              // their histogram: mean firing rate in each bin
      this.before = null;          // the histogram of the trial before, drawn pale under the new one
      this.kind = null;
      this.storyAt = 0;
    }

    build() {
      this.redraw();
      if (this.still) this.press('pair-learned');
    }

    redraw() {
      this.timeline?.kill();
      this.timeline = null;
      this.frame = new Stage(this.svg, {
        id: 'rpe', span: SIGNALS.CONFIG.rpe.window, neuron: 'gold', hills: false,
        titles: isNarrow() ? { top: ['firing', 'rate'], bottom: ['12', 'neurons'] } : { top: ['their firing rate'], bottom: ['12 dopamine', 'neurons'] },
      });
      this.rest();
      if (this.rows.length) { this.print(this.frame.past); this.frame.reveal(SIGNALS.CONFIG.rpe.window[1]); }
    }

    /** Height of the row of one neuron in the lower band. */
    rowY(index) {
      const F = this.frame;
      return F.fy(CONFIG.face.rowsTop) + index * this.rowStep();
    }

    /** Distance between two rows of the raster. */
    rowStep() { return (CONFIG.face.rowsBase - CONFIG.face.rowsTop) * this.frame.face.height / SIGNALS.CONFIG.rpe.neurons; }

    /** The dashed line of the resting rate: what is under it is a pause. */
    rest() {
      const R = SIGNALS.CONFIG.rpe;
      const F = this.frame;
      const y = F.bandY(R.baseline, R.psthTop).toFixed(1);
      el('path', { d: `M${F.x(R.window[0]).toFixed(1)} ${y}H${F.x(R.window[1]).toFixed(1)}`, class: 'sig-rest' }, F.guides);
    }

    /** Pauses of the histogram on the stage: runs of bins that are almost empty, as [first bin, bin after the last]. */
    pauses() {
      const R = SIGNALS.CONFIG.rpe;
      const runs = [];
      let start = -1;
      this.psth.concat([Infinity]).forEach((rate, index) => {
        const silent = rate < R.baseline * R.pauseBelow;
        if (silent && start < 0) start = index;
        if (!silent && start >= 0) { if (index - start >= R.pauseBins) runs.push([start, index]); start = -1; }
      });
      return runs;
    }

    /** Outline of a histogram: one step per bin; closed down to the base line when it is to be filled. */
    steps(rates, closed) {
      const R = SIGNALS.CONFIG.rpe;
      const F = this.frame;
      const base = F.bandY(0).toFixed(1);
      let d = '';
      rates.forEach((rate, index) => {
        const y = F.bandY(Math.min(rate, R.psthTop), R.psthTop).toFixed(1);
        const left = F.x(R.window[0] + index * R.bin).toFixed(1);
        const right = F.x(R.window[0] + (index + 1) * R.bin).toFixed(1);
        d += `${index ? 'L' : 'M'}${left} ${y}H${right}`;
      });
      return closed ? `${d}V${base}H${F.x(R.window[0]).toFixed(1)}Z` : d;
    }

    /** Print the trial: the histogram in the upper band, the spikes of the first neuron on the axon, the raster below. */
    print(into) {
      const F = this.frame;
      const tick = (this.rowStep() * 0.7).toFixed(1);
      el('path', { d: this.steps(this.psth, true), class: 'sig-area', fill: 'url(#rpe-hatch)' }, into);
      this.pauses().forEach(([from, to]) => {                // what is missing under the resting line, in violet
        const R = SIGNALS.CONFIG.rpe;
        const x = F.x(R.window[0] + from * R.bin);
        const top = F.bandY(R.baseline, R.psthTop);
        el('rect', { x: x.toFixed(1), y: top.toFixed(1), width: (F.x(R.window[0] + to * R.bin) - x).toFixed(1), height: (F.bandY(0) - top).toFixed(1), class: 'sig-pause', fill: 'url(#value-hatch-low)' }, into);
      });
      el('path', { d: this.steps(this.psth, false), class: 'sig-line sig-line--step', stroke: CONFIG.print.gold }, into);
      el('path', { d: this.rows[0].map((t) => `M${F.x(t).toFixed(1)} ${(F.wireY - F.type.label * 0.55).toFixed(1)}v${(F.type.label * 1.1).toFixed(1)}`).join(''), class: 'sig-tick sig-tick--wire', stroke: CONFIG.print.gold }, into);
      this.rows.forEach((train, index) => {
        el('path', { d: train.map((t) => `M${F.x(t).toFixed(1)} ${this.rowY(index).toFixed(1)}v${tick}`).join(''), class: 'sig-tick', stroke: CONFIG.ink }, into);
      });
    }

    press(run) {
      const M = SIGNALS.models;
      if (run === 'forget') {
        this.learner = M.createLearner();
        this.rows = [];
        this.psth = [];
        this.before = null;
        this.kind = null;
        this.timeline?.kill();
        this.timeline = null;
        this.frame.clear();
        this.rest();
        this.frame.reveal(SIGNALS.CONFIG.rpe.window[0]);
        this.say('forgot', 'forget');
        return;
      }
      if (run === 'pair-learned') {                       // the finished picture: train silently, then show a trained trial
        for (let i = 0; i < 16; i += 1) M.learnTrial(this.learner, { bell: true, drop: true });
        this.play('pair', true);
        return;
      }
      this.play(run, this.still);
    }

    /** The story played while nobody touches the scene. */
    next() {
      const story = SIGNALS.CONFIG.rpe.story;
      if (this.storyAt >= story.length) {                 // start again with neurons that know nothing
        this.storyAt = 0;
        this.learner = SIGNALS.models.createLearner();
      }
      const kind = story[this.storyAt];
      this.storyAt += 1;
      this.play(kind, false, kind === 'pair' && this.learner.trials > 1 && this.learner.trials < 9);
    }

    /**
     * Play one trial.
     * @param {'surprise'|'pair'|'omit'} kind   drop alone, bell then drop, bell and no drop
     * @param {boolean} atOnce                  show the finished trial without movement
     * @param {boolean} fast                    shorter sweep (training trials of the story)
     */
    play(kind, atOnce = false, fast = false) {
      const R = SIGNALS.CONFIG.rpe;
      const M = SIGNALS.models;
      const F = this.frame;
      this.timeline?.kill();                              // an interrupted trial is dropped
      this.timeline = null;
      this.before = kind === this.kind && this.psth.length ? this.psth : null;
      this.kind = kind;
      const trial = { bell: kind !== 'surprise', drop: kind !== 'omit' };
      const knew = trial.bell ? this.learner.weights[this.learner.weights.length - 1] : 0;   // expectation just before the drop
      const result = M.learnTrial(this.learner, trial);
      // the same trial seen by several neurons: each draws its own spikes around the same prediction error
      this.rows = Array.from({ length: R.neurons }, () => M.dopamineSpikes(result.errors, this.random));
      this.psth = M.psth(this.rows, R.window, R.bin);

      // ---- the toys of this trial ----
      F.clear();
      this.rest();
      const bell = trial.bell ? F.prop(['stand', 'bell'], 0) : null;
      const spout = F.prop(['spout'], R.rewardAt);
      const drop = picture(F.A.toys.drop, spout.group, 0, F.dy);
      const fall = { from: F.anchor('tip')[1] - F.anchor('drop_centre')[1] + 18, to: F.anchor('bowl')[1] - F.anchor('drop_centre')[1] - 6 };
      drop.setAttribute('opacity', 0);

      // ---- the print: the histogram of the trial before (pale), then this trial ----
      if (this.before) el('path', { d: this.steps(this.before, true), class: 'sig-area', fill: 'url(#rpe-hatch)' }, F.ghost);
      this.print(F.live);

      // ---- the words ----
      let key;
      if (kind === 'surprise') key = 'surprise';
      else if (kind === 'omit') key = knew > 0.5 ? 'omission' : 'nothing';
      else key = knew < 0.3 ? 'early' : knew < 0.8 ? 'moving' : 'learned';
      this.say(key, kind);
      const verdicts = [];
      if (result.atBell > 0.45) verdicts.push(['good news!', 0, CONFIG.print.gold]);
      if (result.atDrop > 0.45) verdicts.push(['better than expected', R.rewardAt, CONFIG.print.gold]);
      else if (result.atDrop < -0.45) verdicts.push(['worse than expected', R.rewardAt, CONFIG.print.lilac]);
      else if (trial.drop && trial.bell) verdicts.push(['as expected', R.rewardAt, '#8a8296']);
      const faces = [];                                   // what the mouse shows
      if (trial.bell && result.atBell > 0.45) faces.push(['perk', 0]);
      if (trial.drop) faces.push(['drink', R.rewardAt]);       // a drop: the mouse goes and drinks it
      else if (trial.bell && knew > 0.3) faces.push(['sad', R.rewardAt]);   // the bell and no drop: it is sad IF it had learned to expect one

      const finish = () => {
        verdicts.forEach(([words, t, colour]) => F.stamp(words, t, colour));
        faces.forEach(([face, t]) => F.react(face, true, F.x(t)));
        if (trial.drop) { drop.setAttribute('opacity', 1); drop.setAttribute('transform', `translate(0 ${fall.to})`); }
        F.reveal(R.window[1]);
      };
      if (atOnce || !gsap) { finish(); return; }

      // ---- the sweep ----
      const duration = fast ? R.sweepFast : R.sweep;
      const at = (t) => duration * (t - R.window[0]) / (R.window[1] - R.window[0]);
      const clock = { t: R.window[0] };
      const timeline = gsap.timeline({ paused: !this.active, onComplete: () => {
        this.timeline = null;
        if (!this.touched) this.later(Math.max(kind === 'omit' ? 4.5 : R.rest, F.tripLeft()), () => this.next());
      } });
      timeline.to(clock, { t: R.window[1], duration, ease: 'none', onUpdate: () => F.reveal(clock.t) }, 0);
      if (bell) timeline.fromTo(bell.parts.bell, { rotation: -26, svgOrigin: F.anchor('hook').join(' ') }, { rotation: 0, duration: 1.1, ease: 'elastic.out(1.3, 0.22)' }, at(0));
      if (trial.drop) {
        timeline.fromTo(drop, { y: fall.from, opacity: 0, scale: 0.4, svgOrigin: F.anchor('tip').join(' ') }, { opacity: 1, scale: 1, duration: 0.22, ease: 'back.out(2)' }, Math.max(0, at(R.rewardAt) - 0.5))
          .to(drop, { y: fall.to, duration: 0.26, ease: 'power2.in' }, Math.max(0, at(R.rewardAt) - 0.26))
          .fromTo(spout.parts.spout, { y: 0 }, { y: 3, duration: 0.07, yoyo: true, repeat: 1 }, at(R.rewardAt));
      } else {                                            // the drop that does not come: a pale shape that fades at the tip
        timeline.fromTo(drop, { y: fall.from, opacity: 0 }, { opacity: 0.4, duration: 0.25 }, Math.max(0, at(R.rewardAt) - 0.3))
          .to(drop, { x: 3, duration: 0.06, yoyo: true, repeat: 5 }, at(R.rewardAt))
          .to(drop, { opacity: 0, duration: 0.5 }, at(R.rewardAt) + 0.35);
      }
      verdicts.forEach(([words, t, colour]) => {
        timeline.add(() => {
          const node = F.stamp(words, t, colour);
          gsap.from(node, { scale: 1.7, autoAlpha: 0, transformOrigin: '50% 50%', duration: 0.28, ease: 'power3.in' });
          if (colour === CONFIG.print.gold) F.pulse(CONFIG.gold);
        }, at(t) + 0.12);
      });
      faces.forEach(([face, t]) => timeline.add(() => F.react(face, false, F.x(t), drop), at(t) + (face === 'drink' ? 0.3 : 0.05)));
      this.timeline = timeline;
    }
  }

  // --------------------------------------------------------------------------
  // 4. WHAT SEROTONIN SAYS: the outlook, read by a neuron that adapts
  // --------------------------------------------------------------------------
  class ValueScene extends Scene {
    constructor(root, still) {
      super(root, still);
      this.svg.setAttribute('viewBox', stageBox(true));
      this.storyAt = 0;
      this.current = SIGNALS.CONFIG.value.order[0];
    }

    build() { this.show(this.current, true); }
    redraw() { this.show(this.current, true); }
    press(run) { this.show(run, this.still); }
    next() {
      const order = SIGNALS.CONFIG.value.order;
      this.show(order[this.storyAt % order.length], false);
      this.storyAt += 1;
    }

    /** Play the one or two runs of a button; an earlier run stays on the print as a pale ghost. */
    show(name, atOnce) {
      const V = SIGNALS.CONFIG.value;
      this.timeline?.kill();
      this.timeline = null;
      this.current = name;
      const runs = V.scenes[name].map((run) => ({ ...run, p: { ...V.presets[run.preset], ...(run.rewardDuration ? { rewardDuration: run.rewardDuration } : {}), ...(run.omitted ? { omitted: true } : {}) } }));
      const omitted = runs.some((run) => !run.ghost && run.p.omitted);       // the bell rings and no drop comes
      const longest = Math.max(...runs.map((run) => run.p.trialDuration));
      const padding = CONFIG.padding[isNarrow() ? 'narrow' : 'wide'];
      const span = [-(longest + padding[0]), Math.max(...runs.map((run) => run.p.rewardDuration)) + padding[1]];
      const unpleasant = runs[0].p.multiplier < 0;
      const F = new Stage(this.svg, {
        id: 'value', span, neuron: 'rose', hills: true,
        titles: isNarrow() ? { top: ['the', 'outlook'], bottom: ['firing', 'rate'] } : { top: ['the outlook'], bottom: ['firing rate'] },
      });
      this.frame = F;
      const traces = runs.map((run) => SIGNALS.models.serotoninTrial(run.p, span[0], span[1]));
      const top = Math.max(1.2, ...traces.flatMap((trace) => trace.rate)) * 1.08;      // one scale for value and rate, as on the author's page
      const random = SIGNALS.models.randomFrom(V.seed);
      const tint = unpleasant ? CONFIG.print.lilac : CONFIG.print.rose;
      this.say(name, name);

      /** Print one run in a group. */
      const draw = (trace, into) => {
        const points = (series, y) => trace.time.filter((_, i) => i % 4 === 0).map((t, k) => [F.x(t), y(Math.max(0, series[k * 4]))]);
        const hill = points(trace.value, (v) => F.bandY(v, 1.25));
        el('path', { d: `${through(hill)}V${F.bandY(0).toFixed(1)}H${F.x(span[0]).toFixed(1)}Z`, class: 'sig-area', fill: `url(#value-hatch${unpleasant ? '-low' : ''})` }, into);
        el('path', { d: through(hill), class: 'sig-line', stroke: tint }, into);
        el('path', { d: through(points(trace.rate, (r) => F.rowsY(r, top))), class: 'sig-line sig-line--bold', stroke: CONFIG.print.rose }, into);
        const spikes = [];
        trace.time.forEach((t, i) => { if (random() < trace.rate[i] * V.spikesPerUnit * V.step) spikes.push(t); });
        el('path', { d: spikes.map((t) => `M${F.x(t).toFixed(1)} ${(F.wireY - F.type.label * 0.6).toFixed(1)}v${(F.type.label * 1.2).toFixed(1)}`).join(''), class: 'sig-tick sig-tick--wire', stroke: CONFIG.print.rose }, into);
      };

      // the toys: the bell of an announced run, then the spout and its drop, or the cloud
      // (the pale run of a comparison is only printed: a half-transparent bell on the plinth would look broken)
      const bells = runs.filter((run) => run.p.trialDuration > 0 && !run.ghost).map((run) => ({ run, prop: F.prop(['stand', 'bell'], -run.p.trialDuration, { ghost: Boolean(run.ghost) }) }));
      const event = F.prop(unpleasant ? ['cloud'] : ['spout'], 0);
      const drop = unpleasant ? null : picture(F.A.toys.drop, event.group, 0, F.dy);
      const fall = { from: F.anchor('tip')[1] - F.anchor('drop_centre')[1] + 18, to: F.anchor('bowl')[1] - F.anchor('drop_centre')[1] - 6 };
      if (drop) drop.setAttribute('opacity', 0);
      const sun = picture(F.A.toys.sun, F.back, 0, F.dy);
      const main = runs.findIndex((run) => !run.ghost);
      const highest = Math.max(...traces.flatMap((trace) => trace.value));
      const lowest = Math.min(...traces.flatMap((trace) => trace.value));
      const place = (t) => {                                 // the sun stands as high as the outlook is good
        const index = Math.max(0, Math.min(traces[main].value.length - 1, Math.round((t - span[0]) / V.step)));
        const level = (traces[main].value[index] - lowest) / Math.max(1e-9, highest - lowest);
        const height = CONFIG.sun.low + level * (CONFIG.sun.high - CONFIG.sun.low);
        const x = Math.min(F.x(t), F.P.origin[0] + (F.P.halfWidth - 1.55) * F.A.ppu);   // the sun stays over the hills
        sun.setAttribute('transform', `translate(${(x - F.A.anchors.origin[0]).toFixed(1)} ${(-height * F.A.up).toFixed(1)})`);
        F.mood(level, atOnce);
      };

      runs.forEach((run, index) => { if (run.ghost) draw(traces[index], F.ghost); });
      draw(traces[main], F.live);
      const words = { ramp: ['closer, better', -2.4], bell: ['a burst, then a plateau', -2.9], omit: [isNarrow() ? 'model: a pause' : 'no drop: the model predicts a pause', -2.9], surprise: ['bigger when unannounced', -2.6], unpleasant: [isNarrow() ? 'it fires as it passes' : 'it fires as the bad moment passes', -2.9] }[name];
      if (atOnce || !gsap) {
        F.reveal(span[1]);
        place(name === 'unpleasant' ? span[1] : 0);        // the finished picture keeps the telling moment
        if (drop && !omitted) { drop.setAttribute('opacity', 1); drop.setAttribute('transform', `translate(0 ${fall.to})`); }
        if (omitted) { F.away = true; F.setPose('sad', true); }
        F.stamp(words[0], words[1], tint);
        return;
      }

      // ---- the sweep: a ghost run is already printed, the main run is uncovered from left to right ----
      const clock = { t: span[0] };
      const at = (t) => V.sweep * (t - span[0]) / (span[1] - span[0]);
      const timeline = gsap.timeline({ paused: !this.active, onComplete: () => {
        this.timeline = null;
        if (!this.touched) this.later(Math.max(V.dwell, F.tripLeft()), () => this.next());
      } });
      place(span[0]);
      timeline.to(clock, { t: span[1], duration: V.sweep, ease: 'none', onUpdate: () => { F.reveal(clock.t); place(clock.t); } }, 0);
      bells.forEach(({ run, prop }) => {
        if (!run.ghost) timeline.fromTo(prop.parts.bell, { rotation: -26, svgOrigin: F.anchor('hook').join(' ') }, { rotation: 0, duration: 1.1, ease: 'elastic.out(1.3, 0.22)' }, at(-run.p.trialDuration));
      });
      if (drop && omitted) {                               // the drop that does not come: a pale shape that fades at the tip
        timeline.fromTo(drop, { y: fall.from, opacity: 0 }, { opacity: 0.4, duration: 0.25 }, Math.max(0, at(0) - 0.3))
          .to(drop, { x: 3, duration: 0.06, yoyo: true, repeat: 5 }, at(0))
          .to(drop, { opacity: 0, duration: 0.5 }, at(0) + 0.35);
        timeline.add(() => { F.away = true; F.react('sad'); }, at(0) + 0.3);
      } else if (drop) {
        timeline.fromTo(drop, { y: fall.from, opacity: 0, scale: 0.4, svgOrigin: F.anchor('tip').join(' ') }, { opacity: 1, scale: 1, duration: 0.22, ease: 'back.out(2)' }, Math.max(0, at(0) - 0.5))
          .to(drop, { y: fall.to, duration: 0.26, ease: 'power2.in' }, Math.max(0, at(0) - 0.26));
        timeline.add(() => F.react('drink', false, F.x(0), drop), at(0) + 0.3);
      } else {
        timeline.fromTo(event.parts.cloud, { y: -70, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'back.out(1.6)' }, Math.max(0, at(0) - 0.35))
          .to(event.parts.cloud, { x: 5, duration: 0.06, yoyo: true, repeat: 7 }, at(0));
        timeline.add(() => F.react('flinch'), at(0) + 0.05);
        timeline.add(() => { F.away = true; F.setPose('sad'); }, at(0) + 0.6);      // and it stays sad
      }
      timeline.add(() => {
        const node = F.stamp(words[0], words[1], tint);
        gsap.from(node, { scale: 1.7, autoAlpha: 0, transformOrigin: '50% 50%', duration: 0.28, ease: 'power3.in' });
        F.pulse(CONFIG.rose);
      }, at(name === 'unpleasant' ? 0.9 : name === 'bell' ? -2.6 : 0) + 0.15);
      this.timeline = timeline;
    }
  }

  /** The hatching patterns of the prints live in one hidden <svg>, shared by the stages. */
  function addPatterns() {
    if ($('#guide-print-patterns')) return;
    const svg = el('svg', { id: 'guide-print-patterns', width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' }, document.body);
    const defs = el('defs', {}, svg);
    [['rpe-hatch', CONFIG.print.gold], ['value-hatch', CONFIG.print.rose], ['value-hatch-low', CONFIG.print.lilac]].forEach(([id, colour]) => {
      const pattern = el('pattern', { id, width: 9, height: 9, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(38)' }, defs);
      el('rect', { width: 9, height: 9, fill: colour, opacity: 0.24 }, pattern);
      el('path', { d: 'M1 0V9M5.5 0V9', stroke: colour, 'stroke-width': 1.6, opacity: 0.9 }, pattern);
      el('path', { d: 'M3.2 0V9', stroke: colour, 'stroke-width': 0.6, opacity: 0.5 }, pattern);
    });
  }

  // --------------------------------------------------------------------------
  // 5. WHEN A DRUG CUTS IN: two jars, and a brake
  // --------------------------------------------------------------------------
  class HijackScene extends Scene {
    constructor(root, still) {
      super(root, still);
      this.brakeSvg = $('[data-brake-svg]', root);
      this.rounds = SIGNALS.models.hijackRounds();
      this.round = 0;              // rounds played so far; the picture shown is frame number `round`
      this.braked = true;
      this.at = 0.36;              // place of the cart along the ramp (fraction): 0.36 held, 0.93 released
      this.svg.setAttribute('viewBox', jarsBox());
      this.brakeSvg.setAttribute('viewBox', brakeBox());
    }

    build() {
      this.drawJars();
      this.drawBrake();
      if (this.still) this.round = this.rounds.natural.length;
      this.fill();
      this.setBrake(true, true);
    }

    /** The jars: one render per round, stacked; only the current one is visible. */
    drawJars() {
      const J = ART.jars;
      const svg = this.svg;
      svg.setAttribute('viewBox', jarsBox());
      svg.replaceChildren();
      this.frames = [];
      for (let index = 0; index < J.frames; index += 1) {
        this.frames.push(el('image', { href: `./assets/seq/${J.seq}/${String(index).padStart(3, '0')}.webp`, width: J.size[0], height: J.size[1], opacity: index === 0 ? 1 : 0 }, svg));
      }
      this.drawTank(svg);
      const size = isNarrow() ? 30 : 23;
      label('a drop of juice', { x: J.jars[0][0], y: J.rim[0][1] - CONFIG.tank.nameLift, class: 'sig-jar-name', 'font-size': size * 1.25 }, svg);
      label('a drug', { x: J.jars[1][0], y: J.rim[1][1] - CONFIG.tank.nameLift, class: 'sig-jar-name', 'font-size': size * 1.25 }, svg);
      const middle = (J.jars[0][0] + J.jars[1][0]) / 2;
      label('what it', { x: middle, y: J.worth[0][1] - 4, class: 'sig-note', 'font-size': size * 0.72 }, svg);
      label('is worth', { x: middle, y: J.worth[0][1] + size * 0.72, class: 'sig-note', 'font-size': size * 0.72 }, svg);
      el('path', { d: `M${middle - 62} ${J.worth[0][1] + 4}h-34M${middle + 62} ${J.worth[0][1] + 4}h34`, class: 'sig-note-line' }, svg);
      label('the surprise, round after round', { x: middle, y: J.stars[0][1] + 62, class: 'sig-band sig-band--mid', 'font-size': size * 0.72 }, svg);
      label('simulated', { x: J.face[2] - 18, y: J.face[3] - 24, class: 'sig-band sig-band--end', 'font-size': size * 0.66 }, svg);
      this.count = label('', { x: J.face[0] + 14, y: J.face[1] + size * 1.05, class: 'sig-band', 'font-size': size * 0.66 }, svg);
    }

    /** Show the jars as they are after `this.round` rounds. */
    fill(animate = false) {
      const shown = this.round;
      this.frames.forEach((frame, index) => {
        // always through the style, which is what a fade leaves behind: an attribute would be ignored after it
        if (animate && gsap) gsap.to(frame, { opacity: index === shown ? 1 : 0, duration: index === shown ? 0.2 : 0.35, overwrite: true });
        else { if (gsap) gsap.killTweensOf(frame); frame.style.opacity = index === shown ? 1 : 0; }
      });
      this.count.textContent = shown ? `round ${shown} of ${this.rounds.natural.length}` : '';
      this.say(shown < 4 ? 'start' : 'apart');
      this.placeTank(animate);
    }

    /**
     * The white mouse of the jars. Its pictures are Blender renders made with the camera of the jars:
     *   stand  on the plinth, with its shadow      fly   the same mouse alone, for the hop
     *   swim   a strip of pictures of the mouse paddling round; the liquid hid what is under the surface when
     *          they were rendered, so they are only ever moved straight up and down with the level
     *   front  the plum ring and the lip of the jar, drawn again over the mouse where it is behind them
     */
    drawTank(svg) {
      const T = CONFIG.tank;
      const D = T.data;
      const J = ART.jars;
      this.tankLoop?.kill();
      this.tankLoop = null;
      this.tankHop?.kill();
      const group = el('g', { class: 'sig-tank' }, svg);
      const defs = el('defs', {}, group);
      const sea = el('clipPath', { id: 'tank-dive' }, defs);                    // a diving mouse vanishes under the surface
      this.tankSea = el('rect', { x: -50, y: -400, width: J.size[0] + 100, height: 400 }, sea);
      const behind = el('mask', { id: 'tank-behind', maskUnits: 'userSpaceOnUse', x: 0, y: -300, width: J.size[0], height: J.size[1] + 300, style: 'mask-type: alpha' }, defs);
      el('use', { href: '#tank-swimmer' }, behind);                            // "front" shows only where the mouse is
      this.tankStand = picture(D.stand, group);
      this.tankDiver = el('g', {}, group);                                     // clipped at the surface during the dive
      this.tankMover = el('g', {}, this.tankDiver);                            // carries the mouse along its hop
      this.tankFly = picture(D.fly, this.tankMover);                           // turns on itself
      this.tankSwim = el('g', { id: 'tank-swimmer' }, group);                  // moved with the level of the drug
      const frame = el('svg', { x: D.swim.x, y: D.swim.y, width: D.swim.w, height: D.swim.h, viewBox: `0 0 ${D.swim.w} ${D.swim.h}` }, this.tankSwim);
      this.tankStrip = el('image', { href: D.swim.src, x: 0, y: 0, width: D.swim.w * D.frames, height: D.swim.h }, frame);
      picture(D.front, group).setAttribute('mask', 'url(#tank-behind)');
      this.tankDrops = Array.from({ length: T.splash }, () => el('image', { href: D.drop.src, width: D.drop.w, height: D.drop.h, opacity: 0 }, group));
      // where the mouse is, for the leap of js/guide-reels.js to the next screen
      this.tankAnchor = el('rect', { 'data-mouse-anchor': '', fill: 'none', width: D.body.w, height: D.body.h }, group);
      this.tankState = '';
      this.tankFrame = Math.round(D.frames * 0.75);                            // this picture swims to the right, like the standing mouse
      this.showTankFrame();
    }

    showTankFrame() {
      const D = CONFIG.tank.data;
      this.tankStrip.setAttribute('x', (-(Math.floor(this.tankFrame) % D.frames) * D.swim.w).toFixed(2));
    }

    /** Put the mouse where it belongs for the round shown: on the plinth before the first drop, in the drug after. */
    placeTank(animate) {
      const T = CONFIG.tank;
      const D = T.data;
      const level = D.levels[this.round];                                      // how far the swimming pictures move up (null: empty jar)
      const inside = level !== null && level !== undefined && this.round >= T.hopAt;
      const show = (node, on) => { node.style.visibility = on ? 'visible' : 'hidden'; };
      const anchor = (x, y) => { this.tankAnchor.setAttribute('x', x.toFixed(1)); this.tankAnchor.setAttribute('y', y.toFixed(1)); };
      const swimAt = (dy, slowly) => {
        if (slowly && gsap) gsap.to(this.tankSwim, { y: dy, duration: T.follow, ease: 'power1.inOut', overwrite: 'auto' });
        else { if (gsap) gsap.set(this.tankSwim, { y: dy }); else this.tankSwim.setAttribute('transform', `translate(0 ${dy})`); }
        anchor(D.axis[0] - D.body.w / 2, D.axis[1] + dy - D.body.h * 0.8);
      };
      if (!inside) {                                                           // on the plinth
        this.tankHop?.kill();
        if (gsap) gsap.killTweensOf([this.tankFly, this.tankMover]);
        this.tankLoop?.pause();
        this.tankState = 'out';
        show(this.tankStand, true); show(this.tankFly, false); show(this.tankSwim, false);
        anchor(D.body.x, D.body.y);
        return;
      }
      if (this.tankState === 'in') { swimAt(level, animate); return; }
      if (this.tankState === 'hop') return;                                    // in the air: it lands at the level of that moment
      const arrive = () => {
        this.tankState = 'in';
        show(this.tankStand, false); show(this.tankFly, false); show(this.tankSwim, true);
        swimAt(D.levels[this.round], false);
        if (!gsap || this.still) return;
        if (!this.tankLoop) {
          const state = this;
          this.tankLoop = gsap.to(state, { tankFrame: `+=${D.frames}`, duration: D.frames / T.fps, ease: 'none', repeat: -1, onUpdate: () => state.showTankFrame() });
        }
        this.tankLoop.paused(!this.active);
      };
      if (!animate || !gsap || this.still) { arrive(); return; }

      // ---- the hop: up from the plinth, over the rim, and a dive into the drug ----
      this.tankState = 'hop';
      show(this.tankStand, false); show(this.tankFly, true); show(this.tankSwim, false);
      this.tankDiver.removeAttribute('clip-path');
      const from = [D.body.x + D.body.w / 2, D.body.y + D.body.h / 2];           // the middle of the standing mouse
      const top = ART.jars.rim[1][1] - T.apex;
      gsap.set(this.tankMover, { x: 0, y: 0 });
      gsap.set(this.tankFly, { rotation: 0, transformOrigin: '50% 50%' });
      this.tankHop = gsap.timeline({
        onComplete: () => {
          arrive();
          gsap.fromTo(this.tankSwim, { opacity: 0 }, { opacity: 1, duration: 0.18 });
          this.splashTank();
        },
      });
      this.tankHop
        .to(this.tankFly, { rotation: -10, duration: T.hop * 0.14, ease: 'power1.out' })                              // it gathers itself
        .to(this.tankMover, { x: D.axis[0] - from[0], duration: T.hop * 0.86, ease: 'power1.inOut' }, '>')
        .to(this.tankMover, { y: top - from[1], duration: T.hop * 0.46, ease: 'power2.out' }, '<')
        .to(this.tankFly, { rotation: -26, duration: T.hop * 0.3, ease: 'power1.out' }, '<')
        .call(() => {                                                                                                // at the top: from now on the surface hides it
          const surface = D.axis[1] + D.levels[this.round];
          this.tankSea.setAttribute('height', (400 + surface).toFixed(1));
          this.tankDiver.setAttribute('clip-path', 'url(#tank-dive)');
          gsap.to(this.tankMover, { y: surface - from[1] + D.body.h * 0.55, duration: T.hop * 0.4, ease: 'power2.in' });
          gsap.to(this.tankFly, { rotation: 40, duration: T.hop * 0.34, ease: 'power1.inOut' });
        }, null, T.hop * 0.6);
    }

    /** Drops fly out of the jar where the mouse dived. */
    splashTank() {
      const D = CONFIG.tank.data;
      const surface = D.axis[1] + D.levels[this.round];
      this.tankDrops.forEach((drop, index) => {
        const side = index % 2 ? 1 : -1;
        const reach = 20 + 13 * Math.floor(index / 2);
        const height = 26 + 12 * ((index * 5) % 4);
        gsap.set(drop, { x: D.axis[0] - D.drop.w / 2 + side * 10, y: surface - D.drop.h, opacity: 1, scale: 0.55 - 0.1 * (index % 3), transformOrigin: '50% 50%' });
        gsap.to(drop, { x: `+=${side * reach}`, duration: 0.5, ease: 'none' });
        gsap.to(drop, { y: `-=${height}`, duration: 0.25, ease: 'power2.out' });
        gsap.to(drop, { y: `+=${height * 0.8}`, opacity: 0, duration: 0.25, delay: 0.25, ease: 'power2.in' });
      });
    }

    /** The ramp, the rope, the flower that ties it, and the cart. */
    drawBrake() {
      const B = ART.brake;
      const svg = this.brakeSvg;
      svg.setAttribute('viewBox', brakeBox());
      svg.replaceChildren();
      picture(B.base, svg);
      this.rope = el('path', { d: '', class: 'sig-rope' }, svg);
      this.cart = picture(CONFIG.rider, svg);                 // the white mouse rides the cart
      this.cart.setAttribute('data-empty-href', CONFIG.rider.empty);
      this.flower = picture(B.flower, svg);
      this.rope.style.display = 'none';                       // the flower and its rope gave way to the molecule
      this.flower.style.display = 'none';
      this.block = picture(CONFIG.rider.block, svg);          // the serotonin molecule, in the way of the cart
      this.block.setAttribute('class', 'sig-block');
      const size = isNarrow() ? 30 : 23;
      label('compulsive use', { x: B.flagTop[0] + 26, y: B.flagTop[1] - 30, class: 'sig-note sig-note--start', 'font-size': size * 0.8 }, svg);
      el('path', { d: `M${B.flagTop[0] + 22} ${B.flagTop[1] - 26}L${B.flagTop[0] + 6} ${B.flagTop[1] - 6}`, class: 'sig-note-line' }, svg);
      label('the star pushes: dopamine', { x: B.face[0] + 16, y: B.face[1] + (B.face[3] - B.face[1]) * 0.42, class: 'sig-band', 'font-size': size * 0.72 }, svg);
      label('the molecule blocks: serotonin', { x: B.face[0] + 16, y: B.face[1] + (B.face[3] - B.face[1]) * 0.42 + size, class: 'sig-band', 'font-size': size * 0.72 }, svg);
      label('in mice', { x: B.face[2] - 18, y: B.face[3] - 24, class: 'sig-band sig-band--end', 'font-size': size * 0.66 }, svg);
      this.placeCart();
    }

    /** Put the cart at `this.at` along the ramp and stretch (or drop) the rope. */
    placeCart() {
      const B = ART.brake;
      const u = (this.at - 0.2) / 0.73;                    // 0 at the top of its travel, 1 at the bottom
      const dx = (B.cartTo[0] - B.cartFrom[0]) * u;
      const dy = (B.cartTo[1] - B.cartFrom[1]) * u;
      this.cart.setAttribute('transform', `translate(${dx.toFixed(1)} ${dy.toFixed(1)})`);
      const [px, py] = B.postTop;
      if (this.braked) {
        const hx = B.hitch[0] + dx;
        const hy = B.hitch[1] + dy;
        this.rope.setAttribute('d', `M${px} ${py}L${hx.toFixed(1)} ${hy.toFixed(1)}`);
        this.flower.setAttribute('transform', `translate(${((hx - px) * 0.42).toFixed(1)} ${((hy - py) * 0.42).toFixed(1)})`);
      } else {
        this.rope.setAttribute('d', `M${px} ${py}q16 30 6 62`);
        this.flower.setAttribute('transform', 'translate(6 62) rotate(24)');
      }
    }

    /** Hold or release the cart. */
    setBrake(braked, atOnce) {
      this.braked = braked;
      this.roll?.kill();
      const goal = braked ? 0.36 : 0.93;
      $$('[data-brake-say]', this.root).forEach((node) => node.classList.toggle('is-on', (node.dataset.brakeSay === 'on') === braked));
      const button = $('[data-run="brake"]', this.root);
      if (button) { button.setAttribute('aria-pressed', String(!braked)); button.textContent = braked ? 'take the serotonin rise away' : 'give the serotonin rise back'; }
      if (this.block) {                                    // the molecule stands in the way, or is lifted off the ramp
        const origin = `${CONFIG.rider.block.x + CONFIG.rider.block.w / 2} ${CONFIG.rider.block.y + CONFIG.rider.block.h}`;
        if (atOnce || !gsap) this.block.style.opacity = braked ? 1 : 0;
        else gsap.to(this.block, { autoAlpha: braked ? 1 : 0, y: braked ? 0 : -90, rotation: braked ? 0 : -35, svgOrigin: origin, duration: braked ? 0.55 : 0.5, ease: braked ? 'back.out(1.7)' : 'power2.in' });
      }
      if (atOnce || !gsap) { this.at = goal; this.placeCart(); return; }
      this.roll = gsap.to(this, { at: goal, duration: braked ? 1.0 : 1.7, ease: braked ? 'back.out(1.2)' : 'power2.in', onUpdate: () => this.placeCart() });
    }

    press(run) {
      if (run === 'brake') {                              // the brake is a separate picture: the jars go on filling
        this.touched = false;
        this.setBrake(!this.braked, this.still);
        if (this.active) this.later(SIGNALS.CONFIG.hijack.every, () => this.next());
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
      this.later(SIGNALS.CONFIG.hijack.every, () => this.next());
    }

    setActive(active) {
      if (active === this.active) return;
      this.active = active;
      if (active) this.wake();
      if (this.still) return;
      if (active) this.next(); else this.wait?.kill();
      if (this.tankLoop) this.tankLoop.paused(!active || this.tankState !== 'in');
    }

    redraw() { this.drawJars(); this.drawBrake(); this.fill(); this.setBrake(this.braked, true); }
  }

  // --------------------------------------------------------------------------
  // 6. THE TRAY OF MOLECULES
  // --------------------------------------------------------------------------
  /**
   * Each tile of the synapse cabinet holds a canvas on which nine renders of the molecule are played:
   * the picked molecule rocks slowly, a hovered one turns once. Frame 4 faces the reader.
   */
  function buildTray(section, still) {
    const tiles = $$('.cab-mol', section).map((tile) => {
      const canvas = $('canvas', tile);
      const sequence = new window.ImageSequence(canvas);
      const middle = Math.floor(sequence.count / 2);
      const state = { frame: middle };
      const show = () => sequence.setFrame(Math.max(0, Math.min(sequence.count - 1, Math.round(state.frame))));
      sequence.wanted = middle;
      /** Load the frame that faces the reader; the still <img> stays in place until it is painted. */
      const face = () => { if (!tile.classList.contains('is-drawn')) sequence.loadFrame(middle).then((ok) => { if (ok) tile.classList.add('is-drawn'); }); };
      face();
      return { tile, sequence, state, show, middle, face, input: document.getElementById(tile.closest('label').getAttribute('for')) };
    });
    if (still || !gsap) return tiles;
    let inView = false;
    /** The picked molecule rocks for as long as the tray is on screen; the others rest facing the reader. */
    const update = () => {
      tiles.forEach((item) => {
        item.face();                                       // a download that failed at page load is tried again
        item.rock?.kill();
        item.rock = null;
        if (item.input.checked && inView) {
          item.sequence.loadRest();
          item.rock = gsap.timeline({ repeat: -1 })
            .to(item.state, { frame: item.sequence.count - 1, duration: CONFIG.tray.rock / 4, ease: 'sine.out', onUpdate: item.show })
            .to(item.state, { frame: 0, duration: CONFIG.tray.rock / 2, ease: 'sine.inOut', onUpdate: item.show })
            .to(item.state, { frame: item.middle, duration: CONFIG.tray.rock / 4, ease: 'sine.in', onUpdate: item.show });
        } else {
          gsap.to(item.state, { frame: item.middle, duration: 0.4, ease: 'power2.out', onUpdate: item.show, overwrite: true });
        }
      });
    };
    tiles.forEach((item) => {
      item.input.addEventListener('change', () => {
        update();
        gsap.fromTo(item.tile, { scale: 0.86 }, { scale: 1, duration: 0.7, ease: 'elastic.out(1.1, 0.45)' });
      });
      item.tile.closest('label').addEventListener('pointerenter', () => {
        if (item.input.checked) return;
        item.sequence.loadRest();
        gsap.timeline({ overwrite: true }).to(item.state, { frame: item.sequence.count - 1, duration: CONFIG.tray.hover / 2, ease: 'sine.out', onUpdate: item.show })
          .to(item.state, { frame: item.middle, duration: CONFIG.tray.hover / 2, ease: 'sine.inOut', onUpdate: item.show });
      });
    });
    const tray = $('.cab-tray', section);
    if (tray && 'IntersectionObserver' in window) new IntersectionObserver((entries) => { inView = entries[entries.length - 1].isIntersecting; update(); }, { threshold: 0.2 }).observe(tray);
    return tiles;
  }

  // --------------------------------------------------------------------------
  // 7. THE LOOP OF THE CYCLE (the marble and the arcs are driven by CycleRing in js/guide.js)
  // --------------------------------------------------------------------------
  /**
   * Put the render of the ring in the <svg class="guide__orbit">, the route of the marble on its track, and a
   * toy in each station link. The route is a circle drawn in a group that is squashed like the ring is by the
   * camera, so that a stroke on it covers the track exactly, wide at the sides and thin at the front and back.
   */
  function buildLoop(section) {
    const svg = $('.guide__orbit', section);
    const stops = $('.guide__stops', section);
    if (!svg || !stops || !ART) return;
    const L = ART.loop;
    svg.setAttribute('viewBox', `0 0 ${L.size[0]} ${L.size[1]}`);
    svg.replaceChildren();
    picture(L.ring, svg);
    const flat = el('g', { transform: `translate(${L.centre[0]} ${L.centre[1]}) scale(1 ${L.squash})`, class: 'orbit__flat' }, svg);
    const r = L.radiusX;
    const start = [r * Math.cos(Math.PI * 0.75), -r * Math.sin(Math.PI * 0.75)];      // station 1, back left
    el('path', { id: 'guide-cycle-route', 'data-cycle-path': '', pathLength: 1, 'data-cx': L.centre[0], 'data-cy': L.centre[1], 'data-squash': L.squash,
      d: `M${start[0].toFixed(2)} ${start[1].toFixed(2)}A${r} ${r} 0 1 1 ${(-start[0]).toFixed(2)} ${(-start[1]).toFixed(2)}A${r} ${r} 0 1 1 ${start[0].toFixed(2)} ${start[1].toFixed(2)}Z` }, flat);
    L.stations.forEach((station, index) => {
      el('use', { class: 'orbit__arc', 'data-cycle-arc': '', href: '#guide-cycle-route', 'stroke-dasharray': '0 2', 'stroke-width': L.track * 0.62, style: `--c:${L.stations[(index + 1) % L.stations.length].colour}` }, flat);
    });
    el('image', { 'data-cycle-marker': '', href: CONFIG.marble, x: -21, y: -30, width: 42, height: 42 }, svg);
    $$('[data-station]', stops).forEach((link, index) => {
      const station = L.stations[index];
      link.dataset.at = station.pad.join(' ');
      link.style.cssText = `left:${(station.x / L.size[0] * 100).toFixed(2)}%;top:${(station.y / L.size[1] * 100).toFixed(2)}%;width:${(station.w / L.size[0] * 100).toFixed(2)}%;height:${(station.h / L.size[1] * 100).toFixed(2)}%;--c:${station.colour}`;
      if (!$('img', link)) {
        const image = document.createElement('img');
        image.src = station.src;
        image.alt = '';
        image.loading = 'lazy';
        image.width = station.w;
        image.height = station.h;
        link.prepend(image);
      }
    });
  }

  // --------------------------------------------------------------------------
  // 8. START
  // --------------------------------------------------------------------------
  let scenes = null;
  let prepared = null;

  /** The tray and the loop: built first, because js/guide.js then drives the loop. */
  function prepare(section, still = false) {
    if (prepared || !ART) return prepared;
    buildLoop(section);
    prepared = { tray: window.ImageSequence ? buildTray(section, still) : [] };
    return prepared;
  }

  /**
   * Create the three scenes (once).
   * @param {HTMLElement} section  the chapter (#guide)
   * @param {boolean} still        true with reduced motion: finished pictures, no movement
   */
  function create(section, still = false) {
    if (scenes) return scenes;
    scenes = {};
    if (!ART || !SIGNALS) return scenes;
    addPatterns();
    const kinds = { rpe: RpeScene, value: ValueScene, hijack: HijackScene };
    $$('[data-signal]', section).forEach((root) => {
      const Kind = kinds[root.dataset.signal];
      if (!Kind || !$('[data-signal-svg]', root)) return;
      root.classList.add('is-live');
      const scene = new Kind(root, still);
      scenes[root.dataset.signal] = scene;
      const stage = $('.signal__stage', root) || root;
      if ('IntersectionObserver' in window) {
        new IntersectionObserver((entries, observer) => { if (entries.some((entry) => entry.isIntersecting)) { scene.wake(); observer.disconnect(); } }, { rootMargin: CONFIG.near }).observe(stage);
        new IntersectionObserver((entries) => scene.setActive(entries[entries.length - 1].intersectionRatio > 0.35), { threshold: [0, 0.35, 0.7] }).observe(stage);
      } else {
        scene.wake();
      }
    });
    window.__signals = scenes;      // used by the tests in tools/
    return scenes;
  }

  window.GuideDioramas = { prepare, create, CONFIG };
}());
