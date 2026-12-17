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
    flightTime: .86,     // seconds from the petiole breaking to the specimen landing
    topRoom: 90,           // pixels kept above the drawing after that scroll (the top bar)
    drag: 5,               // pixels of sideways movement before a press counts as a drag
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
      this.current = null;
      this.scene = null;
      this.beads.forEach((bead) => {
        bead.addEventListener('click', (event) => {
          event.preventDefault();                       // the link is only a fallback for pages without this script
          this.select(bead.dataset.factor, bead);
          this.bringIntoView();
        });
        // arrow keys walk along the nodes in page order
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
      if (this.svg && window.FACTOR_SCENES) this.bindStage();

      section.classList.add('is-live');
      const leaf = new URLSearchParams(location.search).get('leaf');
      this.select(this.order.includes(leaf) ? leaf : this.order[0]);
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
      const target = this.current === 'substance-use' || !this.stage || this.stage.hidden ? this.panel : this.stage;
      const tree = this.section.querySelector('.factors__tree');
      if (!target || !tree) return;
      const box = target.getBoundingClientRect();
      if (box.left >= tree.getBoundingClientRect().right - 4
          && box.top >= CONFIG.topRoom - 10 && this.panel.getBoundingClientRect().bottom <= window.innerHeight) return;
      const shown = Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0);
      if (shown >= box.height - 1 && box.top >= CONFIG.topRoom - 10 && box.top < window.innerHeight * .24) return;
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
      if (this.current && (from || location.hash !== '#factor-'+slug)) {
        window.shareChapter('factor-'+slug, {leaf:slug});
      }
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
        .call(show, [], CONFIG.flightTime * .36);
    }

    // Each print owns its geometry. Only the visible one needs a clock.
    bindStage() {
      // Keep the subject picker separate from the moments within a story.
      // All four summaries and their links are readable without JavaScript.
      this.topics = this.panel.querySelector('.factors__topics');
      this.studies = Array.from(this.panel.querySelectorAll('[data-substance]'));
      this.topic = this.studies[0].dataset.substance;
      this.studies.forEach((study) => {
        const name = study.dataset.substance;
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = name.charAt(0).toUpperCase() + name.slice(1);
        button.addEventListener('click', () => {
          if (this.current !== 'substance-use' || name === this.topic) return;
          this.topic = name;
          this.draw(this.current);
        });
        this.topics.appendChild(button);
      });
      this.controls = this.panel.querySelector('.factors__controls');
      this.reading = this.panel.querySelector('.factors__reading');
      this.tick = (now) => {
        const dt = Math.min(.05, (now - this.last) / 1000);
        this.last = now;
        this.time += dt;
        this.position += (this.choice - this.position) * (1 - Math.exp(-dt * 8));
        if (Math.abs(this.position - this.choice) < .001) this.position = this.choice;
        this.render();
        this.frame = requestAnimationFrame(this.tick);
      };
      this.visible = true;
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => {
          this.visible = entry.isIntersecting;
          this.run();
        }).observe(this.panel);
      }
      document.addEventListener('visibilitychange', () => this.run());
      const advance = (n) => {
        const count = this.scene.labels.length;
        this.choose((Math.round(this.choice) + n + count) % count);
      };
      this.stage.addEventListener('keydown', (event) => {
        if (!['Enter',' ','ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
        event.preventDefault();
        if (event.key === 'Home') this.choose(0);
        else if (event.key === 'End') this.choose(this.scene.labels.length - 1);
        else advance(event.key === 'ArrowLeft' ? -1 : 1);
      });
      this.stage.addEventListener('pointerdown', (event) => {
        if (!event.isPrimary || event.button !== 0) return;
        this.gesture = { id: event.pointerId, start: event.clientX, moved: false };
        this.stage.setPointerCapture(event.pointerId);
      });
      this.stage.addEventListener('pointermove', (event) => {
        const gesture = this.gesture;
        if (!gesture || event.pointerId !== gesture.id) return;
        if (!gesture.moved && Math.abs(event.clientX - gesture.start) < CONFIG.drag) return;
        gesture.moved = true;
        const { left, width } = this.stage.getBoundingClientRect();
        const fraction = clamp(((event.clientX - left) / width - .1) / .8, 0, 1);
        this.choose(fraction * (this.scene.labels.length - 1));
      });
      const finish = (event) => {
        if (this.gesture?.id !== event.pointerId) return;
        this.choose(Math.round(this.choice));
        this.gesture = null;
      };
      this.stage.addEventListener('pointercancel', finish);
      this.stage.addEventListener('pointerup', (event) => {
        if (this.gesture?.id !== event.pointerId) return;
        if (!this.gesture.moved) advance(1);
        finish(event);
      });
      // Screen readers can dispatch a click without a pointer event.
      this.stage.addEventListener('click', (event) => { if (!event.detail) advance(1); });
    }

    run() {
      cancelAnimationFrame(this.frame);
      if (!this.scene || !this.moving || !this.visible || document.hidden) return;
      this.last = performance.now();
      this.frame = requestAnimationFrame(this.tick);
    }

    draw(slug) {
      if (!this.controls) return;
      this.topics.hidden = slug !== 'substance-use';
      if (!this.topics.hidden) {
        this.studies.forEach((study, i) => {
          const selected = study.dataset.substance === this.topic;
          study.classList.toggle('is-current', selected);
          this.topics.children[i].setAttribute('aria-pressed', selected);
        });
      }
      const scene = window.FACTOR_SCENES[slug](this.topic);
      this.stage.hidden = false;
      this.stage.classList.remove('is-explored');
      this.stage.dataset.scene = slug;
      // A diagram's labels describe its data. Only the gesture belongs to the button.
      const action = this.stage.querySelector('.factors__action') || this.stage;
      const hint = this.stage.querySelector('.factors__hint').textContent.replace('↔', '').trim();
      const words = window.frenchWords || {};
      const keys = 'Use the arrow keys to explore.';
      action.setAttribute('aria-label', hint + '. ' + (words[scene.description] || scene.description)
        + ' ' + (words[keys] || keys));
      this.gesture = null;
      this.scene = scene;
      this.time = this.position = 0;
      this.svg.innerHTML = scene.art;
      this.render = window.renderFactor(this.svg, scene, this);
      this.controls.replaceChildren(...scene.labels.map((text, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = text;
        button.addEventListener('click', () => this.choose(i));
        return button;
      }));
      this.selected = -1;
      this.choose(0);
      this.run();
      if (this.moving && this.svg.animate && this.visible) {
        this.svg.animate([{ clipPath: 'inset(5% 2% 5% 2% round 10%)', opacity: .35 },
          { clipPath: 'inset(0 round 0)', opacity: 1 }], { duration: 450, easing: 'cubic-bezier(.22,.74,.3,1)' });
      }
    }

    choose(value) {
      if (value !== 0) this.stage.classList.add('is-explored');
      this.choice = value;
      if (!this.moving || !this.visible) this.position = Math.round(value);
      const index = Math.round(value);
      if (index !== this.selected) {
        this.selected = index;
        Array.from(this.controls.children).forEach((button, i) => button.setAttribute('aria-pressed', i === index));
        this.reading.textContent = this.scene.notes[index];
      }
      this.render();
    }
  }

  window.FactorExplorer = FactorExplorer;
}());
