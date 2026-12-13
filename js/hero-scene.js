/**
 * An illustrated toboggan run over the original Blender terrain. The original camera and
 * terrain keep each runner on the rendered snow. World coordinates and speeds
 * are independent of viewport size; projection, picking and sprite poses share
 * the same ground point. The legacy "marble" geometry names are also used by
 * the generated camera data and the numerical terrain checks.
 */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // PARAMETERS (edit here)
  // --------------------------------------------------------------------------
  const CONFIG = {
    // --- shape of the island: MUST mirror terrain() in blender/scripts/landscape.py.
    //     tools/hero_check.mjs compares both against values computed by Blender.
    terrain: {
      slope: 0.20,                 // height gained per unit towards the back (the summit)
      forkFrom: 1.5, forkTo: -0.9, // the channel splits between these two y values
      valleyOffset: 1.5,           // lateral distance of each valley once split
      widthLeft: 0.78,             // wide valley
      widthRight: 0.50,            // narrow valley
      valleyDepth: 0.62,
      basinLeft: { depth: 0.60, x: -1.4, y: -1.0, spread: 1.3 },     // BASIN_WIDE
      basinRight: { depth: 0.45, x: 1.5, y: -1.15, spread: 0.6 },   // BASIN_NARROW
      ripple: 0.035,
      rimDepth: 0.55, rimFrom: 0.80,   // rounded edge: starts at 80 % of the radius
    },
    seat: 0.96,                    // a resting marble has its centre at terrain + seat * radius (as in the render)

    // --- physics (island units: the island has a radius of 3, a marble of 0.2)
    physics: {
      gravity: 24,                 // pull along the slope (island units per second squared)
      rollFactor: 1,               // gravity along a sliding runner
      friction: 0.045,             // rolling resistance, as a fraction of gravity: a marble stops where the slope is gentler
      drag: 2.3,                   // velocity lost per second to the clay (1/s): with the friction, it stops marbles on the flat valley ends
      fallGravity: 24,             // vertical pull on a marble in the air
      bounce: 0.13,                // share of the vertical speed kept at each bounce
      bounceMin: 1.3,              // below this vertical speed the marble stops bouncing and rolls
      bounceKick: 0.22,            // share of the impact speed sent down the slope at a bounce
      restitution: 0.08,            // marble against marble
      softContact: 0.25,           // below this closing speed two marbles do not bounce at all
      wakeSpeed: 0.18,             // a resting marble hit more slowly than this stays put
      wakeOverlap: 0.03,           // ... unless it is pushed into by more than this
      restSpeed: 0.05,             // a marble slower than this for restTime seconds falls asleep
      restTime: 0.45,
      step: 1 / 120,               // fixed time step (s)
      maxSteps: 8,                 // at most this many steps per drawn frame
      maxSpeed: 6,
    },

    // The paint is the rider's identity. Only the landing mark identifies a valley.
    colours: { wide: 'jade', narrow: 'coral', suits: ['sun', 'paper', 'jade', 'coral'] },
    settledBelow: 0.45,
    stream: {
      first: 1.9, interval: 3.45, max: 5,
      x: -0.15, jitter: 0.46, y: 1.87, height: 0.52,
    },
    cap: 8,
    leaveTime: 0.48,
    rider: {
      atlas: './assets/hero-riders/riders.webp',
      tile: 128, anchorX: 0.50, anchorY: 0.82,
      rows: { sun: 0, paper: 1, jade: 2, coral: 3 },
      poses: { idle: 0, held: 1, launch: 2, slide: 3, settled: 4 },
      tileRadii: 4.65, minTile: 36, maxTilt: Math.PI * 24 / 180,
    },

    // --- the hand
    hover: 0.42,                   // a held marble floats this high above the ground under it
    dropZone: 0.86,                // it can be dropped inside this fraction of the island radius
    throwGain: 0.3,                // share of the pointer speed given to a released marble
    throwMax: 2.2,
    throwWindow: 120,              // ms: pointer movement older than this is forgotten at release
    grabReach: 1.3,                // a press within this many radii of a marble takes it
    grabMin: 15,                   // ... and never less than this many pixels
    tapSlop: 12,                   // a touch that moved less than this (px) is a tap
    tapTime: 450,                  // ... and lasted less than this (ms)

    // --- floating marbles (their place and size come from the page: the .hero__marble images)
    floaters: {
      bob: 0.055,                   // vertical swing, as a fraction of the marble size
      period: 5.2,                 // seconds for one swing
      refill: 2.4,                 // seconds before a taken marble is replaced
      fallIn: 1.25,                // seconds of the bouncing arrival
      stagger: 0.14,               // delay between the arrivals at the start
      depth: [0.009],   // pointer parallax of each one (fraction of the window)
      maxFree: 6,                  // marbles left afloat by the visitor, before the oldest goes
      flight: 0.5,                 // seconds for a tapped floating marble to reach the summit
    },

    // --- drawing
    shadow: { colour: '21,16,46', alpha: 0.30, squash: 0.52, shift: [0.16, 0.10] },   // soft contact shadow
    maxPixelRatio: 2,
    tip: { fine: 'drag a rider onto the hill', touch: 'tap the hill to launch', delay: 2.8 },
  };

  const TAU = Math.PI * 2;
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

  /** Same as the Blender helper: 0 at edge0, 1 at edge1, smooth in between. */
  function smoothstep(edge0, edge1, value) {
    const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // --------------------------------------------------------------------------
  // 1. TERRAIN AND CAMERA (pure functions, also used by the tests)
  // --------------------------------------------------------------------------
  /** Height of the island at (x, y). +y is the summit (back), -y the front. */
  function makeTerrain(T, radius) {
    return function terrain(x, y) {
      const fork = smoothstep(T.forkFrom, T.forkTo, y);              // 0 at the summit, 1 at the front
      const centre = T.valleyOffset * fork;
      const left = Math.exp(-(((x + centre) / T.widthLeft) ** 2));
      const right = Math.exp(-(((x - centre) / T.widthRight) ** 2));
      const valleys = -T.valleyDepth * Math.max(left, right);
      const a = T.basinLeft;
      const b = T.basinRight;
      const basins = -a.depth * Math.exp(-((x - a.x) ** 2 + (y - a.y) ** 2) / a.spread)
                     - b.depth * Math.exp(-((x - b.x) ** 2 + (y - b.y) ** 2) / b.spread);
      const ripples = T.ripple * Math.sin(2.1 * x + 0.7) * Math.cos(1.7 * y);
      const rim = -T.rimDepth * smoothstep(T.rimFrom * radius, radius, Math.hypot(x, y)) ** 2;
      return T.slope * y + valleys + basins + ripples + rim;
    };
  }

  /**
   * The camera of the Blender picture.
   * project(x, y, z): island coordinates -> pixel (u, v) of the full render, and depth.
   * ray(u, v): the line of sight through a pixel, in island coordinates.
   */
  function makeCamera(data) {
    const { position: P, right: R, up: U, forward: F, focalPx: f } = data.camera;
    const W = data.render.width;
    const H = data.render.height;
    const yaw = (data.island.yawDeg * Math.PI) / 180;       // the island is turned around the vertical axis
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    return {
      focal: f,
      project(x, y, z) {
        const wx = x * c - y * s - P[0];
        const wy = x * s + y * c - P[1];
        const wz = z - P[2];
        const depth = wx * F[0] + wy * F[1] + wz * F[2];
        return {
          u: W / 2 + (f * (wx * R[0] + wy * R[1] + wz * R[2])) / depth,
          v: H / 2 - (f * (wx * U[0] + wy * U[1] + wz * U[2])) / depth,
          depth,
        };
      },
      ray(u, v) {
        const a = (u - W / 2) / f;
        const b = (H / 2 - v) / f;
        const dx = R[0] * a + U[0] * b + F[0];
        const dy = R[1] * a + U[1] * b + F[1];
        const dz = R[2] * a + U[2] * b + F[2];
        // back into island coordinates (rotation by -yaw)
        return { ox: P[0] * c + P[1] * s, oy: -P[0] * s + P[1] * c, oz: P[2], dx: dx * c + dy * s, dy: -dx * s + dy * c, dz };
      },
    };
  }

  // --------------------------------------------------------------------------
  // 2. WORLD: the marbles on the island (no drawing, no page: testable in Node)
  // --------------------------------------------------------------------------
  /**
   * Marble states:
   *   rest   asleep, does not move until something wakes it
   *   roll   on the ground, pulled by the slope
   *   air    falling onto the island (after a drop), may bounce
   *   fall   beyond the edge, falling out of the picture
   *   leave  shrinking away (the island was too crowded)
   */
  class World {
    constructor(data, config = CONFIG, random = Math.random) {
      this.config = config;
      this.random = random;
      this.radius = data.island.radius;
      this.baseZ = data.island.baseZ;
      this.marbleRadius = data.marbleRadius;
      this.terrain = makeTerrain(config.terrain, this.radius);
      this.marbles = [];
      this.time = 0;
      this.debt = 0;                 // simulation time not yet computed
      this.nextId = 1;
      this.onSettle = null;          // called with a marble when it falls asleep
    }

    /** Height of a marble centre resting at (x, y). */
    seat(x, y) {
      return this.terrain(x, y) + this.marbleRadius * this.config.seat;
    }

    /** Slope of the island at (x, y) (central differences). */
    gradient(x, y) {
      const e = 0.01;
      return {
        gx: (this.terrain(x + e, y) - this.terrain(x - e, y)) / (2 * e),
        gy: (this.terrain(x, y + e) - this.terrain(x, y - e)) / (2 * e),
      };
    }

    add(properties) {
      const marble = {
        id: this.nextId, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, state: 'roll', colour: 'paper',
        alpha: 1, size: 1, calm: 0, born: this.time, ...properties,
      };
      this.nextId += 1;
      if (properties.z === undefined) marble.z = this.seat(marble.x, marble.y);
      this.marbles.push(marble);
      return marble;
    }

    remove(marble) {
      const index = this.marbles.indexOf(marble);
      if (index >= 0) this.marbles.splice(index, 1);
      this.wakeAround(marble.x, marble.y);
    }

    /** Wake the sleeping marbles near a point (a neighbour moved or was taken away). */
    wakeAround(x, y, reach = this.marbleRadius * 3.2) {
      this.marbles.forEach((marble) => {
        if (marble.state === 'rest' && Math.hypot(marble.x - x, marble.y - y) < reach) this.wake(marble);
      });
    }

    wake(marble) {
      if (marble.state === 'rest') { marble.state = 'roll'; marble.calm = 0; }
    }

    wakeAll() {
      this.marbles.forEach((marble) => this.wake(marble));
    }

    /** Marbles that are really on the island (not falling off, not leaving). */
    onIsland() {
      return this.marbles.filter((m) => m.state === 'rest' || m.state === 'roll' || m.state === 'air');
    }

    /** Which valley a point belongs to: 'wide', 'narrow', or null near the summit. */
    valleyAt(x, y) {
      const T = this.config.terrain;
      if (y > this.config.settledBelow) return null;
      const centre = T.valleyOffset * smoothstep(T.forkFrom, T.forkTo, y);
      // the crest between the two valleys is where their two bells are equal
      const crest = (centre * (1 / T.widthRight - 1 / T.widthLeft)) / (1 / T.widthRight + 1 / T.widthLeft);
      return x < crest ? 'wide' : 'narrow';
    }

    /** Advance by a real time interval, in fixed steps. */
    advance(seconds) {
      const { step, maxSteps } = this.config.physics;
      this.debt = Math.min(this.debt + seconds, step * maxSteps);
      while (this.debt >= step) {
        this.step(step);
        this.debt -= step;
      }
    }

    /** One fixed time step. */
    step(dt) {
      const P = this.config.physics;
      const R = this.marbleRadius;
      this.time += dt;

      for (let index = this.marbles.length - 1; index >= 0; index -= 1) {
        const m = this.marbles[index];
        m.fromX = m.x;                                         // where it was before this step (see settle below)
        m.fromY = m.y;
        if (m.state === 'roll') {
          const { gx, gy } = this.gradient(m.x, m.y);
          const steep = gx * gx + gy * gy;
          const k = P.rollFactor / (1 + steep);
          const pull = Math.sqrt(steep) * k;                 // downhill acceleration, in units of gravity
          let speed = Math.hypot(m.vx, m.vy);
          if (speed < P.restSpeed && pull < P.friction) {
            // the slope is too gentle to start it again: it stays where it is
            m.vx = 0;
            m.vy = 0;
          } else {
            m.vx -= P.gravity * k * gx * dt;
            m.vy -= P.gravity * k * gy * dt;
            speed = Math.hypot(m.vx, m.vy);
            if (speed > 0) {
              // rolling resistance (constant) then drag (proportional to the speed)
              const kept = (Math.max(0, speed - P.friction * P.gravity * dt) / speed) * Math.exp(-P.drag * dt);
              const limit = Math.min(1, P.maxSpeed / (speed * kept || 1));
              m.vx *= kept * limit;
              m.vy *= kept * limit;
            }
            m.x += m.vx * dt;
            m.y += m.vy * dt;
          }
          m.z = this.seat(m.x, m.y);
          if (Math.hypot(m.x, m.y) > this.radius) {
            m.state = 'fall';                                  // rolled over the edge
            m.vz = 0;
          }
        } else if (m.state === 'air') {
          m.vz -= P.fallGravity * dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.z += m.vz * dt;
          if (Math.hypot(m.x, m.y) > this.radius) {
            m.state = 'fall';                                  // missed the island
          } else {
            const ground = this.seat(m.x, m.y);
            if (m.z <= ground) {
              m.z = ground;
              const impact = -m.vz;
              if (impact > P.bounceMin) {
                // bounce: part of the impact goes up again, part is sent down the slope
                const { gx, gy } = this.gradient(m.x, m.y);
                m.vz = impact * P.bounce;
                m.vx = m.vx * 0.8 - gx * impact * P.bounceKick;
                m.vy = m.vy * 0.8 - gy * impact * P.bounceKick;
              } else {
                m.state = 'roll';
                m.vz = 0;
                m.calm = 0;
              }
            }
          }
        } else if (m.state === 'fall') {
          m.vz -= P.fallGravity * dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.z += m.vz * dt;
          if (m.z < this.baseZ) m.alpha -= dt * 2.5;           // fades once below the slab
          if (m.alpha <= 0 || m.z < this.baseZ - 6) this.marbles.splice(index, 1);
        } else if (m.state === 'leave') {
          m.size -= dt / this.config.leaveTime;
          if (m.size <= 0) { this.marbles.splice(index, 1); this.wakeAround(m.x, m.y); }
        }
      }
      this.collide(P, R * 1.38);
      this.settle(P, dt);
    }

    /**
     * Put to sleep the marbles that no longer move. What counts is the distance really
     * covered during the step, after the collisions: a marble that leans on another one
     * keeps a small velocity (the slope pulls it at every step) but does not advance.
     */
    settle(P, dt) {
      this.marbles.forEach((m) => {
        if (m.state !== 'roll') return;
        m.z = this.seat(m.x, m.y);                             // a collision may have moved it
        const covered = Math.hypot(m.x - m.fromX, m.y - m.fromY) / dt;
        m.calm = covered < P.restSpeed ? m.calm + dt : 0;
        if (m.calm > P.restTime) {
          m.state = 'rest';
          m.vx = 0;
          m.vy = 0;
          if (this.onSettle) this.onSettle(m);
        }
      });
    }

    /** Keep marbles from overlapping and let them push each other. */
    collide(P, R) {
      const solid = (m) => m.state === 'rest' || m.state === 'roll' || m.state === 'air';
      const list = this.marbles;
      for (let i = 0; i < list.length; i += 1) {
        const a = list[i];
        if (!solid(a)) continue;
        for (let j = i + 1; j < list.length; j += 1) {
          const b = list[j];
          if (!solid(b) || (a.state === 'rest' && b.state === 'rest')) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dz = b.z - a.z;
          if (dx * dx + dy * dy + dz * dz >= 4 * R * R) continue;
          // marbles live on a surface: separate them horizontally, by what the height difference leaves
          let flat = Math.hypot(dx, dy);
          let nx = dx / flat;
          let ny = dy / flat;
          if (flat < 1e-6) {
            const angle = this.random() * TAU;
            nx = Math.cos(angle);
            ny = Math.sin(angle);
            flat = 0;
          }
          const needed = Math.sqrt(Math.max(0, 4 * R * R - dz * dz));
          const overlap = needed - flat;
          if (overlap <= 0) continue;
          const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;   // > 0 when they approach
          // a sleeping marble only wakes when it is really hit or pushed
          [a, b].forEach((m) => { if (m.state === 'rest' && (closing > P.wakeSpeed || overlap > P.wakeOverlap)) this.wake(m); });
          const aFixed = a.state === 'rest';
          const bFixed = b.state === 'rest';
          const shareA = aFixed ? 0 : (bFixed ? 1 : 0.5);
          a.x -= nx * overlap * shareA;
          a.y -= ny * overlap * shareA;
          b.x += nx * overlap * (1 - shareA);
          b.y += ny * overlap * (1 - shareA);
          if (closing > 0) {
            const bounce = closing > P.softContact ? P.restitution : 0;
            if (aFixed || bFixed) {
              const moving = aFixed ? b : a;
              const sign = aFixed ? 1 : -1;
              moving.vx += sign * nx * closing * (1 + bounce);
              moving.vy += sign * ny * closing * (1 + bounce);
            } else {
              const impulse = (closing * (1 + bounce)) / 2;
              a.vx -= nx * impulse;
              a.vy -= ny * impulse;
              b.vx += nx * impulse;
              b.vy += ny * impulse;
            }
          }
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // 3. SCENE: canvas, pointer, floating marbles
  // --------------------------------------------------------------------------
  class HeroScene {
    /**
     * @param {HTMLElement} hero   the first section of the page (.hero)
     * @param {object} data        window.HERO_ISLAND (js/hero-data.js)
     */
    constructor(hero, data) {
      this.hero = hero;
      this.data = data;
      this.config = CONFIG;
      this.figure = hero.querySelector('.hero__land');
      this.anchorImages = Array.from(hero.querySelectorAll('.hero__marble'));
      this.camera = makeCamera(data);
      this.world = new World(data, CONFIG);
      this.world.onSettle = (marble) => this.decide(marble);
      this.floaters = [];            // marbles afloat in the page (screen coordinates)
      this.anchors = [];             // where the page wants floating marbles
      this.hand = null;              // the marble being carried
      this.pointer = { x: 0, y: 0, nx: 0, ny: 0, trail: [] };
      this.parallax = { x: 0, y: 0 };
      this.touch = null;
      this.rideAtlas = new Image();
      this.live = false;             // pictures loaded, canvas in charge
      this.started = false;          // begin() was called
      this.active = true;            // on screen
      this.clock = 0;
      this.streamAt = Infinity;
      this.returning = [];
      this.frame = this.frame.bind(this);

      // Start with a rider on each trail and one in each valley.
      [
        { x: -.36, y: 1.58, colour: 'sun', waitingPose: 'launch', facing: -1, tilt: -CONFIG.rider.maxTilt },
        { x: .62, y: .12, colour: 'paper', waitingPose: 'slide', facing: 1, tilt: CONFIG.rider.maxTilt },
        { x: -1.79, y: -1.08, colour: 'jade', facing: -1 },
        { x: 1.55, y: -1.10, colour: 'coral', facing: 1 },
      ].forEach((rider) => this.world.add({ ...rider, state: 'rest' }));

      this.island = hero.querySelector('.hero__run');
      const slope = hero.querySelector('.hero__slope');

      this.canvas = document.createElement('canvas');
      this.canvas.className = 'hero__play';
      this.canvas.setAttribute('aria-hidden', 'true');
      hero.appendChild(this.canvas);
      this.context = this.canvas.getContext('2d');

      this.tip = document.createElement('p');
      this.tip.className = 'hero__tip mono';
      this.tip.setAttribute('aria-hidden', 'true');
      hero.appendChild(this.tip);

      // everything that must be loaded before the canvas replaces the still picture
      const loads = [new Promise((resolve, reject) => {
        this.rideAtlas.onload = resolve;
        this.rideAtlas.onerror = reject;
        this.rideAtlas.src = CONFIG.rider.atlas;
      })];
      loads.push(new Promise((resolve, reject) => {
        if (slope.complete && slope.naturalWidth) resolve();
        else { slope.addEventListener('load', resolve); slope.addEventListener('error', reject); }
      }));
      Promise.all(loads).then(() => this.goLive(), () => { /* a picture is missing: the still picture stays */ });
    }

    // ------------------------------------------------------------ lifecycle ----
    /** The canvas takes over from the still picture. */
    goLive() {
      this.live = true;
      this.hero.classList.add('is-live');
      this.resize();
      this.measure();
      this.draw();
      if (window.ResizeObserver) {
        const layout = new ResizeObserver(() => this.resize());
        layout.observe(this.hero);
        layout.observe(this.hero.querySelector('.hero__copy'));
      } else window.addEventListener('resize', () => this.resize());
      if (window.IntersectionObserver) {
        new IntersectionObserver((entries) => { this.active = entries[entries.length - 1].isIntersecting; }).observe(this.hero);
      }
      this.bindPointer();
      this.hero.querySelector('[data-launch-rider]')?.addEventListener('click', () => {
        this.begin();
        this.launchFromSummit(true);
        this.hideTip();
        const hill = this.figure.getBoundingClientRect();
        if (hill.top >= window.innerHeight || hill.bottom <= 0) {
          this.figure.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
      });
      if (window.gsap) window.gsap.ticker.add(this.frame);
      else {
        let last = performance.now();
        const loop = (now) => { this.frame(now / 1000, now - last); last = now; requestAnimationFrame(loop); };
        requestAnimationFrame(loop);
      }
      if (this.pendingBegin) this.begin();
    }

    /** Start the story: the marbles of the picture wake up, the floating ones fall in. */
    begin() {
      if (this.started) return;
      if (!this.live) { this.pendingBegin = true; return; }
      this.started = true;
      const [summit, halfway] = this.world.marbles;
      Object.assign(summit, { state: 'air', vx: -.75, vy: -1.05, vz: 1.6 });
      Object.assign(halfway, { state: 'roll', vx: .43, vy: -.7 });

      this.streamAt = this.clock + CONFIG.stream.first;
      this.anchors.forEach((anchor, index) => this.fill(anchor, index * CONFIG.floaters.stagger));
      this.tipAt = this.clock + CONFIG.tip.delay;
    }

    /** Fit the canvas to the section and read where the page wants the floating marbles. */
    resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, CONFIG.maxPixelRatio);
      const width = this.hero.clientWidth;
      const height = this.hero.clientHeight;
      if (!width || !height) return;
      this.width = width;
      this.height = height;
      this.ratio = ratio;
      this.canvas.width = Math.round(width * ratio);
      this.canvas.height = Math.round(height * ratio);
      // the hidden .hero__marble images still carry the layout: one anchor for each visible one
      const colours = CONFIG.colours.suits;
      const before = this.anchors;
      this.anchors = [];
      this.anchorImages.forEach((image, index) => {
        if (!image.offsetWidth) {                              // hidden on this screen size
          const previous = before.find((entry) => entry?.image === image);
          if (previous?.occupant) this.dropFloater(previous.occupant);
          this.anchors[index] = null;
          return;
        }
        const row = image.dataset.riderColour || (image.getAttribute('src') || '').match(/(sun|paper|jade|coral)\.webp/)?.[1];
        const anchor = before.find((entry) => entry?.image === image) || {
          image, occupant: null, refillAt: Infinity, colour: row in CONFIG.rider.rows ? row : colours[index % colours.length],
        };
        // Ignore temporary transforms on the button row during the entrance.
        anchor.x = image.offsetWidth / 2;
        anchor.y = image.offsetHeight / 2;
        for (let node = image; node && node !== this.hero; node = node.offsetParent) {
          anchor.x += node.offsetLeft;
          anchor.y += node.offsetTop;
        }
        anchor.size = image.offsetWidth;
        anchor.depth = CONFIG.floaters.depth[index % CONFIG.floaters.depth.length];
        if (anchor.occupant) Object.assign(anchor.occupant, { x: anchor.x, y: anchor.y, size: anchor.size });
        else if (this.started && anchor.refillAt === Infinity) anchor.refillAt = this.clock;   // appeared after a resize
        this.anchors[index] = anchor;
      });
      this.anchors = this.anchors.filter(Boolean);
      this.placeTip();
    }

    // ---------------------------------------------------------- floating marbles ----
    /** Put a new floating marble on an anchor; it falls in from above the page. */
    fill(anchor, delay = 0) {
      const floater = {
        x: anchor.x, y: anchor.y, size: anchor.size, colour: anchor.colour,
        depth: anchor.depth, phase: this.random() * TAU, arrive: -delay, anchor,
      };
      anchor.occupant = floater;
      anchor.refillAt = Infinity;
      this.floaters.push(floater);
      return floater;
    }

    random() {
      return Math.random();
    }

    dropFloater(floater) {
      const index = this.floaters.indexOf(floater);
      if (index >= 0) this.floaters.splice(index, 1);
      if (floater.anchor) {
        floater.anchor.occupant = null;
        floater.anchor.refillAt = this.clock + CONFIG.floaters.refill;
      }
    }

    /** Where a floating marble is drawn right now (arrival, swing, pointer parallax). */
    floaterPlace(floater) {
      const F = CONFIG.floaters;
      let x = floater.x;
      let y = floater.y;
      let size = floater.size;
      if (floater.flight) {                                    // tapped: on its way to the summit
        const t = clamp(floater.flight.t, 0, 1);
        const ease = t * t * (3 - 2 * t);
        x += (floater.flight.x - x) * ease;
        y += (floater.flight.y - y) * ease - Math.sin(Math.PI * t) * this.height * 0.08;
        size += (floater.flight.size - size) * ease;
        return { x, y, size };
      }
      const arrived = clamp(floater.arrive / F.fallIn, 0, 1);
      if (floater.arrive < 0) return null;                     // not yet
      if (arrived < 1) y -= (1 - this.bounceEase(arrived)) * (floater.y + floater.size);
      y += Math.sin((this.clock * TAU) / F.period + floater.phase) * floater.size * F.bob * arrived;
      x -= this.parallax.x * floater.depth * window.innerWidth;
      y -= this.parallax.y * floater.depth * window.innerHeight;
      return { x, y, size };
    }

    /** Bounce easing (same curve as GSAP's bounce.out). */
    bounceEase(t) {
      const n = 7.5625;
      const d = 2.75;
      if (t < 1 / d) return n * t * t;
      if (t < 2 / d) { const u = t - 1.5 / d; return n * u * u + 0.75; }
      if (t < 2.5 / d) { const u = t - 2.25 / d; return n * u * u + 0.9375; }
      const u = t - 2.625 / d;
      return n * u * u + 0.984375;
    }

    // ------------------------------------------------------------ geometry ----
    /** Where the island picture is on the canvas right now (it moves with the page animations). */
    measure() {
      const canvasBox = this.canvas.getBoundingClientRect();
      const box = this.island.getBoundingClientRect();
      this.origin = { x: box.left - canvasBox.left, y: box.top - canvasBox.top };
      this.scale = box.width / this.data.crop.width;          // canvas pixels per render pixel
      this.canvasBox = canvasBox;
      // the island fades in with its figure during the introduction
      const opacity = parseFloat(this.figure.style.opacity);
      this.islandAlpha = Number.isNaN(opacity) ? 1 : opacity;
    }

    /** Island coordinates -> canvas pixels (and the radius a marble has there). */
    toScreen(x, y, z) {
      const p = this.camera.project(x, y, z);
      return {
        x: this.origin.x + (p.u - this.data.crop.x) * this.scale,
        y: this.origin.y + (p.v - this.data.crop.y) * this.scale,
        r: ((this.camera.focal * this.data.marbleRadius) / p.depth) * this.scale,
        depth: p.depth,
      };
    }

    /**
     * The place above the island that a canvas pixel points at: the first point of the
     * line of sight that is CONFIG.hover above the ground. null when the pixel is not
     * over the droppable part of the island.
     */
    pick(px, py) {
      const u = (px - this.origin.x) / this.scale + this.data.crop.x;
      const v = (py - this.origin.y) / this.scale + this.data.crop.y;
      const ray = this.camera.ray(u, v);
      const limit = this.world.radius * CONFIG.dropZone;
      const height = CONFIG.hover + this.data.marbleRadius * CONFIG.seat;
      const gap = (t) => {
        const x = ray.ox + ray.dx * t;
        const y = ray.oy + ray.dy * t;
        return { x, y, z: ray.oz + ray.dz * t, inside: Math.hypot(x, y) <= limit, gap: ray.oz + ray.dz * t - this.world.terrain(x, y) - height };
      };
      const reach = Math.hypot(ray.ox, ray.oy, ray.oz);
      let previous = reach - this.world.radius - 2;
      for (let t = previous; t < reach + this.world.radius + 2; t += 0.05) {
        const here = gap(t);
        if (here.gap <= 0) {
          if (!here.inside) return null;                       // the line of sight meets the island outside the drop zone
          let low = previous;
          let high = t;
          for (let i = 0; i < 12; i += 1) {                    // refine between the last two samples
            const middle = (low + high) / 2;
            if (gap(middle).gap <= 0) high = middle; else low = middle;
          }
          const point = gap(high);
          return point.inside ? point : null;
        }
        previous = t;
      }
      return null;
    }

    // -------------------------------------------------------------- pointer ----
    /** Pointer position in canvas pixels. */
    local(event) {
      const box = this.canvasBox || this.canvas.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    }

    /** The marble under a point: floating ones first (they are in front), then the nearest on the island. */
    hit(point) {
      for (let index = this.floaters.length - 1; index >= 0; index -= 1) {
        const floater = this.floaters[index];
        const place = floater.flight ? null : this.floaterPlace(floater);
        if (place && floater.arrive >= CONFIG.floaters.fallIn * 0.6 && Math.hypot(place.x - point.x, place.y - point.y) <= Math.max(place.size * 0.5 * CONFIG.grabReach, CONFIG.grabMin)) {
          return { floater, place };
        }
      }
      let best = null;
      this.world.onIsland().forEach((marble) => {
        const place = this.riderPlace(marble);
        const nearBody = Math.hypot((place.x - point.x) / .86, place.y - .30 * place.tile - point.y);
        if (nearBody <= Math.max(place.tile * .46, CONFIG.grabMin) && (!best || place.depth < best.place.depth)) best = { marble, place };
      });
      return best;
    }

    bindPointer() {
      const { hero } = this;
      hero.addEventListener('pointerdown', (event) => {
        if (!this.started || event.target.closest('a, button, input')) return;
        const point = this.local(event);
        if (event.pointerType === 'touch') {
          this.touch = { x: event.clientX, y: event.clientY, time: performance.now() };
          return;
        }
        if (event.button !== 0 || this.hand) return;
        const hit = this.hit(point);
        if (!hit) return;
        this.take(hit, point);
        this.pointer.trail = [];
        if (hero.setPointerCapture) hero.setPointerCapture(event.pointerId);
        event.preventDefault();                                // no text selection while carrying a marble
      });
      hero.addEventListener('pointermove', (event) => {
        if (event.pointerType === 'touch') return;
        const point = this.local(event);
        this.pointer.x = point.x;
        this.pointer.y = point.y;
        this.pointer.nx = event.clientX / window.innerWidth - 0.5;
        this.pointer.ny = event.clientY / window.innerHeight - 0.5;
        if (this.hand) {
          this.hand.x = point.x;
          this.hand.y = point.y;
          this.pointer.trail.push({ x: point.x, y: point.y, time: performance.now() });
          if (this.pointer.trail.length > 6) this.pointer.trail.shift();
        } else if (this.started) {
          hero.classList.toggle('is-over-marble', Boolean(this.hit(point)));
        }
      });
      const finish = (event) => {
        if (event.pointerType === 'touch') {
          const start = this.touch;
          this.touch = null;
          if (!start || event.type !== 'pointerup' || !this.started) return;
          if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > CONFIG.tapSlop || performance.now() - start.time > CONFIG.tapTime) return;
          this.tap(this.local(event));
          return;
        }
        if (this.hand) {
          if (event.type === 'pointerup') {
            this.measure();
            const point = this.local(event);
            this.hand.x = point.x;
            this.hand.y = point.y;
            this.hand.over = this.pick(point.x, point.y);
            const ground = this.hand.over;
            if (ground) ground.depth = this.camera.project(ground.x, ground.y, ground.z).depth;
          }
          this.release();
        }
      };
      hero.addEventListener('pointerup', finish);
      hero.addEventListener('pointercancel', finish);
      window.addEventListener('blur', () => { if (this.hand) this.release(); });
    }

    /** Take a marble in the hand (from the island or from the air). */
    take(hit, point) {
      const radius = (hit.floater ? hit.place.size : hit.place.tile) / 2;
      const source = hit.floater || hit.marble;
      this.hand = { x: point.x, y: point.y, r: radius, colour: source.colour, facing: source.facing || 1, over: null };
      if (hit.floater) this.dropFloater(hit.floater);
      else this.world.remove(hit.marble);
      this.hero.classList.add('is-holding');
      this.hero.classList.remove('is-over-marble');
      this.hideTip();
    }

    /** Let the marble go: onto the island if it is above it, afloat otherwise. */
    release() {
      const hand = this.hand;
      this.hand = null;
      this.hero.classList.remove('is-holding');
      if (hand.over) {
        // a little of the pointer speed goes with it (screen pixels -> island units)
        // only the last instants count: a marble held still for a moment is simply let go
        const now = performance.now();
        const trail = this.pointer.trail.filter((sample) => now - sample.time < CONFIG.throwWindow);
        let vx = 0;
        let vy = 0;
        if (trail.length >= 2) {
          const first = trail[0];
          const last = trail[trail.length - 1];
          const seconds = Math.max(0.016, (last.time - first.time) / 1000);
          const unit = (this.camera.focal / hand.over.depth) * this.scale;     // pixels per island unit at that depth
          const yaw = (this.data.island.yawDeg * Math.PI) / 180;
          const sx = ((last.x - first.x) / seconds / unit) * CONFIG.throwGain;
          const sy = (-(last.y - first.y) / seconds / unit) * CONFIG.throwGain * 1.6;   // the ground is seen at an angle
          vx = sx * Math.cos(yaw) + sy * Math.sin(yaw);
          vy = -sx * Math.sin(yaw) + sy * Math.cos(yaw);
          const speed = Math.hypot(vx, vy);
          if (speed > CONFIG.throwMax) { vx *= CONFIG.throwMax / speed; vy *= CONFIG.throwMax / speed; }
        }
        this.world.add({ x: hand.over.x, y: hand.over.y, z: hand.over.z, vx, vy, state: 'air', colour: hand.colour, facing: hand.facing });
        this.world.wakeAround(hand.over.x, hand.over.y);
      } else {
        this.floaters.push({ x: hand.x, y: hand.y, size: hand.r * 2, colour: hand.colour, facing: hand.facing, depth: 0, phase: this.random() * TAU, arrive: CONFIG.floaters.fallIn, free: true });
        const free = this.floaters.filter((f) => f.free);
        if (free.length > CONFIG.floaters.maxFree) this.dropFloater(free[0]);
      }
    }

    /** Touch: a tap on the island drops a marble there; a tap on a floating marble sends it to the summit. */
    tap(point) {
      this.measure();
      const hit = this.hit(point);
      if (hit && hit.floater) {
        const S = CONFIG.stream;
        const target = { x: S.x + (this.random() - 0.5) * 2 * S.jitter, y: S.y };
        const z = this.world.seat(target.x, target.y) + 1.2;
        const screen = this.toScreen(target.x, target.y, z - this.data.marbleRadius * CONFIG.seat);
        const size = Math.max(CONFIG.rider.minTile, screen.r * CONFIG.rider.tileRadii);
        hit.floater.flight = { t: 0, x: screen.x, y: screen.y - .30 * size, size, target: { ...target, z } };
        if (hit.floater.anchor) { hit.floater.anchor.occupant = null; hit.floater.anchor.refillAt = this.clock + CONFIG.floaters.refill; hit.floater.anchor = null; }
        this.hideTip();
        return;
      }
      const over = this.pick(point.x, point.y);
      if (!over) return;
      this.spawn(over.x, over.y, 1.0);
      this.hideTip();
    }

    /** A new undecided marble falls on the island at (x, y) from a given height. */
    spawn(x, y, height, appearance) {
      const colours = CONFIG.colours.suits;
      const colour = appearance || colours[Math.floor(this.random() * colours.length)];
      return this.world.add({ x, y, z: this.world.seat(x, y) + height, state: 'air',
        vx: x < 0 ? -.38 : .38, vy: -.72, vz: .9, colour, alpha: 0 });
    }

    /** Circulate riders back to the summit while keeping every returning rider's own suit. */
    launchFromSummit(manual = false) {
      const S = CONFIG.stream;
      const present = this.world.onIsland();
      if (present.length >= S.max) {
        const previous = present.find((rider) => rider.state === 'rest') || (manual ? present[0] : null);
        if (!previous) return;
        this.retire(previous);
      }
      this.spawn(S.x + (this.random() - .5) * 2 * S.jitter, S.y, S.height, this.returning.shift());
      this.streamAt = this.clock + S.interval;
    }

    retire(rider) {
      rider.state = 'leave';
      if (this.returning.length < CONFIG.cap) this.returning.push(rider.colour);
    }

    /** A short landing mark, independent of the rider's outfit. */
    decide(rider) {
      rider.outcome = this.world.valleyAt(rider.x, rider.y);
      rider.landed = this.world.time;
      if (!rider.outcome) return;
      const others = this.world.onIsland().filter((other) => other !== rider && other.state === 'rest' &&
        this.world.valleyAt(other.x, other.y) === rider.outcome);
      // The earlier rider clears the run once another person arrives.
      others.forEach((other) => this.retire(other));
    }

    // ------------------------------------------------------------------ tip ----
    placeTip() {
      const anchor = this.anchors[0];
      if (!anchor) { this.tip.style.display = 'none'; return; }
      const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      this.tip.textContent = fine ? CONFIG.tip.fine : CONFIG.tip.touch;
      this.tip.style.display = '';
      this.tip.style.left = `${anchor.x}px`;
      this.tip.style.top = `${anchor.y + anchor.size * .6}px`;
      this.tip.style.transform = 'translateX(-50%)';
    }

    hideTip() {
      this.tipAt = Infinity;
      this.tip.classList.remove('is-on');
    }

    // ---------------------------------------------------------------- frame ----
    /** One animation frame. deltaTime in milliseconds (GSAP ticker signature). */
    frame(time, deltaTime) {
      if (!this.live || !this.active || document.hidden || document.documentElement.classList.contains('index-open')) return;
      const dt = Math.min(0.05, (deltaTime || 16.7) / 1000);
      this.clock += dt;
      this.measure();
      const F = CONFIG.floaters;

      // pointer parallax of the floating marbles (eased)
      const ease = 1 - Math.exp(-dt * 3.2);
      this.parallax.x += (this.pointer.nx - this.parallax.x) * ease;
      this.parallax.y += (this.pointer.ny - this.parallax.y) * ease;

      if (this.started) {
        this.world.advance(dt);

        // marbles that arrive on their own, and the limit of the island
        const present = this.world.onIsland();
        if (this.clock >= this.streamAt && !this.hand) {
          this.streamAt = this.clock + CONFIG.stream.interval;
          if (CONFIG.stream.max > 0) this.launchFromSummit();
        }
        if (present.length > CONFIG.cap) {
          const oldest = present.find((m) => m.state === 'rest') || present[0];
          if (oldest && oldest.state !== 'leave') this.retire(oldest);
        }

        // floating marbles: arrival, refill of the empty places, flight of the tapped ones
        this.anchors.forEach((anchor) => { if (!anchor.occupant && this.clock >= anchor.refillAt) this.fill(anchor); });
        for (let index = this.floaters.length - 1; index >= 0; index -= 1) {
          const floater = this.floaters[index];
          floater.arrive += dt;
          if (floater.flight) {
            floater.flight.t += dt / F.flight;
            if (floater.flight.t >= 1) {
              const { target } = floater.flight;
              this.world.add({ x: target.x, y: target.y, z: target.z, state: 'air', colour: floater.colour });
              this.floaters.splice(index, 1);
            }
          }
        }
        if (this.clock >= this.tipAt) { this.tip.classList.add('is-on'); this.tipAt = Infinity; }
      }

      // Clear a landing before the next sled reaches it. Waiting for the
      // collision would wake the parked rider and leave both sprites stacked.
      const parked = this.world.marbles.filter(rider => rider.state === 'rest');
      for (const rider of this.world.marbles) {
        if (rider.state !== 'roll' || rider.y > .1) continue;
        const valley = this.world.valleyAt(rider.x, rider.y);
        for (const other of parked) {
          if (other.state === 'rest' && this.world.valleyAt(other.x, other.y) === valley &&
              Math.hypot(rider.x - other.x, rider.y - other.y) < 1.65) this.retire(other);
        }
      }

      // Enter gradually; banking, footprints and facing follow actual surface velocity.
      this.world.marbles.forEach((rider) => {
        if (rider.state === 'air' && rider.alpha < 1) rider.alpha = Math.min(1, rider.alpha + dt * 5);
        this.updatePose(rider, dt);
      });

      if (this.hand) {
        const over = this.pick(this.hand.x, this.hand.y);
        this.hand.over = over;
        const anchor = this.anchors[0];
        const target = over
          ? Math.max(CONFIG.rider.minTile / 2, this.toScreen(over.x, over.y, over.z).r * CONFIG.rider.tileRadii / 2)
          : (anchor ? anchor.size * 0.4 : 22);
        if (over) over.depth = this.camera.project(over.x, over.y, over.z).depth;
        this.hand.r += (target - this.hand.r) * (1 - Math.exp(-dt * 14));
      }
      this.draw();
    }

    // -------------------------------------------------------------- drawing ----
    /** Project the point halfway between the runners, rather than the old collision centre. */
    riderPlace(rider) {
      const z = rider.z - this.data.marbleRadius * CONFIG.seat;
      const place = this.toScreen(rider.x, rider.y, z);
      place.tile = Math.max(CONFIG.rider.minTile, place.r * CONFIG.rider.tileRadii) * Math.max(0, rider.size);
      return place;
    }

    /** Project a local tangent of the terrain to choose the rider's screen direction and bank. */
    updatePose(rider, dt) {
      const speed = Math.hypot(rider.vx, rider.vy);
      let tilt = 0;
      if ((rider.state === 'roll' || rider.state === 'air') && speed > .13) {
        const step = .08 / speed;
        const x = rider.x + rider.vx * step, y = rider.y + rider.vy * step;
        const start = this.camera.project(rider.x, rider.y, this.world.terrain(rider.x, rider.y));
        const end = this.camera.project(x, y, this.world.terrain(x, y));
        const dx = end.u - start.u, dy = end.v - start.v;
        // Keep looking downhill through small lateral wobbles and the
        // final stop. Only a deliberate change of direction flips the pose.
        if (speed > .55 && Math.abs(dx) > .38 * Math.hypot(dx, dy)) rider.facing = dx < 0 ? -1 : 1;
        const angle = (rider.facing || 1) * Math.atan2(dy, Math.max(.001, Math.abs(dx)));
        tilt = clamp(angle, -CONFIG.rider.maxTilt, CONFIG.rider.maxTilt) * Math.min(1, speed / .55);
      }
      rider.tilt = (rider.tilt || 0) + (tilt - (rider.tilt || 0)) * (1 - Math.exp(-dt * 9));
      if (!rider.tracks) rider.tracks = [];
      if (rider.state === 'roll' && speed > .65 && this.clock >= (rider.nextTrack || 0)) {
        rider.tracks.push({ x: rider.x, y: rider.y, time: this.clock });
        rider.nextTrack = this.clock + .05;
      }
      while (rider.tracks.length && this.clock - rider.tracks[0].time > .28) rider.tracks.shift();
    }

    /** All five transparent poses register to the same contact point on the sled runners. */
    sprite(context, colour, pose, x, y, size, facing, tilt, alpha = 1) {
      if (size <= .1 || alpha <= 0) return;
      const A = CONFIG.rider;
      context.save();
      context.globalAlpha = clamp(alpha, 0, 1);
      context.translate(x, y);
      context.rotate(tilt);
      context.scale(facing || 1, 1);
      context.drawImage(this.rideAtlas, A.poses[pose] * A.tile, A.rows[colour] * A.tile,
        A.tile, A.tile, -A.anchorX * size, -A.anchorY * size, size, size);
      context.restore();
    }

    /** A few fading surface marks reveal fast glides without covering the terrain. */
    drawTrack(context, rider, opacity) {
      if (!rider.tracks || rider.tracks.length < 2) return;
      context.save();
      context.lineCap = 'round';
      context.strokeStyle = '#fff3d4';
      context.lineWidth = Math.max(1, this.scale * 3);
      let previous = null;
      rider.tracks.forEach((mark) => {
        const p = this.toScreen(mark.x, mark.y, this.world.terrain(mark.x, mark.y) + .008);
        if (previous) {
          context.globalAlpha = .60 * opacity * Math.max(0, 1 - (this.clock - mark.time) / .28);
          context.beginPath();
          context.moveTo(previous.x, previous.y);
          context.lineTo(p.x, p.y);
          context.stroke();
        }
        previous = p;
      });
      context.restore();
    }

    /** Soft shadow on the ground under a marble at height `lift` above its seat. */
    shadow(context, x, y, lift, alpha) {
      const S = CONFIG.shadow;
      const ground = this.world.seat(x, y) - this.data.marbleRadius * CONFIG.seat;
      const place = this.toScreen(x, y, ground);
      const spread = 1 + lift * 0.9;                           // higher marble: wider, paler shadow
      const rx = place.r * 1.05 * spread;
      const ry = rx * S.squash;
      const cx = place.x + place.r * S.shift[0];
      const cy = place.y + place.r * S.shift[1];
      const strength = (S.alpha * alpha) / (1 + lift * 1.6);
      const gradient = context.createRadialGradient(cx, cy, 0, cx, cy, rx);
      gradient.addColorStop(0, `rgba(${S.colour},${strength})`);
      gradient.addColorStop(0.55, `rgba(${S.colour},${strength * 0.75})`);
      gradient.addColorStop(1, `rgba(${S.colour},0)`);
      context.save();
      context.translate(cx, cy);
      context.scale(1, ry / rx);
      context.translate(-cx, -cy);
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(cx, cy, rx, 0, TAU);
      context.fill();
      context.restore();
    }

    draw() {
      const context = this.context;
      context.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
      context.clearRect(0, 0, this.width, this.height);
      const islandAlpha = this.islandAlpha;

      // Two depths of slow snow. Use the same clock, origin and pause
      // conditions as the sleds, without adding a separate animation loop.
      context.save();
      context.translate(this.origin.x, this.origin.y);
      context.scale(this.scale, this.scale);
      context.fillStyle = '#fffefa';
      for (let i = 0; i < 53; i++) {
        const near = i % 3 === 0;
        const t = ((i * 197 + this.clock * (near ? 42 : 27)) % 695) / 695;
        const x = 70 + (i * 313 % 860) + Math.sin(i + this.clock * .62) * 17 - t * 32;
        context.globalAlpha = islandAlpha * Math.sin(Math.PI * t) * (near ? .94 : .74);
        context.beginPath();
        context.arc(x, -202 + 695 * t, near ? 4.2 : 2.4, 0, TAU);
        context.fill();
      }
      context.restore();
      const items = this.world.marbles.map((rider) => ({ rider, place: this.riderPlace(rider) }))
        .sort((a, b) => b.place.depth - a.place.depth);
      items.forEach(({ rider, place }) => {
        if (rider.state === 'fall') return;
        const lift = Math.max(0, rider.z - this.world.seat(rider.x, rider.y));
        this.drawTrack(context, rider, islandAlpha);
        this.shadow(context, rider.x, rider.y, lift, rider.alpha * rider.size * islandAlpha);
        const age = this.world.time - rider.landed;
        if (rider.outcome && age >= 0 && age < .75) {
          const t = age / .75;
          context.save();
          context.strokeStyle = rider.outcome === 'wide' ? '#bce6c7' : '#ffc1a8';
          context.globalAlpha = (1 - t) * .68 * islandAlpha;
          context.lineWidth = 1.3;
          context.beginPath();
          context.ellipse(place.x, place.y, place.tile * (.18 + .32*t), place.tile * (.05 + .08*t), 0, 0, TAU);
          context.stroke();
          context.restore();
        }
      });
      if (this.hand?.over) this.shadow(context, this.hand.over.x, this.hand.over.y, CONFIG.hover, 1);
      items.forEach(({ rider, place }) => {
        const pose = !this.started && rider.waitingPose ? rider.waitingPose
          : rider.state === 'air' || rider.state === 'fall' ? 'launch'
          : rider.state === 'roll' ? 'slide' : 'settled';
        this.sprite(context, rider.colour, pose, place.x, place.y, place.tile,
          rider.facing, rider.tilt || 0, rider.alpha * islandAlpha);
      });
      this.floaters.forEach((floater) => {
        const place = this.floaterPlace(floater);
        if (!place) return;
        const facing = floater.flight && floater.flight.x < floater.x ? -1 : (floater.facing || 1);
        const sway = .055 * Math.sin(this.clock * 1.7 + floater.phase);
        this.sprite(context, floater.colour, floater.flight ? 'launch' : 'idle', place.x,
          place.y + .30 * place.size, place.size, facing, sway);
      });
      if (this.hand) {
        const hand = this.hand;
        const size = hand.r * 2;
        this.sprite(context, hand.colour, 'held', hand.x, hand.y + .30 * size, size, hand.facing, -.04);
      }
    }
  }

  HeroScene.core = { CONFIG, World, makeTerrain, makeCamera, smoothstep };   // for the tests in tools/
  window.HeroScene = HeroScene;
}());
