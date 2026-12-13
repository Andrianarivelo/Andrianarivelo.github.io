/**
 * guide-acts.js - animated drawings at the end of the schizophrenia part of the field guide
 *
 * READING GUIDE
 *   The block between "acts:start" and "acts:end" in index.html supplies the resting
 *   pictures and paths. This script animates the drawings and updates their controls.
 *
 *     act one   "Three rough seas"   Three procedural wave fields, a brass instrument, a
 *                                    capsule, three boats. A GSAP timeline plays the story (the
 *                                    capsule falls, one sea calms) and the boats sail for ever.
 *                                    Three buttons choose the course. It is a schematic, not data.
 *     the tally                      three grids of one hundred dots that light up, with the
 *                                    figure counting up beside each.
 *     act two   "A cast of five"     a glass model brain, five places, and the fibres of
 *                                    five chemical messengers; glossy beads travel along them and
 *                                    a button lights one messenger alone.
 *     act three "Four places"        a circuit of branching neurons; each hypothesis changes the
 *                                    pace of some axons, one link after the other; cells throb, a
 *                                    needle swings on a dial, a button drops a D2 blocker in.
 *
 *   The script starts by itself on the window "load" event and needs nothing from js/main.js.
 *   It reads the class "motion" that main.js puts on <html> when animation is allowed:
 *     - with it:    lines flow, the story plays once when the drawing enters the window;
 *     - without it: (reduced motion, or GSAP missing) the drawings stay still, the buttons
 *                   still switch the course at once.
 *   Nothing runs while the block is outside the window.
 *
 *   The water surface and the boat physics live in guide-seas.js.
 */
(function () {
  'use strict';

  // ====================================================================================
  // 1. PARAMETERS
  // ====================================================================================
  const CONFIG = {
    seas: {                     // act one
      order: ['responds', 'early', 'later'],
      sailSeconds: 30,
      sailStart: { positive: 0.53, negative: 0.28, cognitive: 0.66 },
      wipe: 1.3,                // seconds for the waves to settle or return
      cycleEvery: 9,            // seconds between two courses while nobody has chosen one
      startRatio: 0.3,          // share of the picture that must be visible to start the story
    },
    rig: {                      // acts two and three
      speed: 0.104,              // how far a bead travels per second at the usual pace (picture widths)
      spacing: 0.098,           // distance between two beads (picture widths)
      maxBeads: 6,              // beads on the longest link
      faint: 0.15,              // opacity of the picture of a silent link
      change: 0.9,              // seconds for a link to reach its new pace
      stepDelay: 0.6,           // seconds between two links of the chain, and between two steps
      cycleEvery: 7,            // seconds between two states while nobody has chosen one
      blocked: 0.3,             // share of the dopamine signal still received behind a D2 blocker
      swell: 1.2,               // a firing cell: how much its halo of light grows
      halo: 0.8,                // ... and how bright the halo gets (0 to 1)
      beat: 0.7,                // seconds of one swell at the usual pace
      startRatio: 0.25,         // share of the picture that must be visible to start the entrance
    },
    tally: {
      stagger: 0.022,           // seconds between two dots that light up
      countUp: 1.3,             // seconds for a figure to count up
      startRatio: 0.35,
    },
  };

  const $ = (selector, scope) => (scope || document).querySelector(selector);
  const $$ = (selector, scope) => Array.from((scope || document).querySelectorAll(selector));

  // The class "is-live" changes the height of the block (one card at a time instead of all of
  // them). It is added now, while the page is being read and before js/main.js measures the
  // chapters for its scroll triggers; only the animations wait for the load event.
  const block = $('[data-acts]');
  if (block) block.classList.add('is-live');

  // ====================================================================================
  // 2. ACT ONE: THREE GLAZED SEAS
  // ====================================================================================

  /**
   * Blend between three wave profiles as the capsules land. Without motion the
   * same profiles are WebP layers and the buttons select them immediately.
   * @param {HTMLElement} stage   the element [data-seas]
   * @param {HTMLElement} act     the act around it (buttons and cards)
   * @param {boolean} moving      false = still picture, buttons switch at once
   * @returns {object} small API used by the tests (window.__acts.waves)
   */
  function initSeas(stage, act, moving) {
    const S = CONFIG.seas;
    const gsap = window.gsap;
    const pan = $('.seas__pan', stage);
    const seas = {};
    $$('.seas__stack [data-sea]', stage).forEach((image) => { seas[image.dataset.sea] = image; });
    const boats = {};
    $$('[data-boat]', stage).forEach((image) => { boats[image.dataset.boat] = image; });
    const capsules = { 1: $('[data-capsule="1"]', stage), 2: $('[data-capsule="2"]', stage) };
    const drops = {};
    const splash = $('[data-splash]', stage);
    const picks = $$('[data-course-pick]', act);
    const cards = $$('[data-course-card]', act);
    const api = { course: 'responds', shown: 'responds', touched: false, played: false, frames: 0 };

    /** Buttons, card and data-course of one course. */
    function mark(course) {
      api.course = course;
      stage.dataset.course = course;
      picks.forEach((button) => {
        const on = button.dataset.coursePick === course;
        button.classList.toggle('is-on', on);
        button.setAttribute('aria-pressed', String(on));
      });
      cards.forEach((card) => card.classList.toggle('is-on', card.dataset.courseCard === course));
    }

    /** Show one version of the positive sea at once (no animation). */
    function showAtOnce(course) {
      Object.keys(seas).forEach((key) => seas[key].classList.toggle('is-on', key === course));
      api.shown = course;
    }

    const water = moving && window.GuideSeas?.create(pan, boats, api, S);
    if (!water) {
      // still picture: the WebP layers are already in place; the buttons swap the picture
      picks.forEach((button) => button.addEventListener('click', () => {
        mark(button.dataset.coursePick);
        showAtOnce(button.dataset.coursePick);
      }));
      api.setCourse = (course) => { mark(course); showAtOnce(course); };
      return api;
    }

    $$('.seas__stack, .seas__sea', pan).forEach(layer => { layer.hidden = true; });
    api.shown = 'early';
    function change(course) {
      water.setCourse(course);
      api.shown = course;
    }

    /** A capsule falls on the positive sea, a ring opens, then the capsule bobs. */
    function drop(number, onLand) {
      const capsule = capsules[number];
      drops[number]?.kill();
      gsap.killTweensOf(capsule);
      drops[number] = gsap.timeline()
        .set(capsule, { visibility: 'visible' })
        .fromTo(capsule, { autoAlpha: 0, yPercent: -188, rotation: -150 },
          { autoAlpha: 1, yPercent: -56, rotation: 0, duration: 0.95, ease: 'bounce.out' })
        .add(() => { if (onLand) onLand(); }, 0.34)                     // first contact with the sea
        .fromTo(splash, { left: capsule.style.left, top: capsule.style.top, scale: 0.2, autoAlpha: 0.9 },
          { scale: 1.7, autoAlpha: 0, duration: 0.9, ease: 'power2.out' }, 0.34)
        .to(capsule, { yPercent: -50, rotation: 7, duration: 1.7, ease: 'sine.inOut', yoyo: true, repeat: -1 })
        .paused(!api.visible);
    }

    /** Change the course: blend the sea, and give or take the second capsule. */
    function setCourse(course) {
      if (!S.order.includes(course)) return;
      const second = course !== 'responds';
      mark(course);
      change(course);
      if (second) drop(2);
      else {
        drops[2]?.kill();
        delete drops[2];
        gsap.to(capsules[2], { autoAlpha: 0, duration: .3, overwrite: true });
      }
    }
    api.setCourse = setCourse;

    picks.forEach((button) => button.addEventListener('click', () => {
      api.touched = true;                     // the reader has chosen: stop the automatic tour
      setCourse(button.dataset.coursePick);
    }));
    // the tour also stops as soon as the reader points at, touches or tabs into the act
    ['pointerenter', 'touchstart', 'focusin'].forEach((type) => act.addEventListener(type, () => { api.touched = true; }, { passive: true }));

    gsap.set([capsules[1], capsules[2]], { x: 0, y: 0, xPercent: -50, yPercent: -56, autoAlpha: 0 });
    gsap.set(splash, { x: 0, y: 0, xPercent: -50, yPercent: -50 });
    gsap.set($$('.seas__label', stage), { x: 0, y: 0, yPercent: -58 });
    const layers = [$('.seas__plinth', stage), water.canvas];
    const labels = $$('.seas__label', stage);
    gsap.set(layers, { autoAlpha: 0 });
    gsap.set([labels, Object.values(boats)], { autoAlpha: 0 });

    /** The story, once: plinth, seas, names, boats, capsule, calm. */
    function play() {
      const story = gsap.timeline({ defaults: { ease: 'power3.out' }, onComplete: () => { api.played = true; } });
      story
        .fromTo(layers[0], { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.8 })
        .fromTo(layers.slice(1), { autoAlpha: 0, yPercent: -16 },
          { autoAlpha: 1, yPercent: 0, duration: 0.85, stagger: 0.16, ease: 'back.out(1.3)' }, '-=0.4')
        .fromTo(labels, { autoAlpha: 0, x: -16 }, { autoAlpha: 1, x: 0, duration: 0.5, stagger: 0.09 }, '-=0.45')
        .to(Object.values(boats), { autoAlpha: 1, duration: .48, stagger: .12 }, '-=0.25')
        .add(() => { drop(1, () => change(api.course)); }, '-=0.25');
    }

    // the automatic tour of the three courses, until the reader chooses
    const tour = gsap.delayedCall(S.cycleEvery, function next() {
      if (api.played && !api.touched && api.visible) {
        setCourse(S.order[(S.order.indexOf(api.course) + 1) % S.order.length]);
      }
      if (!api.touched) tour.restart(true);
    });

    let started = false;
    const watcher = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      api.visible = entry.isIntersecting;
      water.visible(api.visible);
      Object.values(drops).forEach(timeline => timeline.paused(!api.visible));
      if (api.visible && !started && entry.intersectionRatio >= S.startRatio) { started = true; play(); }
    }, { threshold: [0, S.startRatio, 0.6] });
    watcher.observe(pan);
    api.play = play;
    return api;
  }

  // ====================================================================================
  // 4. THE TALLY
  // ====================================================================================

  /**
   * The dots light up one after the other and each figure counts up, once, when the list
   * enters the window.
   * @param {HTMLElement} list  the element [data-tally-list]
   */
  function initTally(list) {
    const gsap = window.gsap;
    const T = CONFIG.tally;
    const items = $$('.tally__item', list);
    const tweens = items.map((item, index) => {
      const lit = $$('.is-lit', item);
      const figure = $('[data-tally]', item);
      const target = Number(figure.dataset.tally);
      const counter = { value: 0 };
      figure.textContent = '0';
      gsap.set(lit, { scale: 0 });
      return gsap.timeline({ paused: true, delay: index * 0.35 })
        .to(lit, { scale: 1, duration: 0.45, stagger: T.stagger, ease: 'back.out(3)' }, 0)
        .to(counter, {
          value: target, duration: T.countUp, ease: 'power2.out',
          onUpdate: () => { figure.textContent = String(Math.round(counter.value)); },
        }, 0);
    });
    const watcher = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      watcher.disconnect();
      tweens.forEach((tween) => tween.play());
    }, { threshold: T.startRatio });
    watcher.observe(list);
  }

  // ====================================================================================
  // 5. RIGS (acts two and three): Blender layers that GSAP sets in motion
  // ====================================================================================

  /**
   * Bring one rig to life. A rig is a stack of Blender pictures taken by the same camera
   * (written by tools/acts_flow.py) plus a few things laid on top:
   *
   *   stage[data-states]   JSON {state: {link: level}}; a link that is not named has the level
   *                        of "*" if present, otherwise 1. Level 1 = usual pace, 0 = silent.
   *   stage[data-rest]     the state shown first
   *   [data-rig-data]      JSON {links: {key: {line: [[left %, top %], ...], tint, order}}, gauge}
   *   [data-lines="a b"]   the picture of one or several links (fibres, an axon): it fades with them
   *   [data-cell][data-fires]  the picture of a cell; it throbs at the pace of the link it fires
   *   [data-needle], [data-shield]   the needle of the dial and the D2 blocker
   *   [data-for="a b"]     a label that stays lit only in the states a and b
   *   [data-fault="a"]     a mark shown only in the state a
   *   [data-flow-pick], [data-flow-card], [data-blocker]   buttons and cards of the act
   *
   * What GSAP does: glossy beads travel along every link (one endless keyframe tween per bead,
   * whose timeScale follows the level of the link), cells throb, the needle swings, the shield
   * drops in, and a state change runs down the chain link after link.
   *
   * @param {HTMLElement} stage   the element [data-rig]
   * @param {HTMLElement} act     the act around it
   * @param {boolean} moving      false = still picture, buttons switch at once
   * @returns {object} small API used by the tests
   */
  function initRig(stage, act, moving) {
    const R = CONFIG.rig;
    const gsap = window.gsap;
    const states = JSON.parse(stage.dataset.states);
    const data = JSON.parse($('[data-rig-data]', stage).textContent);
    const rest = stage.dataset.rest;
    const order = Object.keys(states);
    const ratio = stage.clientWidth / Math.max(1, stage.clientHeight);
    const links = Object.keys(data.links).map((id) => ({ id, level: 1, beads: [], tweens: [], ...data.links[id] }));
    const byId = Object.fromEntries(links.map((link) => [link.id, link]));
    const layers = $$('[data-lines]', stage).map((el) => ({ el, ids: el.dataset.lines.split(' ') }));
    const cells = $$('[data-cell]', stage).map((el) => ({ el, fires: byId[el.dataset.fires] }));
    const lit = $$('[data-for]', stage).map((el) => ({ el, states: el.dataset.for.split(' ') }));
    const faults = $$('[data-fault]', stage);
    const needle = $('[data-needle]', stage);
    const shield = $('[data-shield]', stage);
    const gauge = data.gauge ? { link: byId[data.gauge.link], full: data.gauge.full } : null;
    const picks = $$('[data-flow-pick]', act);
    const cards = $$('[data-flow-card]', act);
    const blocker = $('[data-blocker]', act);
    const api = { state: rest, blocked: false, touched: false, links, frames: 0, needle: 0 };

    /** Level of one link in one state. */
    const levelOf = (state, id) => {
      const table = states[state] || {};
      if (id in table) return table[id];
      return '*' in table ? table['*'] : 1;
    };

    /** Angle of the needle for a level of the gauge link (degrees from straight up). */
    const needleAngle = (level) => -80 + 160 * Math.max(0, Math.min(1, (level * (api.blocked ? R.blocked : 1)) / gauge.full));

    /** From the levels to the picture: called while a level is tweened. */
    function paint() {
      for (const layer of layers) {
        const level = Math.max(...layer.ids.map((id) => byId[id].level));
        layer.el.style.opacity = (R.faint + (1 - R.faint) * Math.min(1, level)).toFixed(3);
      }
      for (const link of links) {
        const pace = Math.max(0.02, link.level);
        link.tweens.forEach((tween) => tween.timeScale(pace));
        const alpha = Math.min(1, link.level * 1.25).toFixed(3);
        link.beads.forEach((bead) => { bead.style.opacity = alpha; });
      }
      for (const cell of cells) {
        if (cell.beat) cell.beat.timeScale(Math.max(0.15, cell.fires ? cell.fires.level : 1));
      }
      api.frames += 1;
    }

    /** Swing the needle to where the dopamine link (and the blocker) put it. */
    function swing(level, delay) {
      if (!needle || !gauge) return;
      api.needle = needleAngle(level);
      if (moving) {
        gsap.killTweensOf(needle, 'rotation');          // the last order wins, even over one still waiting
        gsap.to(needle, { rotation: api.needle, duration: 0.8, delay: delay || 0, ease: 'back.out(1.7)' });
      }
      else needle.style.transform = `rotate(${api.needle.toFixed(1)}deg)`;
    }

    /** Light the numbered steps of the visible card one after the other. */
    function walkSteps(card) {
      $$('.act__steps li', act).forEach((item) => item.classList.remove('is-lit'));
      if (!card) return;
      $$('.act__steps li', card).forEach((item, index) => {
        if (moving) {
          gsap.delayedCall(index * R.stepDelay, () => { if (card.classList.contains('is-on')) item.classList.add('is-lit'); });
        } else item.classList.add('is-lit');
      });
    }

    /** Show one state: buttons, card, labels, marks, then the links one after the other along the chain. */
    function setState(state) {
      if (!(state in states)) return;
      api.state = state;
      stage.dataset.state = state;
      picks.forEach((button) => {
        const on = button.dataset.flowPick === state;
        button.classList.toggle('is-on', on);
        button.setAttribute('aria-pressed', String(on));
      });
      let shown = null;
      cards.forEach((card) => {
        const on = card.dataset.flowCard === state;
        card.classList.toggle('is-on', on);
        if (on) shown = card;
      });
      walkSteps(shown);
      lit.forEach((item) => item.el.classList.toggle('is-dim', state !== rest && !item.states.includes(state)));
      faults.forEach((mark) => mark.classList.toggle('is-on', mark.dataset.fault === state));
      for (const link of links) {
        const target = levelOf(state, link.id);
        if (moving) {
          gsap.killTweensOf(link);
          gsap.to(link, { level: target, duration: R.change, delay: link.order * R.stepDelay, ease: 'power2.inOut', overwrite: 'auto', onUpdate: paint });
        } else link.level = target;
      }
      if (gauge) swing(levelOf(state, gauge.link.id), moving ? gauge.link.order * R.stepDelay : 0);
      if (!moving) paint();
    }
    api.setState = setState;

    /** Put the D2 blocker in front of the last cell, or take it away. */
    function setBlocker(on) {
      api.blocked = on;
      stage.classList.toggle('has-blocker', on);
      if (blocker) {
        blocker.setAttribute('aria-pressed', String(on));
        blocker.textContent = on ? 'remove the D2 blocker' : 'add a D2 blocker';
        blocker.closest('.act__blocker').classList.toggle('is-on', on);
      }
      if (shield && moving) {
        if (on) gsap.fromTo(shield, { autoAlpha: 0, yPercent: -16, scale: 0.6 }, { autoAlpha: 1, yPercent: 0, scale: 1, duration: 0.65, ease: 'back.out(2)', overwrite: true });
        else gsap.to(shield, { autoAlpha: 0, scale: 0.6, duration: 0.3, ease: 'power2.in', overwrite: true });
      }
      if (gauge) swing(levelOf(api.state, gauge.link.id), on ? 0.35 : 0);
    }
    api.setBlocker = setBlocker;

    picks.forEach((button) => button.addEventListener('click', () => {
      api.touched = true;
      setState(button.dataset.flowPick);
    }));
    if (blocker) blocker.addEventListener('click', () => { api.touched = true; setBlocker(!api.blocked); });
    // the tour also stops as soon as the reader points at, touches or tabs into the act
    ['pointerenter', 'touchstart', 'focusin'].forEach((type) => act.addEventListener(type, () => { api.touched = true; }, { passive: true }));

    // first picture: the resting state, without waiting
    for (const link of links) link.level = levelOf(rest, link.id);
    stage.dataset.state = rest;
    walkSteps($('.act__card.is-on', act));
    if (gauge) { api.needle = needleAngle(levelOf(rest, gauge.link.id)); needle.style.transform = `rotate(${api.needle.toFixed(1)}deg)`; }
    paint();
    if (!moving) return api;

    // ---- moving: beads, throbbing cells, a turning ring on every slip mark ----
    const holder = $('[data-beads]', stage);
    const loops = [];                           // every endless tween, paused while the rig is out of the window
    for (const link of links) {
      // length of the line in units of picture width, to give every bead the same speed
      let length = 0;
      for (let i = 1; i < link.line.length; i += 1) {
        length += Math.hypot(link.line[i][0] - link.line[i - 1][0], (link.line[i][1] - link.line[i - 1][1]) / ratio);
      }
      length /= 100; // exported coordinates are percentages of the picture
      const count = Math.max(2, Math.min(R.maxBeads, Math.round(length / R.spacing)));
      const lefts = link.line.map((point) => `${point[0]}%`);
      const tops = link.line.map((point) => `${point[1]}%`);
      for (let i = 0; i < count; i += 1) {
        const bead = document.createElement('span');
        bead.className = `rig__bead rig__bead--${link.tint}`;
        holder.appendChild(bead);
        link.beads.push(bead);
        const tween = gsap.to(bead, {
          keyframes: { left: lefts, top: tops, easeEach: 'none' },
          duration: length / R.speed, ease: 'none', repeat: -1, paused: true,
        }).progress(i / count);
        link.tweens.push(tween);
        loops.push(tween);
      }
    }
    cells.forEach((cell, index) => {
      // a soft halo on the body of the cell (the picture itself stays still: its dendrites lie on their shadows)
      const [left, top] = cell.el.style.transformOrigin.split(' ');
      cell.halo = document.createElement('span');
      cell.halo.className = 'rig__halo';
      Object.assign(cell.halo.style, { left, top });
      cell.el.after(cell.halo);
      gsap.set(cell.halo, { xPercent: -50, yPercent: -50 });
      cell.beat = gsap.fromTo(cell.halo, { opacity: 0, scale: 0.7 }, { opacity: R.halo, scale: R.swell, duration: R.beat, ease: 'sine.inOut', yoyo: true, repeat: -1, paused: true, delay: index * 0.13 });
      loops.push(cell.beat);
    });
    const rings = $$('.rig__slip', stage);
    if (rings.length) loops.push(gsap.to(rings, { rotation: 360, duration: 9, ease: 'none', repeat: -1, paused: true }));
    if (shield) gsap.set(shield, { autoAlpha: 0 });
    paint();

    // the entrance, once: the base rises, the lines appear, the cells pop one after the other
    const base = $('.rig__base', stage);
    const lineImages = layers.map((layer) => layer.el);
    const foundation = [base, ...$$('.rig__top', stage)];  // glass and sockets arrive together
    const others = $$('.rig__dial, .rig__needle', stage);
    const names = $$('.rig__name:not(.rig__word):not(.rig__name--shield)', stage);
    gsap.set([...foundation, ...others, holder, ...names], { autoAlpha: 0 });
    gsap.set(lineImages, { autoAlpha: 0 });
    if (cells.length) gsap.set(cells.map((cell) => cell.el), { autoAlpha: 0 });
    function enter() {
      const story = gsap.timeline({ defaults: { ease: 'power3.out' }, onComplete: () => { api.entered = true; } });
      story
        .fromTo(foundation, { autoAlpha: 0, yPercent: 8 }, { autoAlpha: 1, yPercent: 0, duration: 0.8 })
        .to(lineImages, { autoAlpha: 1, duration: 0.6, stagger: 0.08, onComplete: () => { lineImages.forEach((el) => { el.style.visibility = 'inherit'; }); paint(); } }, '-=0.35');
      if (cells.length) story.fromTo(cells.map((cell) => cell.el), { autoAlpha: 0, scale: .35 },
          { autoAlpha: 1, scale: 1, duration: 0.8, stagger: 0.09, ease: 'back.out(1.25)' }, '-=0.5');
      if (others.length) story.to(others, { autoAlpha: 1, duration: 0.5, clearProps: 'opacity' }, '-=0.4');
      story.to([holder, ...names], { autoAlpha: 1, duration: 0.5, stagger: 0.03 }, '-=0.3');
    }

    // the automatic tour of the states, until the reader chooses
    const tour = gsap.delayedCall(R.cycleEvery, () => {
      if (api.entered && !api.touched && api.visible) setState(order[(order.indexOf(api.state) + 1) % order.length]);
      if (!api.touched) tour.restart(true);
    });

    let started = false;
    const watcher = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      api.visible = entry.isIntersecting;
      loops.forEach((tween) => tween.paused(!api.visible));
      if (api.visible && !started && entry.intersectionRatio >= R.startRatio) { started = true; enter(); }
    }, { threshold: [0, R.startRatio, 0.6] });
    watcher.observe(stage);
    return api;
  }

  // ====================================================================================
  // 6. START
  // ====================================================================================

  function start() {
    const root = $('[data-acts]');
    if (!root) return;
    const moving = document.documentElement.classList.contains('motion')
      && Boolean(window.gsap) && 'IntersectionObserver' in window;
    root.classList.add('is-live');
    const api = { moving, CONFIG };
    const stage = $('[data-seas]', root);
    if (stage) api.waves = initSeas(stage, stage.closest('.act'), moving);
    const list = $('[data-tally-list]', root);
    if (list && moving) initTally(list);
    api.flows = $$('[data-rig]', root).map((rigStage) => initRig(rigStage, rigStage.closest('.act'), moving));
    window.__acts = api;                      // for the tests
  }

  // Start after the load event has finished, so that building the drawings does not delay it.
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', () => window.setTimeout(start, 0));
}());
