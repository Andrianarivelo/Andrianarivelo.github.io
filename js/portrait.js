/**
 * portrait.js - the portrait, rebuilt out of marbles.
 *
 * The photograph is sampled on a square grid. Each cell becomes one marble
 * that knows its home position, so the face is readable at rest. The marbles
 * are small physical bodies: the pointer pushes them away and a spring brings
 * each one home. Around the pointer a round lens shows the real photograph.
 * A click (or Enter / Space) switches between three renderings:
 *
 *   marbles    one coloured marble per cell (the colour of the photo there)
 *   halftone   cream dots on ink, their size follows the brightness
 *   photo      the plain photograph
 *
 * Usage:
 *   const portrait = new MarblePortrait(element, { onMode: (label) => ... });
 *   portrait.assemble();        // let the scattered marbles fly home (once)
 *   portrait.setActive(true);   // run the animation loop only while visible
 *
 * Requires GSAP (window.gsap) for its ticker.
 */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // PARAMETERS
  // --------------------------------------------------------------------------
  const CONFIG = {
    grid: 46,               // marbles per side (desktop)
    gridSmall: 34,          // marbles per side when the portrait is narrower than 320 px
    spring: 0.085,          // pull towards the home position
    damping: 0.80,          // velocity kept at each frame
    reach: 0.20,            // radius of the pointer influence, fraction of the portrait width
    push: 3.2,              // strength of the repulsion
    lens: 0.17,             // radius of the photo lens, fraction of the portrait width
    ease: 0.14,             // how fast size and colour follow a change of mode
    modes: ['marbles', 'halftone', 'photo'],
    ink: [21, 16, 46],
    paper: [246, 239, 226],
  };

  class MarblePortrait {
    /**
     * @param {HTMLElement} element  wrapper holding the <img> and the <canvas>
     * @param {{onMode?: function(string)}} options
     */
    constructor(element, options = {}) {
      this.element = element;
      this.image = element.querySelector('img');
      this.canvas = element.querySelector('canvas');
      this.context = this.canvas.getContext('2d');
      this.onMode = options.onMode || (() => {});
      this.mode = 0;
      this.dots = [];
      this.pointer = { x: -9999, y: -9999, inside: false };
      this.lens = 0;              // current lens radius (eased)
      this.photo = 0;             // opacity of the full photo (eased)
      this.active = false;
      this.assembled = false;
      this.ready = false;
      this.tick = this.tick.bind(this);

      const start = () => { this.build(); this.ready = true; this.draw(); };
      // the <img> is lazy: force it, then sample it as soon as it is decoded
      this.image.loading = 'eager';
      if (this.image.complete && this.image.naturalWidth) start();
      else this.image.addEventListener('load', start, { once: true });

      // interactions
      element.setAttribute('role', 'button');
      element.setAttribute('tabindex', '0');
      element.setAttribute('aria-label', `${this.image.alt || 'Portrait'}, drawn with marbles. Activate to change its rendering.`);
      element.addEventListener('pointermove', (event) => {
        const box = this.canvas.getBoundingClientRect();
        this.pointer.x = ((event.clientX - box.left) / box.width) * this.size;
        this.pointer.y = ((event.clientY - box.top) / box.height) * this.size;
        this.pointer.inside = true;
      });
      element.addEventListener('pointerleave', () => { this.pointer.inside = false; });
      element.addEventListener('click', () => this.next());
      element.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this.next(); }
      });
      let resizeTimer = 0;
      window.addEventListener('resize', () => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => { if (this.ready) { this.build(); this.draw(); } }, 200);
      });
    }

    /** Sample the photograph and create one marble per cell. */
    build() {
      const width = this.element.clientWidth || 400;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      this.size = width;
      this.canvas.width = Math.round(width * ratio);
      this.canvas.height = Math.round(width * ratio);
      this.context.setTransform(ratio, 0, 0, ratio, 0, 0);

      const grid = width < 320 ? CONFIG.gridSmall : CONFIG.grid;
      const sampler = document.createElement('canvas');
      sampler.width = grid;
      sampler.height = grid;
      const sample = sampler.getContext('2d', { willReadFrequently: true });
      sample.drawImage(this.image, 0, 0, grid, grid);     // the browser averages each cell for us
      const pixels = sample.getImageData(0, 0, grid, grid).data;

      const cell = width / grid;
      const keep = this.assembled;
      this.cell = cell;
      this.dots = [];
      for (let row = 0; row < grid; row += 1) {
        for (let column = 0; column < grid; column += 1) {
          const offset = (row * grid + column) * 4;
          const r = pixels[offset];
          const g = pixels[offset + 1];
          const b = pixels[offset + 2];
          const brightness = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
          const homeX = (column + 0.5) * cell;
          const homeY = (row + 0.5) * cell;
          this.dots.push({
            homeX, homeY,
            // before the first assembly the marbles lie scattered below the frame
            x: keep ? homeX : Math.random() * width,
            y: keep ? homeY : width + Math.random() * width * 0.6,
            vx: 0, vy: 0,
            colour: [r, g, b],
            brightness,
            radius: cell * 0.5,
            shown: [r, g, b],
          });
        }
      }
    }

    /** Release the marbles: they fly to their home position. */
    assemble() {
      this.assembled = true;
    }

    /** Start or stop the animation loop. */
    setActive(active) {
      if (active === this.active || !window.gsap) return;
      this.active = active;
      if (active) window.gsap.ticker.add(this.tick);
      else window.gsap.ticker.remove(this.tick);
    }

    /** Switch to the next rendering. */
    next() {
      this.mode = (this.mode + 1) % CONFIG.modes.length;
      this.onMode(CONFIG.modes[this.mode]);
    }

    /** One animation frame: physics, then drawing. */
    tick() {
      if (!this.ready) return;
      const { pointer, size, cell } = this;
      const reach = size * CONFIG.reach;
      const mode = CONFIG.modes[this.mode];
      const pushing = pointer.inside && mode !== 'photo';

      this.dots.forEach((dot) => {
        if (this.assembled) {
          let ax = (dot.homeX - dot.x) * CONFIG.spring;
          let ay = (dot.homeY - dot.y) * CONFIG.spring;
          if (pushing) {
            const dx = dot.x - pointer.x;
            const dy = dot.y - pointer.y;
            const distance = Math.hypot(dx, dy) || 0.001;
            if (distance < reach) {
              const force = ((reach - distance) / reach) * CONFIG.push;
              ax += (dx / distance) * force;
              ay += (dy / distance) * force;
            }
          }
          dot.vx = (dot.vx + ax) * CONFIG.damping;
          dot.vy = (dot.vy + ay) * CONFIG.damping;
          dot.x += dot.vx;
          dot.y += dot.vy;
        }
        // size and colour ease towards the current rendering
        const targetRadius = mode === 'halftone' ? cell * (0.1 + 0.52 * dot.brightness ** 0.85) : cell * 0.5;
        const target = mode === 'halftone' ? CONFIG.paper : dot.colour;
        dot.radius += (targetRadius - dot.radius) * CONFIG.ease;
        for (let channel = 0; channel < 3; channel += 1) dot.shown[channel] += (target[channel] - dot.shown[channel]) * CONFIG.ease;
      });

      this.lens += ((pushing ? size * CONFIG.lens : 0) - this.lens) * 0.18;
      this.photo += ((mode === 'photo' ? 1 : 0) - this.photo) * 0.12;
      this.draw();
    }

    draw() {
      const { context, size } = this;
      const mode = CONFIG.modes[this.mode];
      context.clearRect(0, 0, size, size);
      context.fillStyle = `rgb(${CONFIG.ink.join(',')})`;
      context.fillRect(0, 0, size, size);

      if (this.photo < 0.98) {
        const glossy = mode === 'marbles';
        this.dots.forEach((dot) => {
          const [r, g, b] = dot.shown;
          context.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
          context.beginPath();
          context.arc(dot.x, dot.y, Math.max(0.2, dot.radius), 0, Math.PI * 2);
          context.fill();
          if (glossy && dot.radius > 2.4) {            // a small highlight turns a disc into a marble
            context.fillStyle = 'rgba(255,255,255,0.3)';
            context.beginPath();
            context.arc(dot.x - dot.radius * 0.3, dot.y - dot.radius * 0.32, dot.radius * 0.24, 0, Math.PI * 2);
            context.fill();
          }
        });
      }
      if (this.photo > 0.02) {
        context.globalAlpha = this.photo;
        context.drawImage(this.image, 0, 0, size, size);
        context.globalAlpha = 1;
      }
      if (this.lens > 2) {                               // the lens shows the real photograph under the pointer
        context.save();
        context.beginPath();
        context.arc(this.pointer.x, this.pointer.y, this.lens, 0, Math.PI * 2);
        context.clip();
        context.drawImage(this.image, 0, 0, size, size);
        context.restore();
        context.strokeStyle = `rgb(${CONFIG.paper.join(',')})`;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(this.pointer.x, this.pointer.y, this.lens, 0, Math.PI * 2);
        context.stroke();
      }
    }
  }

  window.MarblePortrait = MarblePortrait;
}());
