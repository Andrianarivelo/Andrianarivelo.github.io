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
 * WHAT IT IS NOT
 *   It contains no data and makes no prediction about anyone. The expected
 *   share printed next to the board is the exact binomial tail probability.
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
    hopDuration: 0.15,        // time to fall from one peg row to the next
    landDuration: 0.55,
    // geometry, in logical pixels (the canvas is 640 x 600 and scales with CSS)
    width: 640,
    height: 600,
    pegSpacingX: 52,
    pegSpacingY: 27,
    pegTop: 86,
    pegRadius: 4.2,
    marbleRadius: 9,          // while falling
    restRadius: 6.4,          // once stacked in a bin
    perLayer: 4,              // marbles side by side in one bin
    floor: 586,
    // colours
    colors: {
      board: '#15102e', peg: '#f6efe2', falling: '#f6efe2', safe: '#12a58c', ill: '#ff5436',
      line: 'rgba(246,239,226,0.16)', text: '#f6efe2',
    },
    sprites: {                // Blender marbles, drawn instead of flat discs when loaded
      falling: './assets/img/marble-paper.webp',
      safe: './assets/img/marble-jade.webp',
      ill: './assets/img/marble-coral.webp',
    },
    font: '600 13px "JetBrains Mono", ui-monospace, monospace',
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
      this.sprites = {};
      this.tick = this.tick.bind(this);

      // crisp rendering on high-density screens (capped at 2x for performance)
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = CONFIG.width * ratio;
      canvas.height = CONFIG.height * ratio;
      this.context.scale(ratio, ratio);

      Object.entries(CONFIG.sprites).forEach(([key, url]) => {
        const image = new Image();
        image.onload = () => { this.sprites[key] = image; this.draw(); };
        image.src = url;
      });

      // a click or tap on the board drops one marble
      canvas.addEventListener('click', () => this.drop(1));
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
      this.genes = Math.min(1, Math.max(0, genes));
      this.life = Math.min(1, Math.max(0, life));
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
      const shift = layer % 2 ? 0 : 0;   // straight stacks read better than staggered ones at this size
      return {
        x: this.binX(bin) + (column - (perLayer - 1) / 2) * step + shift,
        y: floor - restRadius - layer * (restRadius * 2 - 1.2),
      };
    }

    // -------------------------------------------------------------- actions ----
    /** Release n marbles, one after the other. */
    drop(n) {
      if (this.marbles.length + this.queue + n > this.config.maxMarbles) this.reset(true);
      this.queue += n;
      this.start();
    }

    /** Create one marble and decide its whole path (a sequence of left/right pushes). */
    spawn() {
      const { rows, pegRadius, marbleRadius } = this.config;
      const p = this.p;
      const path = [{ x: this.config.width / 2 + (Math.random() - 0.5) * 6, y: 22 }];
      let rights = 0;
      for (let row = 0; row < rows; row += 1) {
        // the marble sits on top of peg (row, rights), then is pushed left or right
        path.push({ x: this.pegX(row, rights), y: this.pegY(row) - pegRadius - marbleRadius, row, index: rights });
        if (Math.random() < p) rights += 1;
      }
      const bin = rights;
      const slotIndex = this.binCount[bin];
      this.binCount[bin] += 1;
      // last waypoint: just below the last peg row, above the bin
      path.push({ x: this.binX(bin), y: this.pegY(rows - 1) + this.config.pegSpacingY * 0.9 });
      this.marbles.push({
        path, segment: 0, t: 0, x: path[0].x, y: path[0].y, radius: marbleRadius,
        state: 'falling', bin, slotIndex, alpha: 1,
        ill: bin >= this.config.thresholdBin,
      });
    }

    /** Remove every marble (with a short fade unless instant). */
    reset(instant = false) {
      this.queue = 0;
      const leaving = this.marbles;
      this.marbles = [];
      this.binCount.fill(0);
      if (!instant && leaving.length && window.gsap) {
        this.leaving = leaving;
        window.gsap.to(leaving, {
          alpha: 0, y: '+=30', duration: 0.4, stagger: { amount: 0.25, from: 'random' }, ease: 'power2.in',
          onUpdate: () => this.draw(), onComplete: () => { this.leaving = null; this.draw(); },
        });
      }
      this.report();
      this.draw();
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

      // release queued marbles
      this.sinceDrop += dt;
      while (this.queue > 0 && this.sinceDrop >= dropInterval) {
        this.spawn();
        this.queue -= 1;
        this.sinceDrop -= dropInterval;
      }
      if (this.queue === 0) this.sinceDrop = Math.min(this.sinceDrop, dropInterval);

      let active = this.queue > 0;
      this.marbles.forEach((marble) => {
        if (marble.state === 'falling') {
          active = true;
          marble.t += dt / hopDuration;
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
            // sideways: smooth; downwards: small hop off the peg, then accelerating fall
            marble.x = from.x + (to.x - from.x) * (0.5 - 0.5 * Math.cos(Math.PI * t));
            marble.y = from.y + (to.y - from.y) * t * t - 7 * Math.sin(Math.PI * t) * (1 - t);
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
        duration: this.config.landDuration, ease: 'bounce.out',
        onComplete: () => { marble.state = 'resting'; this.report(); },
      });
    }

    /** Send the statistics to the page. */
    report() {
      const resting = this.marbles.filter((m) => m.state === 'resting');
      const ill = resting.filter((m) => m.ill).length;
      this.onStats({
        count: resting.length,
        share: resting.length ? ill / resting.length : 0,
        expected: this.expected,
        p: this.p,
      });
    }

    // -------------------------------------------------------------- drawing ----
    drawMarble(context, marble) {
      const key = marble.state === 'resting' || marble.state === 'landing' ? (marble.ill ? 'ill' : 'safe') : 'falling';
      const sprite = this.sprites[key];
      const r = marble.radius;
      context.globalAlpha = marble.alpha;
      if (sprite) {
        context.drawImage(sprite, marble.x - r * 1.12, marble.y - r * 1.12, r * 2.24, r * 2.24);
      } else {
        context.fillStyle = this.config.colors[key];
        context.beginPath();
        context.arc(marble.x, marble.y, r, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
    }

    draw() {
      const { context } = this;
      const c = this.config;
      const { colors } = c;
      context.clearRect(0, 0, c.width, c.height);
      context.fillStyle = colors.board;
      context.fillRect(0, 0, c.width, c.height);

      const binTop = this.pegY(c.rows - 1) + c.pegSpacingY * 0.75;
      const half = c.pegSpacingX / 2;
      const thresholdX = this.binX(c.thresholdBin) - half;
      const rightEdge = this.binX(c.rows) + half;

      // zone beyond the threshold
      context.fillStyle = 'rgba(255,84,54,0.16)';
      context.fillRect(thresholdX, binTop, rightEdge - thresholdX, c.floor - binTop + 6);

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
      context.font = c.font;
      context.fillStyle = colors.ill;
      context.textAlign = 'left';
      context.fillText('threshold', thresholdX + 8, binTop - 14);
      context.fillStyle = colors.text;
      context.globalAlpha = 0.7;
      context.fillText('liability', this.binX(0) - half, binTop - 14);
      context.fillText(`push right: ${Math.round(this.p * 100)} %`, this.binX(0) - half, 30);
      context.textAlign = 'right';
      context.fillText('tap to drop one', rightEdge, 30);
      context.globalAlpha = 1;

      // pegs (pulse when hit)
      for (let row = 0; row < c.rows; row += 1) {
        for (let index = 0; index <= row; index += 1) {
          const pulse = this.pegPulse.get(`${row}:${index}`) || 0;
          context.fillStyle = pulse > 0 ? colors.ill : colors.peg;
          context.globalAlpha = 0.55 + 0.45 * pulse;
          context.beginPath();
          context.arc(this.pegX(row, index), this.pegY(row), c.pegRadius * (1 + 0.9 * pulse), 0, Math.PI * 2);
          context.fill();
        }
      }
      context.globalAlpha = 1;

      // marbles (the ones fading out after a reset, then the live ones)
      if (this.leaving) this.leaving.forEach((marble) => this.drawMarble(context, marble));
      this.marbles.forEach((marble) => this.drawMarble(context, marble));
    }
  }

  ToyModel.binomialTail = binomialTail;   // exposed for the self-test in tools/
  window.ToyModel = ToyModel;
}());
