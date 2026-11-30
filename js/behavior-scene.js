/**
 * behavior-scene.js - a small enclosure seen from above, with mice that behave.
 *
 * STORY
 *   One white mouse explores alone. A few seconds later others come in through
 *   a tunnel, one by one: some black, some white, one red. From then on they
 *   explore, walk up to each other and sniff, follow one another, eat at the
 *   feeder, drink at the bottle and rest in the nest. A click (or tap) in the
 *   enclosure drops a treat that the nearest mouse comes to eat.
 *
 * HOW IT WORKS
 *   Each mouse is a tiny agent: a position, a heading, two needs (hunger and
 *   thirst) that grow with time, and a state (explore, toFood, eat, toWater,
 *   drink, approach, sniff, follow, toRest, rest, toTreat). At each frame it
 *   turns towards its target at a limited rate and moves forward. The tail is
 *   a chain of points dragged behind the body. Every colour behaves by the
 *   same rules: colours are only there to tell the animals apart.
 *
 *   It is an illustration, not a simulation of real data.
 *
 * Usage:
 *   const scene = new BehaviorScene(wrapper, { onStates: (set) => ... });
 *   scene.setActive(true);     // draw only while visible
 *   scene.begin();             // start the story (once), when the panel is well on screen
 *
 * Requires GSAP (window.gsap) for its ticker.
 */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // PARAMETERS (logical units: the enclosure is drawn in an 800 x 600 space)
  // --------------------------------------------------------------------------
  const CONFIG = {
    width: 800,
    height: 600,
    arena: { x: 44, y: 54, w: 712, h: 500, r: 40 },
    // who comes in, in this order (the first one is already there)
    cast: ['white', 'black', 'white', 'black', 'red', 'black'],
    castSmall: ['white', 'black', 'white', 'red', 'black'],      // narrow screens: one animal fewer, drawn larger
    firstJoin: 3.0,          // seconds alone before the second mouse arrives
    joinEvery: 1.2,          // then one more every ... seconds
    coats: {
      white: { body: '#fffdf6', ear: '#ffc9d6', tail: '#f0a3b6', eye: '#15102e', track: '#12a58c' },
      black: { body: '#2a2346', ear: '#4b4273', tail: '#4b4273', eye: '#f6efe2', track: '#4a5cf0' },
      red: { body: '#ff5436', ear: '#ffc9d6', tail: '#f0a3b6', eye: '#15102e', track: '#c8361c' },
    },
    ink: '#15102e',
    speed: { explore: 74, approach: 104, follow: 90, errand: 96, enter: 88 },   // units per second
    turnRate: 4.4,           // radians per second
    hungerEvery: [20, 34],   // seconds for hunger (and thirst) to build up
    thirstEvery: [22, 36],
    eatFor: [3.2, 5.0],
    drinkFor: [2.6, 4.0],
    sniffFor: [1.7, 2.7],
    followFor: [2.4, 4.0],
    restFor: [3.5, 6.5],
    contact: 60,             // distance between two bodies when they sniff nose to nose
    personal: 34,            // closer than this, bodies push each other apart
    trail: { every: 0.12, length: 34 },
    feeder: { x: 74, y: 66, w: 132, h: 46, spots: [[100, 136], [140, 138], [180, 136]] },
    bottle: { x: 760, y: 252, w: 34, h: 84, tip: [722, 294], spots: [[690, 284, 0.16], [690, 306, -0.16]] },
    nest: { x: 134, y: 478, r: 64, spots: [[120, 486], [150, 470], [132, 512]] },
    tunnel: { x: 756, y: 498, w: 44, h: 44, inside: [690, 512] },
    maxTreats: 4,
  };

  const TAU = Math.PI * 2;
  const rand = (low, high) => low + Math.random() * (high - low);
  const pick = (range) => rand(range[0], range[1]);
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  /** Smallest signed difference between two angles. */
  const turn = (from, to) => { let d = (to - from) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

  class BehaviorScene {
    /**
     * @param {HTMLElement} wrapper element holding the <canvas data-live-canvas>
     * @param {{onStates?: function(Set<string>)}} options
     */
    constructor(wrapper, options = {}) {
      this.wrapper = wrapper;
      this.canvas = wrapper.querySelector('canvas');
      this.context = this.canvas.getContext('2d');
      this.onStates = options.onStates || (() => {});
      this.active = false;
      this.started = false;
      this.clock = 0;
      this.mice = [];
      this.treats = [];
      this.sinceStates = 0;
      this.tick = this.tick.bind(this);

      // fixed pattern of bedding flakes (deterministic: same picture at every visit)
      let seed = 11;
      const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      const a = CONFIG.arena;
      this.bedding = Array.from({ length: 150 }, () => ({ x: a.x + 18 + noise() * (a.w - 36), y: a.y + 18 + noise() * (a.h - 36), angle: noise() * Math.PI, length: 4 + noise() * 7 }));

      this.resize();
      this.prepare();
      if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(this.canvas);
      this.canvas.addEventListener('click', (event) => this.dropTreat(event));
      this.draw();
    }

    // ----------------------------------------------------------------- setup ----
    resize() {
      const width = this.canvas.clientWidth || 600;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(width * ratio);
      this.canvas.height = Math.round(width * (CONFIG.height / CONFIG.width) * ratio);
      this.scale = this.canvas.width / CONFIG.width;
      this.small = width < 430;
      this.size = this.small ? 1.32 : 1;               // animals are drawn larger on narrow screens
      if (!this.active) this.draw();
    }

    /** Put the first animal in place; nothing moves until begin(). */
    prepare() {
      this.clock = 0;
      const cast = this.small ? CONFIG.castSmall : CONFIG.cast;
      this.waiting = cast.slice(1).map((coat, index) => ({ coat, at: CONFIG.firstJoin + index * CONFIG.joinEvery }));
      const first = this.makeMouse(cast[0], 330, 330, -0.6);
      first.state = 'explore';
      first.thirst = 0.72;                              // so that someone is seen drinking early
      this.newWaypoint(first);
      this.mice = [first];
    }

    /** Start the story: the first animal sets off and the others will follow. */
    begin() {
      this.started = true;
    }

    makeMouse(coat, x, y, heading) {
      const mouse = {
        coat, x, y, heading, state: 'enter', timer: 0, target: { x, y }, partner: null, spot: null,
        hunger: rand(0.2, 0.75), thirst: rand(0.1, 0.6),
        hungerRate: 1 / pick(CONFIG.hungerEvery), thirstRate: 1 / pick(CONFIG.thirstEvery),
        gait: rand(0, TAU), bob: 0, moving: 0, trail: [], sinceTrail: 0, tail: [],
      };
      for (let i = 0; i < 8; i += 1) mouse.tail.push({ x: x - Math.cos(heading) * (22 + i * 8), y: y - Math.sin(heading) * (22 + i * 8) });
      return mouse;
    }

    setActive(active) {
      if (active === this.active || !window.gsap) return;
      this.active = active;
      if (active) {
        window.gsap.ticker.add(this.tick);
      } else {
        window.gsap.ticker.remove(this.tick);
      }
    }

    /** A click or tap in the enclosure drops a treat there. */
    dropTreat(event) {
      const box = this.canvas.getBoundingClientRect();
      const x = ((event.clientX - box.left) / box.width) * CONFIG.width;
      const y = ((event.clientY - box.top) / box.height) * CONFIG.height;
      const a = CONFIG.arena;
      if (x < a.x + 20 || x > a.x + a.w - 20 || y < a.y + 20 || y > a.y + a.h - 20) return;
      this.begin();                                    // a treat dropped early also starts the story
      if (this.treats.length >= CONFIG.maxTreats) this.treats.shift();
      this.treats.push({ x, y, taken: null, age: 0 });
    }

    // -------------------------------------------------------------- behaviour ----
    newWaypoint(mouse) {
      const a = CONFIG.arena;
      mouse.target = { x: rand(a.x + 60, a.x + a.w - 60), y: rand(a.y + 60, a.y + a.h - 60) };
      mouse.timer = rand(2.2, 4.5);
    }

    /** Free spot in a list of [x, y, (heading)] spots, or null if all are taken. */
    freeSpot(spots, kind) {
      const taken = this.mice.filter((m) => m.spot && m.spot.kind === kind).map((m) => m.spot.index);
      const index = spots.findIndex((_, i) => !taken.includes(i));
      return index === -1 ? null : { kind, index, x: spots[index][0], y: spots[index][1], facing: spots[index][2] };
    }

    /** Is this mouse doing something that should not be interrupted? */
    busy(mouse) {
      return ['eat', 'drink', 'sniff', 'rest', 'enter', 'toTreat'].includes(mouse.state);
    }

    /** Decide what to do next once the current errand is over. */
    decide(mouse) {
      mouse.partner = null;
      mouse.spot = null;
      const treat = this.treats.find((t) => !t.taken);
      if (treat) {
        const nearest = this.mice.filter((m) => !this.busy(m)).sort((p, q) => Math.hypot(p.x - treat.x, p.y - treat.y) - Math.hypot(q.x - treat.x, q.y - treat.y))[0];
        if (nearest === mouse) { treat.taken = mouse; mouse.state = 'toTreat'; mouse.target = treat; return; }
      }
      if (mouse.thirst >= 1) {
        const spot = this.freeSpot(CONFIG.bottle.spots, 'water');
        if (spot) { mouse.state = 'toWater'; mouse.spot = spot; mouse.target = spot; return; }
      }
      if (mouse.hunger >= 1) {
        const spot = this.freeSpot(CONFIG.feeder.spots, 'food');
        if (spot) { mouse.state = 'toFood'; mouse.spot = spot; mouse.target = spot; return; }
      }
      const others = this.mice.filter((m) => m !== mouse && m.state !== 'enter' && m.state !== 'rest');
      const roll = Math.random();
      if (roll < 0.4 && others.length) {
        mouse.state = 'approach';
        mouse.partner = others[Math.floor(Math.random() * others.length)];
        mouse.timer = 5;
        return;
      }
      if (roll < 0.57 && this.clock > 12 && this.mice.length > 2) {
        const spot = this.freeSpot(CONFIG.nest.spots, 'nest');
        if (spot) { mouse.state = 'toRest'; mouse.spot = spot; mouse.target = spot; return; }
      }
      mouse.state = 'explore';
      this.newWaypoint(mouse);
    }

    /** Move one mouse towards (x, y); returns the remaining distance. */
    steer(mouse, x, y, speed, dt) {
      const dx = x - mouse.x;
      const dy = y - mouse.y;
      const distance = Math.hypot(dx, dy);
      const delta = turn(mouse.heading, Math.atan2(dy, dx));
      mouse.heading += clamp(delta, -CONFIG.turnRate * dt, CONFIG.turnRate * dt);
      // slow down in tight turns and when arriving
      const pace = speed * Math.max(0.25, Math.cos(clamp(delta, -1.4, 1.4))) * clamp(distance / 30, 0.35, 1);
      mouse.x += Math.cos(mouse.heading) * pace * dt;
      mouse.y += Math.sin(mouse.heading) * pace * dt;
      mouse.moving = pace;
      mouse.gait += pace * dt * 0.16;
      return distance;
    }

    face(mouse, angle, dt) {
      mouse.heading += clamp(turn(mouse.heading, angle), -CONFIG.turnRate * 1.6 * dt, CONFIG.turnRate * 1.6 * dt);
      mouse.moving = 0;
    }

    update(dt) {
      this.clock += dt;
      const { speed } = CONFIG;
      // arrivals through the tunnel
      while (this.waiting.length && this.waiting[0].at <= this.clock) {
        const { coat } = this.waiting.shift();
        const t = CONFIG.tunnel;
        const mouse = this.makeMouse(coat, t.x + t.w + 26, t.y + t.h / 2, Math.PI);
        mouse.target = { x: t.inside[0], y: t.inside[1] };
        if (this.mice.length === 1) mouse.hunger = 0.94;   // the second arrival soon goes to the feeder
        if (this.mice.length === 3) mouse.thirst = 0.9;
        this.mice.push(mouse);
      }
      this.treats.forEach((treat) => { treat.age += dt; });

      this.mice.forEach((mouse) => {
        mouse.hunger += mouse.hungerRate * dt;
        mouse.thirst += mouse.thirstRate * dt;
        mouse.timer -= dt;
        mouse.bob += dt;
        switch (mouse.state) {
          case 'enter':
            if (this.steer(mouse, mouse.target.x, mouse.target.y, speed.enter, dt) < 14) this.decide(mouse);
            break;
          case 'explore':
            if (this.steer(mouse, mouse.target.x, mouse.target.y, speed.explore, dt) < 16 || mouse.timer <= 0) this.decide(mouse);
            break;
          case 'toFood':
          case 'toWater':
          case 'toRest':
            if (this.steer(mouse, mouse.target.x, mouse.target.y, speed.errand, dt) < 7) {
              mouse.state = { toFood: 'eat', toWater: 'drink', toRest: 'rest' }[mouse.state];
              mouse.timer = pick({ eat: CONFIG.eatFor, drink: CONFIG.drinkFor, rest: CONFIG.restFor }[mouse.state]);
            }
            break;
          case 'toTreat':
            if (this.steer(mouse, mouse.target.x, mouse.target.y, speed.approach, dt) < 16) { mouse.state = 'eat'; mouse.timer = 1.6; mouse.spot = null; }
            break;
          case 'eat':
            if (mouse.spot) this.face(mouse, -Math.PI / 2, dt);            // the feeder is against the top wall
            else mouse.moving = 0;
            if (mouse.timer <= 0) {
              mouse.hunger = 0;
              this.treats = this.treats.filter((treat) => treat.taken !== mouse);
              this.decide(mouse);
            }
            break;
          case 'drink':
            this.face(mouse, mouse.spot.facing || 0, dt);
            if (mouse.timer <= 0) { mouse.thirst = 0; this.decide(mouse); }
            break;
          case 'rest':
            mouse.moving = 0;
            if (mouse.timer <= 0) this.decide(mouse);
            break;
          case 'approach': {
            const other = mouse.partner;
            if (!other || mouse.timer <= 0 || other.state === 'rest') { this.decide(mouse); break; }
            const distance = this.steer(mouse, other.x, other.y, speed.approach, dt);
            if (distance < CONFIG.contact * this.size + 6) {
              if (this.busy(other)) { this.decide(mouse); break; }
              const duration = pick(CONFIG.sniffFor);
              Object.assign(mouse, { state: 'sniff', timer: duration, lead: true });
              Object.assign(other, { state: 'sniff', timer: duration, partner: mouse, lead: false, spot: null });
            }
            break;
          }
          case 'sniff': {
            const other = mouse.partner;
            if (other) this.face(mouse, Math.atan2(other.y - mouse.y, other.x - mouse.x), dt);
            if (mouse.timer <= 0) {
              if (mouse.lead && other && Math.random() < 0.5) { mouse.state = 'follow'; mouse.timer = pick(CONFIG.followFor); }
              else { mouse.partner = null; mouse.state = 'explore'; this.newWaypoint(mouse); }
            }
            break;
          }
          case 'follow': {
            const other = mouse.partner;
            if (!other || mouse.timer <= 0 || this.busy(other)) { this.decide(mouse); break; }
            const gap = 52 * this.size;
            this.steer(mouse, other.x - Math.cos(other.heading) * gap, other.y - Math.sin(other.heading) * gap, speed.follow, dt);
            break;
          }
          default:
            this.decide(mouse);
        }
      });

      // bodies do not overlap (except two mice sniffing each other, which stand nose to nose)
      const personal = CONFIG.personal * this.size;
      for (let i = 0; i < this.mice.length; i += 1) {
        for (let j = i + 1; j < this.mice.length; j += 1) {
          const p = this.mice[i];
          const q = this.mice[j];
          const still = (m) => ['eat', 'drink', 'rest'].includes(m.state);
          if (p.state === 'enter' || q.state === 'enter') continue;
          const dx = q.x - p.x;
          const dy = q.y - p.y;
          const distance = Math.hypot(dx, dy) || 0.01;
          const limit = p.partner === q || q.partner === p ? personal * 1.5 : personal;
          if (distance < limit) {
            const push = (limit - distance) / 2;
            const ux = dx / distance;
            const uy = dy / distance;
            if (!still(p)) { p.x -= ux * push * (still(q) ? 2 : 1); p.y -= uy * push * (still(q) ? 2 : 1); }
            if (!still(q)) { q.x += ux * push * (still(p) ? 2 : 1); q.y += uy * push * (still(p) ? 2 : 1); }
          }
        }
      }

      // stay inside the enclosure, drag the tail, record the trail
      const a = CONFIG.arena;
      const margin = 24 * this.size;
      this.mice.forEach((mouse) => {
        if (mouse.state !== 'enter') {
          mouse.x = clamp(mouse.x, a.x + margin, a.x + a.w - margin);
          mouse.y = clamp(mouse.y, a.y + margin, a.y + a.h - margin);
        }
        const link = 7.5 * this.size;
        let px = mouse.x - Math.cos(mouse.heading) * 20 * this.size;
        let py = mouse.y - Math.sin(mouse.heading) * 20 * this.size;
        mouse.tail.forEach((joint) => {
          const dx = joint.x - px;
          const dy = joint.y - py;
          const distance = Math.hypot(dx, dy) || 0.01;
          joint.x = px + (dx / distance) * link;
          joint.y = py + (dy / distance) * link;
          px = joint.x;
          py = joint.y;
        });
        mouse.sinceTrail += dt;
        if (mouse.sinceTrail >= CONFIG.trail.every) {
          mouse.sinceTrail = 0;
          mouse.trail.push({ x: mouse.x, y: mouse.y });
          if (mouse.trail.length > CONFIG.trail.length) mouse.trail.shift();
        }
      });

      // tell the page which behaviours are on screen (for the legend), a few times per second
      this.sinceStates += dt;
      if (this.sinceStates > 0.25) {
        this.sinceStates = 0;
        const names = { toFood: 'explore', toWater: 'explore', toRest: 'explore', toTreat: 'explore', enter: 'explore', approach: 'explore' };
        this.onStates(new Set(this.mice.map((m) => names[m.state] || m.state)));
      }
    }

    tick(time, deltaTime) {
      if (this.started) this.update(Math.min(0.05, (deltaTime || 16.7) / 1000));
      this.draw();
    }

    // ---------------------------------------------------------------- drawing ----
    roundRect(c, x, y, w, h, r) {
      c.beginPath();
      c.moveTo(x + r, y);
      c.arcTo(x + w, y, x + w, y + h, r);
      c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r);
      c.arcTo(x, y, x + w, y, r);
      c.closePath();
    }

    drawEnclosure(c) {
      const { arena: a, feeder: f, bottle: b, nest: n, tunnel: t, ink } = CONFIG;
      const drinking = this.mice.some((m) => m.state === 'drink');

      // tunnel and bottle stick out of the wall: draw them first
      c.lineWidth = 4;
      c.strokeStyle = ink;
      c.fillStyle = '#d8c08b';
      this.roundRect(c, t.x - 6, t.y, t.w + 6, t.h, 10);
      c.fill();
      c.stroke();
      c.fillStyle = '#a8dcff';
      this.roundRect(c, b.x, b.y, b.w, b.h, 12);
      c.fill();
      c.stroke();
      c.fillStyle = '#58a8f0';
      this.roundRect(c, b.x + 5, b.y + 26, b.w - 10, b.h - 32, 8);
      c.fill();

      // floor
      c.fillStyle = '#f6efe2';
      this.roundRect(c, a.x, a.y, a.w, a.h, a.r);
      c.fill();
      c.lineWidth = 5;
      c.stroke();
      c.strokeStyle = '#e3d5b8';
      c.lineWidth = 2.4;
      c.lineCap = 'round';
      c.beginPath();
      this.bedding.forEach((flake) => {
        c.moveTo(flake.x, flake.y);
        c.lineTo(flake.x + Math.cos(flake.angle) * flake.length, flake.y + Math.sin(flake.angle) * flake.length);
      });
      c.stroke();

      // tunnel mouth
      c.fillStyle = '#3b3160';
      c.beginPath();
      c.ellipse(t.x - 2, t.y + t.h / 2, 9, t.h / 2 - 5, 0, 0, TAU);
      c.fill();

      // nest: a soft dome in a corner
      c.fillStyle = '#c8b8ff';
      c.strokeStyle = ink;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(n.x, n.y, n.r, 0, TAU);
      c.fill();
      c.stroke();
      c.strokeStyle = 'rgba(21,16,46,0.3)';
      c.lineWidth = 2.5;
      c.setLineDash([6, 8]);
      c.beginPath();
      c.arc(n.x, n.y, n.r - 13, 0, TAU);
      c.stroke();
      c.setLineDash([]);

      // feeder with pellets
      c.strokeStyle = ink;
      c.lineWidth = 4;
      c.fillStyle = '#ffc531';
      this.roundRect(c, f.x, f.y, f.w, f.h, 12);
      c.fill();
      c.stroke();
      c.fillStyle = '#8a5a2b';
      for (let i = 0; i < 14; i += 1) {
        c.beginPath();
        c.arc(f.x + 16 + (i % 7) * 16.6, f.y + 15 + Math.floor(i / 7) * 16, 5.4, 0, TAU);
        c.fill();
      }

      // bottle spout, with a drop that swells while someone drinks
      c.strokeStyle = ink;
      c.lineWidth = 6;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(b.x + 2, b.tip[1]);
      c.lineTo(b.tip[0], b.tip[1]);
      c.stroke();
      c.fillStyle = '#58a8f0';
      c.beginPath();
      c.arc(b.tip[0] - 3, b.tip[1], drinking ? 5.5 + Math.sin(this.clock * 9) * 1.6 : 3.6, 0, TAU);
      c.fill();

      // treats dropped by the visitor
      this.treats.forEach((treat) => {
        const pop = Math.min(1, treat.age * 5);
        c.fillStyle = '#8a5a2b';
        c.strokeStyle = ink;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(treat.x, treat.y, 7 * pop, 0, TAU);
        c.fill();
        c.stroke();
      });
    }

    drawTrail(c, mouse) {
      if (mouse.trail.length < 2) return;
      c.strokeStyle = CONFIG.coats[mouse.coat].track;
      c.lineWidth = 2.6;
      c.lineCap = 'round';
      for (let i = 1; i < mouse.trail.length; i += 1) {
        c.globalAlpha = 0.34 * (i / mouse.trail.length);
        c.beginPath();
        c.moveTo(mouse.trail[i - 1].x, mouse.trail[i - 1].y);
        c.lineTo(mouse.trail[i].x, mouse.trail[i].y);
        c.stroke();
      }
      c.globalAlpha = 1;
    }

    drawMouse(c, mouse) {
      const coat = CONFIG.coats[mouse.coat];
      const s = this.size;
      const { ink } = CONFIG;

      // tail (drawn in the plane of the floor, under the body)
      c.strokeStyle = ink;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      [[6.4 * s, ink], [3.4 * s, coat.tail]].forEach(([width, colour]) => {
        c.strokeStyle = colour;
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(mouse.x - Math.cos(mouse.heading) * 16 * s, mouse.y - Math.sin(mouse.heading) * 16 * s);
        mouse.tail.forEach((joint) => c.lineTo(joint.x, joint.y));
        c.stroke();
      });

      c.save();
      c.translate(mouse.x, mouse.y);
      c.rotate(mouse.heading);
      c.scale(s, s);
      c.strokeStyle = ink;
      c.lineWidth = 2.6;

      if (mouse.state === 'rest') {
        // curled up, breathing slowly
        const breath = 1 + Math.sin(mouse.bob * 2.2) * 0.04;
        c.fillStyle = coat.body;
        c.beginPath();
        c.ellipse(0, 0, 19 * breath, 16 * breath, 0, 0, TAU);
        c.fill();
        c.stroke();
        c.fillStyle = coat.ear;
        c.beginPath();
        c.arc(9, -8, 5, 0, TAU);
        c.fill();
        c.stroke();
        c.restore();
        return;
      }

      // paws: they alternate with the distance covered
      const stride = Math.sin(mouse.gait) * 4.5 * Math.min(1, mouse.moving / 40);
      c.fillStyle = coat.tail;
      [[12 + stride, -12], [12 - stride, 12], [-12 - stride, -13], [-12 + stride, 13]].forEach(([px, py]) => {
        c.beginPath();
        c.ellipse(px, py, 5, 3.4, 0, 0, TAU);
        c.fill();
        c.stroke();
      });

      // body: haunches, then shoulders
      c.fillStyle = coat.body;
      c.beginPath();
      c.ellipse(-7, 0, 21, 15, 0, 0, TAU);
      c.fill();
      c.stroke();
      c.beginPath();
      c.ellipse(9, 0, 16, 12, 0, 0, TAU);
      c.fill();

      // head: nods while eating, stretches towards the spout while drinking, wiggles while sniffing
      let nod = 0;
      let sway = 0;
      if (mouse.state === 'eat') nod = Math.sin(mouse.bob * 15) * 1.8;
      if (mouse.state === 'drink') nod = 3 + Math.sin(mouse.bob * 11) * 0.9;
      if (mouse.state === 'sniff') sway = Math.sin(mouse.bob * 17) * 0.16;
      c.save();
      c.translate(20 + nod, 0);
      c.rotate(sway);
      c.fillStyle = coat.ear;
      [-9.5, 9.5].forEach((side) => {
        c.beginPath();
        c.arc(-2, side, 6.6, 0, TAU);
        c.fill();
        c.stroke();
      });
      c.fillStyle = coat.body;
      c.beginPath();
      c.moveTo(-9, -9);
      c.quadraticCurveTo(8, -10, 17, 0);
      c.quadraticCurveTo(8, 10, -9, 9);
      c.quadraticCurveTo(-13, 0, -9, -9);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = coat.eye;
      [-4.6, 4.6].forEach((side) => { c.beginPath(); c.arc(5, side, 1.7, 0, TAU); c.fill(); });
      c.fillStyle = coat.ear;
      c.beginPath();
      c.arc(16.5, 0, 2.6, 0, TAU);
      c.fill();
      c.stroke();
      c.restore();
      c.restore();
    }

    /** Small pictogram above an animal: what it is doing, readable without text. */
    drawBadge(c, mouse) {
      if (!['eat', 'drink', 'rest'].includes(mouse.state)) return;
      const s = this.size;
      const x = mouse.x + 20 * s;
      const y = mouse.y - 30 * s + Math.sin(mouse.bob * 3) * 2;
      c.fillStyle = '#ffffff';
      c.strokeStyle = CONFIG.ink;
      c.lineWidth = 2.4;
      c.beginPath();
      c.arc(x, y, 12 * s, 0, TAU);
      c.fill();
      c.stroke();
      if (mouse.state === 'eat') {
        c.fillStyle = '#8a5a2b';
        c.beginPath();
        c.arc(x, y, 5.4 * s, 0, TAU);
        c.fill();
      } else if (mouse.state === 'drink') {
        c.fillStyle = '#3d8fe6';
        c.beginPath();
        c.moveTo(x, y - 7 * s);
        c.quadraticCurveTo(x + 7 * s, y + 1 * s, x, y + 6 * s);
        c.quadraticCurveTo(x - 7 * s, y + 1 * s, x, y - 7 * s);
        c.fill();
      } else {
        c.fillStyle = CONFIG.ink;
        c.font = `700 ${12 * s}px "JetBrains Mono", ui-monospace, monospace`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('z', x, y);
      }
    }

    /** Three little arcs between two noses that sniff each other. */
    drawSniff(c, mouse) {
      if (mouse.state !== 'sniff' || !mouse.lead || !mouse.partner) return;
      const other = mouse.partner;
      const x = (mouse.x + other.x) / 2;
      const y = (mouse.y + other.y) / 2 - 22 * this.size;
      c.strokeStyle = '#ff5436';
      c.lineWidth = 2.6;
      c.lineCap = 'round';
      for (let i = 0; i < 3; i += 1) {
        const phase = (this.clock * 2.4 + i / 3) % 1;
        c.globalAlpha = 1 - phase;
        c.beginPath();
        c.arc(x, y + 10, (6 + phase * 14) * this.size, Math.PI * 1.2, Math.PI * 1.8);
        c.stroke();
      }
      c.globalAlpha = 1;
    }

    draw() {
      const c = this.context;
      c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
      c.clearRect(0, 0, CONFIG.width, CONFIG.height);
      this.drawEnclosure(c);
      this.mice.forEach((mouse) => this.drawTrail(c, mouse));
      // animals lower on the screen are drawn last, so that they pass in front
      this.mice.slice().sort((p, q) => p.y - q.y).forEach((mouse) => this.drawMouse(c, mouse));
      this.mice.forEach((mouse) => { this.drawBadge(c, mouse); this.drawSniff(c, mouse); });
    }
  }

  window.BehaviorScene = BehaviorScene;
}());
