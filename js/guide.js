/**
 * guide.js - the "field guide" chapter: dopamine pathways, the addiction cycle, schizophrenia.
 *
 * WHAT IT IS
 *   Three interactive pieces, purely informative:
 *     1. MAP     a side view of the brain drawn on a canvas. Dopamine cells sit in the
 *                midbrain and send fibres to three places; marbles travel along them.
 *                Picking a place (click, tap or keyboard) shows what is known about it.
 *     2. CYCLE   the three stages of the addiction cycle as a ring. The highlight walks
 *                from one stage to the next by itself; picking a stage stops the walk and
 *                shows its card.
 *     3. FIGURES numbers from single studies, counted up when they come into view.
 *
 * WHERE THE CONTENT LIVES
 *   All of it is written in index.html: the captions are ordinary paragraphs and the
 *   buttons are links to them. Without JavaScript, or with reduced motion, every caption
 *   is visible and the page reads as a plain document. This file only turns that list
 *   into "one card at a time" and draws the two animated pictures.
 *
 * WHAT IT DOES NOT SAY
 *   The map is a diagram, not an anatomical atlas: the shapes are drawn by hand and the
 *   positions are schematic. The travelling marbles stand for signalling, not for a
 *   measured quantity. Every figure belongs to one study of one population, quoted in its
 *   own unit, and none of them predicts anything about one person.
 *
 * It starts itself on the window "load" event, after js/main.js has decided whether
 * animation is allowed (class "motion" on <html>).
 */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // PARAMETERS (safe to change)
  // --------------------------------------------------------------------------
  const CONFIG = {
    map: {
      travel: 0.17,         // fraction of a pathway crossed per second by a travelling marble
      marbles: 7,           // travelling marbles per pathway
      radius: 0.0135,       // radius of a travelling marble, fraction of the canvas side
      node: 0.052,          // radius of a target region, fraction of the canvas side
      source: 0.044,        // radius of the midbrain source
      glow: 0.5,            // how much a picked pathway brightens (0 = no change)
      dim: 0.26,            // opacity of the pathways that are not picked
      sway: 0.5,            // seconds of the slow breathing of the source
      colours: {
        outline: '#f6efe2',
        pathway: '#ffc531',
        accumbens: '#ff5436',
        cortex: '#12a58c',
        striatum: '#c8b8ff',
        source: '#ffc531',
      },
    },
    cycle: {
      dwell: 5.2,           // seconds a stage keeps the highlight when nobody has picked one
      spin: 0.9,            // seconds the highlight takes to travel to the next stage
      radius: 0.37,         // radius of the ring, fraction of the smaller side
    },
    countUp: 0.9,           // seconds a figure takes to count up
    stagger: 0.05,          // seconds between the lines of a card as they come in
    rise: 14,               // pixels the lines of a card travel as they come in
  };

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const gsap = window.gsap;

  // --------------------------------------------------------------------------
  // 1. THE MAP: where dopamine cells send their fibres
  // --------------------------------------------------------------------------
  /**
   * A schematic side view of the brain, drawn on a canvas.
   * Shapes are given in fractions of the canvas side, so the drawing follows any size.
   */
  class PathwayMap {
    /**
     * @param {HTMLElement} element  wrapper holding the <canvas>
     * @param {{onPick?: function(string)}} options
     */
    constructor(element, options = {}) {
      this.element = element;
      this.canvas = element.querySelector('canvas');
      this.context = this.canvas.getContext('2d');
      this.onPick = options.onPick || (() => {});
      this.active = false;
      this.time = 0;
      this.picked = null;          // key of the region in the card, null = show them all
      this.hover = null;
      this.tick = this.tick.bind(this);

      // the source: dopamine cell bodies in the midbrain
      this.source = { x: 0.565, y: 0.585, label: 'midbrain', where: 'right' };
      // the three targets and the pathway that reaches each of them.
      // curve: one control point per pathway, in the same fractions.
      this.targets = [
        { key: 'accumbens', x: 0.375, y: 0.575, cx: 0.47, cy: 0.64, label: 'ventral striatum', colour: 'accumbens', where: 'below' },
        { key: 'cortex', x: 0.255, y: 0.405, cx: 0.34, cy: 0.50, label: 'prefrontal cortex', colour: 'cortex', where: 'above' },
        { key: 'striatum', x: 0.435, y: 0.375, cx: 0.52, cy: 0.46, label: 'dorsal striatum', colour: 'striatum', where: 'right' },
      ];
      // one travelling marble per step of the journey, spread along the pathway
      this.targets.forEach((target) => { target.phase = Math.random(); });

      this.canvas.addEventListener('pointermove', (event) => {
        const at = this.locate(event);
        const found = this.regionAt(at.x, at.y);
        if (found !== this.hover) {
          this.hover = found;
          this.canvas.classList.toggle('is-over', Boolean(found));
          if (!this.active) this.draw();
        }
      });
      this.canvas.addEventListener('pointerleave', () => { this.hover = null; this.canvas.classList.remove('is-over'); });
      this.canvas.addEventListener('click', (event) => {
        const at = this.locate(event);
        const found = this.regionAt(at.x, at.y);
        if (found) this.pick(found.key);
      });

      let resizeTimer = 0;
      window.addEventListener('resize', () => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => { this.measure(); this.draw(); }, 200);
      });
      this.measure();
      this.draw();
    }

    /** Size the canvas to its box, at the pixel density of the screen. */
    measure() {
      const box = this.canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      this.size = Math.max(200, box.width);
      this.height = Math.max(160, box.height);
      this.canvas.width = Math.round(this.size * ratio);
      this.canvas.height = Math.round(this.height * ratio);
      this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    }

    /** Pointer position in canvas pixels. */
    locate(event) {
      const box = this.canvas.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    }

    /** The region under a point, or null. The midbrain source counts as a region too. */
    regionAt(x, y) {
      const side = this.size;
      const near = (target, radius) => Math.hypot(x - target.x * side, y - target.y * this.height) < radius * side * 1.25;
      const found = this.targets.find((target) => near(target, CONFIG.map.node));
      if (found) return found;
      return near(this.source, CONFIG.map.source) ? { key: 'source', label: this.source.label } : null;
    }

    /** Show one region (or null for the whole map). */
    pick(key) {
      this.picked = this.picked === key ? null : key;
      this.onPick(this.picked);
      if (!this.active) this.draw();
    }

    setActive(active) {
      if (active === this.active || !gsap) return;
      this.active = active;
      if (active) gsap.ticker.add(this.tick); else gsap.ticker.remove(this.tick);
    }

    tick(time, delta) {
      this.time += Math.min(0.05, (delta || 16.7) / 1000);
      this.draw();
    }

    /** A point and the direction of travel at a position (0 to 1) along a quadratic curve. */
    along(target, position) {
      const side = this.size;
      const tall = this.height;
      const x0 = this.source.x * side;
      const y0 = this.source.y * tall;
      const x1 = target.cx * side;
      const y1 = target.cy * tall;
      const x2 = target.x * side;
      const y2 = target.y * tall;
      const inverse = 1 - position;
      return {
        x: inverse * inverse * x0 + 2 * inverse * position * x1 + position * position * x2,
        y: inverse * inverse * y0 + 2 * inverse * position * y1 + position * position * y2,
      };
    }

    draw() {
      const { context } = this;
      const side = this.size;
      const tall = this.height;
      const colours = CONFIG.map.colours;
      context.clearRect(0, 0, side, tall);

      // ---- the brain, seen from the side, facing left: a diagram, not an atlas ----------
      const px = (fx, fy) => [side * fx, tall * fy];
      context.save();
      context.strokeStyle = colours.outline;
      context.lineJoin = 'round';
      context.lineCap = 'round';
      context.lineWidth = Math.max(1.5, side * 0.0045);
      context.globalAlpha = 0.55;
      context.beginPath();                                  // the cortex
      context.moveTo(...px(0.20, 0.56));
      context.bezierCurveTo(...px(0.15, 0.30), ...px(0.38, 0.11), ...px(0.58, 0.13));
      context.bezierCurveTo(...px(0.79, 0.15), ...px(0.88, 0.34), ...px(0.83, 0.50));
      context.bezierCurveTo(...px(0.79, 0.60), ...px(0.72, 0.63), ...px(0.62, 0.63));
      context.bezierCurveTo(...px(0.44, 0.67), ...px(0.27, 0.66), ...px(0.20, 0.56));
      context.closePath();
      context.stroke();
      context.globalAlpha = 0.3;
      context.beginPath();                                  // the fold between the two lobes
      context.moveTo(...px(0.26, 0.42));
      context.bezierCurveTo(...px(0.42, 0.28), ...px(0.62, 0.28), ...px(0.74, 0.40));
      context.stroke();
      context.beginPath();                                  // the cerebellum, at the back and below
      context.moveTo(...px(0.685, 0.615));
      context.bezierCurveTo(...px(0.83, 0.63), ...px(0.85, 0.78), ...px(0.70, 0.785));
      context.bezierCurveTo(...px(0.645, 0.785), ...px(0.625, 0.72), ...px(0.635, 0.655));
      context.closePath();
      context.stroke();
      context.beginPath();                                  // the stem going down
      context.moveTo(...px(0.585, 0.63));
      context.bezierCurveTo(...px(0.60, 0.76), ...px(0.60, 0.84), ...px(0.575, 0.93));
      context.stroke();
      context.restore();

      // ---- the pathways ---------------------------------------------------------------
      const highlighted = (key) => !this.picked || this.picked === key || (this.picked === 'source');
      this.targets.forEach((target) => {
        const lit = highlighted(target.key);
        const colour = colours[target.colour];
        context.save();
        context.globalAlpha = lit ? 0.85 : CONFIG.map.dim;
        context.strokeStyle = colour;
        context.lineWidth = Math.max(2, side * (lit ? 0.009 : 0.006));
        context.lineCap = 'round';
        context.beginPath();
        const start = this.along(target, 0);
        context.moveTo(start.x, start.y);
        context.quadraticCurveTo(target.cx * side, target.cy * tall, target.x * side, target.y * tall);
        context.stroke();
        context.restore();

        // travelling marbles: signalling leaving the midbrain and arriving in the region
        const count = CONFIG.map.marbles;
        for (let index = 0; index < count; index += 1) {
          const position = (this.time * CONFIG.map.travel + target.phase + index / count) % 1;
          const at = this.along(target, position);
          const fade = Math.sin(Math.PI * position);           // appears and fades at both ends
          context.globalAlpha = (lit ? 0.95 : 0.3) * fade;
          context.fillStyle = colour;
          context.beginPath();
          context.arc(at.x, at.y, side * CONFIG.map.radius * (0.7 + 0.3 * fade), 0, Math.PI * 2);
          context.fill();
        }
        context.globalAlpha = 1;
      });

      // ---- the regions ----------------------------------------------------------------
      /**
       * One label, placed on the side of its region given by `where`, with a dark halo
       * so that it stays readable over a pathway.
       */
      const label = (text, x, y, radius, where) => {
        const gap = radius + side * 0.022;
        const places = {
          below: [x, y + gap + side * 0.028, 'center'],
          above: [x, y - gap - side * 0.008, 'center'],
          left: [x - gap, y + side * 0.012, 'right'],
          right: [x + gap, y + side * 0.012, 'left'],
        };
        const [textX, textY, align] = places[where] || places.below;
        context.font = `${Math.max(10, side * 0.028)}px "JetBrains Mono", ui-monospace, monospace`;
        context.textAlign = align;
        context.lineJoin = 'round';
        context.strokeStyle = 'rgba(27,19,51,0.9)';
        context.lineWidth = Math.max(3, side * 0.012);
        context.strokeText(text, textX, textY);
        context.fillStyle = colours.outline;
        context.globalAlpha = 0.95;
        context.fillText(text, textX, textY);
        context.globalAlpha = 1;
      };
      const breathe = 1 + 0.045 * Math.sin(this.time / CONFIG.map.sway);
      this.targets.forEach((target) => {
        const lit = highlighted(target.key);
        const over = this.hover && this.hover.key === target.key;
        const x = target.x * side;
        const y = target.y * tall;
        const radius = side * CONFIG.map.node * (over ? 1.12 : 1);
        context.globalAlpha = lit ? 1 : 0.4;
        context.fillStyle = colours[target.colour];
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fill();
        if (this.picked === target.key || over) {             // a ring marks the region in the card
          context.strokeStyle = colours.outline;
          context.lineWidth = Math.max(1.5, side * 0.005);
          context.beginPath();
          context.arc(x, y, radius * 1.35, 0, Math.PI * 2);
          context.stroke();
        }
        context.globalAlpha = 1;
        label(target.label, x, y, radius, target.where);
      });
      // the source last, so that it sits on top of the pathways leaving it
      const sourceX = this.source.x * side;
      const sourceY = this.source.y * tall;
      const sourceRadius = side * CONFIG.map.source * breathe;
      context.fillStyle = colours.source;
      context.beginPath();
      context.arc(sourceX, sourceY, sourceRadius, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = colours.outline;
      context.globalAlpha = 0.8;
      context.lineWidth = Math.max(1.5, side * 0.005);
      context.beginPath();
      context.arc(sourceX, sourceY, sourceRadius * 1.3, 0, Math.PI * 2);
      context.stroke();
      context.globalAlpha = 1;
      label(this.source.label, sourceX, sourceY, sourceRadius * 1.3, this.source.where);
    }
  }

  // --------------------------------------------------------------------------
  // 2. ONE CARD AT A TIME
  // --------------------------------------------------------------------------
  /**
   * A group of cards of which only one is shown. The cards are stacked in the same grid
   * cell by the stylesheet, so the height of the page never changes when the card changes.
   */
  class CardStack {
    /**
     * @param {HTMLElement[]} cards    the cards, each carrying data-<attribute>
     * @param {string} attribute       name of that data attribute
     */
    constructor(cards, attribute) {
      this.cards = cards;
      this.attribute = attribute;
      this.current = null;
    }

    /** Show the card whose key is given; null shows the first one. */
    show(key, animate) {
      const wanted = key ? this.cards.find((card) => card.dataset[this.attribute] === key) : this.cards[0];
      if (!wanted || wanted === this.current) return;
      this.cards.forEach((card) => {
        const on = card === wanted;
        card.classList.toggle('is-on', on);
        card.setAttribute('aria-hidden', String(!on));
      });
      this.current = wanted;
      if (animate && gsap) {
        gsap.fromTo(wanted.children,
          { y: CONFIG.rise, autoAlpha: 0 },
          { y: 0, autoAlpha: 1, duration: 0.5, stagger: CONFIG.stagger, ease: 'power3.out', overwrite: true });
      }
      countUp(wanted, animate);
    }
  }

  /** Count a figure up to its value. The text in the page is already the final value. */
  function countUp(scope, animate) {
    $$('[data-guide-figure]', scope).forEach((element) => {
      const value = Number(element.dataset.guideFigure);
      const decimals = Number(element.dataset.decimals || 0);
      const suffix = element.dataset.suffix || '';
      const write = (number) => {
        const shown = decimals > 0 ? number.toFixed(decimals) : Math.round(number).toLocaleString('en-GB');
        element.textContent = `${shown}${suffix}`;
      };
      if (!animate || !gsap || !Number.isFinite(value)) { write(value); return; }
      const counter = { value: 0 };
      gsap.to(counter, { value, duration: CONFIG.countUp, ease: 'power2.out', onUpdate: () => write(counter.value), overwrite: true });
    });
  }

  // --------------------------------------------------------------------------
  // 3. THE CYCLE: three stages that pass the highlight to one another
  // --------------------------------------------------------------------------
  class StageRing {
    /**
     * @param {HTMLElement} element  the ring, holding the stage buttons
     * @param {{onPick?: function(string)}} options
     */
    constructor(element, options = {}) {
      this.element = element;
      this.onPick = options.onPick || (() => {});
      this.buttons = $$('[data-stage]', element);
      this.index = 0;
      this.held = false;          // true once the visitor has picked a stage
      this.timer = null;
      this.buttons.forEach((button, index) => {
        button.addEventListener('click', (event) => {
          event.preventDefault();
          this.held = true;
          this.stop();
          this.show(index, true);
        });
      });
      this.show(0, false);
    }

    /** Light stage number `index` and show its card. */
    show(index, animate) {
      this.index = (index + this.buttons.length) % this.buttons.length;
      this.buttons.forEach((button, number) => {
        const on = number === this.index;
        button.classList.toggle('is-on', on);
        button.setAttribute('aria-pressed', String(on));
      });
      this.onPick(this.buttons[this.index].dataset.stage, animate);
    }

    /** Walk from one stage to the next until the visitor picks one. */
    start() {
      if (this.held || this.timer) return;
      this.timer = window.setInterval(() => this.show(this.index + 1, true), CONFIG.cycle.dwell * 1000);
    }

    stop() {
      window.clearInterval(this.timer);
      this.timer = null;
    }

    setActive(active) {
      if (active) this.start(); else this.stop();
    }
  }

  // --------------------------------------------------------------------------
  // 4. START
  // --------------------------------------------------------------------------
  function start() {
    const section = $('#guide');
    if (!section) return;
    const motion = document.documentElement.classList.contains('motion') && Boolean(gsap);
    const api = {};

    // ---- the map and its captions -------------------------------------------------------
    const mapElement = $('[data-guide-map]', section);
    const mapCards = $$('[data-place]', section);
    if (mapElement && mapCards.length) {
      const stack = new CardStack(mapCards, 'place');
      if (motion) {
        mapElement.classList.add('is-live');
        section.classList.add('has-live');
        const map = new PathwayMap(mapElement, { onPick: (key) => stack.show(key, true) });
        stack.show(null, false);
        new IntersectionObserver((entries) => {
          map.setActive(entries[entries.length - 1].intersectionRatio > 0.1);
        }, { threshold: [0, 0.1, 0.5] }).observe(mapElement);
        // the links under the map pick a region too (they are the fallback without JavaScript)
        $$('[data-place-link]', section).forEach((link) => link.addEventListener('click', (event) => {
          event.preventDefault();
          map.pick(link.dataset.placeLink);
        }));
        api.map = map;
      } else {
        stack.cards.forEach((card) => card.classList.add('is-on'));
        countUp(section, false);
      }
      api.places = stack;
    }

    // ---- the cycle ----------------------------------------------------------------------
    const ringElement = $('[data-guide-cycle]', section);
    const stageCards = $$('[data-stage-card]', section);
    if (ringElement && stageCards.length) {
      const stack = new CardStack(stageCards, 'stageCard');
      if (motion) {
        ringElement.classList.add('is-live');
        const ring = new StageRing(ringElement, { onPick: (key, animate) => stack.show(key, animate) });
        new IntersectionObserver((entries) => {
          ring.setActive(entries[entries.length - 1].intersectionRatio > 0.35);
        }, { threshold: [0, 0.35, 0.8] }).observe(ringElement);
        api.ring = ring;
      } else {
        stack.cards.forEach((card) => card.classList.add('is-on'));
      }
      api.stages = stack;
    }

    // ---- the figures of the last part count up when they come into view ------------------
    const figures = $$('[data-guide-figures]', section);
    if (figures.length) {
      if (!motion) figures.forEach((block) => countUp(block, false));
      else {
        figures.forEach((block) => {
          const observer = new IntersectionObserver((entries) => {
            if (entries[entries.length - 1].intersectionRatio < 0.4) return;
            countUp(block, true);
            observer.disconnect();
          }, { threshold: [0, 0.4] });
          observer.observe(block);
        });
      }
    }
    window.__guide = api;      // used by the tests in tools/
  }

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}());
