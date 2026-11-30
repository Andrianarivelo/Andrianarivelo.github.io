/**
 * factors.js - the "vulnerability factors" explorer, between the toy model and the three axes.
 *
 * Each botanical link opens an interactive drawing and its study caption.
 * The HTML holds the taxonomy, captions and citations. With scripts disabled
 * the links jump to the corresponding article in the document.
 *
 * Usage:
 *   const explorer = new FactorExplorer(section);
 *   explorer.animate = true;        // allow transitions (set by main.js when motion is allowed)
 *   explorer.select('sleep');  explorer.step(1);
 */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // PARAMETERS
  // --------------------------------------------------------------------------
  const CONFIG = {
    stagger: 0.045,         // seconds between the lines of a card as they come in
    rise: 5,              // pixels the lines of a card travel when they come in
    flightTime: 1.16,     // seconds from the petiole breaking to the specimen landing
    inView: 0.6,           // when the panel is under the mobile: if less than this share of the drawing is on screen
                           // after a pick, the page scrolls to it
    topRoom: 90,           // pixels kept above the drawing after that scroll (the top bar)
    drag: 5,               // pixels of sideways movement before a press counts as a drag
    stage: { width: 320, height: 200, left: 30, right: 290 },   // drawing units; a drag runs from left to right
    keyStep: 0.1,          // how far an arrow key moves a sliding drawing (0 to 1)
  };
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

  class FactorExplorer {
    /** @param {HTMLElement} section the <section id="factors"> element */
    constructor(section) {
      this.section = section;
      this.moving = false;                               // see the "animate" property below
      this.beads = Array.from(section.querySelectorAll('[data-factor]'));        // every node of the mobile (one factor hangs on two threads)
      this.cards = Array.from(section.querySelectorAll('[data-card]'));
      this.order = this.cards.map((card) => card.dataset.card);
      this.counter = section.querySelector('[data-factors-count]');
      this.panel = section.querySelector('.factors__panel');
      this.stage = section.querySelector('[data-factors-stage]');
      this.svg = this.stage ? this.stage.querySelector('svg') : null;
      this.hint = section.querySelector('[data-factors-hint]');
      this.current = null;
      this.sketch = null;                                // the drawing being shown (FactorSketch)
      this.scene = null;                                 // interaction contract: hint, tap, slide, points
      this.ring = null;                                  // shows a keyboard user where Enter will act
      this.fraction = 0.5;                               // position of a sliding drawing, 0 to 1
      this.cursor = 0;                                   // which of its points a keyboard user is on

      this.beads.forEach((bead) => {
        bead.addEventListener('click', (event) => {
          event.preventDefault();                       // the link is only a fallback for pages without this script
          this.select(bead.dataset.factor, bead);
          this.bringIntoView();
        });
        // arrow keys walk along the nodes, in the order of the page
        bead.addEventListener('keydown', (event) => {
          const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
          if (!move) return;
          event.preventDefault();
          const next = this.beads[(this.beads.indexOf(bead) + move + this.beads.length) % this.beads.length];
          next.focus();
          this.select(next.dataset.factor, next);
        });
      });
      const previous = section.querySelector('[data-factors-prev]');
      const next = section.querySelector('[data-factors-next]');
      // On a stacked layout, return to the exact leaf that opened the illustration.
      const returnButton = section.querySelector('[data-factors-return]');
      if (returnButton) returnButton.addEventListener('click', () => {
        const node = this.lastPicked || this.beads.find((bead) => bead.dataset.factor === this.current);
        node.focus({ preventScroll: true });
        if (window.__lenis && this.moving) window.__lenis.scrollTo(node, { offset: -CONFIG.topRoom, duration: .65 });
        else node.scrollIntoView({ block: 'center', behavior: this.moving ? 'smooth' : 'auto' });
      });
      if (previous) previous.addEventListener('click', () => this.step(-1));
      if (next) next.addEventListener('click', () => this.step(1));
      if (this.svg && window.FACTOR_SCENES && window.FactorSketch) this.bindStage();

      section.classList.add('is-live');
      this.select(this.order[0]);                        // neutral start: the top of the tree
    }

    /** Animation allowed? Switching it on redraws the current drawing so that it comes alive. */
    get animate() { return this.moving; }

    set animate(value) {
      this.moving = Boolean(value);
      if (this.current) this.draw(this.current);
    }

    /** Go to the next (+1) or previous (-1) card, in the order of the tree. */
    step(direction) {
      const index = (this.order.indexOf(this.current) + direction + this.order.length) % this.order.length;
      this.select(this.order[index]);
    }

    /**
     * On a phone or a narrow window the drawing and the card sit under the mobile. After a pick,
     * if most of the drawing is off screen, scroll just enough to show it.
     */
    bringIntoView() {
      const target = this.stage && !this.stage.hidden ? this.stage : this.panel;
      const tree = this.section.querySelector('.factors__tree');
      if (!target || !tree) return;
      const box = target.getBoundingClientRect();
      if (box.left >= tree.getBoundingClientRect().right - 4) return;      // wide screen: the panel is beside the mobile, nothing to do
      const shown = Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0);
      if (shown >= box.height * CONFIG.inView) return;
      const top = window.scrollY + box.top - CONFIG.topRoom;
      if (window.__lenis) window.__lenis.scrollTo(top, { duration: 0.8 });
      else window.scrollTo({ top, behavior: this.moving ? 'smooth' : 'auto' });
    }

    /**
     * Show the card and the drawing of one node.
     * @param {string} slug   value of data-card / data-factor
     * @param {HTMLElement} [from] the node that was picked (its thread swings)
     */
    select(slug, from) {
      const card = this.cards.find((candidate) => candidate.dataset.card === slug);
      if (!card) return;
      if (this.current === slug && (!from || from === this.pickedStem)) return;
      this.clearTransfer();
      this.current = slug;
      this.lastPicked = from || this.beads.find((bead) => bead.dataset.factor === slug);
      this.beads.forEach((bead) => {
        const on = bead.dataset.factor === slug;
        bead.classList.toggle('is-current', on);
        if (on) bead.setAttribute('aria-current', 'true'); else bead.removeAttribute('aria-current');
      });

      // The tree is selected immediately. On a pick, the new drawing opens
      // mid-flight and the very same silhouette lands beside its caption.
      const show = () => {
        this.cards.forEach((candidate) => candidate.classList.toggle('is-current', candidate === card));
        if (this.counter) this.counter.textContent = (this.order.indexOf(slug) + 1) + ' / ' + this.order.length;
        this.draw(slug);
        if (this.moving) {
          window.gsap.fromTo(card.children, { y: CONFIG.rise, opacity: 0 }, {
            y: 0, opacity: 1, duration: .32, stagger: CONFIG.stagger, overwrite: true,
          });
        }
      };
      const leaf = from && from.querySelector('.botanical-leaf');
      if (!leaf) { show(); return; }
      this.releaseLeaf(from, leaf, card, show);
    }

    /** Cancel the previous passage before another leaf, arrow or card takes over. */
    clearTransfer() {
      if (this.transfer) this.transfer.kill();
      if (this.flightLayer) this.flightLayer.remove();
      if (this.specimen) this.specimen.remove();
      if (this.pickedStem) this.pickedStem.classList.remove('is-plucked');
      this.transfer = this.flightLayer = this.specimen = this.pickedStem = null;
    }

    /** Carry a cut leaf through document space, so the flight stays attached to
     * its two endpoints even as the mobile layout scrolls from tree to drawing. */
    releaseLeaf(stem, leaf, card, show) {
      const print = leaf.cloneNode(true);
      print.style.color = getComputedStyle(leaf).color;
      const slot = document.createElement('span');
      slot.className = 'factor-specimen';
      slot.setAttribute('aria-hidden', 'true');
      card.querySelector('.factor__name').prepend(slot);
      this.specimen = slot;
      this.pickedStem = stem;
      stem.classList.add('is-plucked');

      // Direct placement is also the reduced-motion version of this interaction.
      const land = () => {
        print.removeAttribute('x');
        print.removeAttribute('y');
        print.removeAttribute('width');
        print.removeAttribute('height');
        slot.appendChild(print);
        if (this.flightLayer) this.flightLayer.remove();
        this.flightLayer = this.transfer = null;
      };
      if (!this.moving || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        show();
        land();
        return;
      }

      const layer = document.createElementNS(leaf.namespaceURI, 'svg');
      layer.setAttribute('class', 'factor-flight');
      layer.setAttribute('aria-hidden', 'true');
      this.section.appendChild(layer);
      this.flightLayer = layer;
      const section = layer.getBoundingClientRect();
      const bounds = leaf.getBoundingClientRect();
      const landing = slot.getBoundingClientRect();
      const x = bounds.left + bounds.width / 2 - section.left;
      const y = bounds.top + bounds.height / 2 - section.top;
      const endX = landing.left + landing.width / 2 - section.left;
      const endY = landing.top + landing.height / 2 - section.top;
      const distanceX = endX - x;
      const drift = Math.min(115, Math.max(38, section.width * .1));
      const crest = Math.max(20, Math.min(y, endY) - Math.min(135, section.width * .14));
      const bendX = x + distanceX * .48 + (Math.abs(distanceX) < 70 ? drift * .55 : 0);

      // A thin, disappearing ink trace follows the lifted leaf over the fold.
      const path = document.createElementNS(leaf.namespaceURI, 'path');
      path.setAttribute('d', 'M' + x + ' ' + y + ' C' + (x + drift * .45) + ' ' + (y - drift * .55)
        + ' ' + (bendX - drift * .5) + ' ' + crest + ' ' + bendX + ' ' + crest
        + ' S' + (endX + drift) + ' ' + (endY - drift * .45) + ' ' + endX + ' ' + endY);
      path.setAttribute('class', 'factor-flight__trace');
      layer.appendChild(path);
      const length = path.getTotalLength();
      const carrier = document.createElementNS(leaf.namespaceURI, 'g');
      layer.appendChild(carrier);
      carrier.appendChild(print);
      print.setAttribute('width', bounds.width);
      print.setAttribute('height', bounds.height);
      print.setAttribute('x', -bounds.width / 2);
      print.setAttribute('y', -bounds.height / 2);
      const state = { progress: 0 };
      const paint = () => {
        const t = state.progress;
        const point = path.getPointAtLength(length * t);
        const lift = Math.sin(Math.PI * t);
        const flutter = Math.sin(2 * Math.PI * t);
        const scale = 1 + lift * 1.35 + t * (landing.width / bounds.width - 1);
        const turn = -48 * flutter + 12 * lift;
        const fold = 1 - .67 * Math.pow(flutter, 2);
        carrier.setAttribute('transform', 'translate(' + point.x + ' ' + point.y + ') rotate(' + turn
          + ') scale(' + (scale * fold) + ' ' + scale + ')');
        const tail = Math.min(length * t, 80 * lift);
        path.setAttribute('stroke-dasharray', tail + ' ' + (length + 1));
        path.setAttribute('stroke-dashoffset', tail - length * t);
      };
      paint();
      this.transfer = window.gsap.timeline({ onComplete: land });
      this.transfer.to(state, { progress: 1, duration: CONFIG.flightTime, ease: 'power1.inOut', onUpdate: paint })
        .call(show, [], CONFIG.flightTime * .54);
    }

    // ------------------------------------------------------------ the drawing ----
    /** Throw away the current drawing and build the one of this node. */
    draw(slug) {
      if (!this.svg || !window.FACTOR_SCENES || !window.FactorSketch) return;
      if (this.sketch) this.sketch.destroy();
      this.sketch = null;
      this.scene = null;
      this.ring = null;
      this.fraction = 0.5;
      this.cursor = 0;
      const card = this.cards.find((candidate) => candidate.dataset.card === slug);
      const build = window.FACTOR_SCENES[slug];
      this.stage.hidden = false;
      this.stage.dataset.family = card.dataset.family || 'root';
      if (!build) { this.hint.textContent = ''; return; }
      this.sketch = new window.FactorSketch(this.svg, this.moving);
      this.scene = build(this.sketch) || {};
      this.hint.textContent = this.scene.hint || '';
      this.stage.setAttribute('aria-label', `Drawing to play with: ${card.querySelector('.factor__name').textContent}. ${this.scene.hint || ''}`);
      this.ring = this.sketch.node('circle', { r: 17, fill: 'none', stroke: '#fff4b8', 'stroke-width': 2, 'stroke-dasharray': '4 4', opacity: 0 });
      if (this.moving) {                                 // the drawing pops in (the class is restarted at every pick)
        this.svg.classList.remove('is-in');
        this.svg.getBoundingClientRect();
        this.svg.classList.add('is-in');
      }
    }

    /** Pointer and keyboard on the stage: one protocol for every drawing. */
    bindStage() {
      const { svg, stage } = this;
      const size = CONFIG.stage;
      const position = (event) => {
        const box = svg.getBoundingClientRect();
        return { x: ((event.clientX - box.left) / box.width) * size.width, y: ((event.clientY - box.top) / box.height) * size.height };
      };
      const toFraction = (x) => clamp((x - size.left) / (size.right - size.left), 0, 1);
      let press = null;
      svg.addEventListener('pointerdown', (event) => {
        press = { x: event.clientX, dragged: false };
        if (event.pointerType !== 'touch') svg.setPointerCapture(event.pointerId);
      });
      svg.addEventListener('pointermove', (event) => {
        if (!press || !this.scene || !this.scene.slide) return;
        if (Math.abs(event.clientX - press.x) > CONFIG.drag) press.dragged = true;
        if (!press.dragged) return;
        this.fraction = toFraction(position(event).x);
        this.scene.slide(this.fraction);
      });
      svg.addEventListener('pointerup', (event) => {
        if (!press || !this.scene) { press = null; return; }
        const point = position(event);
        if (!press.dragged) {
          if (this.scene.tap) this.scene.tap(point.x, point.y);
          else if (this.scene.slide) { this.fraction = toFraction(point.x); this.scene.slide(this.fraction); }
        }
        press = null;
      });
      svg.addEventListener('pointercancel', () => { press = null; });
      // keyboard: arrows choose (a place, or a position along a slide), Enter or Space acts
      stage.addEventListener('keydown', (event) => {
        if (!this.scene) return;
        const move = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
        const points = this.scene.points;
        if (move) {
          event.preventDefault();
          if (points) {
            this.cursor = (this.cursor + move + points.length) % points.length;
            this.ring.setAttribute('cx', points[this.cursor][0]);
            this.ring.setAttribute('cy', points[this.cursor][1]);
            this.ring.setAttribute('opacity', 1);
          } else if (this.scene.slide) {
            this.fraction = clamp(this.fraction + move * CONFIG.keyStep, 0, 1);
            this.scene.slide(this.fraction);
          }
        } else if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          if (this.scene.tap) {
            const [x, y] = points ? points[this.cursor] : [size.width / 2, size.height / 2];
            this.scene.tap(x, y);
          } else if (this.scene.slide) {
            this.fraction = this.fraction >= 1 ? 0 : clamp(this.fraction + 0.25, 0, 1);
            this.scene.slide(this.fraction);
          }
        }
      });
    }
  }

  window.FactorExplorer = FactorExplorer;
}());
