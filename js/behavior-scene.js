/**
 * behavior-scene.js - a small enclosure seen from above, and a game.
 *
 * STORY
 *   One white mouse explores alone. A few seconds later others come in through
 *   a tunnel, one by one: some black, some white, one red. They explore, walk
 *   up to each other and sniff, follow one another, eat, drink, groom, rear up
 *   against the walls and rest in the nest.
 *
 * THE GAME
 *   The player is the observer. The goal is to see all 13 behaviours of the
 *   list (the "ethogram"). Some appear by themselves. Others need the player:
 *     treat      click in the enclosure: the nearest mouse comes and eats it
 *     ball       a ball to chase and push around                 -> play
 *     wheel      a running wheel                                  -> run
 *     new thing  an unknown object that must be inspected         -> inspect
 *     clap       a sudden noise: everybody freezes, then hides    -> freeze, hide
 *     lights     dark = active animals, light = sleepy animals
 *     friends    one more animal comes in through the tunnel, or one goes home
 *   The score belongs to the player (behaviours seen, time taken). Nothing is
 *   counted per animal, and every colour follows exactly the same rules.
 *
 * HOW IT WORKS
 *   Each mouse is a tiny agent: a position, a heading, two needs (hunger and
 *   thirst) that grow with time, and a state. At each frame it turns towards
 *   its target at a limited rate and moves forward. The tail is a chain of
 *   points dragged behind the body. It is an illustration, not a simulation
 *   of real data.
 *
 * Usage:
 *   const scene = new BehaviorScene(wrapper, { onStates, onComplete });
 *   scene.setActive(true);     // draw only while visible
 *   scene.begin();             // start the story (once)
 *   scene.setTool('ball'); scene.clap(); scene.toggleLight(); scene.resetGame();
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
    // the 13 behaviours of the game, in the order of the checklist
    ethogram: ['explore', 'sniff', 'follow', 'eat', 'drink', 'groom', 'rear', 'rest', 'inspect', 'play', 'run', 'freeze', 'hide'],
    speed: { explore: 74, approach: 104, follow: 90, errand: 96, enter: 88, cautious: 58, chase: 132, flee: 215 },   // units per second
    darkBoost: 1.2,          // animals move faster in the dark
    turnRate: 4.4,           // radians per second
    hungerEvery: [20, 34],   // seconds for hunger (and thirst) to build up
    thirstEvery: [22, 36],
    eatFor: [3.0, 4.6],
    drinkFor: [2.6, 3.8],
    sniffFor: [1.7, 2.7],
    followFor: [2.4, 4.0],
    restFor: [3.5, 6.5],
    groomFor: [2.0, 3.2],
    rearFor: [1.2, 1.9],
    inspectFor: [2.2, 3.4],
    playFor: [3.5, 5.5],
    runFor: [4.0, 6.5],
    freezeFor: [0.7, 1.2],
    hideFor: [3.2, 5.2],
    contact: 60,             // distance between two bodies when they sniff nose to nose
    personal: 34,            // closer than this, bodies push each other apart
    trail: { every: 0.12, length: 34 },
    feeder: { x: 74, y: 66, w: 132, h: 46, spots: [[100, 136], [140, 138], [180, 136]] },
    bottle: { x: 760, y: 252, w: 34, h: 84, tip: [722, 294], spots: [[690, 284, 0.16], [690, 306, -0.16]] },
    nest: { x: 134, y: 478, r: 64, spots: [[120, 486], [150, 470], [132, 512]] },
    tunnel: { x: 756, y: 498, w: 44, h: 44, inside: [690, 512] },
    minMice: 1,              // "remove a friend" never empties the enclosure
    maxMice: 9,              // "add a friend" stops here
    maxMiceSmall: 7,         // ... and here on a narrow screen
    joinGap: 0.8,            // seconds between two arrivals asked for by the player
    maxTreats: 4,
    maxThings: 3,
    wheelRadius: 36,
    ball: { radius: 12, kick: 250, friction: 1.5 },
    thingColours: ['#4a5cf0', '#ffc531', '#c8b8ff', '#ff5436', '#12a58c'],
  };

  const TAU = Math.PI * 2;
  const rand = (low, high) => low + Math.random() * (high - low);
  const pick = (range) => rand(range[0], range[1]);
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  /** Smallest signed difference between two angles. */
  const turn = (from, to) => { let d = (to - from) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
  /** State of a mouse -> name in the checklist (errands count as exploring). */
  const BEHAVIOUR = {
    enter: 'explore', explore: 'explore', approach: 'explore', toFood: 'explore', toWater: 'explore', toRest: 'explore',
    toTreat: 'explore', toThing: 'explore', toBall: 'explore', toWheel: 'explore', flee: 'freeze', leave: 'explore',
    sniff: 'sniff', follow: 'follow', eat: 'eat', drink: 'drink', groom: 'groom', rear: 'rear', rest: 'rest',
    inspect: 'inspect', play: 'play', run: 'run', freeze: 'freeze', hide: 'hide',
  };

  class BehaviorScene {
    /**
     * @param {HTMLElement} wrapper element holding the <canvas data-live-canvas>
     * @param {{onStates?: function, onComplete?: function}} options
     *        onStates(now: Set, seen: Set, seconds: number), onComplete(seconds: number)
     */
    constructor(wrapper, options = {}) {
      this.wrapper = wrapper;
      this.canvas = wrapper.querySelector('canvas');
      this.context = this.canvas.getContext('2d');
      this.onStates = options.onStates || (() => {});
      this.onComplete = options.onComplete || (() => {});
      this.active = false;
      this.started = false;
      this.clock = 0;
      this.mice = [];
      this.treats = [];
      this.things = [];                 // unknown objects placed by the player
      this.ball = null;
      this.wheel = null;
      this.rings = [];                  // expanding rings of a clap
      this.dark = false;
      this.tool = 'treat';
      this.home = [];                   // coats of the animals that went home, last one first to come back
      this.seen = new Set();            // behaviours observed so far (the score of the player)
      this.playTime = 0;
      this.complete = false;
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
      this.cursor = { x: .5, y: .5 };
      this.canvas.addEventListener('keydown', event => {
        const key = event.key;
        const { x, y } = this.cursor;
        const box = this.canvas.getBoundingClientRect();
        if (key === 'Enter' || key === ' ') {
          this.place({ clientX:box.left + box.width*x, clientY:box.top + box.height*y });
        } else if (key.startsWith('Arrow')) {
          this.cursor.x = clamp(x + .06 * ((key === 'ArrowRight') - (key === 'ArrowLeft')), .17, .83);
          this.cursor.y = clamp(y + .06 * ((key === 'ArrowDown') - (key === 'ArrowUp')), .2, .8);
        } else return;
        event.preventDefault();
        this.draw();
      });
      this.canvas.addEventListener('click', (event) => this.place(event));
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
        coat, x, y, heading, state: 'enter', timer: 0, target: { x, y }, partner: null, spot: null, thing: null,
        hunger: rand(0.2, 0.75), thirst: rand(0.1, 0.6),
        hungerRate: 1 / pick(CONFIG.hungerEvery), thirstRate: 1 / pick(CONFIG.thirstEvery),
        gait: rand(0, TAU), bob: 0, moving: 0, trail: [], sinceTrail: 0, tail: [], known: new Set(), orbit: 1,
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

    // ------------------------------------------------------- the player's tools ----
    /** Choose what the next click in the enclosure puts down: 'treat', 'ball', 'wheel' or 'thing'. */
    setTool(tool) {
      this.tool = tool;
    }

    /** A click or tap in the enclosure puts down the current tool. */
    place(event) {
      const box = this.canvas.getBoundingClientRect();
      const a = CONFIG.arena;
      const x = clamp(((event.clientX - box.left) / box.width) * CONFIG.width, a.x + 46, a.x + a.w - 46);
      const y = clamp(((event.clientY - box.top) / box.height) * CONFIG.height, a.y + 46, a.y + a.h - 46);
      this.begin();                                    // playing early also starts the story
      const free = (count) => this.mice.filter((m) => !this.busy(m)).sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y)).slice(0, count);
      if (this.tool === 'ball') {
        this.ball = { x, y, vx: rand(-40, 40), vy: rand(-40, 40), age: 0, spin: 0 };
        free(2).forEach((mouse) => this.send(mouse, 'toBall'));
      } else if (this.tool === 'wheel') {
        this.mice.forEach((mouse) => { if (mouse.state === 'run' || mouse.state === 'toWheel') this.decide(mouse); });
        this.wheel = { x, y, angle: 0, age: 0, rider: null };
        free(1).forEach((mouse) => this.send(mouse, 'toWheel'));
      } else if (this.tool === 'thing') {
        if (this.things.length >= CONFIG.maxThings) this.things.shift();
        const thing = { x, y, age: 0, shape: this.things.length % 3, colour: CONFIG.thingColours[Math.floor(Math.random() * CONFIG.thingColours.length)], id: Math.random() };
        this.things.push(thing);
        free(2).forEach((mouse) => this.send(mouse, 'toThing', thing));
      } else {
        if (this.treats.length >= CONFIG.maxTreats) this.treats.shift();
        const treat = { x, y, taken: null, age: 0 };
        this.treats.push(treat);
        // the nearest animal that is free comes straight away (otherwise the first one to finish what it is doing)
        const nearest = free(1)[0];
        if (nearest) { this.release(nearest); treat.taken = nearest; nearest.state = 'toTreat'; nearest.target = treat; }
      }
    }

    /** A sudden noise: everybody freezes, then runs to the nest and hides. */
    clap() {
      this.begin();
      this.rings.push({ age: 0 });
      this.mice.forEach((mouse) => {
        if (['enter', 'hide', 'leave'].includes(mouse.state)) return;
        this.release(mouse);
        mouse.state = 'freeze';
        mouse.timer = pick(CONFIG.freezeFor);
      });
    }

    /** Lights off: livelier animals. Lights on: sleepier animals. */
    toggleLight() {
      this.dark = !this.dark;
      if (this.dark) this.mice.forEach((mouse) => { if (mouse.state === 'rest' || mouse.state === 'toRest') this.decide(mouse); });
      return this.dark;
    }

    /** How many animals are in the enclosure or on their way in (those leaving do not count). */
    headcount() {
      return this.mice.filter((mouse) => mouse.state !== 'leave').length + this.waiting.length;
    }

    /** Fewest and most animals the enclosure can hold (fewer on a narrow screen, where they are drawn larger). */
    limits() {
      return { min: CONFIG.minMice, max: this.small ? CONFIG.maxMiceSmall : CONFIG.maxMice };
    }

    /** One more animal comes in through the tunnel. Returns false when the enclosure is full. */
    addFriend() {
      this.begin();
      if (this.headcount() >= this.limits().max) return false;
      // whoever went home last comes back first; otherwise black and white alternate
      const present = this.mice.map((mouse) => mouse.coat).concat(this.waiting.map((entry) => entry.coat));
      const coat = this.home.length ? this.home.pop()
        : present.filter((c) => c === 'white').length <= present.filter((c) => c === 'black').length ? 'white' : 'black';
      // arrivals are spaced out so that two animals never come in on top of each other
      const last = this.waiting.length ? this.waiting[this.waiting.length - 1].at : -Infinity;
      this.waiting.push({ coat, at: Math.max(this.clock, last + CONFIG.joinGap) });
      return true;
    }

    /** One animal walks back to the tunnel and goes home. Returns false when only one is left. */
    removeFriend() {
      this.begin();
      if (this.headcount() <= this.limits().min) return false;
      if (this.waiting.length) { this.home.push(this.waiting.pop().coat); return true; }   // someone who had not come in yet stays home
      const candidates = this.mice.filter((mouse) => !['leave', 'enter'].includes(mouse.state));
      const leaver = candidates[candidates.length - 1];                    // the last one to have come in
      if (!leaver) return false;
      this.release(leaver);
      this.home.push(leaver.coat);
      leaver.state = 'leave';
      leaver.target = { x: CONFIG.tunnel.inside[0], y: CONFIG.tunnel.inside[1] };
      leaver.timer = 12;
      return true;
    }

    /** Start the observation again: the checklist and the timer are cleared, the animals carry on. */
    resetGame() {
      this.seen = new Set();
      this.playTime = 0;
      this.complete = false;
      this.report(true);
    }

    // -------------------------------------------------------------- behaviour ----
    newWaypoint(mouse) {
      const a = CONFIG.arena;
      // one stroll in three follows a wall, where mice like to walk and stand up
      const edge = Math.random() < 0.34 ? 34 : 70;
      mouse.target = { x: rand(a.x + edge, a.x + a.w - edge), y: rand(a.y + edge, a.y + a.h - edge) };
      if (edge < 40) {
        if (Math.random() < 0.5) mouse.target.x = Math.random() < 0.5 ? a.x + edge : a.x + a.w - edge;
        else mouse.target.y = Math.random() < 0.5 ? a.y + edge : a.y + a.h - edge;
      }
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
      return ['eat', 'drink', 'sniff', 'rest', 'enter', 'leave', 'toTreat', 'freeze', 'flee', 'hide', 'run', 'inspect', 'groom', 'rear'].includes(mouse.state);
    }

    /** Give back whatever the mouse was holding (a spot, the wheel, a partner). */
    release(mouse) {
      if (this.wheel && this.wheel.rider === mouse) this.wheel.rider = null;
      if (mouse.partner && mouse.partner.partner === mouse && mouse.partner.state === 'sniff') { mouse.partner.partner = null; mouse.partner.timer = 0; }
      mouse.partner = null;
      mouse.spot = null;
      mouse.thing = null;
      this.treats.forEach((treat) => { if (treat.taken === mouse) treat.taken = null; });
    }

    /** Send a mouse on an errand started by the player. */
    send(mouse, state, thing = null) {
      this.release(mouse);
      mouse.state = state;
      mouse.thing = thing;
      mouse.timer = 9;
    }

    /** Decide what to do next once the current errand is over. */
    decide(mouse) {
      this.release(mouse);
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
      const unknown = this.things.find((thing) => !mouse.known.has(thing.id));
      if (unknown && Math.random() < 0.6) { mouse.state = 'toThing'; mouse.thing = unknown; mouse.timer = 9; return; }
      const roll = Math.random();
      const lively = this.dark ? 1.5 : 1;
      if (this.ball && roll < 0.16 * lively) { mouse.state = 'toBall'; mouse.timer = 7; return; }
      if (this.wheel && !this.wheel.rider && roll < 0.34 * lively) { mouse.state = 'toWheel'; mouse.timer = 8; return; }
      const others = this.mice.filter((m) => m !== mouse && !['enter', 'leave', 'rest', 'hide', 'freeze', 'flee'].includes(m.state));
      if (roll < 0.62 && others.length) {
        mouse.state = 'approach';
        mouse.partner = others[Math.floor(Math.random() * others.length)];
        mouse.timer = 5;
        return;
      }
      if (roll < (this.dark ? 0.62 : 0.8) && this.clock > 12 && this.mice.length > 2) {
        const spot = this.freeSpot(CONFIG.nest.spots, 'nest');
        if (spot) { mouse.state = 'toRest'; mouse.spot = spot; mouse.target = spot; return; }
      }
      if (roll > 0.86) { mouse.state = 'groom'; mouse.timer = pick(CONFIG.groomFor); return; }
      mouse.state = 'explore';
      this.newWaypoint(mouse);
    }

    /** Move one mouse towards (x, y); returns the remaining distance. */
    steer(mouse, x, y, speed, dt) {
      const dx = x - mouse.x;
      const dy = y - mouse.y;
      const distance = Math.hypot(dx, dy);
      const delta = turn(mouse.heading, Math.atan2(dy, dx));
      const rate = CONFIG.turnRate * (speed > 150 ? 2 : 1);
      mouse.heading += clamp(delta, -rate * dt, rate * dt);
      // slow down in tight turns and when arriving
      const pace = speed * (this.dark ? CONFIG.darkBoost : 1) * Math.max(0.25, Math.cos(clamp(delta, -1.4, 1.4))) * clamp(distance / 30, 0.35, 1);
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

    nearWall(mouse) {
      const a = CONFIG.arena;
      return mouse.x < a.x + 78 || mouse.x > a.x + a.w - 78 || mouse.y < a.y + 78 || mouse.y > a.y + a.h - 78;
    }

    update(dt) {
      this.clock += dt;
      if (!this.complete) this.playTime += dt;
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
      this.things.forEach((thing) => { thing.age += dt; });
      this.rings.forEach((ring) => { ring.age += dt; });
      this.rings = this.rings.filter((ring) => ring.age < 0.9);
      this.updateBall(dt);
      if (this.wheel) {
        this.wheel.age += dt;
        if (this.wheel.rider) this.wheel.angle += dt * 11;
      }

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
            if (this.steer(mouse, mouse.target.x, mouse.target.y, speed.explore, dt) < 16 || mouse.timer <= 0) {
              // at the end of a stroll, a mouse often stands up, above all against a wall
              if (Math.random() < (this.nearWall(mouse) ? 0.7 : 0.14)) { mouse.state = 'rear'; mouse.timer = pick(CONFIG.rearFor); mouse.moving = 0; } else this.decide(mouse);
            }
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
              // a wash after the meal, more often than not
              if (Math.random() < 0.6) { this.release(mouse); mouse.state = 'groom'; mouse.timer = pick(CONFIG.groomFor); } else this.decide(mouse);
            }
            break;
          case 'drink':
            this.face(mouse, (mouse.spot && mouse.spot.facing) || 0, dt);
            if (mouse.timer <= 0) { mouse.thirst = 0; this.decide(mouse); }
            break;
          case 'rest':
          case 'groom':
          case 'rear':
            mouse.moving = 0;
            if (mouse.timer <= 0) this.decide(mouse);
            break;
          case 'approach': {
            const other = mouse.partner;
            if (!other || other.gone || mouse.timer <= 0 || ['rest', 'hide', 'freeze', 'flee', 'leave'].includes(other.state)) { this.decide(mouse); break; }
            const distance = this.steer(mouse, other.x, other.y, speed.approach, dt);
            if (distance < CONFIG.contact * this.size + 6) {
              if (this.busy(other)) { this.decide(mouse); break; }
              const duration = pick(CONFIG.sniffFor);
              this.release(other);
              Object.assign(mouse, { state: 'sniff', timer: duration, lead: true });
              Object.assign(other, { state: 'sniff', timer: duration, partner: mouse, lead: false });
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
            if (!other || other.gone || mouse.timer <= 0 || this.busy(other)) { this.decide(mouse); break; }
            const gap = 52 * this.size;
            this.steer(mouse, other.x - Math.cos(other.heading) * gap, other.y - Math.sin(other.heading) * gap, speed.follow, dt);
            break;
          }
          case 'toThing': {
            // an unknown object is approached slowly, then inspected from all sides
            const thing = mouse.thing;
            if (!thing || !this.things.includes(thing) || mouse.timer <= 0) { this.decide(mouse); break; }
            if (this.steer(mouse, thing.x, thing.y, speed.cautious, dt) < 50 * this.size) {
              mouse.state = 'inspect';
              mouse.timer = pick(CONFIG.inspectFor);
              mouse.orbit = Math.random() < 0.5 ? 1 : -1;
            }
            break;
          }
          case 'inspect': {
            const thing = mouse.thing;
            if (!thing || !this.things.includes(thing)) { this.decide(mouse); break; }
            // walk slowly around the object, nose pointing at it
            const angle = Math.atan2(mouse.y - thing.y, mouse.x - thing.x) + mouse.orbit * dt * 0.9;
            const radius = 46 * this.size;
            mouse.x += (thing.x + Math.cos(angle) * radius - mouse.x) * Math.min(1, dt * 5);
            mouse.y += (thing.y + Math.sin(angle) * radius - mouse.y) * Math.min(1, dt * 5);
            this.face(mouse, Math.atan2(thing.y - mouse.y, thing.x - mouse.x), dt);
            mouse.moving = 20;
            mouse.gait += dt * 5;
            if (mouse.timer <= 0) { mouse.known.add(thing.id); this.decide(mouse); }
            break;
          }
          case 'toBall':
          case 'play': {
            const { ball } = this;
            if (!ball || mouse.timer <= 0) { this.decide(mouse); break; }
            const distance = this.steer(mouse, ball.x, ball.y, speed.chase, dt);
            if (distance < (CONFIG.ball.radius + 24) * this.size) {
              // a push with the nose sends the ball rolling
              const kick = CONFIG.ball.kick * rand(0.8, 1.2);
              const aim = mouse.heading + rand(-0.45, 0.45);
              ball.vx = Math.cos(aim) * kick;
              ball.vy = Math.sin(aim) * kick;
              if (mouse.state === 'toBall') { mouse.state = 'play'; mouse.timer = pick(CONFIG.playFor); }
            }
            break;
          }
          case 'toWheel': {
            const { wheel } = this;
            if (!wheel || (wheel.rider && wheel.rider !== mouse) || mouse.timer <= 0) { this.decide(mouse); break; }
            if (this.steer(mouse, wheel.x, wheel.y, speed.errand, dt) < 9) {
              wheel.rider = mouse;
              mouse.state = 'run';
              mouse.timer = pick(CONFIG.runFor);
            }
            break;
          }
          case 'run': {
            const { wheel } = this;
            if (!wheel || wheel.rider !== mouse) { this.decide(mouse); break; }
            mouse.x = wheel.x;
            mouse.y = wheel.y;
            this.face(mouse, 0, dt);
            mouse.moving = 160;
            mouse.gait += dt * 26;
            if (mouse.timer <= 0) this.decide(mouse);
            break;
          }
          case 'freeze':
            mouse.moving = 0;
            if (mouse.timer <= 0) {
              const n = CONFIG.nest;
              const angle = rand(0, TAU);
              const reach = rand(0, n.r - 26);
              mouse.state = 'flee';
              mouse.target = { x: n.x + Math.cos(angle) * reach, y: n.y + Math.sin(angle) * reach };
              mouse.timer = 4;
            }
            break;
          case 'flee':
            if (this.steer(mouse, mouse.target.x, mouse.target.y, speed.flee, dt) < 10 || mouse.timer <= 0) { mouse.state = 'hide'; mouse.timer = pick(CONFIG.hideFor); }
            break;
          case 'hide':
            mouse.moving = 0;
            if (mouse.timer <= 0) { mouse.state = 'explore'; this.newWaypoint(mouse); }
            break;
          case 'leave': {
            // walk to the mouth of the tunnel, then out through it
            const t = CONFIG.tunnel;
            if (!mouse.leaving) {
              if (this.steer(mouse, mouse.target.x, mouse.target.y, speed.errand, dt) < 16 || mouse.timer <= 0) mouse.leaving = true;
            } else {
              this.steer(mouse, t.x + t.w + 60, t.y + t.h / 2, speed.enter, dt);
              if (mouse.x > t.x + t.w + 20) mouse.gone = true;
            }
            break;
          }
          default:
            this.decide(mouse);
        }
      });

      this.mice = this.mice.filter((mouse) => !mouse.gone);
      this.separate();

      // stay inside the enclosure, drag the tail, record the trail
      const a = CONFIG.arena;
      const margin = 24 * this.size;
      this.mice.forEach((mouse) => {
        if (mouse.state !== 'enter' && !mouse.leaving) {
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

      this.sinceStates += dt;
      if (this.sinceStates > 0.25) this.report(false);
    }

    /** Bodies do not overlap (two mice sniffing each other stand nose to nose). */
    separate() {
      const personal = CONFIG.personal * this.size;
      const still = (m) => ['eat', 'drink', 'rest', 'run', 'hide', 'groom', 'rear', 'freeze'].includes(m.state);
      for (let i = 0; i < this.mice.length; i += 1) {
        for (let j = i + 1; j < this.mice.length; j += 1) {
          const p = this.mice[i];
          const q = this.mice[j];
          if ([p.state, q.state].some((state) => ['enter', 'hide', 'flee', 'leave'].includes(state))) continue;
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
    }

    /** The ball rolls, slows down and bounces off the walls. */
    updateBall(dt) {
      const { ball } = this;
      if (!ball) return;
      const a = CONFIG.arena;
      const r = CONFIG.ball.radius + 6;
      ball.age += dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.05;
      const slow = Math.exp(-CONFIG.ball.friction * dt);
      ball.vx *= slow;
      ball.vy *= slow;
      if (ball.x < a.x + r) { ball.x = a.x + r; ball.vx = Math.abs(ball.vx) * 0.8; }
      if (ball.x > a.x + a.w - r) { ball.x = a.x + a.w - r; ball.vx = -Math.abs(ball.vx) * 0.8; }
      if (ball.y < a.y + r) { ball.y = a.y + r; ball.vy = Math.abs(ball.vy) * 0.8; }
      if (ball.y > a.y + a.h - r) { ball.y = a.y + a.h - r; ball.vy = -Math.abs(ball.vy) * 0.8; }
    }

    /** Tell the page what is happening now and what has been seen so far. */
    report(force) {
      this.sinceStates = 0;
      const now = new Set(this.mice.map((mouse) => BEHAVIOUR[mouse.state] || 'explore'));
      if (this.started) now.forEach((name) => this.seen.add(name));
      this.onStates(now, this.seen, this.playTime);
      if (!this.complete && !force && this.seen.size >= CONFIG.ethogram.length) {
        this.complete = true;
        this.onComplete(this.playTime);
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

      // treats dropped by the player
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

    /** The things the player has put in: unknown objects and the running wheel. */
    drawThings(c) {
      const { ink } = CONFIG;
      const pop = (age) => { const t = Math.min(1, age * 4); return 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2; };   // small overshoot
      this.things.forEach((thing) => {
        c.save();
        c.translate(thing.x, thing.y);
        c.scale(pop(thing.age), pop(thing.age));
        c.fillStyle = thing.colour;
        c.strokeStyle = ink;
        c.lineWidth = 3.4;
        c.lineJoin = 'round';
        c.beginPath();
        if (thing.shape === 0) {                         // a cube seen from above
          c.rect(-19, -19, 38, 38);
        } else if (thing.shape === 1) {                  // a star
          for (let i = 0; i < 10; i += 1) {
            const radius = i % 2 ? 11 : 24;
            const angle = (i / 10) * TAU - Math.PI / 2;
            c.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
          }
          c.closePath();
        } else {                                         // a ring
          c.arc(0, 0, 22, 0, TAU);
        }
        c.fill();
        c.stroke();
        c.fillStyle = '#f6efe2';
        c.beginPath();
        c.arc(0, 0, thing.shape === 2 ? 10 : 5, 0, TAU);
        c.fill();
        c.stroke();
        c.restore();
      });
      if (this.wheel) {
        const { wheel } = this;
        const r = CONFIG.wheelRadius * this.size;
        c.save();
        c.translate(wheel.x, wheel.y);
        c.scale(pop(wheel.age), pop(wheel.age));
        c.fillStyle = '#ffffff';
        c.strokeStyle = ink;
        c.lineWidth = 4;
        c.beginPath();
        c.arc(0, 0, r, 0, TAU);
        c.fill();
        c.stroke();
        c.strokeStyle = '#ff5436';
        c.lineWidth = 5;
        c.beginPath();
        c.arc(0, 0, r - 6, 0, TAU);
        c.stroke();
        c.strokeStyle = 'rgba(21,16,46,0.45)';
        c.lineWidth = 2.4;
        c.beginPath();
        for (let i = 0; i < 8; i += 1) {
          const angle = wheel.angle + (i / 8) * TAU;
          c.moveTo(Math.cos(angle) * 8, Math.sin(angle) * 8);
          c.lineTo(Math.cos(angle) * (r - 8), Math.sin(angle) * (r - 8));
        }
        c.stroke();
        c.restore();
      }
    }

    drawBall(c) {
      const { ball } = this;
      if (!ball) return;
      const r = CONFIG.ball.radius * this.size * Math.min(1, ball.age * 5);
      c.save();
      c.translate(ball.x, ball.y);
      c.rotate(ball.spin);
      c.fillStyle = '#12a58c';
      c.strokeStyle = CONFIG.ink;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.fill();
      c.stroke();
      c.strokeStyle = '#f6efe2';
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(-r * 0.7, 0);
      c.quadraticCurveTo(0, -r * 0.7, r * 0.7, 0);
      c.stroke();
      c.restore();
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
      const { state } = mouse;

      // tail (drawn in the plane of the floor, under the body)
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

      if (state === 'rest' || state === 'hide') {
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

      const upright = state === 'rear';
      const washing = state === 'groom';
      const frozen = state === 'freeze';
      // paws: they alternate with the distance covered
      const stride = Math.sin(mouse.gait) * 4.5 * Math.min(1, mouse.moving / 40);
      c.fillStyle = coat.tail;
      const paws = upright ? [[-14, -11], [-14, 11]] : [[12 + stride, -12], [12 - stride, 12], [-12 - stride, -13], [-12 + stride, 13]];
      paws.forEach(([px, py]) => {
        c.beginPath();
        c.ellipse(px, py, 5, 3.4, 0, 0, TAU);
        c.fill();
        c.stroke();
      });

      // body: haunches, then shoulders (standing up, the body is seen shorter and rounder)
      c.fillStyle = coat.body;
      c.beginPath();
      c.ellipse(upright || washing ? -4 : -7, 0, upright ? 15 : washing ? 17 : 21, upright ? 16 : washing ? 16 : 15, 0, 0, TAU);
      c.fill();
      c.stroke();
      if (!upright) {
        c.beginPath();
        c.ellipse(washing ? 6 : 9, 0, washing ? 13 : 16, 12, 0, 0, TAU);
        c.fill();
      }

      // head: nods while eating, stretches while drinking, wiggles while sniffing, scrubs while grooming
      let nod = 0;
      let sway = 0;
      let headScale = 1;
      if (state === 'eat') nod = Math.sin(mouse.bob * 15) * 1.8;
      if (state === 'drink') nod = 3 + Math.sin(mouse.bob * 11) * 0.9;
      if (state === 'sniff' || state === 'inspect') sway = Math.sin(mouse.bob * 17) * 0.16;
      if (washing) { nod = -6 + Math.sin(mouse.bob * 20) * 1.6; sway = Math.sin(mouse.bob * 10) * 0.2; }
      if (upright) { nod = -12; headScale = 1.22; sway = Math.sin(mouse.bob * 5) * 0.25; }
      if (frozen) headScale = 1.08;
      c.save();
      c.translate(20 + nod, 0);
      c.rotate(sway);
      c.scale(headScale, headScale);
      c.fillStyle = coat.ear;
      [-9.5, 9.5].forEach((side) => {
        c.beginPath();
        c.arc(-2, side, frozen ? 7.6 : 6.6, 0, TAU);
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
      [-4.6, 4.6].forEach((side) => { c.beginPath(); c.arc(5, side, frozen ? 2.3 : 1.7, 0, TAU); c.fill(); });
      c.fillStyle = coat.ear;
      c.beginPath();
      c.arc(16.5, 0, 2.6, 0, TAU);
      c.fill();
      c.stroke();
      if (washing || upright) {                          // front paws up by the muzzle
        const scrub = washing ? Math.sin(mouse.bob * 20) * 2.2 : 0;
        c.fillStyle = coat.tail;
        [-6.5, 6.5].forEach((side) => {
          c.beginPath();
          c.ellipse(12 + scrub * (side > 0 ? 1 : -1), side, 4.4, 3, 0, 0, TAU);
          c.fill();
          c.stroke();
        });
      }
      c.restore();
      c.restore();
    }

    /** Small pictogram above an animal: what it is doing, readable without text. */
    drawBadge(c, mouse) {
      const glyphs = { eat: 'pellet', drink: 'drop', rest: 'z', freeze: '!', groom: 'spark', run: 'dash', inspect: '?' };
      const glyph = glyphs[mouse.state];
      if (!glyph) return;
      const s = this.size;
      const x = mouse.x + 20 * s;
      const y = mouse.y - 30 * s + Math.sin(mouse.bob * 3) * 2;
      c.fillStyle = glyph === '!' ? '#ff5436' : '#ffffff';
      c.strokeStyle = CONFIG.ink;
      c.lineWidth = 2.4;
      c.beginPath();
      c.arc(x, y, 12 * s, 0, TAU);
      c.fill();
      c.stroke();
      if (glyph === 'pellet') {
        c.fillStyle = '#8a5a2b';
        c.beginPath();
        c.arc(x, y, 5.4 * s, 0, TAU);
        c.fill();
      } else if (glyph === 'drop') {
        c.fillStyle = '#3d8fe6';
        c.beginPath();
        c.moveTo(x, y - 7 * s);
        c.quadraticCurveTo(x + 7 * s, y + 1 * s, x, y + 6 * s);
        c.quadraticCurveTo(x - 7 * s, y + 1 * s, x, y - 7 * s);
        c.fill();
      } else if (glyph === 'spark') {
        c.strokeStyle = '#12a58c';
        c.lineWidth = 2.6;
        c.beginPath();
        for (let i = 0; i < 4; i += 1) {
          const angle = (i / 4) * Math.PI + mouse.bob * 2;
          c.moveTo(x - Math.cos(angle) * 6 * s, y - Math.sin(angle) * 6 * s);
          c.lineTo(x + Math.cos(angle) * 6 * s, y + Math.sin(angle) * 6 * s);
        }
        c.stroke();
      } else if (glyph === 'dash') {
        c.strokeStyle = '#ff5436';
        c.lineWidth = 2.8;
        c.lineCap = 'round';
        c.beginPath();
        [-4, 0, 4].forEach((dy) => { c.moveTo(x - 6 * s, y + dy * s); c.lineTo(x + 5 * s, y + dy * s); });
        c.stroke();
      } else {
        c.fillStyle = glyph === '!' ? '#ffffff' : CONFIG.ink;
        c.font = `700 ${13 * s}px "JetBrains Mono", ui-monospace, monospace`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(glyph, x, y + 0.5);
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
      const { arena: a, nest: n } = CONFIG;
      c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
      c.clearRect(0, 0, CONFIG.width, CONFIG.height);
      this.drawEnclosure(c);
      this.drawThings(c);
      this.mice.forEach((mouse) => this.drawTrail(c, mouse));
      // animals lower on the screen are drawn last, so that they pass in front
      this.mice.slice().sort((p, q) => p.y - q.y).forEach((mouse) => this.drawMouse(c, mouse));
      this.drawBall(c);

      // hiding animals are inside the nest: its roof covers them
      if (this.mice.some((mouse) => mouse.state === 'hide')) {
        c.globalAlpha = 0.82;
        c.fillStyle = '#c8b8ff';
        c.beginPath();
        c.arc(n.x, n.y, n.r - 2, 0, TAU);
        c.fill();
        c.globalAlpha = 1;
        c.fillStyle = CONFIG.ink;
        [[-14, -4], [10, 6], [-2, 18]].forEach(([dx, dy]) => {   // eyes shining in the dark of the nest
          c.beginPath();
          c.arc(n.x + dx - 4, n.y + dy, 2.2, 0, TAU);
          c.arc(n.x + dx + 4, n.y + dy, 2.2, 0, TAU);
          c.fill();
        });
      }
      // lights off: a veil of night over the floor
      if (this.dark) {
        c.fillStyle = 'rgba(21,16,46,0.5)';
        this.roundRect(c, a.x, a.y, a.w, a.h, a.r);
        c.fill();
      }
      if (this.cursor && this.canvas.matches(':focus-visible')) {
        c.beginPath();
        c.arc(this.cursor.x * CONFIG.width, this.cursor.y * CONFIG.height, 17, 0, TAU);
        c.strokeStyle = '#fff';
        c.lineWidth = 9;
        c.stroke();
        c.strokeStyle = CONFIG.ink;
        c.lineWidth = 5;
        c.stroke();
      }
      // a clap: rings spreading from the middle
      this.rings.forEach((ring) => {
        c.globalAlpha = 1 - ring.age / 0.9;
        c.strokeStyle = '#ff5436';
        c.lineWidth = 6;
        c.beginPath();
        c.arc(a.x + a.w / 2, a.y + a.h / 2, 30 + ring.age * 420, 0, TAU);
        c.stroke();
      });
      c.globalAlpha = 1;
      this.mice.forEach((mouse) => { if (mouse.state !== 'hide') { this.drawBadge(c, mouse); this.drawSniff(c, mouse); } });
    }
  }

  BehaviorScene.ETHOGRAM = CONFIG.ethogram;
  window.BehaviorScene = BehaviorScene;
}());
