/**
 * guide.js - the "field guide" chapter: pictures first, a few words each.
 *
 * WHAT YOU SEE
 *   1. MAP      a clay mouse brain (rendered with Blender). On top of it a canvas draws the
 *               dopamine fibres leaving the ventral tegmental area and the marbles that travel
 *               along them. Picking a region (on the picture or by its name) shows one line about it.
 *   2. CYCLE    a clay ring with three stations (rendered with Blender). A marble rolls from one
 *               station to the next and waits there; picking a station sends it there and holds it.
 *   3. FAMILIES three rows of marbles acting out the three families of symptoms:
 *               something added, something missing, a thread that is lost.
 *   4. NUMBERS  a field of 1,000 dots with a few lit, and an age that counts up.
 *
 * WHERE THE CONTENT LIVES
 *   Every word is in index.html. Without JavaScript, or with reduced motion, the two pictures
 *   are plain images, every line of text is visible and nothing moves.
 *
 * WHAT IT DOES NOT SAY
 *   The brain is a toy, not an atlas: the places of the regions are schematic. The travelling
 *   marbles stand for signalling, not for a measured quantity. The rows of marbles are
 *   metaphors for words of the clinic, not simulations of anything.
 *
 * HOW IT IS STARTED
 *   js/main.js calls GuideScenes.build(isDesktop, api) inside its gsap.matchMedia(), in page
 *   order with the other chapters, and calls the function it returns when the layout changes.
 *
 * Requires GSAP and ScrollTrigger (window.gsap, window.ScrollTrigger).
 */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // PARAMETERS (safe to change)
  // --------------------------------------------------------------------------
  const CONFIG = {
    map: {
      box: [100, 64],                 // the picture fills this box; positions below are in its units
      // where the regions fall in the picture (from blender/renders/mouse_brain/regions.json)
      source: { key: 'vta', at: [60.74, 35.99], label: 'VTA', colour: '#ffc531' },
      targets: [
        { key: 'nac', at: [34.37, 35.99], bend: [47, 43.5], label: 'NAc', colour: '#ff5436' },
        { key: 'mpfc', at: [27.28, 22.55], bend: [41, 33.5], label: 'mPFC', colour: '#12a58c' },
        { key: 'striatum', at: [41.47, 28.11], bend: [52.5, 29], label: 'striatum', colour: '#4a5cf0' },
      ],
      marker: 2.5,                    // radius of a region marker, box units
      fibre: 0.85,                    // width of a fibre, box units
      marbles: 5,                     // travelling marbles per fibre
      marble: 0.95,                   // their radius, box units
      travel: 0.2,                    // fraction of a fibre crossed per second
      dim: 0.25,                      // opacity of the fibres that are not picked
      ink: '#15102e',
      paper: '#f6efe2',
    },
    cycle: {
      // where the ring falls in the picture (from blender/renders/cycle/layout.json), fractions of the image
      centre: [0.5, 0.4653],
      radius: [0.3191, 0.3302],
      stations: [215, 325, 90],       // angle of each station on the ring, degrees (0 = right, 90 = back)
      lift: 0.07,                     // the marble sits on the track: raised by this fraction of the image height
      roll: 1.5,                      // seconds from one station to the next
      dwell: 3.4,                     // seconds spent at a station
      depth: 0.16,                    // how much smaller the marble looks at the back of the ring
    },
    countUp: 1.1,                     // seconds the age takes to count up
  };

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const gsap = window.gsap;

  // --------------------------------------------------------------------------
  // 1. THE MAP: fibres and marbles drawn over the picture of the brain
  // --------------------------------------------------------------------------
  class PathwayMap {
    /**
     * @param {HTMLElement} stage  element holding the <img> of the brain and the <canvas>
     * @param {{onPick?: function(string|null)}} options
     */
    constructor(stage, options = {}) {
      this.stage = stage;
      this.canvas = $('canvas', stage);
      this.context = this.canvas.getContext('2d');
      this.onPick = options.onPick || (() => {});
      this.grown = 0;               // 0: nothing drawn yet, 1: fibres fully grown (animated by GSAP)
      this.picked = null;
      this.hover = null;
      this.time = 0;
      this.active = false;
      this.tick = this.tick.bind(this);
      this.regions = [CONFIG.map.source, ...CONFIG.map.targets];
      CONFIG.map.targets.forEach((target, index) => { target.phase = index * 0.37; });

      this.canvas.addEventListener('pointermove', (event) => {
        const found = this.regionAt(event);
        if (found === this.hover) return;
        this.hover = found;
        this.canvas.classList.toggle('is-over', Boolean(found));
        if (!this.active) this.draw();
      });
      this.canvas.addEventListener('pointerleave', () => { this.hover = null; this.canvas.classList.remove('is-over'); });
      this.canvas.addEventListener('click', (event) => {
        const found = this.regionAt(event);
        if (found) this.pick(found.key);
      });
      let timer = 0;
      window.addEventListener('resize', () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => { this.measure(); this.draw(); }, 200);
      });
      this.measure();
      this.draw();
    }

    /** Size the canvas to the stage, at the pixel density of the screen. */
    measure() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      this.width = Math.max(120, this.canvas.offsetWidth);
      this.unit = this.width / CONFIG.map.box[0];          // pixels per box unit
      this.canvas.width = Math.round(this.width * ratio);
      this.canvas.height = Math.round(this.width * (CONFIG.map.box[1] / CONFIG.map.box[0]) * ratio);
      this.context.setTransform(ratio * this.unit, 0, 0, ratio * this.unit, 0, 0);   // draw in box units
    }

    /** The region under the pointer, or null. */
    regionAt(event) {
      const box = this.canvas.getBoundingClientRect();
      const scale = box.width / CONFIG.map.box[0];          // the stage may be scaled by an animation
      const x = (event.clientX - box.left) / scale;
      const y = (event.clientY - box.top) / scale;
      const reach = Math.max(CONFIG.map.marker * 1.6, 22 / scale);          // never smaller than a finger
      return this.regions.find((region) => Math.hypot(x - region.at[0], y - region.at[1]) < reach) || null;
    }

    /** Show one region; the same again shows the whole map. */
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

    /** A point of a fibre: position 0 at the source, 1 at the target (quadratic curve). */
    along(target, position) {
      const [x0, y0] = CONFIG.map.source.at;
      const [x1, y1] = target.bend;
      const [x2, y2] = target.at;
      const rest = 1 - position;
      return [rest * rest * x0 + 2 * rest * position * x1 + position * position * x2,
        rest * rest * y0 + 2 * rest * position * y1 + position * position * y2];
    }

    draw() {
      const M = CONFIG.map;
      const c = this.context;
      c.clearRect(0, 0, M.box[0], M.box[1]);
      if (this.grown <= 0.001) return;
      const lit = (key) => !this.picked || this.picked === key || this.picked === M.source.key;

      // ---- the fibres: an ink edge, a coloured core, growing from the source ----
      M.targets.forEach((target) => {
        const strength = lit(target.key) ? 1 : M.dim;
        const steps = 28;
        const last = Math.max(1, Math.round(steps * this.grown));
        const trace = () => {
          c.beginPath();
          for (let step = 0; step <= last; step += 1) {
            const [x, y] = this.along(target, step / steps);
            if (step === 0) c.moveTo(x, y); else c.lineTo(x, y);
          }
          c.stroke();
        };
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.globalAlpha = strength;
        c.strokeStyle = M.ink;
        c.lineWidth = M.fibre * 1.9;
        trace();
        c.strokeStyle = target.colour;
        c.lineWidth = M.fibre;
        trace();
        // travelling marbles, once the fibre has reached its target
        if (this.grown >= 0.999) {
          for (let index = 0; index < M.marbles; index += 1) {
            const position = (this.time * M.travel + target.phase + index / M.marbles) % 1;
            const [x, y] = this.along(target, position);
            const fade = Math.sin(Math.PI * position);         // appears and fades at both ends
            c.globalAlpha = strength * fade;
            c.fillStyle = M.ink;
            c.beginPath();
            c.arc(x, y, M.marble * 1.35, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = M.paper;
            c.beginPath();
            c.arc(x, y, M.marble, 0, Math.PI * 2);
            c.fill();
          }
        }
      });

      // ---- the regions: a glazed disc with an ink ring, and its short name on an ink tag ----
      this.regions.forEach((region, index) => {
        const isSource = region === M.source;
        const strength = isSource || lit(region.key) ? 1 : 0.45;
        const arrived = isSource ? Math.min(1, this.grown * 4) : Math.max(0, Math.min(1, (this.grown - 0.75) * 4));
        if (arrived <= 0) return;
        const over = this.hover === region;
        const chosen = this.picked === region.key;
        const breath = 1 + 0.05 * Math.sin(this.time * 2 + index * 1.7);
        const radius = M.marker * arrived * breath * (over || chosen ? 1.18 : 1);
        const [x, y] = region.at;
        c.globalAlpha = strength;
        if (chosen || over) {                                 // a pale halo marks the region in the card
          c.fillStyle = 'rgba(255,255,255,0.55)';
          c.beginPath();
          c.arc(x, y, radius * 1.75, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = M.ink;
        c.beginPath();
        c.arc(x, y, radius * 1.22, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = region.colour;
        c.beginPath();
        c.arc(x, y, radius, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = 'rgba(255,255,255,0.5)';                // the glaze
        c.beginPath();
        c.arc(x - radius * 0.32, y - radius * 0.34, radius * 0.26, 0, Math.PI * 2);
        c.fill();
        // the tag, above the region (below for the two low ones)
        const size = Math.max(2.5, 11 / this.unit);
        c.font = `700 ${size}px "Hanken Grotesk", system-ui, sans-serif`;
        const wide = c.measureText(region.label).width + size * 1.1;
        const high = size * 1.6;
        const below = region.key === 'nac' || region.key === 'vta';
        const top = below ? y + radius * 1.22 + size * 0.5 : y - radius * 1.22 - size * 0.5 - high;
        c.globalAlpha = strength * arrived;
        c.fillStyle = M.ink;
        c.beginPath();
        if (c.roundRect) c.roundRect(x - wide / 2, top, wide, high, high / 2); else c.rect(x - wide / 2, top, wide, high);
        c.fill();
        c.fillStyle = M.paper;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(region.label, x, top + high / 2 + size * 0.04);
      });
      c.globalAlpha = 1;
    }
  }

  // --------------------------------------------------------------------------
  // 2. ONE CARD AT A TIME
  // --------------------------------------------------------------------------
  /**
   * A group of cards of which one is shown. The stylesheet stacks them in one grid cell,
   * so the height of the page never changes when the card changes.
   */
  class CardStack {
    /**
     * @param {HTMLElement[]} cards     the cards, each carrying data-<attribute>="key"
     * @param {string} attribute        name of that data attribute
     * @param {HTMLElement[]} buttons   buttons carrying the same key in data-pick (optional)
     */
    constructor(cards, attribute, buttons = []) {
      this.cards = cards;
      this.attribute = attribute;
      this.buttons = buttons;
      this.current = null;
    }

    /** Show the card with this key (null: the first card, which is the introduction). */
    show(key, animate) {
      const wanted = this.cards.find((card) => card.dataset[this.attribute] === key) || this.cards[0];
      this.buttons.forEach((button) => {
        const on = button.dataset.pick === key;
        button.classList.toggle('is-on', on);
        button.setAttribute('aria-pressed', String(on));
      });
      if (wanted === this.current) return;
      this.cards.forEach((card) => {
        card.classList.toggle('is-on', card === wanted);
        card.setAttribute('aria-hidden', String(card !== wanted));
      });
      this.current = wanted;
      if (animate && gsap) gsap.fromTo(wanted.children, { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.45, stagger: 0.05, ease: 'power3.out', overwrite: true });
    }
  }

  // --------------------------------------------------------------------------
  // 3. THE CYCLE: a marble that rolls from station to station
  // --------------------------------------------------------------------------
  class CycleRing {
    /**
     * @param {HTMLElement} stage  element holding the picture of the ring, the marble and the station buttons
     * @param {{onStation?: function(number, boolean)}} options
     */
    constructor(stage, options = {}) {
      this.stage = stage;
      this.marble = $('[data-cycle-marble]', stage);
      this.buttons = $$('[data-station]', stage);
      this.onStation = options.onStation || (() => {});
      this.angle = CONFIG.cycle.stations[0];       // where the marble is, degrees on the ring
      this.station = 0;
      this.held = false;                           // true once the visitor has picked a station
      this.running = false;
      this.call = null;
      this.buttons.forEach((button, index) => {
        // each button sits on its station
        const [x, y] = this.place(CONFIG.cycle.stations[index]);
        button.style.left = `${x * 100}%`;
        button.style.top = `${y * 100}%`;
        button.addEventListener('click', () => { this.held = true; this.go(index); });
      });
      this.put();
      this.arrive(0, false);
    }

    /** Position on the ring for an angle, as fractions of the picture. */
    place(degrees) {
      const C = CONFIG.cycle;
      const angle = degrees * Math.PI / 180;
      return [C.centre[0] + C.radius[0] * Math.cos(angle), C.centre[1] - C.radius[1] * Math.sin(angle)];
    }

    /** Put the marble where this.angle says, a little smaller when it is at the back. */
    put() {
      const C = CONFIG.cycle;
      const [x, y] = this.place(this.angle);
      const back = (Math.sin(this.angle * Math.PI / 180) + 1) / 2;         // 0 at the front, 1 at the back
      this.marble.style.left = `${x * 100}%`;
      this.marble.style.top = `${(y - C.lift) * 100}%`;
      this.marble.style.setProperty('--depth', String(1 - C.depth * back));
    }

    /** The marble is at a station: light it and show its card. */
    arrive(index, animate) {
      this.station = index;
      this.buttons.forEach((button, number) => {
        button.classList.toggle('is-on', number === index);
        button.setAttribute('aria-pressed', String(number === index));
      });
      this.onStation(index, animate);
    }

    /** Roll to a station, always forwards round the ring. */
    go(index) {
      if (this.call) this.call.kill();
      if (!gsap) { this.angle = CONFIG.cycle.stations[index]; this.put(); this.arrive(index, false); return; }
      let goal = CONFIG.cycle.stations[index];
      while (goal <= this.angle + 1) goal += 360;                          // forwards only
      const turn = goal - this.angle;
      gsap.to(this, {
        angle: goal, duration: CONFIG.cycle.roll * Math.max(0.6, turn / 120), ease: 'power2.inOut', overwrite: true,
        onUpdate: () => this.put(),
        onComplete: () => {
          this.angle = CONFIG.cycle.stations[index];
          this.put();
          this.arrive(index, true);
          gsap.fromTo(this.marble, { y: -10 }, { y: 0, duration: 0.5, ease: 'bounce.out' });      // it settles on the station
          if (this.running && !this.held) this.call = gsap.delayedCall(CONFIG.cycle.dwell, () => this.go((index + 1) % this.buttons.length));
        },
      });
    }

    /** Roll by itself while the ring is on screen, until the visitor picks a station. */
    setActive(active) {
      if (active === this.running) return;
      this.running = active;
      if (this.call) this.call.kill();
      if (active && !this.held && gsap) this.call = gsap.delayedCall(CONFIG.cycle.dwell * 0.6, () => this.go((this.station + 1) % this.buttons.length));
    }
  }

  // --------------------------------------------------------------------------
  // 4. THE FAMILIES: three rows of marbles
  // --------------------------------------------------------------------------
  /** One looping timeline per row. They are paused until the rows are on screen. */
  function familyLoops(section) {
    const loops = [];
    // something added: marbles that were not there appear among the others, then go
    const added = $('[data-family="positive"]', section);
    if (added) {
      const ghosts = $$('.is-ghost', added);
      loops.push(gsap.timeline({ repeat: -1, repeatDelay: 0.5, paused: true })
        .fromTo(ghosts, { scale: 0, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.5, stagger: 0.28, ease: 'back.out(2.4)' })
        .to(ghosts, { y: -5, duration: 0.5, yoyo: true, repeat: 1, stagger: 0.1, ease: 'sine.inOut' })
        .to(ghosts, { scale: 0, autoAlpha: 0, duration: 0.4, stagger: 0.12, ease: 'power2.in' }, '+=0.5'));
    }
    // something missing: the marbles fade and sink one after the other, then return
    const missing = $('[data-family="negative"]', section);
    if (missing) {
      const marbles = $$('i', missing);
      loops.push(gsap.timeline({ repeat: -1, repeatDelay: 0.6, paused: true })
        .to(marbles, { autoAlpha: 0.16, scale: 0.72, y: 6, duration: 0.7, stagger: 0.22, ease: 'power2.inOut' })
        .to(marbles, { autoAlpha: 1, scale: 1, y: 0, duration: 0.6, stagger: 0.1, ease: 'power2.out' }, '+=0.9'));
    }
    // a thread that is lost: a light runs along the row and goes out before the end
    const thread = $('[data-family="cognitive"]', section);
    if (thread) {
      const marbles = $$('i', thread);
      const timeline = gsap.timeline({ repeat: -1, repeatDelay: 0.7, paused: true });
      marbles.forEach((marble, index) => {
        const strength = Math.max(0, 1 - index / (marbles.length - 1.6));            // weaker at each step, gone before the last
        timeline.to(marble, { scale: 1 + 0.38 * strength, filter: `brightness(${1 + 0.9 * strength})`, y: -7 * strength, duration: 0.22, ease: 'power2.out' }, index * 0.3)
          .to(marble, { scale: 1, filter: 'brightness(1)', y: 0, duration: 0.4, ease: 'power2.inOut' }, index * 0.3 + 0.24);
      });
      loops.push(timeline);
    }
    return loops;
  }

  // --------------------------------------------------------------------------
  // 5. START
  // --------------------------------------------------------------------------
  let parts = null;      // what is created once: the map, the ring, the card stacks

  /** Create the interactive pieces (once). */
  function create(section) {
    if (parts) return parts;
    parts = {};
    section.classList.add('is-live');
    const mapStage = $('[data-guide-map]', section);
    if (mapStage) {
      const places = new CardStack($$('[data-place]', section), 'place', $$('[data-guide-places] [data-pick]', section));
      const map = new PathwayMap(mapStage, { onPick: (key) => places.show(key, true) });
      places.show(null, false);
      places.buttons.forEach((button) => button.addEventListener('click', () => map.pick(button.dataset.pick)));
      new IntersectionObserver((entries) => map.setActive(entries[entries.length - 1].isIntersecting), { threshold: 0.05 }).observe(mapStage);
      Object.assign(parts, { map, places });
    }
    const ringStage = $('[data-guide-cycle]', section);
    if (ringStage) {
      const stages = new CardStack($$('[data-stage]', section), 'stage');
      const ring = new CycleRing(ringStage, { onStation: (index, animate) => stages.show(String(index + 1), animate) });
      new IntersectionObserver((entries) => ring.setActive(entries[entries.length - 1].intersectionRatio > 0.4), { threshold: [0, 0.4, 0.8] }).observe(ringStage);
      Object.assign(parts, { ring, stages });
    }
    window.__guide = parts;     // used by the tests in tools/
    return parts;
  }

  /**
   * Build the scroll animations of the chapter. Called by js/main.js inside gsap.matchMedia().
   * @param {boolean} isDesktop
   * @param {{reveals: function(HTMLElement)}} api  helpers of main.js
   * @returns {function} cleanup, called when the layout changes
   */
  function build(isDesktop, api) {
    const section = $('#guide');
    if (!section || !gsap || !window.ScrollTrigger) return undefined;
    const { map } = create(section);
    const context = gsap.context(() => {
      if (api && api.reveals) api.reveals(section);

      // ---- the brain floats in, then the fibres grow out of the source ----
      const mapStage = $('[data-guide-map]', section);
      if (mapStage && map) {
        const float = $('.guide__float', mapStage);
        map.grown = 0;
        map.draw();
        gsap.timeline({ scrollTrigger: { trigger: mapStage, start: 'top 72%', once: true } })
          .from(float, { y: 70, scale: 0.86, rotation: -5, autoAlpha: 0, duration: 1.1, ease: 'back.out(1.4)' })
          .to(map, { grown: 1, duration: 1.5, ease: 'power2.inOut', onUpdate: () => { if (!map.active) map.draw(); } }, '-=0.25')
          .from($$('[data-guide-places] [data-pick]', section), { y: 18, autoAlpha: 0, duration: 0.5, stagger: 0.07, ease: 'power3.out' }, '-=0.9')
          // then a slow hover, for as long as the page is open
          .to(float, { yPercent: -2.4, duration: 3.2, yoyo: true, repeat: -1, ease: 'sine.inOut' });
        // a small drift with the scroll
        gsap.fromTo(mapStage, { y: 30 }, { y: -30, ease: 'none', scrollTrigger: { trigger: mapStage, start: 'top bottom', end: 'bottom top', scrub: true } });
      }

      // ---- the ring spins into place and the marble drops on it ----
      const ringStage = $('[data-guide-cycle]', section);
      if (ringStage) {
        gsap.timeline({ scrollTrigger: { trigger: ringStage, start: 'top 72%', once: true } })
          .from($('.guide__ringpicture', ringStage), { rotation: -40, scale: 0.7, autoAlpha: 0, duration: 1.1, ease: 'back.out(1.5)' })
          .from($('[data-cycle-marble]', ringStage), { yPercent: -420, autoAlpha: 0, duration: 0.9, ease: 'bounce.out' }, '-=0.35')
          .from($$('[data-station]', ringStage), { scale: 0, autoAlpha: 0, duration: 0.45, stagger: 0.12, ease: 'back.out(2.2)' }, '-=0.5');
      }

      // ---- the three rows of marbles: they come in, then loop while they are on screen ----
      const families = $('.guide__families', section);
      if (families) {
        gsap.from($$('.guide__family', families), { y: 50, autoAlpha: 0, duration: 0.8, stagger: 0.14, ease: 'power3.out', scrollTrigger: { trigger: families, start: 'top 80%', once: true } });
        const loops = familyLoops(section);
        window.ScrollTrigger.create({ trigger: families, start: 'top bottom', end: 'bottom top', onToggle: (self) => loops.forEach((loop) => (self.isActive ? loop.play() : loop.pause())) });
      }

      // ---- the numbers: the lit dots pop one by one, the age counts up ----
      const field = $('.guide__dots', section);
      if (field) {
        gsap.timeline({ scrollTrigger: { trigger: field, start: 'top 82%', once: true } })
          .from(field, { autoAlpha: 0, scale: 0.94, duration: 0.7, ease: 'power2.out' })
          .from($$('i', field), { scale: 0, duration: 0.6, stagger: 0.22, ease: 'back.out(3.5)' }, '-=0.1')
          .to($$('i', field), { scale: 1.6, duration: 0.5, yoyo: true, repeat: 1, stagger: 0.08, ease: 'sine.inOut' });
      }
      $$('[data-guide-count]', section).forEach((element) => {
        const value = Number(element.dataset.guideCount);
        const counter = { value: 0 };
        gsap.to(counter, {
          value, duration: CONFIG.countUp, ease: 'power2.out',
          onUpdate: () => { element.textContent = counter.value.toFixed(1); },
          scrollTrigger: { trigger: element, start: 'top 85%', once: true },
        });
      });
    }, section);
    return () => context.revert();
  }

  window.GuideScenes = { build, CONFIG };
}());
