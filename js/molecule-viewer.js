/**
 * molecule-viewer.js - a small gallery of molecules you can turn in your hand.
 *
 * WHAT IT DOES
 *   Shows one molecule at a time as a ball-and-stick model that turns slowly.
 *   Drag to turn it yourself. Hover an atom to read its name. Click an atom to
 *   light up every atom of the same element and count them. The buttons under
 *   the model switch molecule: the atoms of the old one shrink away and the
 *   new one pops into place.
 *
 * HOW IT WORKS
 *   Structures come from window.MOLECULES (js/molecules-data.js, real 3D
 *   coordinates from PubChem). At each frame the atoms are rotated, projected
 *   with a slight perspective and drawn from back to front together with the
 *   bonds. Atoms reuse the marble pictures of the site: carbon ink, hydrogen
 *   cream, oxygen coral, nitrogen blue.
 *
 *   The texts shown next to the model live in the page (index.html), one
 *   <li data-molecule="..."> per molecule, so they are readable without
 *   JavaScript too.
 *
 * Usage:
 *   const viewer = new MoleculeViewer(wrapper);
 *   viewer.setActive(true);    // draw only while visible
 *   viewer.show('serotonin');
 *
 * Requires GSAP (window.gsap) for its ticker.
 */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // PARAMETERS
  // --------------------------------------------------------------------------
  const CONFIG = {
    elements: {
      C: { name: 'carbon', sprite: 'ink', colour: '#15102e', radius: 0.42 },
      H: { name: 'hydrogen', sprite: 'paper', colour: '#f6efe2', radius: 0.26 },
      O: { name: 'oxygen', sprite: 'coral', colour: '#ff5436', radius: 0.4 },
      N: { name: 'nitrogen', sprite: 'cobalt', colour: '#4a5cf0', radius: 0.41 },
    },
    bondRadius: 0.1,          // angstrom
    doubleGap: 0.2,           // distance between the two sticks of a double bond
    bondColour: '#f6efe2',
    ink: '#15102e',
    fill: 0.47,               // the molecule fills this fraction of the canvas (radius)
    perspective: 16,          // viewing distance in angstrom (smaller = stronger perspective)
    spin: 0.5,                // radians per second when left alone
    maxSpin: 4,
    pitch: 0.95,              // tilt of the molecule plane away from the screen (radians)
    swap: 0.22,               // seconds for the old molecule to shrink away
    grow: 0.75,               // seconds for the new one to pop in
    highlight: 1.6,           // seconds a clicked element stays lit
    pixelRatio: 2,
  };

  class MoleculeViewer {
    /** @param {HTMLElement} wrapper element holding the canvas, the tabs and the list of texts */
    constructor(wrapper) {
      this.wrapper = wrapper;
      this.canvas = wrapper.querySelector('.molecules__canvas');
      this.context = this.canvas.getContext('2d');
      this.items = Array.from(wrapper.querySelectorAll('[data-molecule]'));
      this.tabs = wrapper.querySelector('.molecules__tabs');
      this.count = wrapper.querySelector('[data-molecule-count]');
      this.data = {};
      (window.MOLECULES || []).forEach((molecule) => { this.data[molecule.id] = molecule; });
      this.active = false;
      this.yaw = 0.4;
      this.pitch = CONFIG.pitch;
      this.yawSpeed = CONFIG.spin;
      this.appear = 1;                 // 0 = nothing, 1 = fully grown
      this.leaving = null;             // { until, next } while the old molecule shrinks
      this.hover = -1;                 // index of the atom under the pointer
      this.lit = null;                 // { element, until } after a click on an atom
      this.pointer = null;
      this.time = 0;
      this.sprites = {};
      this.tick = this.tick.bind(this);

      Object.values(CONFIG.elements).forEach((element) => {
        const image = new Image();
        image.onload = () => { this.sprites[element.sprite] = image; if (!this.active) this.draw(); };
        image.src = `./assets/img/marble-${element.sprite}.webp`;
      });

      this.buildTabs();
      this.resize();
      if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(this.canvas);
      this.bindPointer();
      this.select(this.items[0] ? this.items[0].dataset.molecule : null, true);
    }

    // ----------------------------------------------------------------- setup ----
    /** One button per molecule described in the page. */
    buildTabs() {
      this.buttons = this.items.map((item) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'molecules__tab';
        button.setAttribute('role', 'tab');
        button.textContent = item.dataset.label || item.querySelector('.molecule__name').textContent;
        button.addEventListener('click', () => this.show(item.dataset.molecule));
        this.tabs.appendChild(button);
        return button;
      });
    }

    resize() {
      const width = this.canvas.clientWidth || 400;
      const ratio = Math.min(window.devicePixelRatio || 1, CONFIG.pixelRatio);
      this.canvas.width = Math.round(width * ratio);
      this.canvas.height = Math.round(width * ratio);
      this.size = this.canvas.width;
      this.ratio = ratio;
      if (!this.active) this.draw();
    }

    setActive(active) {
      if (active === this.active || !window.gsap) return;
      this.active = active;
      if (active) window.gsap.ticker.add(this.tick);
      else window.gsap.ticker.remove(this.tick);
    }

    begin() { /* nothing to start: the gallery is driven by the visitor */ }

    // ------------------------------------------------------------ molecules ----
    /** Switch to another molecule with a shrink-then-grow transition. */
    show(id) {
      if (!this.data[id] || id === this.currentId) return;
      this.leaving = { until: this.time + CONFIG.swap, next: id };
    }

    /** Make a molecule current at once (texts, tab, geometry). */
    select(id, instant = false) {
      if (!id || !this.data[id]) return;
      this.currentId = id;
      this.molecule = this.data[id];
      this.extent = Math.max(...this.molecule.atoms.map((a) => Math.hypot(a[1], a[2], a[3]) + CONFIG.elements[a[0]].radius));
      this.appear = instant ? 1 : 0;
      this.hover = -1;
      this.lit = null;
      this.items.forEach((item, index) => {
        const current = item.dataset.molecule === id;
        item.classList.toggle('is-current', current);
        this.buttons[index].classList.toggle('is-on', current);
        this.buttons[index].setAttribute('aria-selected', String(current));
      });
      if (this.count) this.count.textContent = `${this.molecule.atoms.length} atoms. Click one.`;
      if (!this.active) this.draw();
    }

    bindPointer() {
      const { canvas } = this;
      let drag = null;
      const place = (event) => {
        const box = canvas.getBoundingClientRect();
        this.pointer = { x: ((event.clientX - box.left) / box.width) * this.size, y: ((event.clientY - box.top) / box.height) * this.size };
      };
      canvas.addEventListener('pointerdown', (event) => {
        drag = { x: event.clientX, y: event.clientY, moved: 0, touch: event.pointerType === 'touch' };
        place(event);
        if (!drag.touch) canvas.setPointerCapture(event.pointerId);
        canvas.classList.add('is-grabbing');
      });
      canvas.addEventListener('pointermove', (event) => {
        place(event);
        if (!drag) return;
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        drag.moved += Math.abs(dx) + Math.abs(dy);
        this.yaw += dx * 0.012;
        this.yawSpeed = Math.max(-CONFIG.maxSpin, Math.min(CONFIG.maxSpin, dx * 0.6));
        if (!drag.touch) this.pitch = Math.max(-0.2, Math.min(1.45, this.pitch + dy * 0.01));
        drag.x = event.clientX;
        drag.y = event.clientY;
      });
      const end = (event) => {
        canvas.classList.remove('is-grabbing');
        if (drag && drag.moved < 7 && event.type === 'pointerup') {
          place(event);
          const index = this.atomAt(this.pointer);
          if (index >= 0) this.light(this.molecule.atoms[index][0]);
        }
        drag = null;
      };
      canvas.addEventListener('pointerup', end);
      canvas.addEventListener('pointercancel', end);
      canvas.addEventListener('pointerleave', () => { this.pointer = null; this.hover = -1; });
    }

    /** Light up every atom of one element and say how many there are. */
    light(element) {
      this.lit = { element, until: this.time + CONFIG.highlight };
      const n = this.molecule.atoms.filter((atom) => atom[0] === element).length;
      const name = CONFIG.elements[element].name;
      if (this.count) this.count.textContent = `${n} ${name}${n > 1 ? 's' : ''} out of ${this.molecule.atoms.length} atoms`;
    }

    /** Index of the front-most atom under a canvas point, or -1. */
    atomAt(point) {
      if (!point || !this.projected) return -1;
      let best = -1;
      let bestDepth = -Infinity;
      this.projected.forEach((p, index) => {
        if (Math.hypot(p.x - point.x, p.y - point.y) <= p.r * 1.15 && p.z > bestDepth) { best = index; bestDepth = p.z; }
      });
      return best;
    }

    // ------------------------------------------------------------- animation ----
    tick(time, deltaTime) {
      const dt = Math.min(0.05, (deltaTime || 16.7) / 1000);
      this.time += dt;
      this.yawSpeed += (CONFIG.spin - this.yawSpeed) * Math.min(1, dt * 1.2);
      this.yaw += this.yawSpeed * dt;
      if (this.leaving) {
        this.appear = Math.max(0, (this.leaving.until - this.time) / CONFIG.swap);
        if (this.time >= this.leaving.until) { const { next } = this.leaving; this.leaving = null; this.select(next); }
      } else if (this.appear < 1) {
        this.appear = Math.min(1, this.appear + dt / CONFIG.grow);
      }
      if (this.lit && this.time > this.lit.until) this.lit = null;
      this.draw();
      this.hover = this.pointer ? this.atomAt(this.pointer) : -1;
      this.canvas.classList.toggle('is-over', this.hover >= 0);
    }

    // --------------------------------------------------------------- drawing ----
    draw() {
      const c = this.context;
      const { size, molecule } = this;
      if (!size || !molecule) return;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, size, size);
      const unit = (size * CONFIG.fill) / this.extent;                 // pixels per angstrom
      const cy = Math.cos(this.yaw);
      const sy = Math.sin(this.yaw);
      const cp = Math.cos(this.pitch);
      const sp = Math.sin(this.pitch);
      const count = molecule.atoms.length;
      // each atom grows a little after the previous one ("pop" with a small overshoot)
      const growth = (index) => {
        if (this.leaving) return this.appear;
        const t = Math.max(0, Math.min(1, this.appear * 1.6 - (index / count) * 0.6));
        const s = 1.70158;
        return 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2;             // back.out
      };
      this.projected = molecule.atoms.map((atom, index) => {
        // spin in the molecule's own plane (flat molecules lie in XY), then tilt that plane towards the viewer:
        // like a plate turning on a table seen from above, the molecule is never seen edge-on
        const x = atom[1] * cy - atom[2] * sy;
        const y0 = atom[1] * sy + atom[2] * cy;
        const y = y0 * cp - atom[3] * sp;
        const z = y0 * sp + atom[3] * cp;
        const k = CONFIG.perspective / (CONFIG.perspective - z);
        const element = CONFIG.elements[atom[0]];
        return { x: size / 2 + x * unit * k, y: size / 2 - y * unit * k, z, k, r: element.radius * unit * k * growth(index), element, symbol: atom[0], index };
      });

      // atoms and bonds in one list, the farthest first
      const items = this.projected.map((p) => ({ z: p.z, atom: p }));
      molecule.bonds.forEach((bond) => {
        const a = this.projected[bond[0]];
        const b = this.projected[bond[1]];
        items.push({ z: (a.z + b.z) / 2 - 0.01, bond: [a, b, bond[2]] });
      });
      items.sort((p, q) => p.z - q.z);

      c.lineCap = 'round';
      const visible = this.leaving ? this.appear : Math.min(1, this.appear * 2);
      items.forEach((item) => {
        if (item.bond) {
          const [a, b, order] = item.bond;
          if (a.r < 0.5 || b.r < 0.5) return;
          const width = CONFIG.bondRadius * 2 * unit * ((a.k + b.k) / 2);
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const length = Math.hypot(dx, dy) || 1;
          const nx = (-dy / length) * CONFIG.doubleGap * unit * 0.5;
          const ny = (dx / length) * CONFIG.doubleGap * unit * 0.5;
          const offsets = order === 2 ? [-1, 1] : [0];
          c.globalAlpha = visible;
          offsets.forEach((side) => {
            [[width + 3 * this.ratio, CONFIG.ink], [width, CONFIG.bondColour]].forEach(([w, colour]) => {
              c.strokeStyle = colour;
              c.lineWidth = order === 2 ? w * 0.72 : w;
              c.beginPath();
              c.moveTo(a.x + nx * side, a.y + ny * side);
              c.lineTo(b.x + nx * side, b.y + ny * side);
              c.stroke();
            });
          });
          c.globalAlpha = 1;
          return;
        }
        const p = item.atom;
        if (p.r < 0.5) return;
        const lit = this.lit && this.lit.element === p.symbol;
        const pulse = lit ? 1 + 0.16 * Math.sin((this.time * 9) + p.index) : 1;
        const r = p.r * pulse;
        if (lit) {                                                       // halo around the atoms of the chosen element
          c.globalAlpha = 0.35;
          c.fillStyle = '#ffffff';
          c.beginPath();
          c.arc(p.x, p.y, r * 1.5, 0, Math.PI * 2);
          c.fill();
          c.globalAlpha = 1;
        }
        const sprite = this.sprites[p.element.sprite];
        if (sprite) c.drawImage(sprite, p.x - r * 1.1, p.y - r * 1.1, r * 2.2, r * 2.2);
        else { c.fillStyle = p.element.colour; c.beginPath(); c.arc(p.x, p.y, r, 0, Math.PI * 2); c.fill(); }
        if (p.index === this.hover) {
          c.strokeStyle = '#ffffff';
          c.lineWidth = 2.5 * this.ratio;
          c.beginPath();
          c.arc(p.x, p.y, r + 3 * this.ratio, 0, Math.PI * 2);
          c.stroke();
        }
      });

      // name of the atom under the pointer
      if (this.hover >= 0 && this.projected[this.hover]) {
        const p = this.projected[this.hover];
        const label = p.element.name;
        c.font = `600 ${13 * this.ratio}px "JetBrains Mono", ui-monospace, monospace`;
        const w = c.measureText(label).width + 16 * this.ratio;
        const h = 24 * this.ratio;
        const x = Math.max(4, Math.min(size - w - 4, p.x - w / 2));
        const y = Math.max(4, p.y - p.r - h - 8 * this.ratio);
        c.fillStyle = CONFIG.ink;
        c.beginPath();
        if (c.roundRect) c.roundRect(x, y, w, h, h / 2); else c.rect(x, y, w, h);
        c.fill();
        c.fillStyle = '#f6efe2';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(label, x + w / 2, y + h / 2 + this.ratio);
      }
    }
  }

  window.MoleculeViewer = MoleculeViewer;
}());
