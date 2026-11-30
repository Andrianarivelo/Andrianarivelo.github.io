/**
 * toy-model.js - interactive "liability-threshold" toy (a Galton board).
 *
 * WHAT IT SHOWS
 *   A marble falls through ROWS rows of pegs. At each peg it is pushed to the
 *   right with probability p, to the left with probability 1 - p. The bin in
 *   which it lands is the number of rightward pushes, i.e. a binomial variable
 *   B(ROWS, p): the sum of many small independent influences. This sum plays
 *   the role of the "liability" of the liability-threshold model (Falconer,
 *   1965). Marbles that land in bin >= THRESHOLD_BIN are "past the threshold".
 *
 *   The two sliders (inherited load, life events) add up and shift p, so the
 *   whole distribution drifts and the tail beyond the threshold grows.
 *
 * PLAYING WITH IT
 *   - Click a marble (lying in a bin, or still falling): it sticks to the
 *     pointer. Click again where it should fall. Press, drag and release works too.
 *   - Click the little tray at the top right to take a fresh marble the same way.
 *   - Click anywhere else on the board: a new marble falls from that spot.
 *   - On a touch screen: tap to drop a marble where you tap; tap a lying marble
 *     to pick it up, then tap where it should fall. Vertical swipes still
 *     scroll the page.
 *
 * WHAT IS COUNTED
 *   The percentage and the "model expects" value describe marbles that went
 *   through all ROWS rows of pegs. A marble released lower has received fewer
 *   pushes: it is drawn with a ring and left out of the statistics, so the
 *   comparison with the exact binomial tail stays true.
 *
 * WHAT IT IS NOT
 *   It contains no data and makes no prediction about anyone.
 *
 * Usage:
 *   const toy = new ToyModel(canvas, { onStats: ({ count, share, expected }) => ... });
 *   toy.setFactors(genes, life);   // both in 0..1
 *   toy.drop(100);  toy.reset();
 *
 * Requires GSAP (window.gsap) for the ticker and the landing bounce.
 */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // PARAMETERS (edit here)
  // --------------------------------------------------------------------------
  const CONFIG = {
    // model
    rows: 10,                 // rows of pegs = number of small pushes
    thresholdBin: 8,          // a marble with >= 8 rightward pushes crosses the threshold
    pMin: 0.30,               // rightward push probability when both sliders are at 0
    pMax: 0.80,               // ... when both sliders are at 1
    weightGenes: 0.5,         // relative weights of the two sliders (sum = 1)
    weightLife: 0.5,
    maxMarbles: 300,          // the board is cleared before exceeding this number
    // timing (seconds)
    dropInterval: 0.035,      // delay between two marbles of a batch
    chuteDuration: 0.29,      // roll along the stagehand's folded paper before the first peg
    hopDuration: 0.15,        // time to fall from one peg row to the next
    landDuration: 0.55,
    // geometry, in logical pixels (the canvas is 640 x 588 and scales with CSS)
    width: 640,
    height: 588,
    pegSpacingX: 52,
    pegSpacingY: 27,
    pegTop: 86,
    pegRadius: 4.2,
    marbleRadius: 9,          // while falling
    heldRadius: 12,           // while in the hand
    restRadius: 6.4,          // once stacked in a bin
    perLayer: 4,              // marbles side by side in one bin
    floor: 557,
    grabReach: 20,            // how close to a marble a press must be to take it (the nearest one wins)
    clickSlop: 7,             // a press that moved less than this (screen px) is a click, not a drag
    tray: { x: 536, y: 8, w: 80, h: 32 },   // where fresh marbles wait to be taken
    tapSlop: 12,              // a touch that moved less than this is a tap
    // colours
    colors: {
      board: '#f8f1df', ink: '#211937', falling: '#f3bb35', safe: '#388e7c', ill: '#be412e',
      line: '#c3b9a3', text: '#211937', ring: '#211937',
    },
    stagehands: './assets/img/toy-stagehands.svg',
  };

  /** n choose k. */
  function choose(n, k) {
    let result = 1;
    for (let i = 1; i <= k; i += 1) result = (result * (n - k + i)) / i;
    return result;
  }

  /** Exact P(X >= threshold) for X ~ Binomial(n, p). */
  function binomialTail(n, p, threshold) {
    let total = 0;
    for (let k = threshold; k <= n; k += 1) total += choose(n, k) * p ** k * (1 - p) ** (n - k);
    return total;
  }

  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

  class ToyModel {
    /**
     * @param {HTMLCanvasElement} canvas
     * @param {{onStats?: function}} options
     */
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.context = canvas.getContext('2d');
      this.onStats = options.onStats || (() => {});
      this.config = CONFIG;
      this.genes = 0.2;
      this.life = 0.35;
      this.marbles = [];                                  // every marble on the board
      this.binCount = new Array(CONFIG.rows + 1).fill(0); // slots already reserved per bin
      this.pegPulse = new Map();                          // "row:index" -> pulse amount (1 -> 0)
      this.queue = 0;                                     // marbles still to be released
      this.sinceDrop = 0;
      this.running = false;
      this.held = null;                                   // marble currently in the hand
      this.hover = null;                                  // marble under the pointer (highlighted)
      this.press = null;                                  // current mouse press: where it started, what it took
      this.touchStart = null;
      this.paperTime = 0;
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
      const type = getComputedStyle(canvas);
      this.labelFont = '550 20px ' + type.getPropertyValue('--f-body').trim();
      this.figureFont = 'italic 560 22px ' + type.getPropertyValue('--f-display').trim();
      this.tick = this.tick.bind(this);

      // crisp rendering on high-density screens (capped at 2x for performance)
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = CONFIG.width * ratio;
      canvas.height = CONFIG.height * ratio;
      this.context.scale(ratio, ratio);

      const stagehands = new Image();
      stagehands.onload = () => { this.stagehands = stagehands; this.draw(); };
      stagehands.src = CONFIG.stagehands;
      // Canvas does not repaint automatically when the page's web fonts arrive.
      Promise.all([document.fonts.load(this.labelFont), document.fonts.load(this.figureFont)])
        .then(() => this.draw());

      this.bindPointer();
      this.draw();
      this.report();
    }

    // ---------------------------------------------------------------- model ----
    /** Probability of a rightward push given the two sliders. */
    get p() {
      const { pMin, pMax, weightGenes, weightLife } = this.config;
      return pMin + (pMax - pMin) * (weightGenes * this.genes + weightLife * this.life);
    }

    /** Exact share expected beyond the threshold for the current sliders. */
    get expected() {
      return binomialTail(this.config.rows, this.p, this.config.thresholdBin);
    }

    setFactors(genes, life) {
      this.genes = clamp(genes, 0, 1);
      this.life = clamp(life, 0, 1);
      this.report();
      this.draw();
    }

    // ------------------------------------------------------------- geometry ----
    pegX(row, index) {
      return this.config.width / 2 + (index - row / 2) * this.config.pegSpacingX;
    }

    pegY(row) {
      return this.config.pegTop + row * this.config.pegSpacingY;
    }

    binX(bin) {
      return this.config.width / 2 + (bin - this.config.rows / 2) * this.config.pegSpacingX;
    }

    /** Resting position of the n-th marble of a bin. */
    slot(bin, n) {
      const { perLayer, restRadius, floor } = this.config;
      const layer = Math.floor(n / perLayer);
      const column = n % perLayer;
      const step = restRadius * 2 + 0.4;
      return {
        x: this.binX(bin) + (column - (perLayer - 1) / 2) * step,
        y: floor - restRadius - layer * (restRadius * 2 - 1.2),
      };
    }

    /**
     * Path of a marble released at (x, y): the list of points it will visit and
     * the bin it ends in. The marble falls straight down to the first row of
     * pegs that lies below it AND spans its x position, lands on the nearest peg
     * of that row, then is pushed left or right at every remaining row.
     * @returns {{path: Array, bin: number, counted: boolean}}
     */
    route(x, y) {
      const { rows, pegRadius, marbleRadius, pegSpacingX, pegSpacingY } = this.config;
      const p = this.p;
      const path = [{ x, y }];
      let entry = -1;                                   // row on which the marble first lands
      let rights = 0;
      for (let row = 0; row < rows; row += 1) {
        const pegLevel = this.pegY(row) - pegRadius - marbleRadius;
        if (pegLevel <= y + 2) continue;                // this row is above the release point
        const first = this.pegX(row, 0);
        if (x < first - pegSpacingX / 2 || x > this.pegX(row, row) + pegSpacingX / 2) continue;   // falls beside the row
        entry = row;
        rights = clamp(Math.round((x - first) / pegSpacingX), 0, row);
        break;
      }
      if (entry === -1) {
        // no peg under the marble: straight into the bin below it
        const bin = clamp(Math.round((x - this.binX(0)) / pegSpacingX), 0, rows);
        path.push({ x: this.binX(bin), y: Math.max(y, this.pegY(rows - 1) + pegSpacingY * 0.9) });
        return { path, bin, counted: false };
      }
      for (let row = entry; row < rows; row += 1) {
        path.push({ x: this.pegX(row, rights), y: this.pegY(row) - pegRadius - marbleRadius, row, index: rights });
        if (Math.random() < p) rights += 1;
      }
      path.push({ x: this.binX(rights), y: this.pegY(rows - 1) + pegSpacingY * 0.9 });
      return { path, bin: rights, counted: entry === 0 };
    }

    // -------------------------------------------------------------- actions ----
    /** Release n marbles from the top, one after the other. */
    drop(n) {
      if (this.marbles.length + this.queue + n > this.config.maxMarbles) this.reset(true);
      this.queue += n;
      this.start();
    }

    /** Create one marble at the top of the board. */
    spawn() {
      const marble = this.createMarble(313, 46);
      this.release(marble);
      // The approach along the folded sheet precedes all ten random pushes.
      marble.path.unshift({ x: 158, y: 36, chute: true });
      marble.firstDuration = this.config.chuteDuration;
      marble.x = marble.path[0].x;
      marble.y = marble.path[0].y;
    }

    createMarble(x, y) {
      const marble = { x, y, radius: this.config.marbleRadius, alpha: 1, state: 'held', bin: -1, slotIndex: -1, counted: true, ill: false, path: null, segment: 0, t: 0 };
      this.marbles.push(marble);
      return marble;
    }

    /** Let a marble go from its current position. */
    release(marble) {
      const routed = this.route(marble.x, marble.y);
      const { path, bin } = routed;
      // a marble that had gone through every row and is simply put back in its own bin is still counted
      const counted = routed.counted || (marble.home !== undefined && marble.home.counted && marble.home.bin === bin);
      marble.home = undefined;
      const first = path[1];
      // the first stretch can be long: its duration grows with the square root of the height (free fall)
      const stretch = Math.max(1, Math.abs(first.y - marble.y) / this.config.pegSpacingY);
      Object.assign(marble, {
        path, bin, counted, segment: 0, t: 0, state: 'falling', radius: this.config.marbleRadius,
        firstDuration: this.config.hopDuration * Math.sqrt(stretch),
        slotIndex: this.binCount[bin], ill: bin >= this.config.thresholdBin,
      });
      this.binCount[bin] += 1;
      this.start();
    }

    /** Take a marble out of its bin (or out of its fall); the top marble of that bin fills the hole. */
    lift(marble) {
      const { bin, slotIndex } = marble;
      marble.home = marble.state === 'falling' ? undefined : { bin, counted: marble.counted };
      const mates = this.marbles.filter((other) => other !== marble && other.bin === bin && other.state !== 'held');
      const top = mates.reduce((best, other) => (other.slotIndex > (best ? best.slotIndex : -1) ? other : best), null);
      if (top && top.slotIndex > slotIndex) {
        top.slotIndex = slotIndex;
        if (top.state === 'resting' || top.state === 'landing') {
          const target = this.slot(bin, slotIndex);
          top.state = 'landing';
          window.gsap.to(top, { x: target.x, y: target.y, duration: 0.3, ease: 'power2.out', overwrite: true, onComplete: () => { top.state = 'resting'; this.report(); } });
        }
      }
      this.binCount[bin] -= 1;
      window.gsap.killTweensOf(marble);
      Object.assign(marble, { state: 'held', bin: -1, slotIndex: -1, radius: this.config.heldRadius });
      this.report();
    }

    /** Remove every marble (with a short fade unless instant). */
    reset(instant = false) {
      this.queue = 0;
      this.held = null;
      const leaving = this.marbles;
      this.marbles = [];
      this.binCount.fill(0);
      if (!instant && leaving.length && window.gsap) {
        this.leaving = leaving;
        window.gsap.to(leaving, {
          alpha: 0, y: '+=30', duration: 0.4, stagger: { amount: 0.25, from: 'random' }, ease: 'power2.in', overwrite: true,
          onUpdate: () => this.draw(), onComplete: () => { this.leaving = null; this.draw(); },
        });
      }
      this.report();
      this.draw();
    }

    // -------------------------------------------------------------- pointer ----
    /** Pointer position in the logical coordinates of the board. */
    local(event) {
      const box = this.canvas.getBoundingClientRect();
      return {
        x: clamp(((event.clientX - box.left) / box.width) * this.config.width, 14, this.config.width - 14),
        y: clamp(((event.clientY - box.top) / box.height) * this.config.height, 14, this.config.floor - 8),
      };
    }

    /** The marble nearest to a point, within reach (lying, bouncing or falling), or null. */
    lyingAt(point) {
      let best = null;
      let bestDistance = this.config.grabReach;
      this.marbles.forEach((marble) => {
        if (marble === this.held || marble.state === 'held') return;
        const distance = Math.hypot(marble.x - point.x, marble.y - point.y);
        if (distance <= bestDistance) { best = marble; bestDistance = distance; }
      });
      return best;
    }

    inTray(point) {
      const t = this.config.tray;
      return point.x >= t.x - 6 && point.x <= t.x + t.w + 6 && point.y >= t.y - 6 && point.y <= t.y + t.h + 6;
    }

    /** Take the lying marble under the point, or a new one. */
    take(point) {
      const lying = this.lyingAt(point);
      if (lying) this.lift(lying);
      else if (this.marbles.length + this.queue >= this.config.maxMarbles) this.reset(true);
      const marble = lying || this.createMarble(point.x, point.y);
      Object.assign(marble, { x: point.x, y: point.y, radius: this.config.heldRadius, state: 'held' });
      this.held = marble;
      this.start();
      return marble;
    }

    letGo(point) {
      if (!this.held) return;
      const marble = this.held;
      this.held = null;
      Object.assign(marble, { x: point.x, y: point.y });
      this.release(marble);
    }

    bindPointer() {
      const { canvas } = this;
      canvas.addEventListener('pointerdown', (event) => {
        if (!window.gsap) return;
        const point = this.local(event);
        if (event.pointerType === 'touch') {
          // touch: decide on release whether it was a tap (a swipe scrolls the page)
          this.touchStart = { x: event.clientX, y: event.clientY, point };
          return;
        }
        if (event.button !== 0) return;
        if (this.held) {
          // a marble is already in the hand (taken with a click): this press puts it down
          this.press = { x: event.clientX, y: event.clientY, placing: true };
        } else {
          const sticky = Boolean(this.lyingAt(point)) || this.inTray(point);
          this.take(point);
          this.press = { x: event.clientX, y: event.clientY, sticky };
        }
        this.hover = null;
        canvas.setPointerCapture(event.pointerId);
        canvas.classList.add('is-grabbing');
        event.preventDefault();
      });
      canvas.addEventListener('pointermove', (event) => {
        if (event.pointerType === 'touch') return;
        const point = this.local(event);
        if (this.held) { Object.assign(this.held, point); return; }   // follows the pointer, button held or not
        const under = this.lyingAt(point);
        canvas.classList.toggle('is-over', Boolean(under) || this.inTray(point));
        if (under !== this.hover) { this.hover = under; if (!this.running) this.draw(); }
      });
      canvas.addEventListener('pointerleave', () => {
        canvas.classList.remove('is-over');
        if (this.hover) { this.hover = null; if (!this.running) this.draw(); }
      });
      const finish = (event) => {
        canvas.classList.remove('is-grabbing');
        if (event.pointerType === 'touch') {
          const start = this.touchStart;
          this.touchStart = null;
          if (!start || event.type === 'pointercancel') return;
          if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > this.config.tapSlop) return;
          const point = this.local(event);
          if (this.held) {                              // second tap: place the marble taken earlier
            this.letGo(point);
          } else if (this.lyingAt(point)) {             // tap on a lying marble: pick it up, it waits above the bins
            const marble = this.take(point);
            marble.y = Math.max(40, point.y - 46);
          } else {                                      // tap elsewhere: a new marble falls from there
            this.take(point);
            this.letGo(point);
          }
          return;
        }
        const press = this.press;
        this.press = null;
        if (event.type === 'pointercancel') { if (this.held) this.letGo({ x: this.held.x, y: this.held.y }); return; }
        if (!press || !this.held) return;
        const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y);
        // a click (no movement) on a marble or on the tray keeps it in the hand until the next click
        if (press.sticky && moved < this.config.clickSlop) return;
        this.letGo(this.local(event));
      };
      canvas.addEventListener('pointerup', finish);
      canvas.addEventListener('pointercancel', finish);
    }

    // ------------------------------------------------------------ animation ----
    start() {
      if (this.running || !window.gsap) return;
      this.running = true;
      window.gsap.ticker.add(this.tick);
    }

    stop() {
      this.running = false;
      window.gsap.ticker.remove(this.tick);
    }

    /** One animation frame. deltaTime (ms) comes from the GSAP ticker. */
    tick(time, deltaTime) {
      const dt = Math.min(0.05, (deltaTime || 16.7) / 1000);
      const { dropInterval, hopDuration } = this.config;

      if (!this.reducedMotion.matches) this.paperTime += dt;

      // release queued marbles
      this.sinceDrop += dt;
      while (this.queue > 0 && this.sinceDrop >= dropInterval) {
        this.spawn();
        this.queue -= 1;
        this.sinceDrop -= dropInterval;
      }
      if (this.queue === 0) this.sinceDrop = Math.min(this.sinceDrop, dropInterval);

      let active = this.queue > 0 || Boolean(this.held);   // keep drawing while a marble is in the hand
      this.marbles.forEach((marble) => {
        if (marble.state === 'falling') {
          active = true;
          marble.t += dt / (marble.segment === 0 ? marble.firstDuration : hopDuration);
          while (marble.t >= 1 && marble.state === 'falling') {
            marble.t -= 1;
            marble.segment += 1;
            const hit = marble.path[marble.segment];
            if (hit && hit.row !== undefined) this.pegPulse.set(`${hit.row}:${hit.index}`, 1);
            if (marble.segment >= marble.path.length - 1) this.land(marble);
          }
          if (marble.state === 'falling') {
            const from = marble.path[marble.segment];
            const to = marble.path[marble.segment + 1];
            const t = marble.t;
            const hop = from.row === undefined ? 0 : 7;   // only a peg sends the marble upward
            // sideways: smooth; downwards: small hop off the peg, then accelerating fall
            const travel = from.chute ? t : 0.5 - 0.5 * Math.cos(Math.PI * t);
            marble.x = from.x + (to.x - from.x) * travel;
            marble.y = from.y + (to.y - from.y) * t * t - hop * Math.sin(Math.PI * t) * (1 - t);
          }
        } else if (marble.state === 'landing') {
          active = true;
        }
      });

      // peg pulses decay
      this.pegPulse.forEach((value, key) => {
        const next = value - dt * 4;
        if (next <= 0) this.pegPulse.delete(key); else { this.pegPulse.set(key, next); active = true; }
      });

      this.draw();
      if (!active) this.stop();
    }

    /** Let GSAP bounce the marble into its slot, then count it. */
    land(marble) {
      const target = this.slot(marble.bin, marble.slotIndex);
      marble.state = 'landing';
      window.gsap.to(marble, {
        x: target.x, y: target.y, radius: this.config.restRadius,
        duration: this.config.landDuration, ease: 'bounce.out', overwrite: true,
        onComplete: () => {
          // its slot may have changed while it was bouncing (a marble below was picked up)
          const settled = this.slot(marble.bin, marble.slotIndex);
          Object.assign(marble, { x: settled.x, y: settled.y, state: 'resting' });
          this.report();
        },
      });
    }

    /** Send the statistics to the page (only marbles that crossed every row of pegs are counted). */
    report() {
      const resting = this.marbles.filter((m) => m.state === 'resting' && m.counted);
      const ill = resting.filter((m) => m.ill).length;
      this.onStats({
        count: resting.length,
        share: resting.length ? ill / resting.length : 0,
        expected: this.expected,
        p: this.p,
        placed: this.marbles.filter((m) => !m.counted && m.state === 'resting').length,
      });
    }

    // -------------------------------------------------------------- drawing ----
    drawMarble(context, marble) {
      const settled = marble.state === 'resting' || marble.state === 'landing';
      const key = settled ? (marble.ill ? 'ill' : 'safe') : 'falling';
      const r = marble.radius;
      context.globalAlpha = marble.alpha;
      context.fillStyle = this.config.colors[key];
      context.strokeStyle = this.config.colors.ink;
      context.lineWidth = r * 0.19;
      context.beginPath();
      context.ellipse(marble.x, marble.y, r * 0.96, r * 0.91, -0.22, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      // A broken ivory crescent reads as a cut in the ink at either size.
      context.beginPath();
      context.arc(marble.x, marble.y, r * 0.56, 3.45, 4.65);
      context.strokeStyle = this.config.colors.board;
      context.stroke();
      if (settled && !marble.counted) {                 // placed by hand below the first row: ringed, not counted
        context.strokeStyle = this.config.colors.ring;
        context.lineWidth = 1.6;
        context.beginPath();
        context.arc(marble.x, marble.y, r + 2.2, 0, Math.PI * 2);
        context.stroke();
      }
      context.globalAlpha = 1;
    }

    /** Rock each half of the two-colour print about its character's planted foot. */
    drawStagehands(ctx) {
      if (!this.stagehands) return;
      const beat = this.reducedMotion.matches ? 0 : Math.sin(this.paperTime * 4.2);
      for (const [left, pivot, tilt] of [[0, 48, 0.010], [320, 528, -0.034]]) {
        ctx.save();
        ctx.translate(pivot, 238);
        ctx.rotate(beat * tilt);
        ctx.translate(-pivot, -238);
        ctx.drawImage(this.stagehands, left, 0, 320, 265, left, 0, 320, 265);
        ctx.restore();
      }
    }

    /** Each peg is a small ink acrobat. The crown marks the point of contact. */
    drawPeg(ctx, row, index, pulse) {
      const pose = (row * 3 + index * 7) % 5;
      const side = (row + index) % 2 ? -1 : 1;
      const kick = this.reducedMotion.matches ? 0 : pulse;
      ctx.save();
      ctx.translate(this.pegX(row, index), this.pegY(row) + 10);
      ctx.scale(side, 1);
      ctx.rotate(kick * 0.47);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = this.config.colors.ink;
      ctx.fillStyle = this.config.colors.ink;
      // Head, two raised hands, and offset feet keep the silhouettes distinct.
      ctx.beginPath();
      ctx.ellipse(0, -11, 2.6, 3.0, -0.25, 0, 2 * Math.PI);
      ctx.fill();
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      ctx.moveTo(-1, -6);
      ctx.quadraticCurveTo(-5, -6 + pose, -7, -11 + pose * 1.7);
      ctx.moveTo(1, -6);
      ctx.quadraticCurveTo(6, -7, 7 + kick * 2, -13 + (pose % 3) * 2 - kick * 3);
      ctx.moveTo(-1, -1);
      ctx.lineTo(-2, 2);
      ctx.lineTo(-4 - pose % 3, 3);
      ctx.moveTo(1, -1);
      ctx.lineTo(3 + pose % 2, 2);
      ctx.lineTo(6, 1 - pose % 3);
      ctx.stroke();
      ctx.fillStyle = ['#b64832', '#376b63', '#30263d', '#a96f20', '#3a424e'][pose];
      ctx.beginPath();
      ctx.moveTo(-1.7, -8);
      ctx.quadraticCurveTo(1.8, -9.1, 2.7, -6);
      ctx.lineTo(3.2, -0.4);
      ctx.lineTo(-3.1, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    draw() {
      const { context } = this;
      const c = this.config;
      const { colors } = c;
      context.clearRect(0, 0, c.width, c.height);
      context.fillStyle = colors.board;
      context.fillRect(0, 0, c.width, c.height);

      const binTop = this.pegY(c.rows - 1) + c.pegSpacingY * 1.92;
      const half = c.pegSpacingX / 2;
      const thresholdX = this.binX(c.thresholdBin) - half;
      const rightEdge = this.binX(c.rows) + half;

      this.drawStagehands(context);

      // zone beyond the threshold
      context.fillStyle = '#f1d6be';
      context.fillRect(thresholdX, binTop, rightEdge - thresholdX, c.floor - binTop + 6);

      // Etched diagonals keep the tail distinct even without colour.
      context.save();
      context.beginPath();
      context.rect(thresholdX, binTop, rightEdge - thresholdX, c.floor + 6 - binTop);
      context.clip();
      context.strokeStyle = '#d4ae92';
      context.lineWidth = 0.8;
      context.beginPath();
      for (let x = thresholdX - c.height; x < rightEdge; x += 10) {
        context.moveTo(x, c.floor + 6);
        context.lineTo(x + c.floor + 6 - binTop, binTop);
      }
      context.stroke();
      context.restore();

      // Bin numbers give the horizontal scale in rightward pushes.
      context.font = this.labelFont;
      context.textAlign = 'center';
      context.fillStyle = colors.text;
      for (let bin = 0; bin <= c.rows; bin += 1) {
        context.fillText(String(bin), this.binX(bin), c.height - 4);
      }
      // bin separators and floor
      context.strokeStyle = colors.line;
      context.lineWidth = 1.5;
      context.beginPath();
      for (let bin = 0; bin <= c.rows + 1; bin += 1) {
        const x = this.binX(bin) - half;
        context.moveTo(x, binTop);
        context.lineTo(x, c.floor + 6);
      }
      context.moveTo(this.binX(0) - half, c.floor + 6);
      context.lineTo(rightEdge, c.floor + 6);
      context.stroke();

      // threshold line and labels
      context.strokeStyle = colors.ill;
      context.lineWidth = 2.5;
      context.setLineDash([7, 6]);
      context.beginPath();
      context.moveTo(thresholdX, binTop - 26);
      context.lineTo(thresholdX, c.floor + 6);
      context.stroke();
      context.setLineDash([]);
      context.font = this.figureFont;
      context.fillStyle = colors.ill;
      context.textAlign = 'left';
      context.fillText('Threshold', thresholdX + 8, binTop - 14);
      context.fillStyle = colors.text;
      context.fillText('Liability', this.binX(0) - half, binTop - 14);
      context.font = this.labelFont;
      context.fillText(`Push right  ${Math.round(this.p * 100)}%`, this.binX(0) - half, 30);
      context.textAlign = 'right';
      context.fillText('Take one', c.tray.x - 10, 30);
      const tray = c.tray;
      context.strokeStyle = colors.ink;
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(tray.x + 2, tray.y + 17);
      context.quadraticCurveTo(tray.x + 5, tray.y + 33, tray.x + 18, tray.y + 30);
      context.lineTo(tray.x + tray.w - 14, tray.y + 30);
      context.quadraticCurveTo(tray.x + tray.w - 3, tray.y + 31, tray.x + tray.w - 1, tray.y + 17);
      context.stroke();
      for (let i = 0; i < 3; i += 1) {
        this.drawMarble(context, { x: tray.x + 18 + i * 22, y: tray.y + 18, radius: 8.5, alpha: 1, state: 'falling', counted: true });
      }
      for (let row = 0; row < c.rows; row += 1) {
        for (let index = 0; index <= row; index += 1) {
          this.drawPeg(context, row, index, this.pegPulse.get(`${row}:${index}`) || 0);
        }
      }

      // marbles (the ones fading out after a reset, then the live ones, the held one last)
      if (this.leaving) this.leaving.forEach((marble) => this.drawMarble(context, marble));
      this.marbles.forEach((marble) => { if (marble !== this.held) this.drawMarble(context, marble); });
      if (this.hover && !this.held) {                   // the marble a click would take
        context.strokeStyle = colors.text;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(this.hover.x, this.hover.y, this.hover.radius + 4.5, 0, Math.PI * 2);
        context.stroke();
      }
      if (this.held) {
        const marble = this.held;
        // a dashed plumb line shows where the marble will fall
        context.strokeStyle = colors.text;
        context.globalAlpha = 0.35;
        context.lineWidth = 1.2;
        context.setLineDash([3, 5]);
        context.beginPath();
        context.moveTo(marble.x, marble.y + marble.radius);
        context.lineTo(marble.x, c.floor);
        context.stroke();
        context.setLineDash([]);
        context.globalAlpha = 1;
        this.drawMarble(context, marble);
        context.strokeStyle = colors.text;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(marble.x, marble.y, marble.radius + 5, 0, Math.PI * 2);
        context.stroke();
      }
    }
  }

  ToyModel.binomialTail = binomialTail;   // exposed for the self-test in tools/
  window.ToyModel = ToyModel;
}());
