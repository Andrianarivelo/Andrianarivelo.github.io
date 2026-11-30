/**
 * molecule-viewer.js - a small gallery of molecules you can turn in your hand.
 *
 * WHAT IT DOES
 *   Shows one molecule at a time as a ball-and-stick model that turns slowly.
 *   Drag to turn it yourself. Hover an atom to read its name. Click an atom to
 *   light up every atom of the same element and count them. The buttons under
 *   the model switch molecule: the atoms of the old one shrink away and the
 *   new one pops into place. Its protein is visible across the canvas from the start.
 *   After inactivity the molecule recedes along a shallow arc into the pocket.
 *   Input reopens the inspection view. Still mode offers both views without motion.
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
 * Animated mode uses the GSAP ticker. Still mode is event-driven.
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
    fill: 0.23,               // foreground ligand radius, as a fraction of canvas width
    foreground: [0.255, 0.25], // opening ligand centre, above and to the left of the protein
    perspective: 16,          // viewing distance in angstrom (smaller = stronger perspective)
    spin: 0.5,                // radians per second when left alone
    maxSpin: 4,
    pitch: 0.95,              // tilt of the molecule plane away from the screen (radians)
    swap: 0.22,               // seconds for the old molecule to shrink away
    grow: 0.75,               // seconds for the new one to pop in
    highlight: 1.6,           // seconds a clicked element stays lit
    pixelRatio: 2,
    dockWait: 3.5,            // seconds of inactivity before the zoom out
    dockDuration: 4.6,        // from the inspection view to the illustrated pocket
    releaseDuration: 0.72,    // return to inspection after input
    targetOpening: 0.61,      // the full protein is visible in the distant, lower-right plane
    targetSize: 0.87,         // a gentle push towards the target as the ligand binds
    targetEdge: 0.99,         // right and bottom registration of the square protein plate
    pocketY: 0.36,            // registration point shared by the five Blender renders
    boundMagnification: 1.8, // enlarge bound ligands for visibility while preserving differences in size
    boundPitch: 0.48,
    targets: {
      dopamine: { art: 'd2', angstroms: 59.06, angle: 56.1 },
      serotonin: { art: '5ht', angstroms: 75.66, angle: 52.1 },
      ethanol: { art: 'adh', angstroms: 85.76 },
      cocaine: { art: 'dat', angstroms: 103.64, angle: 54.3 },
      mdma: { art: 'sert', angstroms: 80.59 },
      mephedrone: { art: 'dat', angstroms: 103.64 },
    },
  };

  class MoleculeViewer {
    /** @param {HTMLElement} wrapper element holding the canvas, the tabs and the list of texts */
    constructor(wrapper, { still = false } = {}) {
      this.wrapper = wrapper;
      this.canvas = wrapper.querySelector('.molecules__canvas');
      this.context = this.canvas.getContext('2d');
      this.items = Array.from(wrapper.querySelectorAll('[data-molecule]'));
      this.tabs = wrapper.querySelector('.molecules__tabs');
      this.count = wrapper.querySelector('[data-molecule-count]');
      this.targetName = wrapper.querySelector('[data-target-name]');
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
      this.targets = new Map();
      this.reduced = still || !window.gsap || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.dock = 0;                    // continuous progress, reusable in reverse on input
      this.lastInput = 0;
      this.dragging = false;
      this.presented = false;
      this.selectedAtom = -1;
      this.tick = this.tick.bind(this);

      Object.values(CONFIG.elements).forEach((element) => {
        const image = new Image();
        image.onload = () => { this.sprites[element.sprite] = image; this.draw(); };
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
      this.draw();
    }

    setActive(active) {
      if (active === this.active || this.reduced) return;
      this.active = active;
      if (active) window.gsap.ticker.add(this.tick);
      else window.gsap.ticker.remove(this.tick);
    }

    /** The wait begins when the panel actually reaches the reader. */
    begin() {
      if (this.presented) return;
      this.presented = true;
      this.lastInput = this.time;
    }

    /** Fetch the target of the chosen tab; the two DAT molecules share one render. */
    loadTarget(id = this.currentId) {
      const target = CONFIG.targets[id];
      if (!target || this.targets.has(target.art)) return;
      const image = new Image();
      this.targets.set(target.art, image);
      image.onload = () => {
        if (CONFIG.targets[this.currentId]?.art !== target.art) return;
        this.lastInput = this.time;
        this.draw();
      };
      image.onerror = () => { if (CONFIG.targets[this.currentId]?.art === target.art) this.draw(); };
      image.src = './assets/binding/' + target.art + '.webp';
    }

    /** A pointer or keyboard action reopens the model at inspection scale. */
    inspect() {
      this.lastInput = this.time;
      if (this.reduced) {
        this.dock = 0;
      }
    }

    // ------------------------------------------------------------ molecules ----
    /** Switch to another molecule with a shrink-then-grow transition. */
    show(id) {
      if (!this.data[id]) return;
      if (this.reduced || !this.active) {
        this.leaving = null;
        this.select(id, true);
        return;
      }
      if (id === this.currentId) {
        this.leaving = null;
        this.inspect();
        return;
      }
      this.loadTarget(id);   // fetch during the outgoing tab's short transition
      this.leaving = { until: this.time + CONFIG.swap, next: id };
    }

    /** Make a molecule current at once (texts, tab, geometry). */
    select(id, instant = false) {
      if (!id || !this.data[id]) return;
      this.currentId = id;
      this.lastInput = this.time;
      this.selectedAtom = -1;
      this.dock = 0;                    // both moving and still views open with the pair apart
      this.projected = null;
      this.molecule = this.data[id];
      this.extent = Math.max(...this.molecule.atoms.map((a) => Math.hypot(a[1], a[2], a[3]) + CONFIG.elements[a[0]].radius));
      this.boundYaw = Math.round(this.yaw / (2 * Math.PI)) * 2 * Math.PI;
      this.boundRoll = this.registrationAngle(CONFIG.targets[id]);
      this.appear = instant ? 1 : 0;
      this.hover = -1;
      this.lit = null;
      this.items.forEach((item, index) => {
        const current = item.dataset.molecule === id;
        if (current && this.targetName) this.targetName.textContent = item.querySelector('.molecule__tag').textContent;
        item.classList.toggle('is-current', current);
        this.buttons[index].classList.toggle('is-on', current);
        this.buttons[index].setAttribute('aria-selected', String(current));
      });
      if (this.count) this.count.textContent = `${this.molecule.atoms.length} atoms. Click one.`;
      this.loadTarget();
      if (!this.active) this.draw();
    }

    /** Align the model's long axis to the observed ligand in a render when available.
     * This registers an illustration; it does not fit atomic coordinates to a binding site.
     */
    registrationAngle(target) {
      if (!Number.isFinite(target?.angle)) return 0;
      const cp = Math.cos(CONFIG.boundPitch);
      const sp = Math.sin(CONFIG.boundPitch);
      const heavy = this.molecule.atoms.filter(atom => atom[0] !== 'H').map(([,x,y,z]) => {
        const perspective = CONFIG.perspective / (CONFIG.perspective - y * sp - z * cp);
        return [x * perspective, (-y * cp + z * sp) * perspective];
      });
      const meanX = heavy.reduce((sum, p) => sum + p[0], 0) / heavy.length;
      const meanY = heavy.reduce((sum, p) => sum + p[1], 0) / heavy.length;
      let xx = 0, yy = 0, xy = 0;
      heavy.forEach(([x,y]) => {
        xx += (x - meanX) ** 2;
        yy += (y - meanY) ** 2;
        xy += (x - meanX) * (y - meanY);
      });
      const difference = target.angle * Math.PI / 180 - .5 * Math.atan2(2 * xy, xx - yy);
      return .5 * Math.atan2(Math.sin(2 * difference), Math.cos(2 * difference));
    }

    bindPointer() {
      const { canvas } = this;
      let drag = null;
      const place = (event) => {
        const box = canvas.getBoundingClientRect();
        this.pointer = { x: ((event.clientX - box.left) / box.width) * this.size, y: ((event.clientY - box.top) / box.height) * this.size };
      };
      canvas.addEventListener('pointerdown', (event) => {
        place(event);
        // Remember the atom under the finger before the inspection view expands.
        drag = { x: event.clientX, y: event.clientY, moved: 0, touch: event.pointerType === 'touch', atom: this.atomAt(this.pointer) };
        this.inspect();
        this.selectedAtom = -1;
        this.dragging = true;
        if (this.reduced) this.draw();
        if (!drag.touch) canvas.setPointerCapture(event.pointerId);
        canvas.classList.add('is-grabbing');
      });
      canvas.addEventListener('pointermove', (event) => {
        place(event);
        this.selectedAtom = -1;
        // A quiet pointer can stay over the illustration while idle docking runs.
        if (drag || !this.reduced) this.inspect();
        if (!drag) {
          this.hover = this.atomAt(this.pointer);
          if (this.reduced) this.draw();
          return;
        }
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        drag.moved += Math.abs(dx) + Math.abs(dy);
        this.yaw += dx * 0.012;
        this.yawSpeed = Math.max(-CONFIG.maxSpin, Math.min(CONFIG.maxSpin, dx * 0.6));
        if (!drag.touch) this.pitch = Math.max(-0.2, Math.min(1.45, this.pitch + dy * 0.01));
        drag.x = event.clientX;
        drag.y = event.clientY;
        if (this.reduced) this.draw();
      });
      const end = (event) => {
        canvas.classList.remove('is-grabbing');
        if (drag && drag.moved < 7 && event.type === 'pointerup') {
          place(event);
          const index = drag.atom >= 0 ? drag.atom : this.atomAt(this.pointer);
          if (index >= 0) this.light(this.molecule.atoms[index][0]);
        }
        drag = null;
        this.dragging = false;
        this.lastInput = this.time;
        if (this.reduced) this.draw();
      };
      canvas.addEventListener('pointerup', end);
      canvas.addEventListener('pointercancel', end);
      canvas.addEventListener('pointerleave', () => {
        this.pointer = null;
        this.hover = -1;
        if (this.reduced && !this.dragging) {
          this.dock = 1;
          this.draw();
        }
      });
      // Arrow keys explore the atoms in the same order as the structure data.
      canvas.tabIndex = 0;
      canvas.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight Enter Escape');
      canvas.addEventListener('keydown', (event) => {
        if (!this.molecule || !['ArrowLeft', 'ArrowRight', 'Enter', 'Escape'].includes(event.key)) return;
        event.preventDefault();
        if (event.key === 'Escape') {
          this.selectedAtom = -1;
          this.dock = this.reduced ? 1 : this.dock;
          this.lastInput = this.time - CONFIG.dockWait;
        } else {
          this.inspect();
          const n = this.molecule.atoms.length;
          if (event.key === 'ArrowLeft') this.selectedAtom = this.selectedAtom < 0 ? n - 1 : (this.selectedAtom + n - 1) % n;
          else if (event.key === 'ArrowRight') this.selectedAtom = (this.selectedAtom + 1) % n;
          else if (this.selectedAtom < 0) this.selectedAtom = 0;
          const element = this.molecule.atoms[this.selectedAtom][0];
          if (event.key === 'Enter') this.light(element);
          else if (this.count) this.count.textContent = CONFIG.elements[element].name + ', atom ' + (this.selectedAtom + 1) + ' of ' + n;
        }
        this.hover = this.selectedAtom;
        this.draw();
      });
      canvas.addEventListener('blur', () => {
        this.selectedAtom = -1;
        this.lastInput = this.time;
        if (this.reduced) {
          this.dock = 1;
          this.hover = -1;
          this.draw();
        }
      });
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
      const target = this.targets.get(CONFIG.targets[this.currentId]?.art);
      const ready = target && target.complete && target.naturalWidth;
      const idle = this.presented && ready && !this.dragging && !this.leaving &&
        this.time - this.lastInput > CONFIG.dockWait && this.selectedAtom < 0;
      // A settled plate is a still image. Resume drawing only when its state changes.
      if (idle && this.dock === 1 && this.appear === 1 && !this.lit && this.hover < 0) return;
      if (idle && this.dock === 0) this.boundYaw = Math.round(this.yaw / (2 * Math.PI)) * 2 * Math.PI;
      this.dock = idle ? Math.min(1, this.dock + dt / CONFIG.dockDuration)
        : Math.max(0, this.dock - dt / CONFIG.releaseDuration);
      // The ligand settles into a fixed pose once it reaches the illustrated target.
      if (!this.dragging) this.yaw += this.yawSpeed * dt * (1 - this.dock) ** 2;
      if (this.leaving) {
        this.appear = Math.max(0, (this.leaving.until - this.time) / CONFIG.swap);
        if (this.time >= this.leaving.until) { const { next } = this.leaving; this.leaving = null; this.select(next); }
      } else if (this.appear < 1) {
        this.appear = Math.min(1, this.appear + dt / CONFIG.grow);
      }
      if (this.lit && this.time > this.lit.until) this.lit = null;
      this.draw();
      this.hover = this.selectedAtom >= 0 ? this.selectedAtom : (idle ? -1 : this.atomAt(this.pointer));
      this.canvas.classList.toggle('is-over', this.hover >= 0);
    }

    // --------------------------------------------------------------- drawing ----
    draw() {
      const c = this.context;
      const { size, molecule } = this;
      if (!size || !molecule) return;
      const target = CONFIG.targets[this.currentId];
      const plate = this.targets.get(target?.art);
      // Paint the pair together on the first frame; an unavailable plate still allows atom inspection.
      if (plate && !plate.complete) return;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, size, size);
      const ready = Boolean(plate && plate.naturalWidth);
      const t = ready ? this.dock : 0;
      const smooth = t * t * (3 - 2 * t);
      const side = CONFIG.targetOpening + (CONFIG.targetSize - CONFIG.targetOpening) * smooth;
      const origin = CONFIG.targetEdge - side;
      if (ready) {
        c.globalAlpha = 1;
        c.drawImage(plate, origin * size, origin * size, side * size, side * size);
      }
      // Measure the approach relative to the current pocket. This keeps both bodies in
      // register as the view closes in, with zero separation at the last frame.
      const pocketX = origin + side * 0.5;
      const pocketY = origin + side * CONFIG.pocketY;
      const openingPocketX = CONFIG.targetEdge - 0.5 * CONFIG.targetOpening;
      const openingPocketY = CONFIG.targetEdge - (1 - CONFIG.pocketY) * CONFIG.targetOpening;
      const gap = 1 - smooth;
      const centreX = size * (ready ? pocketX + (CONFIG.foreground[0] - openingPocketX) * gap : 0.5);
      const centreY = size * (ready ? pocketY + (CONFIG.foreground[1] - openingPocketY) * gap - 0.045 * Math.sin(Math.PI * smooth) : 0.5);
      const boundRadius = target ? Math.max(.07, this.extent * CONFIG.targetSize * CONFIG.boundMagnification / target.angstroms) : CONFIG.fill;
      const radius = CONFIG.fill + (boundRadius - CONFIG.fill) * smooth;
      const unit = size * radius / this.extent;
      // Use the nearest whole turn so the final registration never unwinds the model.
      const yaw = this.yaw + smooth * (this.boundYaw - this.yaw);
      const pitch = this.pitch + smooth * (CONFIG.boundPitch - this.pitch);
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);
      const rollCos = Math.cos(this.boundRoll * smooth);
      const rollSin = Math.sin(this.boundRoll * smooth);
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
        return { x: centreX + (x * rollCos + y * rollSin) * unit * k,
          y: centreY + (x * rollSin - y * rollCos) * unit * k, z, k, r: element.radius * unit * k * growth(index), element, symbol: atom[0], index };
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
        const pulse = lit && !this.reduced ? 1 + 0.16 * Math.sin((this.time * 9) + p.index) : 1;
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
