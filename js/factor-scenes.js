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
  const W = 320; // drawing units (the SVG viewBox is 0 0 320 200)
  const H = 200;
  const C = {
    // matte inks for the autumn explorer
    ink: '#392125',
    paper: '#fff0cf',
    white: '#fff5dc',
    coral: '#ff8b61',
    jade: '#becb83',
    pine: '#819856',
    sun: '#ffca69',
    lilac: '#e6b397',
    blush: '#ffd0ac',
    cobalt: '#92aa99',
    plum: '#aa6c59',
    sky: '#c5d3b5',
    soil: '#b5794e',
    haze: '#c69986',
  };
  const NS = 'http://www.w3.org/2000/svg';
  const TAU = Math.PI * 2;
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const lerp = (a, b, t) => a + (b - a) * t;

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
      this.render = () => {}; // set by the scene: writes its state into the SVG
      this.running = []; // tweens and timers to stop when the scene is thrown away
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
      const style = Object.assign(
        { fill: 'none', stroke: printed ? C.ink : C.paper, 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
        attributes
      );
      if (printed) style.fill = this.printed(attributes.fill);
      return this.node(tag, style, parent);
    }

    g(parent, attributes) {
      return this.node('g', attributes || {}, parent);
    }

    /** A figure plate shared with the gallery in the opening chapter. */
    portrait(radius, colour, id, parent) {
      const group = this.g(parent);
      this.node(
        'use',
        {
          href: './assets/img/portrait-studies-b.svg#b' + id,
          x: -radius,
          y: -radius,
          width: radius * 2,
          height: radius * 2,
          color: colour,
        },
        group
      );
      return group;
    }

    /** A line of small text. */
    label(x, y, text, attributes = {}, parent) {
      const element = this.node(
        'text',
        Object.assign(
          { x, y, 'text-anchor': 'middle', 'font-family': '"JetBrains Mono", ui-monospace, monospace', 'font-size': 11, fill: C.paper },
          attributes
        ),
        parent
      );
      element.textContent = text;
      return element;
    }

    /** Place a group: move, then turn (degrees), then scale. */
    put(element, x, y, rotation = 0, scaleX = 1, scaleY = scaleX) {
      element.setAttribute(
        'transform',
        `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${rotation.toFixed(2)}) scale(${scaleX.toFixed(3)} ${scaleY.toFixed(3)})`
      );
    }

    /** Animate numbers of a state object, drawing at every step. */
    tween(state, values) {
      if (!this.animate) {
        Object.keys(values).forEach((key) => {
          if (typeof values[key] === 'number' && !['duration', 'delay'].includes(key)) state[key] = values[key];
        });
        this.render();
        if (values.onComplete) values.onComplete();
        return null;
      }
      const tween = this.gsap.to(
        state,
        Object.assign({ duration: 0.5, ease: 'power2.out', overwrite: 'auto' }, values, { onUpdate: () => this.render() })
      );
      this.running.push(tween);
      return tween;
    }

    /** An endless movement (skipped when animation is off). */
    loop(state, values) {
      if (!this.animate) return null;
      const tween = this.gsap.to(
        state,
        Object.assign({ repeat: -1, yoyo: true, ease: 'sine.inOut', duration: 2 }, values, { onUpdate: () => this.render() })
      );
      // Detailed moving prints only spend frames while the illustration is on screen.
      if (window.IntersectionObserver) {
        this.idleObserver = new IntersectionObserver(([entry]) => tween.paused(!entry.isIntersecting));
        this.idleObserver.observe(this.svg);
      }
      this.running.push(tween);
      return tween;
    }

    /** Stop everything and empty the drawing. */
    destroy() {
      this.idleObserver?.disconnect();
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
      // A jointed tightrope walker makes the direction of competing influences visible.
      const count = { left: 2, right: 2 };
      const pose = { lean: 0, breath: 0, swing: 0 };
      const dark = '#3c232b';
      const cream = '#fff0cf';
      // The rope crosses the same ridge as the opening. The figure stays
      // planted at both feet while the torso and hanging loads counter-rotate.
      const ridge = k.g();
      ridge.innerHTML = `
        <circle cx="158" cy="68" r="61" fill="#ee965f"/>
        <circle cx="158" cy="68" r="66" fill="none" stroke="#fdd48e" stroke-width=".7" stroke-dasharray="14 3 2 3"/>
        <path fill="#ffc77d" d="M98 54a61 61 0 0 1 120 4l-45 5 43 2v5H98l44-6-44-3Z"/>
        <path fill="#ffe5ab" d="M36 29q5-6 15-6 8-15 21-4 12-6 19 5l25 5ZM224 45l16-5q4-9 13-6 9-16 23-5 5-2 12 7l13 6Z"/>
        <path fill="none" stroke="#3b2330" stroke-linecap="round" stroke-width="1.45" d="M186 29q4-2 7 1 1-4 6-5m-5 16q3-2 6 0 1-3 5-4M108 38q6-1 8 3 2-4 6-4"/>
        <path fill="#a14e42" d="M22 133l47-43 13 9 23-24 47 43 43-23 23 10 17-17 53 53-136 24Z"/>
        <path fill="#d87955" d="M22 133l47-43-4 17 15-5 25-27-12 33 17-12 13 18 27 9-24 9-39-17-23 14ZM183 116l12-21 23 10 17-17-9 25 12-6 21 24-37-15-9 5-19-13Z"/>
        <path fill="#804039" d="M15 141l47-14 17 3 39-22 46 31 39-14 19 6 47-17 36 27-102 21-66 7Z"/>
        <path fill="#4a2630" d="M0 128l26-4 25 8-9 8-4 16-9 9-29-4ZM320 115l-25 10-18 6 2 7 11 12 3 15 27-5Z"/>
        <path fill="#c76e4d" d="M0 128l26-4 25 8-23 2-28-3ZM320 115l-25 10-18 6 15 1 28-9Z"/>
        <g fill="none" stroke="#a6634e" stroke-linecap="round">
          <path d="M2 142l13-5-7 11m19-8-7 15m10-13-4 9m5-9 3-4m263-4 7 16-2-10 9 9m-21-15 4 7m13-11 10 14"/>
        </g>
        <path d="M23 126v-19m-4 19v-12m278 10 2-21m4 20 1-12" fill="none" stroke="#35212a" stroke-width="3"/>
        <path d="M18 118Q77 148 126 152L194 154Q266 145 304 112" fill="none" stroke="#311f2b" stroke-width="3.3"/>
        <path d="M18 117Q77 147 126 151L194 153Q266 144 304 111" fill="none" stroke="#ffdfa1" stroke-width="1.55"/>
        <path d="M18 118Q77 148 126 152L194 154Q266 145 304 112" fill="none" stroke="#b1744f" stroke-dasharray="2 3" stroke-width="1.6"/>
        <path d="M20 111h6m-7 4h6m270-8h8m-8 4h8" stroke="#e6bf85" stroke-width="1.5"/>`;
      const legs = k.g();
      legs.innerHTML = `
        <path fill="#d99157" d="M143 100l21 3-7 19-17 19-10 9-5-4 16-23z"/>
        <path fill="#f3cb8b" d="M154 100l17-4 5 26 15 23-5 5-23-23z"/>
        <path fill="${dark}" d="M127 141l10 5-7 7-22-1q-2-2 2-3l11-2zM184 140l9 1 4 5 14 4q4 5-5 5l-20-4z"/>
        <path fill="none" stroke="#97583d" stroke-width="1.5" d="M150 109l-4 13-9 12m26-30 4 17 10 14"/>
        <path fill="none" stroke="${cream}" stroke-width="1.4" d="M116 151l12-1m66 1 11 2"/>`;
      const body = k.g();
      body.innerHTML = `
        <!-- The three blocks overlap at the shoulder and hip like a cut-paper puppet. -->
        <path fill="#efb789" d="M-19-40l-18 7-30-10-14-6-4-7-3 1 2 6-7-2-2 2 5 4 12 3 35 18 12 1 21-7z"/>
        <path fill="#ffd7a6" d="M13-43l18 11 32-16 13-5 4-6 2 1-1 6 6-5 2 2-4 6-14 7-38 23-8 1-22-11z"/>
        <path fill="#d86d49" d="M-12-47l13-3 15 7 11 16-13 9 2 14 7 9-24 8-24-10 7-15-9-13-13 1 4-15z"/>
        <path fill="#ffb267" d="M2-49l10 6-5 28 10 17-11 5-13-18z"/>
        <path fill="#854937" d="M-18-21l8 13-8 12-7-3zM-22-44l6 1-5 8-10 2z"/>
        <path fill="${cream}" d="M-31-39l3-1 4 8-3 1zM-25-41l3-1 4 8-3 1zM17-39l4 4-6 9-3-3z"/>
        <path fill="#eaa27c" d="M-9-61l14-4-2 15 6 4-10 8-11-8 5-4z"/>
        <path fill="#ffdcaa" d="M-13-76q4-11 16-8l9 7 0 7 5 6-5 2-2 6-6 2-12-6-5-7z"/>
        <path fill="${dark}" d="M-15-65q-10-6-6-14-6-9 3-12 5-6 12 0 10-5 17 3 5 3 5 10l-6-3-2 6-8-4-4 6-4 1 1 7z"/>
        <path fill="${dark}" d="M4-71l7-1-3 3zM6-59l5-1-3 2z"/>
        <path fill="${cream}" d="M-13-45l9 6 8-6-3 9-7 2z"/>
        <path fill="none" stroke="${dark}" stroke-linecap="round" stroke-width=".85"
          d="M9-69l2 5-3 1m-21 51 9 8m-11-5 7 7m3-79 7 2m-11 1 5 1"/>`;

      const scarf = k.g(body);
      scarf.innerHTML = `
        <path fill="#872f35" d="M-5-50Q-14-50-22-56T-48-62L-43-57-52-54Q-37-57-26-50T-5-47Z"/>
        <path fill="#fff0cf" d="M-35-62l-2 6 3 1 2-7zm6 2-2 6 2 1 3-6z"/>`;

      const hands = { left: k.g(body), right: k.g(body) };
      const weights = { left: [], right: [] };
      const sockets = [
        [-30, 32],
        [8, 24],
        [-8, 49],
        [21, 43],
      ];
      for (const [side, hand] of Object.entries(hands)) {
        const direction = side === 'left' ? -1 : 1;
        k.ink('path', { d: 'M0 0q1 10-1 16m-30 8q18 5 30-8 12 4 24 2', 'stroke-width': 1.1 }, hand);
        sockets.forEach(([x, y], i) => {
          const pendant = k.g(hand);
          k.node(
            'path',
            {
              d: 'M' + (i % 2 ? 18 : -29) + ' ' + (i % 2 ? 19 : 25) + 'L' + x + ' ' + y,
              fill: 'none',
              stroke: '#ead1a0',
              'stroke-width': 0.85,
            },
            pendant
          );
          const cut = k.g(pendant);
          if (side === 'left') {
            cut.innerHTML = `<path fill="${i % 2 ? '#f5cb6b' : '#c9d899'}" d="M0 0C-7-4-22 0-27 12l6-1-3 5q16 4 23-6l3-7z"/>
              <path d="M0 1q-8 8-23 13m12-7-4-3m0 7-5-1m14-6-1 4" fill="none" stroke="#665139" stroke-width="1"/>`;
          } else {
            cut.innerHTML = `<path fill="${i % 2 ? '#efb19a' : '#ed8158'}" d="M-12 4l5-9 11-2 9 8-1 9-9 4-14-3z"/>
              <path fill="#ac6050" d="M-12 4l9 6 16-9-1 9-10 4-12-3z"/>
              <path fill="none" stroke="#623f38" stroke-width=".8" d="M-6 2l5-4 6 2m-8 8 4 2 6-3"/>`;
          }
          k.put(cut, x, y, direction * (i * 13 - 9), 0.82);
          weights[side].push({ pendant, opacity: i < count[side] ? 1 : 0 });
        });
      }
      // The two labels double as targets for the interactive drawing.
      for (const [x, tint, label] of [[61, '#d3dd9f', 'protective'], [255, '#ffad86', 'adverse']]) {
        k.node('rect', { x: x-52, y: 170, width: 104, height: 24, rx: 12, fill: tint });
        k.label(x, 186, label, { fill: dark, 'font-weight': 650 });
      }
      k.render = () => {
        const angle = pose.lean + pose.breath;
        k.put(body, 155, 110, angle);
        scarf.setAttribute('transform', `rotate(${-pose.breath * 6} -5 -50)`);
        k.put(hands.left, -84, -48, -angle + pose.swing);
        k.put(hands.right, 84, -52, -angle - pose.swing * 0.82);
        Object.values(weights)
          .flat()
          .forEach((item) => item.pendant.setAttribute('opacity', item.opacity));
      };
      const changeWeight = (side) => {
        count[side] = (count[side] + 1) % 5;
        weights[side].forEach((item, i) => k.tween(item, { opacity: i < count[side] ? 1 : 0, duration: 0.32 }));
        pose.swing = side === 'left' ? -6 : 6;
        k.tween(pose, { lean: (count.right - count.left) * 2.8, swing: 0, duration: .95, ease: 'back.out(1.45)' });
      };
      k.loop(pose, { breath: 1.65, duration: 2.45 });
      k.render();
      return {
        hint: 'Tap either side to add a weight or reset a full side.',
        points: [
          [64, 106],
          [251, 104],
        ],
        tap: (x) => changeWeight(x < W / 2 ? 'left' : 'right'),
      };
    },

    genetics(k) {
      // Two cut ribbons twist around a shared axis. Depth determines which edge
      // crosses in front; the base pairs stay attached as the reader rotates it.
      const state = { phase: 0.32 };
      let turn = 0;
      const plate = k.g(undefined, { transform: 'translate(160 101) rotate(-17)' });
      const farLayer = k.g(plate);
      const rails = [];
      const ribs = [];
      const palette = [C.coral, C.sun, C.sky, C.jade];
      for (let i = 0; i < 29; i += 1) {
        const group = k.g(plate);
        ribs.push([0, 1].map((half) => k.ink('path', { fill: palette[(i + 2 * half) % 4], 'stroke-width': 0.9 }, group)));
      }
      const nearLayer = k.g(plate);
      for (const sign of [-1, 1]) {
        for (let i = 0; i < 36; i += 1) {
          const strip = k.g(farLayer);
          const face = k.ink('path', { fill: sign > 0 ? C.paper : C.coral, stroke: 'none' }, strip);
          const edge = k.node('path', { fill: 'none', stroke: C.ink, 'stroke-width': 0.85 }, strip);
          rails.push({ sign, i, face, edge, strip });
        }
      }
      const angle = (x) => ((x + 143) / 286) * TAU * 1.48 + state.phase + turn;
      const point = (x, sign, edge = 0) => {
        const a = angle(x);
        const width = 4.8 + (4.2 * (1 + sign * Math.cos(a))) / 2;
        return [x, sign * Math.sin(a) * 36 + edge * width];
      };
      k.render = () => {
        ribs.forEach(([a, b], i) => {
          const x = -139 + i * 10;
          const [top, bottom] = [point(x, 1)[1], point(x, -1)[1]];
          const cut = (y1, y2) => `M${x - 2.8} ${y1}l5.8 -.8L${x + 4} ${y2}l-6 .7Z`;
          a.setAttribute('d', cut(top, 0));
          b.setAttribute('d', cut(0, bottom));
        });
        rails.forEach(({ sign, i, face, edge, strip }) => {
          const x = -144 + i * 8;
          const upper = [x, x + 4, x + 8.15].map((v) => point(v, sign, -1));
          const lower = [x + 8.15, x + 4, x].map((v) => point(v, sign, 1));
          face.setAttribute('d', 'M' + upper.concat(lower).join('L') + 'Z');
          edge.setAttribute('d', 'M' + lower.join('L'));
          const front = Math.cos(angle(x + 4)) * sign;
          face.setAttribute('fill', k.printed(front < 0 ? (sign > 0 ? C.haze : C.plum) : sign > 0 ? C.paper : C.coral));
          // Paint only the nearer segments last at the crossings.
          const layer = front > 0 ? nearLayer : farLayer;
          if (strip.parentNode !== layer) layer.appendChild(strip);
        });
      };
      k.loop(state, { phase: 0.32 + TAU, duration: 16, ease: 'none', yoyo: false });
      k.render();
      return {
        hint: 'Drag to rotate the two DNA strands.',
        slide: (fraction) => {
          turn = fraction * TAU;
          k.render();
        },
      };
    },

    heredity(k) {
      // A paired impression from a relief print. The little cuts beneath each
      // face stand for inherited variants, and change together with the sitter.
      const colours = [C.coral, C.sun, C.sky, C.jade, C.lilac, C.paper];
      const alternate = [0, 4, 5, 3, 4, 0];
      const changed = [1, 2, 5];
      const prints = [];
      for (let side = 0; side < 2; side += 1) {
        const card = k.g();
        k.put(card, side ? 219 : 101, 90, side ? 5 : -5);
        k.ink('path', { d: 'M-54-68L47-70 54-63 52 62 47 67-52 64-55 59Z', fill: C.paper }, card);
        k.ink('path', { d: 'M-46 29L-46-27Q-47-57-15-61Q22-67 41-45L44 28Z', fill: side ? C.lilac : C.sky }, card);
        const sitter = k.node(
          'use',
          { href: './assets/img/portrait-studies-a.svg#a11', x: -46, y: -59, width: 91, height: 91, color: C.ink },
          card
        );
        k.node('path', { d: 'M-45 33l87-1m-86 25 86-1', fill: 'none', stroke: C.ink, 'stroke-width': 1 }, card);
        const marks = colours.map((fill, i) => {
          const g = k.g(card);
          k.put(g, -37 + 15 * i, 44);
          k.ink('path', { d: 'M-5-7l10-1 1 14-10 2Z', fill }, g);
          k.node(
            'path',
            {
              d: ['M-2 2l4-5', 'M-2-3l3 5', 'M-3 1h6', 'M-2 3l2-7 2 4', 'M-3-3l5 2-4 3', 'M0-4v8'][i],
              stroke: C.ink,
              'stroke-width': 1.4,
              fill: 'none',
            },
            g
          );
          return g;
        });
        prints.push({ sitter, marks });
      }
      const caption = k.label(160, 184, 'Identical twins share inherited variants.', { 'font-size': 10 });
      let identical = true;
      const state = { impression: 1 };
      k.render = () => {
        prints[1].sitter.setAttribute('opacity', 0.23 + state.impression * 0.77);
        changed.forEach((i) => k.put(prints[1].marks[i], -37 + 15 * i, 44, 0, 1, state.impression));
      };
      k.render();
      return {
        hint: 'Tap to compare identical and fraternal twins.',
        tap: () => {
          k.tween(state, {
            impression: 0,
            duration: 0.2,
            onComplete: () => {
              identical = !identical;
              prints[1].sitter.setAttribute('href', './assets/img/portrait-studies-a.svg#a' + (identical ? 11 : 4));
              changed.forEach((i) => {
                const mark = prints[1].marks[i];
                mark.firstChild.setAttribute('fill', k.printed(colours[identical ? i : alternate[i]]));
                mark.lastChild.setAttribute(
                  'd',
                  identical ? prints[0].marks[i].lastChild.getAttribute('d') : prints[0].marks[alternate[i]].lastChild.getAttribute('d')
                );
              });
              caption.textContent = identical
                ? 'Identical twins share inherited variants.'
                : 'Fraternal twins share about half by descent.';
              k.tween(state, { impression: 1, duration: 0.44 });
            },
          });
        },
      };
    },

    mutations(k) {
      // An accordion book keeps an empty notch at a deletion. A duplicate
      // unfolds above the original, so all seven segments retain stable targets.
      const palette = [C.sky, C.sun, C.lilac, C.paper, C.coral, C.jade, C.blush];
      const marks = [
        'M-8 9Q-6-5 7-11M-7 3L-9-3M-3-2L4-3',
        'M-9-9L8 9M-9-3L3 10',
        'M-7 10L0-10 8 8M-5 4L5 2',
        'M-9-2Q-4-10 2-6T8 2Q2 12-6 7Z',
        'M-8-10L8-4-6 3 6 10',
        'M-7 10Q-9 0 0-9Q9-6 9 2Q4 10-7 10Z',
        'M-10 4L0-8 9 4M-6 8L0 0 6 8',
      ];
      const xs = Array.from({ length: 7 }, (_, i) => 38 + i * 40.5);
      const pages = xs.map((x, i) => {
        const g = k.g();
        const rise = i % 2 ? -7 : 0;
        k.put(g, x, 103 + rise);
        const sheet = 'M-21-19L18-28 22-23 21 24-19 31-22 26Z';
        k.node('path', { d: sheet, fill: 'none', stroke: C.paper, 'stroke-dasharray': '3 3', opacity: 0.65 }, g);
        const layer = () => {
          const piece = k.g(g);
          k.ink('path', { d: sheet, fill: palette[i] }, piece);
          k.node('path', { d: marks[i], stroke: C.ink, 'stroke-width': 2, fill: 'none' }, piece);
          k.node('path', { d: 'M-17 19l30-6m-30 9 18-3', stroke: C.ink, 'stroke-width': 0.85, fill: 'none' }, piece);
          return piece;
        };
        return { original: layer(), copy: layer(), n: 1, reveal: 1, lift: 0 };
      });
      const caption = k.label(160, 172, 'Seven stretches of DNA, one copy each.');
      k.render = () =>
        pages.forEach(({ original, copy, reveal, lift }) => {
          k.put(original, 0, 20 * (1 - reveal), 0, 1, Math.max(0.001, reveal));
          original.setAttribute('opacity', reveal);
          k.put(copy, 4 * lift, -43 * lift, -6 * lift, 1, Math.max(0.001, lift));
          copy.setAttribute('opacity', lift);
        });
      k.render();
      return {
        hint: 'Tap a folded page to delete, duplicate or restore that stretch.',
        points: xs.map((x) => [x, 103]),
        tap: (x) => {
          const i = clamp(Math.round((x - xs[0]) / 40.5), 0, 6);
          const page = pages[i];
          page.n = [2, 0, 1][page.n];
          caption.textContent = [
            'Deletion: the stretch is missing.',
            'One copy of this stretch.',
            'Duplication: two copies of this stretch.',
          ][page.n];
          k.tween(page, { reveal: page.n ? 1 : 0, lift: page.n === 2 ? 1 : 0, duration: 0.55, ease: 'power2.inOut' });
        },
      };
    },

    epigenetics(k) {
      // The unbroken lower ribbon is DNA; the curled upper slips are
      // transcripts. A mark changes transcription while the template stays put.
      k.ink('path', { d: 'M16 123Q67 132 108 124T207 122T304 114L302 139Q251 148 196 143T102 147T17 143Z', fill: C.paper });
      k.node('path', { d: 'M22 137q54 8 91 0t89-1 96-4', fill: 'none', stroke: C.ink, 'stroke-width': 1.3 });
      const xs = [52, 105, 159, 213, 268];
      const genes = xs.map((x, i) => {
        const g = k.g();
        k.put(g, x, 124, [-4, 3, -2, 5, -5][i]);
        const ribbon = k.g(g);
        k.ink(
          'path',
          {
            d: 'M-7 0Q-16-16-4-35Q7-47-4-54L-18-60Q-21-72-9-83L8-79Q-3-68 5-64L18-58Q29-46 13-27Q2-12 9 0Z',
            fill: [C.sun, C.sky, C.coral, C.jade, C.lilac][i],
          },
          ribbon
        );
        k.ink('path', { d: 'M-18-60Q-10-66 3-63L18-58Q11-51-4-54Z', fill: C.plum }, ribbon);
        k.node(
          'path',
          { d: 'M-6-74l7 2m-13 3 9 2M0-40l9 3m-12 3 8 3m-12 3 8 3m-12 3 8 3', stroke: C.ink, 'stroke-width': 1.25, fill: 'none' },
          ribbon
        );
        k.ink('path', { d: 'M-15 1L11-1 15 7-12 11Z', fill: C.jade }, g);
        const tag = k.g(g);
        k.ink('path', { d: 'M0 5Q-4-4 2-13', stroke: C.ink, 'stroke-width': 2.5 }, tag);
        k.ink('path', { d: 'M-3-11L-11-18-5-31 8-29 12-17 4-10Z', fill: C.coral }, tag);
        k.node('path', { d: 'M-5-23l10 5m-8-9 8 4', stroke: C.ink, fill: 'none' }, tag);
        const marked = i === 1 || i === 3;
        return { ribbon, tag, marked, amount: marked ? 0 : 1 };
      });
      k.label(160, 180, 'One DNA sequence, different expression.', { 'font-size': 10 });
      k.render = () =>
        genes.forEach(({ ribbon, tag, amount }) => {
          k.put(ribbon, 0, 0, (1 - amount) * -12, 1, 0.04 + 0.96 * amount);
          ribbon.setAttribute('opacity', amount);
          k.put(tag, 1, 4, 0, 1 - amount);
        });
      k.render();
      return {
        hint: 'Tap a DNA stretch to add or lift a silencing mark.',
        points: xs.map((x) => [x, 110]),
        tap: (x) => {
          const gene = genes[clamp(Math.round((x - xs[0]) / 54), 0, 4)];
          gene.marked = !gene.marked;
          k.tween(gene, { amount: gene.marked ? 0 : 1, duration: 0.65, ease: 'power2.inOut' });
        },
      };
    },

    environment(k) {
      // Open an architectural pop-up: the street, its homes and its neighbours
      // unfold from separate creases of the same book.
      const state = { open: 1 };
      let open = true;
      k.ink('path', { d: 'M12 138L131 115 159 124 259 108 310 143 179 178 156 168 39 180Z', fill: C.coral });
      k.ink('path', { d: 'M16 133L128 109 155 119 257 104 306 138 178 170 156 161 39 172Z', fill: C.paper });
      k.node('path', { d: 'M155 120l1 40m-115 4 89-18m47 16 111-28m-249 36 83-15', fill: 'none', stroke: C.ink, 'stroke-width': 1.15 });
      const block = k.g();
      // Slanted facades and offset windows make a printed streetscape.
      const houses = [
        [5, 0, 25, 48, C.lilac],
        [34, -3, 27, 64, C.coral],
        [69, -3, 32, 49, C.sun],
        [104, -5, 26, 73, C.sky],
        [135, -6, 39, 57, C.blush],
      ];
      houses.forEach(([x, y, w, h, fill]) => {
        const g = k.g(block);
        k.put(g, x, y);
        k.ink('path', { d: `M0 0V${-h}L${w} ${-h - 6}V-6Z`, fill }, g);
        k.ink('path', { d: `M${w} -6V${-h - 6}l7 6v${h - 1}Z`, fill: C.plum }, g);
        k.ink('path', { d: `M-2 ${-h}l${w + 3} -7 8 5-1 3-8-4-${w + 1} 6Z`, fill: C.paper }, g);
        for (let r = 0; r < 2; r += 1)
          for (let c = 0; c < 2; c += 1) {
            const xx = 5 + (c * (w - 10)) / 2,
              yy = -h + 9 + 15 * r - c * 2;
            k.node('path', { d: `M${xx} ${yy}l5-1v8l-5 1Z`, fill: C.ink }, g);
          }
        k.node('path', { d: `M${w - 12} -3v-14l7-1v14z`, fill: C.ink }, g);
      });
      const garden = k.g();
      [-13, 12].forEach((x, i) => {
        const g = k.g(garden);
        k.put(g, x, i ? -4 : 1, i ? 7 : -6, i ? 0.73 : 1);
        k.ink(
          'path',
          {
            d: 'M-3 0L-1-24Q-19-24-15-36Q-24-48-12-52Q-16-64-3-65Q6-79 13-64Q25-63 20-50Q32-42 21-33Q16-22 4-26L4 0Z',
            fill: i ? C.sky : C.jade,
          },
          g
        );
        k.node('path', { d: 'M1-2V-60m0 22-12-12m12 2 11-11m-12 23 14-10', fill: 'none', stroke: C.ink, 'stroke-width': 1.4 }, g);
      });
      const neighbours = k.g();
      [-8, 7].forEach((x, i) => {
        const g = k.g(neighbours);
        k.put(g, x, i ? 3 : 0, i ? 7 : -5);
        k.ink('circle', { cx: 0, cy: -27, r: 4.7, fill: C.blush }, g);
        k.ink('path', { d: 'M-4-22L3-23 8-11 3-10 5 0 1 1-3-9-5 1-9 0-7-11-9-12Z', fill: i ? C.coral : C.sky }, g);
      });
      k.render = () => {
        const t = state.open;
        k.put(block, 75, 136, -2, 0.96, 0.08 + 0.92 * t);
        k.put(garden, 258, 128, -4, 1, 0.05 + 0.95 * t);
        k.put(neighbours, 132, 147, 0, 1, 0.04 + 0.96 * t);
      };
      k.render();
      return {
        hint: 'Tap to fold or unfold the neighbourhood.',
        tap: () => {
          open = !open;
          k.tween(state, { open: open ? 1 : 0, duration: 0.95, ease: 'power2.inOut' });
        },
      };
    },

    // ---- social environment --------------------------------------------------------------
    people(k) {
      // A folded canal map: one stitched route crosses two inhabited riverbanks.
      const state = { journey: 0 };
      let generation = 0;
      k.ink('path', { d: 'M12 146l32-35 42-11 34 8 24-8-21 25-32 13-27 21-43 9z', fill: C.jade });
      k.ink('path', { d: 'M108 157l37-25 43-12 44-23 51 3 21 21-51 26-75 18-61 8z', fill: C.sun });
      k.ink('path', { d: 'M34 171l64-33 33-11 36-25 53-13-43 23-38 25-31 13-53 28z', fill: C.sky });
      k.ink('path', { d: 'M32 147l43-19 18-14m48 41 36-12 26-17m-160 30 18-8m80-25 11-7', stroke: C.ink, 'stroke-width': 1 });
      k.ink('path', {
        d: 'M41 126l1-15 12-10 11 5v13zm27-11 1-13 9-9 12 3 1 11zM217 104l1-20 13-8 9 5 1 18zm28-8 1-20 12-8 13 4v22z',
        fill: C.paper,
      });
      k.node('path', {
        d: 'M42 112l12-12 12 5-11-2zm28-10 8-11 14 5-14-2zm147-16 13-13 12 7-12-3zm30-10 9-12 15 7-14-2zM47 114h3v7h-3zm26-11h3v6h-3zm152-16h4v11h-4zm28-8h4v11h-4z',
        fill: C.ink,
      });
      const route = 'M73 122Q119 71 163 99T241 110';
      k.ink('path', { d: route, 'stroke-dasharray': '1 5', opacity: 0.8 });
      const traveller = k.g();
      // Walking coat, satchel and feet. The feet register on the route itself.
      k.ink('path', { d: 'M-8 0l2-13-4-1 1-15 5-9 9 1 4 7 5 4-2 2-6-2 4 12-4 1 3 12-5 1-5-13-3 13z', fill: C.coral }, traveller);
      k.ink('path', { d: 'M-4-38q-5-5-1-11 5-5 10 0l1 5 2 2-2 3-5 2z', fill: C.paper }, traveller);
      k.node('path', { d: 'M-5-45q0-9 8-8l5 4-8-1-3 7zm8 16 6 8-3 7-8-4 2-8z', fill: C.ink }, traveller);
      const child = k.portrait(14, C.blush, 9);
      const first = k.label(160, 22, 'first generation: 2.7×', { 'font-weight': 700 });
      const next = k.label(160, 38, 'their children: 4.5×', { 'font-weight': 700 });
      const unit = k.label(160, 53, 'relative risk of schizophrenia', { 'font-size': 9.5 });
      k.render = () => {
        const t = state.journey;
        const step = t < 0.5 ? t * 2 : (t - 0.5) * 2;
        const u = 1 - step;
        const [start, control, end] =
          t < 0.5
            ? [
                [73, 122],
                [119, 71],
                [163, 99],
              ]
            : [
                [163, 99],
                [207, 127],
                [241, 110],
              ];
        const x = u * u * start[0] + 2 * u * step * control[0] + step * step * end[0];
        const y = u * u * start[1] + 2 * u * step * control[1] + step * step * end[1];
        k.put(traveller, x, y, 2 * Math.sin(t * Math.PI * 8));
        k.put(child, 268, 100, -3, generation === 2 ? 1 : 0);
        first.setAttribute('opacity', generation ? 1 : 0);
        next.setAttribute('opacity', generation === 2 ? 1 : 0);
        unit.setAttribute('opacity', generation ? 1 : 0);
      };
      k.render();
      return {
        hint: 'Tap through the generations.',
        tap: () => {
          generation = (generation + 1) % 3;
          k.tween(state, { journey: generation ? 1 : 0, duration: 1.15 });
        },
      };
    },

    socioeconomic(k) {
      // An upturned palm carries the money. Two drawn arrows connect it to a printed portrait.
      const state = { resources: 1, mood: 1 };
      k.ink('path', {
        d: 'M8 152l26-17 16-23q4-6 7-3l-5 13 21-11 23-2q8-2 8 2l-15 5 25-3q7 0 4 4l-24 8 24-6q7 0 4 4l-28 11 16-3q6 0 2 4l-26 13-27 4-21 18z',
        fill: C.blush,
      });
      k.ink('path', { d: 'M6 151l20-15 23 25-14 16-24-9z', fill: C.pine });
      k.ink('path', { d: 'M39 142l16-12 16-6m-15 14 13-7m-20 15 13-7', stroke: C.ink, 'stroke-width': 1 });
      const coins = [
        [64, 104, -12],
        [80, 94, 12],
        [66, 79, -18],
        [91, 72, 8],
        [82, 52, -12],
      ].map(([x, y, spin]) => {
        const coin = k.g();
        k.ink('path', { d: 'M-9-4q2-9 11-7 9 2 8 12-2 10-12 9-10-2-7-14z', fill: C.sun }, coin);
        k.ink('path', { d: 'M-6 2q-1-9 6-10m4 3-4 2 4 3-5 3', stroke: C.ink, 'stroke-width': 1 }, coin);
        return { coin, x, y, spin };
      });
      const face = k.portrait(53, C.paper, 18);
      const shadow = k.ink('path', { d: 'M198 50q24-18 50-8l19 11 17 2-14 9-31-9-24 9-19-4z', fill: C.haze });
      const there = k.ink('path', { d: 'M115 73q31-30 70-18l-9-7m9 7-12 2' });
      const back = k.ink('path', { d: 'M195 144q-38 26-72 7l7 8m-7-8 13-2' });
      k.render = () => {
        coins.forEach(({ coin, x, y, spin }, i) => k.put(coin, x, y, spin, i === 0 ? 1 : clamp(state.resources * 4 - i + 1, 0, 1)));
        k.put(face, 235, 113 + 6 * (1 - state.mood), -5 + 13 * (1 - state.mood));
        shadow.setAttribute('opacity', 1 - state.mood);
      };
      k.render();
      return {
        hint: 'Tap the coins or the portrait.',
        points: [
          [78, 102],
          [235, 110],
        ],
        tap: (x) => {
          const next = (x < 160 ? state.resources : state.mood) > 0.5 ? 0 : 1;
          there.setAttribute('stroke', x < 160 ? C.sun : C.paper);
          back.setAttribute('stroke', x >= 160 ? C.sun : C.paper);
          k.tween(state, { resources: next, mood: next, duration: 0.8 });
        },
      };
    },

    pollution(k) {
      // Factory and tenements cut from three papers. The strokes of smoke drift independently.
      const state = { smog: 0.32, clock: 0 };
      const sun = k.ink('path', { d: 'M215 61q-9-21 7-35 16-15 34-3 17 11 11 29-8 22-29 22z', fill: C.sun });
      k.ink('path', { d: 'M16 150l1-44 18-2 1-48 8-2 7 51 9-1 2-31 8-2 4 33 12 2 12-14v14l19-15 1 17 17-11 1 53z', fill: C.lilac });
      k.ink('path', { d: 'M108 152l1-32 21-16 22 5v14l14-10 21 6v-17l17-16 15 12 2 51z', fill: C.pine });
      k.ink('path', { d: 'M178 157l1-31 16-12 15 4 1-18 17-12 14 8 2 17 18-15 24 10v40l16 4-23 9-83-2z', fill: C.paper });
      k.node('path', {
        d: 'M186 132l6-3v11l-6 1zm13-6 5-2v12l-5 1zm17-18 5-2v10l-5 1zm14-5 5 1v10h-5zm17 19 6-3v11l-6 2zm14-10 5 1v9l-5-1zm13 4 5 1v11l-5-2zM25 121l8-1v9l-8 1zm15-2 6-1v10l-6 1zm17 0h8v9l-8 1zm19 1h8v8h-8z',
        fill: C.ink,
      });
      k.ink('path', { d: 'M11 164l48-4 35 3 53-5 42 9 55-4 53 4m-260 8 62-4m84 5 62-4', stroke: C.lilac, opacity: 0.8 });
      const smoke = [
        'M38 52q5-23 33-22 33 3 53-4 34-15 69-2-37-4-62 7-27 10-50 7-29-4-43 14z',
        'M65 71q15-24 52-17 31 5 55-6 35-17 95-5-44-2-75 11-30 15-69 7-38-4-58 10z',
        'M52 78q34-4 68 3 25 4 62-5 29-6 73 1l26 7q-57-6-91 2-35 8-71 0-28-7-67-8z',
      ].map((d, i) => k.ink('path', { d, fill: i === 1 ? C.haze : C.sky, 'stroke-width': 0.8 }));
      k.render = () => {
        sun.setAttribute('opacity', 1 - 0.63 * state.smog);
        smoke.forEach((s, i) => {
          s.setAttribute('opacity', state.smog * (0.96 - i * 0.12));
          k.put(s, 4 * Math.sin(state.clock * TAU + i), i * 5 * state.smog);
        });
      };
      k.loop(state, { clock: 1, duration: 8, yoyo: false, ease: 'none' });
      k.render();
      return {
        hint: 'Drag to change the smog.',
        slide: (fraction) => {
          state.smog = fraction;
          k.render();
        },
      };
    },

    'life-events'(k) {
      // A figure braces beneath a geological slab. The knees and spine fold under the added load.
      const state = { load: 0 };
      let loaded = false;
      k.ink('path', { d: 'M56 172l61-6 42 2 45-3 54 4-28 7-98-1-59 3z', fill: C.soil });
      const person = k.g();
      k.ink('path', { d: 'M-19 1l10-25-3-18 9-22 10 5 3 23 8 15 13 10-6 6-17-10-10-18-1 16-8 14z', fill: C.pine }, person);
      k.ink('path', { d: 'M-13-39l-2-24 14-16 12-4 11 7-7 10-7-2-5 11 1 15z', fill: C.coral }, person);
      k.ink('path', { d: 'M-9-63l-5-15-9-5-1-6 8 4 7 5 5 11zm20-6 13-9 6-12 4 2-5 16-14 11z', fill: C.blush }, person);
      k.ink('path', { d: 'M5-80q-6-9 1-16 9-6 15 2l2 7-5 1-1 6-6 2z', fill: C.paper }, person);
      k.node('path', { d: 'M4-89q-4-9 7-12 8-2 12 6l-9-3-4 5zm9 3 7-3-2 3z', fill: C.ink }, person);
      const stone = k.g();
      k.ink('path', { d: 'M-62-4l14-17 30-7 22 2 19-4 31 10 15 13-9 9-39 3-22-3-37 5-24-5z', fill: C.lilac }, stone);
      k.node(
        'path',
        { d: 'M-57-4l31-5 25 1 28-7 23 4-30-1-19 7-34-1zm16-10 23-7 15 1-18 3zm46 14 30-4 18 2-21 2z', fill: C.ink },
        stone
      );
      k.render = () => {
        k.put(person, 152, 167, -state.load * 6, 1, 1 - state.load * 0.17);
        k.put(stone, 156 - state.load * 5, 45 + state.load * 34, 3 - state.load * 7);
      };
      k.render();
      return {
        hint: 'Tap to lower or lift the weight.',
        tap: () => {
          loaded = !loaded;
          k.tween(state, { load: loaded ? 1 : 0, duration: 0.9, ease: 'power2.inOut' });
        },
      };
    },

    development(k) {
      // Five freestanding silhouettes form a single accordion-fold paper frieze.
      const state = { age: 0.3 };
      const names = ['womb', 'child', 'teen', 'adult', 'elder'];
      const bodies = [
        'M-17-20q-4-16 7-25 16-10 27 2 11 12 4 25-8 13-21 11-11-2-17-13zm11-6q1 7 9 5l4-3q4 6-1 8-7 3-10-4l-3 3q4 10 14 5 10-6 2-17 1-7-6-9-9-1-9 12z',
        'M-9 0l6-18-5-7 5-12-5-9 4-2 7 7 5-3 8-2 7-5 3 3-7 9-10 4 5 12-6 3-1 12-6 10-4-2 5-13-3-7-4 9-6 8zM-1-47q-5-6 1-10 5-4 9 1l2 5-5 6z',
        'M-12 0l2-22-3-16 5-25 11-4 7 7 5 16 7 3-3 4-11-4-5-12-1 14 5 17-2 22-6 1-1-20-4-11-2 15-3 16zM-3-67q-5-11 0-16l9-1 4 4 1 6-4 7-4 2z',
        'M-13 0l4-29-2-19 1-30 9-5 10 4 6 25 8 8-3 4-12-8-4-15-1 18 5 21 9 22-6 3-12-23-4-10-3 21-1 11zM-4-85q-6-9-1-17 8-6 14 0l2 8-5 8-5 3z',
        'M-12 1l2-23-1-18 2-24 10-10 12 3 2 8-8 8 5 13 9 2 5-5 4 4-8 8-15-3-4-4 3 14-1 26-6 1-2-22-2-11-1 18-1 15zM4-76q-3-11 3-15 9-5 15 3l2 6-4 2-3 8-7-1zM23-34q4-6 7 0l2 34-3 1-2-33-2 2z',
      ];
      const figures = names.map((name, i) => {
        const g = k.g();
        k.ink('path', { d: bodies[i], fill: [C.blush, C.sun, C.lilac, C.jade, C.coral][i], 'fill-rule': 'evenodd' }, g);
        if (i > 0)
          k.ink(
            'path',
            {
              d: ['', 'M0-29l6-5m-6 13 5 1', 'M-6-49l5-8m3 32 2 10', 'M-6-44l6-18m-5 34 4-11', 'M-5-54l9-10m-9 22 6-9'][i],
              stroke: C.ink,
              'stroke-width': 1.3,
            },
            g
          );
        return { g, label: k.label(38 + i * 60, 174, name) };
      });
      k.ink('path', { d: 'M15 151l45-4 54 3 56-3 63 2 69-3', stroke: C.paper, 'stroke-width': 1.1 });
      const cursor = k.ink('path', { d: 'M-5 0l6-7 5 7z', fill: C.paper });
      k.render = () => {
        figures.forEach(({ g, label }, i) => {
          const weight = clamp(1 - Math.abs(i - state.age * 4), 0, 1);
          k.put(g, 38 + i * 60, 142, 0, 0.81 + 0.19 * weight);
          g.setAttribute('opacity', 0.66 + 0.34 * weight);
          label.setAttribute('font-weight', weight > 0.5 ? 700 : 400);
        });
        k.put(cursor, 38 + state.age * 240, 157);
      };
      k.render();
      return {
        hint: 'Drag through a lifetime.',
        slide: (fraction) => {
          state.age = fraction;
          k.render();
        },
      };
    },

    'early-life'(k) {
      // A poppy shown above and below ground. Its roots hold while wind bends the flowering stem.
      const state = { storm: 0 };
      let stormy = false;
      k.ink('path', { d: 'M39 152l36-6 27 3 47-5 45 4 39-2 48 7-22 8-62-2-26 10-29-7-59 2z', fill: C.soil });
      k.ink('path', {
        d: 'M153 145q4 24-19 40m19-33-23 13-16 2m40-10 21 18 12 2m-32-13-3 19m6-19 9 16',
        stroke: C.sun,
        'stroke-width': 1.15,
      });
      const sun = k.ink('path', { d: 'M238 45q-9-16 4-26 14-9 24 3 9 12-1 23-13 14-27 0z', fill: C.sun });
      const plant = k.g();
      k.ink('path', { d: 'M0 0q1-34-4-54-4-20 1-48M-1-20q-15-31-39-36m38 23q18-20 35-43', stroke: C.jade, 'stroke-width': 2.8 }, plant);
      k.ink(
        'path',
        {
          d: 'M-5-26q-21-5-37-15l8-1-13-10 10 1-10-10q23 2 31 16l-1-8q10 10 12 27zm6-9q4-25 19-38l-2 9 11-13-2 14 9-7q-4 23-34 35z',
          fill: C.pine,
        },
        plant
      );
      k.ink('path', { d: 'M-6-100q-22 0-28-15-1-12 9-14l14 3 1-10 12-1q12 4 13 16 10-6 17 2 3 15-12 20l-14 3z', fill: C.coral }, plant);
      k.ink('path', { d: 'M-2-102q-15-6-16-18 10-11 20 2l4 10q5-13 14-15l2 12-14 11z', fill: C.blush }, plant);
      k.node('path', { d: 'M-11-103q10-9 19-3l1 5-8 4-11-3z', fill: C.ink }, plant);
      const cloud = k.ink('path', { d: 'M-52 4q6-14 18-13l9-9 15 2 16-9q16 0 23 14 17-4 25 9l-10 6-23-1-23 5-25-3z', fill: C.haze });
      const rain = k.ink('path', {
        d: 'M-39 6l-12 17m30-13-16 24m35-29-20 34m38-28-12 20m28-25-14 23m-57 30-10 15m30-22-12 22m29-21-10 18',
        stroke: C.sky,
        'stroke-width': 2,
      });
      k.render = () => {
        k.put(plant, 153, 149, state.storm * 18);
        k.put(cloud, lerp(64, 163, state.storm), 33, -4, 0.6 + 0.5 * state.storm);
        k.put(rain, 155, 48);
        rain.setAttribute('opacity', state.storm);
        sun.setAttribute('opacity', 1 - state.storm * 0.68);
      };
      k.render();
      return {
        hint: 'Tap to bring or clear the storm.',
        tap: () => {
          stormy = !stormy;
          k.tween(state, { storm: stormy ? 1 : 0, duration: 1.15, ease: 'sine.inOut' });
        },
      };
    },

    prenatal(k) {
      // A sliced oval of tissue, engraved as nested contours with a branching placenta on one side.
      const state = { clock: 0, impulse: 0 };
      let selected = 0;
      k.ink('path', { d: 'M107 154q-30-31-24-69 4-40 46-54 42-19 78 8 35 25 29 69-7 45-45 63-46 22-84-17z', fill: C.lilac });
      k.ink('path', { d: 'M111 144q-26-30-16-63 7-29 37-41 37-15 67 7 29 22 25 60-7 35-39 50-42 20-74-13z', fill: C.blush });
      k.node('path', { d: 'M177 39q31 0 44 31 9 21 0 50l-5 3 1-20-10-12-2-15-12-7-3-15z', fill: C.coral });
      k.ink('path', {
        d: 'M178 44q30 16 38 60m-11-29-7-13-6-4m17 24 1-15m3 27-9-12m14 22 2-14M94 111q1 29 27 43m15 7 15 3',
        stroke: C.ink,
        'stroke-width': 1.3,
      });
      k.ink('path', { d: 'M212 89q-4 18-15 22-13 5-8 15 3 8 10 0 2-7-8-7l-21 4', stroke: C.coral, 'stroke-width': 3 });
      const fetus = k.g();
      k.ink(
        'path',
        {
          d: 'M-26-12q-10-15-2-27 9-16 28-14 17 2 18 17l-2 13 6 9q20 13 15 32-6 17-23 24-20 8-37-1l-11-14q-1-6 6-7l13 11q12 5 20-1l-14-2-11-12q-1-6 5-7l15 10 8-4-8-12-11 3-8-3q-3-4 2-6l12-3-7-7-7 1-8-3z',
          fill: C.paper,
        },
        fetus
      );
      k.node('path', { d: 'M-23-24q8-4 12 0-7 4-12 0zm-2 8 6 2-6 1zm26-13q7-2 5 5l-4 2 3-5z', fill: C.ink }, fetus);
      k.ink('path', { d: 'M18 1q14 6 10 17m-3 7q-9 8-22 7', stroke: C.ink, 'stroke-width': 1.2 }, fetus);
      const pulse = k.ink('path', { d: 'M97 136q-18-31-9-56m9-17 7-10', stroke: C.paper, 'stroke-width': 3.2 });
      const sites = [
        [61, 69],
        [113, 18],
        [236, 29],
        [264, 123],
        [64, 150],
      ];
      const signals = sites.map((_, i) => {
        const signal = k.g();
        k.ink('path', { d: 'M-12 2l8-3 1-10 5 8 9-5-4 9 8 4-11 1-3 8-4-8-8 2z', fill: i % 2 ? C.sun : C.jade }, signal);
        return signal;
      });
      k.render = () => {
        signals.forEach((g, i) => {
          const [x, y] = sites[i];
          const t = i === selected ? state.impulse * 0.27 : 0;
          k.put(g, lerp(x, 160, t), lerp(y, 100, t), Math.sin(state.clock * TAU + i) * 10);
        });
        k.put(fetus, 154, 107, state.impulse * 5, 0.89);
        pulse.setAttribute('opacity', state.impulse);
      };
      k.loop(state, { clock: 1, duration: 8, ease: 'none', yoyo: false });
      k.render();
      return {
        hint: 'Tap an outside signal.',
        points: sites,
        tap: (x, y) => {
          selected = sites.reduce(
            (best, p, i) => (Math.hypot(p[0] - x, p[1] - y) < Math.hypot(sites[best][0] - x, sites[best][1] - y) ? i : best),
            0
          );
          if (k.animate) {
            k.tween(state, { impulse: 1, duration: 0.34, onComplete: () => k.tween(state, { impulse: 0, duration: 0.85 }) });
          } else {
            state.impulse = state.impulse ? 0 : 1;
            k.render();
          }
        },
      };
    },

    teens(k) {
      // Three cut-paper school photographs double as discrete age stops. Only measured values are printed.
      const ages = [14, 18, 25];
      const shares = [34.6, 48.4, 62.5];
      const state = { position: 0 };
      let chosen = 0;
      const plates = ages.map((age, i) => {
        const g = k.g();
        k.ink('path', { d: 'M-35-23l64-3 6 4-2 59-66 3-3-7z', fill: [C.jade, C.coral, C.lilac][i] }, g);
        k.put(k.portrait(27, C.paper, [9, 15, 4][i], g), 0, 0);
        k.ink('path', { d: 'M-31 25l61-2', stroke: C.ink, 'stroke-width': 1 }, g);
        k.label(0, 35, String(age), { fill: C.ink, 'font-size': 11, 'font-weight': 700 }, g);
        return g;
      });
      const reading = k.label(160, 34, '', { 'font-family': 'Fraunces, Georgia, serif', 'font-size': 28, 'font-weight': 600 });
      const caption = k.label(160, 54, '', { 'font-size': 10 });
      const cursor = k.ink('path', { d: 'M-11 0l11-6 12 6-10-2z', fill: C.sun });
      k.render = () => {
        plates.forEach((plate, i) => {
          const weight = clamp(1 - Math.abs(i - state.position), 0, 1);
          k.put(plate, 70 + i * 90, 112 - weight * 6, [-6, 3, -4][i] * (1 - weight), 0.91 + 0.14 * weight);
          plate.setAttribute('opacity', 0.73 + 0.27 * weight);
        });
        k.put(cursor, 70 + state.position * 90, 168);
        reading.textContent = shares[chosen].toFixed(1) + ' %';
        caption.textContent = 'of mental disorders have begun by age ' + ages[chosen];
      };
      const go = (i) => {
        chosen = i;
        k.tween(state, { position: i, duration: 0.45 });
      };
      k.render();
      return {
        hint: 'Choose age 14, 18 or 25.',
        points: ages.map((_, i) => [70 + i * 90, 116]),
        tap: (x) => go(clamp(Math.round((x - 70) / 90), 0, 2)),
        slide: (fraction) => {
          const i = clamp(Math.round((fraction * W - 70) / 90), 0, 2);
          if (i !== chosen) go(i);
        },
      };
    },

    // ---- aging -----------------------------------------------------------------------------------------
    aging(k) {
      // A seated reader turns the translucent leaves of an album of later life.
      const state = { page: 0 };
      const path = (d, fill, parent) => k.ink('path', { d, fill }, parent);
      path('M17 160Q65 147 123 161L143 183 32 180Z', C.plum);
      path('M43 149L42 116Q40 90 61 81L81 75 105 85Q122 96 128 120L107 140 95 170 52 172Z', C.jade);
      path('M63 81L68 62 84 54 89 76 101 84 86 99Z', C.blush);
      path('M58 44Q56 25 77 22Q98 18 105 38L104 49 111 57 104 60Q102 74 92 77L78 72 69 60Z', C.paper);
      path('M57 55Q44 54 44 43Q36 34 48 30Q46 18 61 20Q70 9 81 17Q99 13 103 34Q90 26 82 32Q84 39 74 41L71 53 65 48 64 61Z', C.sky);
      k.ink('path', {
        d: 'M88 46q7-4 14-1m-13 2q6 4 11 0m-9 5 7-2m-5 15 9-3M64 30l-11 5m23-12-9 4m15-3-7 4M54 104l10 14 25 1m-37 5 12 9',
        stroke: C.ink,
      });
      path('M71 113Q80 127 96 128L127 102 132 108 108 140Q90 153 68 134Z', C.coral);
      // Three oddly cut photographic sheets retain their own edges when selected.
      const sheets = [];
      const scenes = [
        ['M-29 19V-10H-10V1H4V-19H25V21ZM-22-3h5v5h-5zm33-8h6v7h-6z', 'chronic illness'],
        ['M-34 20Q-21-9-12 5Q-17-19 0-23Q19-24 13-7Q32-16 31 2Q24 17 2 17L-8 26Z', 'cognitive changes'],
        ['M-24 20L-18 2-17-17-11-18-10-2 14-3 15-24 21-25 20 1 11 3 16 24 11 24 5 5-10 5-17 22Z', 'bereavement'],
      ];
      scenes.forEach(([drawing], i) => {
        const sheet = k.g();
        path('M-42-34L40-38 44 32-37 38Z', [C.lilac, C.blush, C.sun][i], sheet);
        k.node('path', { d: drawing, fill: C.ink, 'fill-rule': 'evenodd' }, sheet);
        sheets.push(sheet);
      });
      const caption = k.label(212, 177, 'chronic illness');
      let selected = 0;
      k.render = () =>
        sheets.forEach((g, i) => {
          const distance = Math.abs(i - state.page);
          k.put(g, 174 + i * 26, 95 + i * 2 - 18 * Math.max(0, 1 - distance), -14 + i * 10, 1 - 0.13 * Math.min(distance, 2));
          g.setAttribute('opacity', 1 - 0.41 * Math.min(distance, 1.5));
        });
      const select = (i) => {
        selected = i;
        sheets[i].parentNode.appendChild(sheets[i]);
        caption.textContent = scenes[i][1];
        k.tween(state, { page: i });
      };
      select(0);
      return {
        hint: 'Turn a page in the album.',
        points: [
          [168, 88],
          [206, 88],
          [244, 88],
        ],
        tap: (x) => select(x < 157 ? (selected + 1) % 3 : clamp(Math.round((x - 168) / 38), 0, 2)),
        slide: (f) => select(Math.round(f * 2)),
      };
    },

    lifestyle(k) {
      // A four-panel folding screen holds a different object from everyday life.
      const colours = [C.jade, C.lilac, C.sun, C.sky];
      const names = ['diet', 'sleep', 'movement', 'substance use'];
      const pictures = [
        'M-17 0Q-14 28 9 24Q22 20 22 0ZM-9-2Q-22-13-14-23Q-6-15-9-2ZM-3-4Q-4-25 12-29Q14-13-3-4ZM4-3Q12-17 24-16Q20-5 4-3Z',
        'M12-28Q-9-30-18-11Q-29 12-8 23Q12 32 25 10Q11 19 1 8Q-12-8 12-28ZM23-26L25-18 33-16 25-13 23-5 21-13 14-16 21-18Z',
        'M-26 8L-11 5-7-17 3-21 7-4 14 2 26 7Q34 16 21 20L-19 20Q-27 21-26 8ZM-12 11L-13 14 18 14 22 10Z',
        'M-14-23L7-27 10-18 4-15 9-6 16-2 21 17Q23 24 16 25L-5 29Q-10 29-11 24L-16 5-11-6-12-14-16-15ZM-10 4L-6 17 13 12 10 0Z',
      ];
      const state = { spot: 0 };
      const panels = names.map((name, i) => {
        const g = k.g();
        k.ink('path', { d: 'M-31-58L29-52 31 48-30 58Z', fill: colours[i] }, g);
        k.node('path', { d: pictures[i], fill: C.ink, 'fill-rule': 'evenodd' }, g);
        k.ink('path', { d: 'M-22 40l12 2m4 0 11 1m6-1 6 1', stroke: C.ink, opacity: 0.6 }, g);
        return g;
      });
      const caption = k.label(160, 179, names[0]);
      k.render = () =>
        panels.forEach((g, i) => {
          const lift = Math.max(0, 1 - Math.abs(i - state.spot));
          k.put(g, 54 + i * 70, 100 - lift * 14, (i % 2 ? 4 : -5) + lift * 2, 0.93 + lift * 0.08);
        });
      const pick = (i) => {
        caption.textContent = names[i];
        k.tween(state, { spot: i });
      };
      k.render();
      return {
        hint: 'Choose a panel of the folding screen.',
        points: panels.map((_, i) => [54 + i * 70, 95]),
        tap: (x) => pick(clamp(Math.round((x - 54) / 70), 0, 3)),
        slide: (f) => pick(Math.round(f * 3)),
      };
    },

    nutrition(k) {
      // A Mediterranean still life: the arm of the serving spoon moves between foods.
      const food = (d, fill, parent) => k.ink('path', { d, fill }, parent);
      food('M19 143L122 86 302 124 237 175 97 177Z', C.lilac);
      k.ink('path', { d: 'M35 145l71 21m-43-32 81 34m82-12 58-26m-68 20 51-25', stroke: C.plum });
      food('M62 112L63 70 73 58 74 26 92 25 95 58 106 71 110 110Q91 123 62 112Z', C.jade);
      food('M70 27L94 24 96 32 70 35Z', C.sun);
      food('M63 78L105 75 107 99 63 102Z', C.paper);
      k.ink('path', { d: 'M72 96Q90 90 98 80m-14 11-2-9m5 7 9-1', stroke: C.pine, 'stroke-width': 2.5 });
      food('M86 132Q102 105 161 105Q214 99 254 121Q270 140 224 151Q127 171 86 140Z', C.sky);
      k.ink('path', { d: 'M102 135Q159 150 237 129', stroke: C.pine });
      food('M111 130Q139 101 178 122L193 114 193 135 177 130Q140 147 111 130Z', C.paper);
      k.node('circle', { cx: 126, cy: 125, r: 2.5, fill: C.ink });
      k.ink('path', { d: 'M134 119q5 7 0 13m9-14 6 9m2-10 8 8m-31 6 4-2', stroke: C.ink });
      food('M195 86Q191 72 202 66Q216 59 225 71Q238 69 241 81Q243 94 230 101Q209 109 197 99Z', C.coral);
      food('M216 72l-12-10 12 5 5-11 1 10 13-5-9 10 8 6-14-4-9 4z', C.pine);
      food('M233 131Q240 105 270 107Q278 129 259 142Q244 145 233 131Z', C.sun);
      k.ink('path', { d: 'M239 130l26-17-6 18m6-18-12 24', stroke: C.soil });
      const spoon = k.g();
      food('M-2-2Q-11-4-12-13Q-12-24-4-22Q5-20 5-12L4-5 27 33Q29 39 24 36Z', C.paper, spoon);
      const positions = [
        [83, 72],
        [136, 115],
        [213, 87],
        [254, 120],
      ];
      const labels = ['olive oil', 'fish', 'tomato', 'lemon'];
      const caption = k.label(160, 193, labels[0]);
      const state = { x: 83, y: 72 };
      let chosen = 0;
      k.render = () => k.put(spoon, state.x + 16, state.y - 16, -29, 0.72);
      const pick = (i) => {
        chosen = i;
        caption.textContent = labels[i];
        k.tween(state, { x: positions[i][0], y: positions[i][1], duration: 0.4 });
      };
      k.render();
      return {
        hint: 'Touch a food in the still life.',
        points: positions,
        tap: (x, y) =>
          pick(
            positions.reduce(
              (best, p, i) => (Math.hypot(p[0] - x, p[1] - y) < Math.hypot(positions[best][0] - x, positions[best][1] - y) ? i : best),
              chosen
            )
          ),
        slide: (f) => pick(Math.round(f * 3)),
      };
    },

    sleep(k) {
      // A single, oversized eye lives in the dark folds of a pillow.
      const state = { open: 0.75 };
      let awake = true;
      k.ink('path', { d: 'M20 111L52 48 112 39 155 43 213 27 292 57 276 140 231 157 163 145 88 168 26 142Z', fill: C.lilac });
      k.ink('path', {
        d: 'M32 130l28-28-12 34m14-79 19 12m156-21 24 8-20 4m17 79 15-14m-184 23 28-14',
        stroke: C.plum,
        'stroke-width': 2,
      });
      const aperture = k.g();
      k.ink('path', { d: 'M-89 2Q-45-35-9-32Q38-36 88-5Q47 27 9 31Q-43 41-89 2Z', fill: C.ink }, aperture);
      k.ink('path', { d: 'M4-27Q-22-15-15 5Q-8 22 14 14Q2 33-18 23Q-39 14-32-7Q-25-24 4-27Z', fill: C.sun }, aperture);
      k.node(
        'path',
        { d: 'M30-18l2 5 5 1-5 2-1 6-2-5-5-1 5-2zm21 13 1 3 4 1-4 1-1 4-1-4-4-1 4-1zM6 4l1 3 4 1-4 1-1 4-1-4-4-1 4-1z', fill: C.paper },
        aperture
      );
      const lid = k.ink('path', { d: 'M70 98Q151 132 248 89', 'stroke-width': 4, stroke: C.ink });
      const lashes = k.ink('path', {
        d: 'M81 105l-7 9m22-4-7 13m26-8-4 13m26-9-2 14m28-16 2 13m19-18 6 14m14-20 7 11m14-19 8 9',
        stroke: C.ink,
        'stroke-width': 2.3,
      });
      const caption = k.label(160, 184, 'awake at night');
      k.render = () => {
        k.put(aperture, 159, 94, 0, 1, Math.max(0.03, state.open));
        lid.setAttribute('opacity', 1 - state.open);
        lashes.setAttribute('opacity', 1 - 0.7 * state.open);
      };
      const select = (value) => {
        awake = value;
        caption.textContent = awake ? 'awake at night' : 'resting';
        k.tween(state, { open: awake ? 1 : 0, duration: 0.65 });
      };
      k.render();
      return {
        hint: 'Tap the eyelid to close or open it.',
        points: [
          [100, 100],
          [220, 100],
        ],
        tap: () => select(!awake),
        slide: (f) => select(f >= 0.5),
      };
    },

    activity(k) {
      // A cyclist traverses an etched hillside. Leg joints track the actual pedals.
      const state = { travel: 0.28 };
      k.ink('path', { d: 'M13 136Q83 77 143 114Q215 51 310 105L307 146Q205 127 136 153Q62 174 14 159Z', fill: C.pine });
      k.ink('path', { d: 'M9 160Q86 146 152 156Q230 169 309 140L310 152Q240 180 152 169Q86 162 12 174Z', fill: C.sun });
      k.ink('path', { d: 'M46 135l10-6m7 1 10-6m156-22 19-4m-12 9 13-4m-90 48 10-3', stroke: C.ink });
      const rider = k.g();
      const wheels = [];
      for (const x of [-35, 36]) {
        const wheel = k.g(rider);
        k.ink('circle', { r: 23, fill: C.paper, 'stroke-width': 3.5 }, wheel);
        k.ink('circle', { r: 19, stroke: C.pine }, wheel);
        k.ink('path', { d: 'M-20 0h40M0-20v40M-14-14l28 28m-28 0 28-28', stroke: C.ink, 'stroke-width': 1 }, wheel);
        wheels.push([wheel, x]);
      }
      k.ink(
        'path',
        { d: 'M-35 0L-16-25 0 0-35 0M-16-25l42-4L0 0m36 0L24-39l-8 1m-32 13-5-9', stroke: C.coral, 'stroke-width': 4.5 },
        rider
      );
      k.ink('path', { d: 'M-31-34l17-1', stroke: C.ink, 'stroke-width': 4 }, rider);
      const farLeg = k.ink('path', { stroke: C.plum, 'stroke-width': 6 }, rider);
      k.ink('path', { d: 'M-24-37Q-24-51-13-61L-3-76 9-70 9-59-5-41-12-31Z', fill: C.coral }, rider);
      k.ink('path', { d: 'M-2-71l5-12-2-5Q0-97 8-99Q18-99 21-91L20-86 23-82 18-82 16-75 10-76 8-69Z', fill: C.paper }, rider);
      k.ink('path', { d: 'M-2-88Q-5-99 8-102Q20-103 24-93l-11-2-7 5z', fill: C.jade }, rider);
      k.ink('path', { d: 'M1-68L8-50 23-40', stroke: C.blush, 'stroke-width': 5.5 }, rider);
      const nearLeg = k.ink('path', { stroke: C.ink, 'stroke-width': 7 }, rider);
      k.render = () => {
        const t = state.travel;
        const angle = t * TAU * 2;
        k.put(rider, 79 + t * 162, 133 + 3 * Math.sin(t * TAU));
        wheels.forEach(([wheel, x]) => k.put(wheel, x, 0, t * 460));
        [farLeg, nearLeg].forEach((leg, i) => {
          const a = angle + i * Math.PI,
            px = 9 * Math.cos(a),
            py = 9 * Math.sin(a);
          leg.setAttribute('d', `M-17-34L${-1 + 7 * Math.cos(a - 0.8)} ${-21 + 5 * Math.sin(a - 0.8)}L${px} ${py}l6 1`);
        });
      };
      const go = (f) => {
        k.tween(state, { travel: f, duration: 0.72 });
      };
      k.render();
      return {
        hint: 'Drag the cyclist along the path.',
        points: [
          [79, 125],
          [160, 125],
          [241, 125],
        ],
        tap: (x) => go(clamp(Math.round((x - 79) / 81), 0, 2) / 2),
        slide: go,
      };
    },

    'substance-use'(k) {
      // The specimen label flips between the two study groups. Only measured endpoints appear.
      const sheet = k.g();
      const plant = k.g(sheet);
      const leaf =
        'M0 0L-5-8-4-12-9-16-8-19-13-24-12-28-15-33-14-36-16-43-14-45-12-56-6-50-5-46-1-43-2-39 2-34 1-30 5-25 4-21 7-16 6-11 7-7Z';
      [
        [-57, 0.68],
        [-29, 0.9],
        [0, 1.13],
        [33, 0.88],
        [65, 0.64],
      ].forEach(([angle, size]) => {
        const blade = k.g(plant);
        k.ink('path', { d: leaf, fill: C.pine }, blade);
        k.ink('path', { d: 'M1-3Q-2-25-12-51m8 30-7-7m5-2 2-5', stroke: C.ink, 'stroke-width': 1 }, blade);
        k.put(blade, 0, 0, angle, size);
      });
      k.ink('path', { d: 'M0-3Q0 22-11 41', stroke: C.ink, 'stroke-width': 2.6 }, plant);
      k.put(plant, 139, 112, 8, 1.12);
      k.ink('path', { d: 'M117 129l22 4-3 8-22-5ZM125 76l16 2-1 6-16-2Z', fill: C.sun }, sheet);
      const tag = k.g();
      k.ink('path', { d: 'M-46-21L38-19 46-9 42 21-45 19Z', fill: C.blush }, tag);
      const ratio = k.label(0, 10, '1×', { fill: C.ink, 'font-size': 26, 'font-weight': 700 }, tag);
      const caption = k.label(160, 188, 'Odds of psychosis · non-users');
      let heavy = false;
      const state = { turn: 0 };
      k.render = () => {
        k.put(tag, 222, 115, -7 + state.turn * 13, 1, 1 - 0.33 * Math.sin(state.turn * Math.PI));
        ratio.textContent = state.turn < 0.5 ? '1×' : '3.9×';
      };
      const select = (value) => {
        heavy = value;
        caption.textContent = heavy ? 'Odds of psychosis · heaviest users' : 'Odds of psychosis · non-users';
        k.tween(state, { turn: heavy ? 1 : 0, duration: 0.55 });
      };
      k.render();
      return {
        hint: 'Turn the specimen label to compare groups.',
        points: [
          [105, 110],
          [221, 110],
        ],
        tap: () => select(!heavy),
        slide: (f) => select(f >= 0.5),
      };
    },
  };

  window.FactorSketch = FactorSketch;
  window.FACTOR_SCENES = SCENES;
})();
