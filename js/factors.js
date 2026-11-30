/**
 * factors.js - the "to know more" explorer, between the toy model and the three axes.
 *
 * WHAT IT IS
 *   A classification, drawn as a hanging mobile: four families of influences on
 *   psychiatric vulnerability (genetics, environment, development, lifestyle), each
 *   a thread of beads. Picking a bead shows one card: one solid study, the number it
 *   found (when there is one), and the catch.
 *
 * WHERE THE CONTENT LIVES
 *   Everything is written in index.html (the beads are links, the cards are articles).
 *   Without JavaScript the page shows all the cards and the links jump to them.
 *   This script only turns that list into "one card at a time".
 *
 * WHAT IT DOES NOT SAY
 *   The numbers are examples from single studies of single disorders, in different
 *   units (heritability, odds ratio, relative risk, age). They are never drawn on a
 *   common scale and the layout implies no order between families.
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
    countUp: 0.9,          // seconds for the number of a card to count up
    stagger: 0.06,         // seconds between the lines of a card as they come in
    rise: 14,              // pixels the lines of a card travel when they come in
    pluck: 3.2,            // degrees: how far a thread swings when one of its beads is picked
    inView: 0.6,           // if less than this share of the card is on screen after a pick, the page scrolls to it
    margin: 20,            // pixels left between the card and the edge of the window after that scroll
  };

  class FactorExplorer {
    /** @param {HTMLElement} section the <section id="factors"> element */
    constructor(section) {
      this.section = section;
      this.animate = false;
      this.beads = Array.from(section.querySelectorAll('[data-factor]'));        // 15 beads: one factor hangs on two threads
      this.cards = Array.from(section.querySelectorAll('[data-card]'));          // 14 cards
      this.order = this.cards.map((card) => card.dataset.card);
      this.counter = section.querySelector('[data-factors-count]');
      this.current = null;

      this.beads.forEach((bead) => {
        bead.addEventListener('click', (event) => {
          event.preventDefault();                       // the link is only a fallback for pages without this script
          this.select(bead.dataset.factor, bead);
          this.bringIntoView();
        });
        // arrow keys walk along the beads, in the order of the page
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
      if (previous) previous.addEventListener('click', () => this.step(-1));
      if (next) next.addEventListener('click', () => this.step(1));

      section.classList.add('is-live');
      this.select(this.order[0]);                        // neutral start: the first factor of the tree
    }

    /**
     * On a phone the card sits under the tree. After a pick, if most of it is off screen,
     * scroll just enough to show it (its buttons then lead to the next and previous factors).
     */
    bringIntoView() {
      const card = this.cards.find((candidate) => candidate.dataset.card === this.current);
      const box = card.getBoundingClientRect();
      const shown = Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0);
      if (shown >= box.height * CONFIG.inView) return;
      const below = box.bottom > window.innerHeight;
      const top = window.scrollY + (below ? box.bottom - window.innerHeight + CONFIG.margin + 70 : box.top - CONFIG.margin - 80);   // 70 / 80: room for the buttons and for the top bar
      if (window.__lenis) window.__lenis.scrollTo(top, { duration: 0.8 });
      else window.scrollTo({ top, behavior: this.animate ? 'smooth' : 'auto' });
    }

    /** Go to the next (+1) or previous (-1) card, in the order of the tree. */
    step(direction) {
      const index = (this.order.indexOf(this.current) + direction + this.order.length) % this.order.length;
      this.select(this.order[index]);
    }

    /**
     * Show the card of one factor.
     * @param {string} slug   value of data-card / data-factor
     * @param {HTMLElement} [from] the bead that was picked (its thread swings)
     */
    select(slug, from) {
      const card = this.cards.find((candidate) => candidate.dataset.card === slug);
      if (!card) return;
      const changed = slug !== this.current;
      this.current = slug;
      this.beads.forEach((bead) => {
        const on = bead.dataset.factor === slug;
        bead.classList.toggle('is-current', on);
        if (on) bead.setAttribute('aria-current', 'true'); else bead.removeAttribute('aria-current');
      });
      this.cards.forEach((candidate) => candidate.classList.toggle('is-current', candidate === card));
      if (this.counter) this.counter.textContent = `${this.order.indexOf(slug) + 1} / ${this.order.length}`;

      const gsap = this.animate && window.gsap;
      if (!gsap) return;
      // every thread that carries this factor swings a little, like a mobile that has been touched
      const threads = new Set(this.beads.filter((bead) => bead.dataset.factor === slug).map((bead) => bead.closest('.family__leaves')));
      threads.forEach((thread) => {
        const side = from && from.closest('.family__leaves') !== thread ? -1 : 1;
        gsap.fromTo(thread, { rotation: CONFIG.pluck * side }, { rotation: 0, duration: 1.4, ease: 'elastic.out(1, 0.3)', overwrite: true });
      });
      if (!changed) return;
      // the lines of the card rise one after the other, and the number counts up
      gsap.fromTo(Array.from(card.children), { y: CONFIG.rise, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out', stagger: CONFIG.stagger, overwrite: true });
      const number = card.querySelector('[data-figure]');
      if (number) this.countUp(gsap, number);
    }

    /** Count from 0 to the value written in the page, keeping its decimals and its unit. */
    countUp(gsap, element) {
      const target = Number(element.dataset.figure);
      const decimals = Number(element.dataset.decimals || 0);
      const suffix = element.dataset.suffix || '';
      const proxy = { value: 0 };
      gsap.to(proxy, {
        value: target, duration: CONFIG.countUp, ease: 'power2.out', overwrite: true,
        onUpdate: () => { element.textContent = proxy.value.toFixed(decimals) + suffix; },
        onComplete: () => { element.textContent = target.toFixed(decimals) + suffix; },
      });
    }
  }

  window.FactorExplorer = FactorExplorer;
}());
