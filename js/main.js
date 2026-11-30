/**
 * main.js - choreography of the website (GSAP + ScrollTrigger + SplitText + Lenis).
 *
 * READING GUIDE
 *   1. CONFIG              every tunable value (timings, lengths, counts)
 *   2. helpers
 *   3. static widgets      crowd of marbles, toy model, publication filters
 *                          (they work with or without animations)
 *   4. motion widgets      smooth scroll, cursor, index overlay, magnetic buttons
 *   5. scroll scenes       built inside ONE gsap.matchMedia() so that everything
 *                          is destroyed and rebuilt, in page order, when the
 *                          layout switches between desktop and mobile
 *   6. loader + intro
 *
 * Without JavaScript, or with "prefers-reduced-motion", the page stays a plain
 * readable document: the class "motion" is simply never added to <html>.
 */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. CONFIG (edit here)
  // --------------------------------------------------------------------------
  const CONFIG = {
    desktopQuery: '(min-width: 900px)',
    smooth: { lerp: 0.11, wheelMultiplier: 1 },        // Lenis smooth scrolling
    theme: { duration: 0.7 },                           // background colour morph between chapters
    loader: { minimum: 0.9, timeout: 4.5 },             // seconds
    hero: {
      brainIdle: 3.2,          // frames per second of the idle brain rotation
      brainCursor: 16,         // frames of rotation across the full width of the screen
      brainScroll: 30,         // frames of rotation while the hero scrolls away
    },
    film: {
      scrollLength: 7.5,       // pinned scroll distance, in viewport heights
      scrub: 0.6,
      crowd: 100,
      // the 15 marbles (about 15 %) that turn coral, scattered by hand
      ill: [3, 11, 18, 24, 27, 35, 46, 52, 58, 63, 69, 74, 85, 90, 96],
    },
    toy: { autoDrop: 70, batch: 100 },
    marquee: { duration: 26 },                          // seconds for one loop
  };

  const root = document.documentElement;
  const gsap = window.gsap;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // --------------------------------------------------------------------------
  // 2. HELPERS
  // --------------------------------------------------------------------------
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  /** Remove the loader immediately (static mode, or if an animation library is missing). */
  function dropLoader() {
    const loader = $('.loader');
    if (loader) loader.remove();
  }

  // --------------------------------------------------------------------------
  // 3. STATIC WIDGETS (always on)
  // --------------------------------------------------------------------------
  /** Build the crowd of 100 marbles and the coral layer of every film marble. */
  function buildCrowd(staticMode) {
    const crowd = $('[data-crowd]');
    if (!crowd) return;
    const fragment = document.createDocumentFragment();
    for (let index = 0; index < CONFIG.film.crowd; index += 1) {
      const marble = document.createElement('i');
      marble.appendChild(document.createElement('b'));
      if (CONFIG.film.ill.includes(index)) {
        marble.dataset.ill = '';
        if (staticMode) marble.classList.add('is-ill');
      }
      fragment.appendChild(marble);
    }
    crowd.appendChild(fragment);
    $$('.twin i').forEach((marble) => {
      marble.appendChild(document.createElement('b'));
      if (staticMode && marble.hasAttribute('data-follows')) marble.classList.add('is-ill');
    });
  }

  /** Scroll an element to the middle of the window (replaced by a smooth version when motion is on). */
  let revealBoard = (element) => element.scrollIntoView({ block: 'center' });

  /** Interactive liability-threshold toy (js/toy-model.js). */
  function initToyModel() {
    const canvas = $('[data-board]');
    if (!canvas || !window.ToyModel || !gsap) return null;
    const out = {
      share: $('[data-readout="share"]'),
      count: $('[data-readout="count"]'),
      expected: $('[data-readout="expected"]'),
    };
    const shown = { share: 0 };
    const mini = $('[data-readout="share-mini"]');
    const toy = new window.ToyModel(canvas, {
      onStats: ({ count, share, expected }) => {
        out.count.textContent = String(count);
        out.expected.textContent = `${(expected * 100).toFixed(expected < 0.1 ? 1 : 0)} %`;
        gsap.to(shown, {
          share: share * 100, duration: 0.5, overwrite: true,
          onUpdate: () => {
            out.share.textContent = `${Math.round(shown.share)} %`;
            if (mini) mini.textContent = `${Math.round(shown.share)} %`;
          },
        });
      },
    });
    window.__toy = toy;   // used by the tests in tools/
    const genes = $('[data-control="genes"]');
    const life = $('[data-control="life"]');
    const sync = () => toy.setFactors(Number(genes.value) / 100, Number(life.value) / 100);
    genes.addEventListener('input', sync);
    life.addEventListener('input', sync);
    sync();
    // a drop nobody sees looks like a broken button: bring the whole board into view first
    const frame = $('[data-board-frame]') || canvas;
    $('[data-action="drop"]').addEventListener('click', () => {
      const box = frame.getBoundingClientRect();
      if (box.top < 70 || box.bottom > window.innerHeight - 8) revealBoard(frame);
      toy.drop(CONFIG.toy.batch);
    });
    $('[data-action="reset"]').addEventListener('click', () => toy.reset());
    return toy;
  }

  /** Publication filters (All / Original research / Reviews and chapters). */
  function initFilters() {
    const papers = $$('.paper');
    const chips = $$('.chip');
    const count = (kind) => papers.filter((p) => kind === 'all' || p.dataset.kind === kind).length;
    $$('[data-count]').forEach((badge) => { badge.textContent = String(count(badge.dataset.count)); });
    chips.forEach((chip) => chip.addEventListener('click', () => {
      const kind = chip.dataset.filter;
      chips.forEach((other) => {
        const on = other === chip;
        other.classList.toggle('is-on', on);
        other.setAttribute('aria-pressed', String(on));
      });
      const visible = [];
      papers.forEach((paper) => {
        const show = kind === 'all' || paper.dataset.kind === kind;
        paper.hidden = !show;
        if (show) visible.push(paper);
      });
      if (gsap && !reducedMotion) {
        gsap.fromTo(visible, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.04, ease: 'power3.out', overwrite: true });
        if (window.ScrollTrigger) window.ScrollTrigger.refresh();   // the page height changed
      }
    }));
  }

  /** Image sequences rendered in Blender. */
  function initSequences() {
    const sequences = {};
    if (!window.ImageSequence) return sequences;
    $$('canvas[data-seq]').forEach((canvas) => {
      sequences[canvas.dataset.seq] = new window.ImageSequence(canvas);
    });
    return sequences;
  }

  // ---- static start: these never depend on animation libraries ----------------
  const staticMode = reducedMotion || !gsap || !window.ScrollTrigger;
  buildCrowd(staticMode);
  initFilters();
  const sequences = initSequences();
  const toy = initToyModel();
  // the "to know more" explorer: beads to pick, one card at a time (js/factors.js). It works without animation too.
  const factorsSection = $('#factors');
  const factors = factorsSection && window.FactorExplorer ? new window.FactorExplorer(factorsSection) : null;
  window.__factors = factors;   // used by the tests in tools/

  if (staticMode) {
    // plain document: show one frame of each sequence, keep the index usable, and stop here
    Object.values(sequences).forEach((sequence) => sequence.loadFirst());
    dropLoader();
    const button = $('.bar__index');
    const panel = $('#index');
    const setOpen = (open) => {
      panel.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
    };
    button.addEventListener('click', () => setOpen(panel.hidden));
    panel.addEventListener('click', (event) => { if (event.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') setOpen(false); });
    return;
  }

  // --------------------------------------------------------------------------
  // 4. MOTION WIDGETS
  // --------------------------------------------------------------------------
  const { ScrollTrigger, SplitText, DrawSVGPlugin } = window;
  gsap.registerPlugin(ScrollTrigger, SplitText, DrawSVGPlugin);
  root.classList.add('motion');
  if (factors) factors.animate = true;

  // ---- smooth scrolling (Lenis) kept in sync with ScrollTrigger -----------------
  let lenis = null;
  if (window.Lenis) {
    lenis = new window.Lenis({ lerp: CONFIG.smooth.lerp, wheelMultiplier: CONFIG.smooth.wheelMultiplier });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    window.__lenis = lenis;   // used by the screenshot harness in tools/
  }
  // top bar: hidden while reading downwards (see the scroll scenes), shown again on demand
  let barHidden = false;
  const showBar = () => {
    barHidden = false;
    gsap.to('.bar', { yPercent: 0, duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
  };
  revealBoard = (element) => {
    if (!lenis) { element.scrollIntoView({ block: 'center' }); return; }
    const spare = window.innerHeight - element.getBoundingClientRect().height;
    lenis.scrollTo(element, { offset: -Math.max(74, spare / 2), duration: 0.7 });
  };
  const scrollToTarget = (target) => {
    // a jump from the index is a long scroll downwards: bring the bar back on arrival
    if (lenis) lenis.scrollTo(target, { duration: 1.4, onComplete: () => gsap.delayedCall(0.15, showBar) });
    else document.querySelector(target).scrollIntoView();
  };

  const indexButton = $('.bar__index');
  const indexPanel = $('#index');
  const bar = $('.bar');
  let indexOpen = false;
  let pinnedScene = false;      // true while the film or the horizontal chapter is pinned

  // ---- chapter theme: background and text colour morph ----------------------------
  const chapterLabel = $('[data-chapter-label]');
  const themeMeta = $('meta[name="theme-color"]');
  const cursor = $('.cursor');
  let currentLabel = '';
  const theme = { bg: '#a8e6bd', fg: '#15102e' };
  function setTheme(section) {
    const { bg, fg, label } = section.dataset;
    theme.bg = bg;
    theme.fg = fg;
    gsap.to(document.body, { backgroundColor: bg, color: fg, duration: CONFIG.theme.duration, ease: 'power2.out', overwrite: 'auto' });
    if (!indexOpen) gsap.to('.bar__index', { backgroundColor: fg, color: bg, duration: CONFIG.theme.duration, overwrite: 'auto' });
    if (themeMeta) themeMeta.setAttribute('content', bg);
    // the coral cursor would vanish on the coral chapter: switch it to ink there
    if (cursor) gsap.to(cursor, { backgroundColor: bg === '#ff5436' ? '#15102e' : '#ff5436', color: bg === '#ff5436' ? '#f6efe2' : '#15102e', duration: 0.4 });
    if (label !== currentLabel && chapterLabel) {
      currentLabel = label;
      gsap.timeline()
        .to(chapterLabel, { yPercent: -110, duration: 0.25, ease: 'power2.in' })
        .add(() => { chapterLabel.textContent = label; })
        .fromTo(chapterLabel, { yPercent: 110 }, { yPercent: 0, duration: 0.4, ease: 'power3.out' });
    }
  }

  // ---- custom cursor ------------------------------------------------------------------
  if (cursor && finePointer) {
    const label = $('.cursor__label', cursor);
    const moveX = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3' });
    const moveY = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3' });
    const REST = 0.2;
    gsap.set(cursor, { x: window.innerWidth / 2, y: window.innerHeight / 2, scale: 0 });
    window.addEventListener('pointermove', (event) => { moveX(event.clientX); moveY(event.clientY); }, { passive: true });
    window.addEventListener('pointermove', () => gsap.to(cursor, { scale: REST, duration: 0.4 }), { once: true });
    document.addEventListener('pointerover', (event) => {
      const tagged = event.target.closest('[data-cursor]');
      const clickable = event.target.closest('a, button, input');
      // over a canvas the visitor plays with (board, portrait is separate), the decorative dot would trail behind the object in hand
      const playing = event.target.closest('canvas[data-board], [data-live-canvas]');
      if (tagged) {
        label.textContent = tagged.dataset.cursor;
        gsap.to(cursor, { scale: 1, duration: 0.45, ease: 'back.out(2)', overwrite: 'auto' });
        gsap.to(label, { opacity: 1, duration: 0.2 });
      } else {
        gsap.to(label, { opacity: 0, duration: 0.15 });
        gsap.to(cursor, { scale: playing ? 0 : (clickable ? 0.42 : REST), duration: 0.35, ease: 'power3.out', overwrite: 'auto' });
      }
    });
    document.addEventListener('pointerdown', () => gsap.to(cursor, { scale: '*=0.8', duration: 0.12, yoyo: true, repeat: 1 }));
    root.addEventListener('mouseleave', () => gsap.to(cursor, { scale: 0, duration: 0.3 }));
    root.addEventListener('mouseenter', () => gsap.to(cursor, { scale: REST, duration: 0.3 }));
  }

  // ---- magnetic buttons ------------------------------------------------------------------
  if (finePointer) {
    $$('[data-magnetic]').forEach((element) => {
      const toX = gsap.quickTo(element, 'x', { duration: 0.5, ease: 'elastic.out(1, 0.5)' });
      const toY = gsap.quickTo(element, 'y', { duration: 0.5, ease: 'elastic.out(1, 0.5)' });
      element.addEventListener('pointermove', (event) => {
        const box = element.getBoundingClientRect();
        toX((event.clientX - box.left - box.width / 2) * 0.3);
        toY((event.clientY - box.top - box.height / 2) * 0.4);
      });
      element.addEventListener('pointerleave', () => { toX(0); toY(0); });
    });
  }

  // ---- tilting tool cards --------------------------------------------------------------------
  if (finePointer) {
    $$('[data-tilt]').forEach((card) => {
      const rotateX = gsap.quickTo(card, 'rotationX', { duration: 0.5, ease: 'power3' });
      const rotateY = gsap.quickTo(card, 'rotationY', { duration: 0.5, ease: 'power3' });
      card.addEventListener('pointermove', (event) => {
        const box = card.getBoundingClientRect();
        rotateY(((event.clientX - box.left) / box.width - 0.5) * 16);
        rotateX(-((event.clientY - box.top) / box.height - 0.5) * 16);
      });
      card.addEventListener('pointerleave', () => { rotateX(0); rotateY(0); });
    });
  }

  // ---- index overlay ----------------------------------------------------------------------------
  function toggleIndex(open, then) {
    if (open === indexOpen) { if (then) then(); return; }
    indexOpen = open;
    indexButton.setAttribute('aria-expanded', String(open));
    const box = indexButton.getBoundingClientRect();
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    const radius = Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, window.innerHeight - cy)) + 20;
    const closed = `circle(0px at ${cx}px ${cy}px)`;
    const opened = `circle(${radius}px at ${cx}px ${cy}px)`;
    if (open) {
      indexPanel.hidden = false;
      if (lenis) lenis.stop();
      gsap.timeline()
        .fromTo(indexPanel, { clipPath: closed }, { clipPath: opened, duration: 0.8, ease: 'power3.inOut' })
        .to(bar, { color: '#f6efe2', duration: 0.3 }, 0.2)
        .to(indexButton, { backgroundColor: '#f6efe2', color: '#15102e', duration: 0.3 }, 0.2)
        .fromTo($$('.index__list li'), { yPercent: 120, autoAlpha: 0, rotation: 4 }, { yPercent: 0, autoAlpha: 1, rotation: 0, duration: 0.7, stagger: 0.05, ease: 'power4.out' }, 0.25)
        .fromTo('.index__foot', { autoAlpha: 0 }, { autoAlpha: 0.7, duration: 0.4 }, 0.7);
      const first = $('.index__list a');
      if (first) first.focus({ preventScroll: true });
    } else {
      gsap.timeline({ onComplete: () => { indexPanel.hidden = true; if (lenis) lenis.start(); if (then) then(); } })
        .to(indexPanel, { clipPath: closed, duration: 0.6, ease: 'power3.inOut' })
        .to(bar, { clearProps: 'color', duration: 0 }, 0.25)
        .to(indexButton, { backgroundColor: theme.fg, color: theme.bg, duration: 0.3 }, 0.25);
    }
  }
  indexButton.addEventListener('click', () => toggleIndex(!indexOpen));
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && indexOpen) { toggleIndex(false); indexButton.focus(); } });

  // ---- in-page links (bar, index, panels) go through the smooth scroller --------------------------
  // (the beads of the "to know more" explorer are links too, but they pick a card instead of travelling)
  $$('a[href^="#"]:not([data-factor])').forEach((link) => link.addEventListener('click', (event) => {
    const target = link.getAttribute('href');
    if (target.length < 2 || !$(target)) return;
    event.preventDefault();
    toggleIndex(false, () => scrollToTarget(target));
    if (!indexOpen) history.replaceState(null, '', target);
  }));

  // ---- portrait made of marbles (js/portrait.js) ----------------------------------------------------
  let portrait = null;
  const portraitElement = $('[data-portrait]');
  if (portraitElement && window.MarblePortrait) {
    const modeLabel = $('[data-portrait-mode]');
    portrait = new window.MarblePortrait(portraitElement, { onMode: (label) => { if (modeLabel) modeLabel.textContent = label; } });
    portraitElement.classList.add('is-live');
    $('[data-portrait-wrap]').classList.add('is-live');
  }

  // ---- living scenes of the "where I look" chapter (molecules, circuits, behavior, computation): they run only while they are on screen ---------------
  /**
   * Draw a scene while its element is on screen (works in the horizontal track too) and
   * start its story only once the visitor can really see it (60 % visible), so that the
   * first moments are not played to an empty seat.
   */
  const runWhileVisible = (element, scene) => {
    const panel = element.closest('.panel');
    if (panel) panel.classList.add('has-live');
    new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      scene.setActive(entry.intersectionRatio >= 0.12);
      if (entry.intersectionRatio >= 0.6) scene.begin();
    }, { threshold: [0, 0.12, 0.6, 1] }).observe(element);
  };
  // the fourth panel, "Computation": the scene builds its own step buttons and options (js/compute-scene.js)
  const computeElement = $('[data-compute]');
  if (computeElement && window.ComputeScene) {
    computeElement.classList.add('is-live');
    const compute = new window.ComputeScene(computeElement);
    runWhileVisible(computeElement, compute);
    window.__compute = compute;   // used by the tests in tools/
  }
  const arenaElement = $('[data-arena]');
  if (arenaElement && window.BehaviorScene) {
    arenaElement.classList.add('is-live');
    // the game around the enclosure: checklist of behaviours, score, tools
    const chips = $$('.arena__ethogram [data-state]', arenaElement);
    const seenCount = $('[data-ethogram-count]', arenaElement);
    const seenTime = $('[data-ethogram-time]', arenaElement);
    const done = $('[data-ethogram-done]', arenaElement);
    const clock = (seconds) => `${Math.floor(seconds / 60)} min ${String(Math.floor(seconds % 60)).padStart(2, '0')} s`;
    const arena = new window.BehaviorScene(arenaElement, {
      onStates: (now, seen, seconds) => {
        chips.forEach((chip) => {
          chip.classList.toggle('is-now', now.has(chip.dataset.state));
          chip.classList.toggle('is-seen', seen.has(chip.dataset.state));
        });
        seenCount.textContent = String(seen.size);
        seenTime.textContent = seconds > 1 && seen.size < chips.length ? `· ${clock(seconds)}` : '';
      },
      onComplete: (seconds) => {
        $('[data-ethogram-result]', arenaElement).textContent = `All 13 behaviours in ${clock(seconds)}.`;
        done.hidden = false;
        gsap.fromTo(done, { scale: 0.6, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.6, ease: 'back.out(2.2)' });
        gsap.fromTo(chips, { y: 0 }, { y: -7, duration: 0.25, yoyo: true, repeat: 1, stagger: 0.04, ease: 'power2.out' });
      },
    });
    const tools = $$('[data-tool]', arenaElement);
    tools.forEach((button) => button.addEventListener('click', () => {
      arena.setTool(button.dataset.tool);
      tools.forEach((other) => {
        other.classList.toggle('is-on', other === button);
        other.setAttribute('aria-pressed', String(other === button));
      });
    }));
    $('[data-action="clap"]', arenaElement).addEventListener('click', () => arena.clap());
    const lightButton = $('[data-action="light"]', arenaElement);
    lightButton.addEventListener('click', () => { lightButton.textContent = arena.toggleLight() ? 'lights on' : 'lights off'; });
    $('[data-action="again"]', arenaElement).addEventListener('click', () => { done.hidden = true; arena.resetGame(); });
    // one more animal in, or one back home (never fewer than one, never more than the enclosure can hold)
    const addFriend = $('[data-action="add-friend"]', arenaElement);
    const removeFriend = $('[data-action="remove-friend"]', arenaElement);
    const friendLimits = () => {
      const count = arena.headcount();
      addFriend.disabled = count >= arena.limits().max;
      removeFriend.disabled = count <= arena.limits().min;
    };
    addFriend.addEventListener('click', () => { arena.addFriend(); friendLimits(); });
    removeFriend.addEventListener('click', () => { arena.removeFriend(); friendLimits(); });
    runWhileVisible(arenaElement, arena);
    window.__arena = arena;   // used by the tests in tools/
  }
  const moleculesElement = $('[data-molecules]');
  if (moleculesElement && window.MoleculeViewer && window.MOLECULES) {
    moleculesElement.classList.add('is-live');
    const molecules = new window.MoleculeViewer(moleculesElement);
    runWhileVisible(moleculesElement, molecules);
    window.__molecules = molecules;
  }
  const neuronElement = $('[data-neuron]');
  if (neuronElement && window.NeuronScene) {
    neuronElement.classList.add('is-live');
    // the line under the recording: level of the view, which neuron is recorded, how many spikes it has fired
    const zoomIn = $('[data-neuron-zoom="in"]', neuronElement);
    const zoomOut = $('[data-neuron-zoom="out"]', neuronElement);
    const firedText = $('[data-neuron-fired]', neuronElement);
    const levelText = $('[data-neuron-level]', neuronElement);
    const nameText = $('[data-neuron-name]', neuronElement);
    const whereText = $('[data-neuron-where]', neuronElement);
    const dot = $('[data-neuron-dot]', neuronElement);
    const techniqueButtons = $$('[data-neuron-technique]', neuronElement);
    let recorded = -1;
    const neuron = new window.NeuronScene(neuronElement, {
      onState: ({ level, levelName, last, selected, name, where, colour, spikes, technique }) => {
        techniqueButtons.forEach((button) => {
          const on = button.dataset.neuronTechnique === technique;
          button.classList.toggle('is-on', on);
          button.setAttribute('aria-pressed', String(on));
        });
        if (firedText.textContent !== String(spikes)) {
          firedText.textContent = String(spikes);
          // the number jumps when the same neuron fires, not when another neuron is selected
          if (selected === recorded) gsap.fromTo(firedText, { scale: 1.9 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
        }
        recorded = selected;
        if (levelText.textContent !== levelName) levelText.textContent = levelName;
        if (nameText.textContent !== name) nameText.textContent = name;
        if (whereText.textContent !== `(${where})`) whereText.textContent = `(${where})`;
        dot.style.backgroundColor = colour;
        zoomIn.disabled = level >= last;
        zoomOut.disabled = level <= 0;
      },
    });
    zoomIn.addEventListener('click', () => neuron.zoomIn());
    zoomOut.addEventListener('click', () => neuron.zoomOut());
    techniqueButtons.forEach((button) => button.addEventListener('click', () => neuron.setTechnique(button.dataset.neuronTechnique)));
    runWhileVisible(neuronElement, neuron);
    window.__neuron = neuron;
  }

  // --------------------------------------------------------------------------
  // 5. SCROLL SCENES (rebuilt as a whole when the layout changes)
  // --------------------------------------------------------------------------
  /** Background/label change when a chapter crosses the middle of the screen. */
  function themeTrigger(section) {
    // pinned scenes pin an inner element, so the chapter keeps its whole scroll height
    ScrollTrigger.create({
      trigger: section, start: 'top 55%', end: 'bottom 55%',
      onToggle: (self) => { if (self.isActive) setTheme(section); },
    });
  }

  /** Headline: words rise one after the other. Other blocks: fade up. */
  function reveals(scope) {
    $$('[data-reveal]', scope).forEach((element) => {
      if (element.classList.contains('display')) {
        SplitText.create(element, {
          type: 'words', aria: 'auto',
          onSplit: (self) => gsap.from(self.words, {
            yPercent: 70, autoAlpha: 0, rotation: 5, duration: 0.9, stagger: 0.06, ease: 'power4.out',
            scrollTrigger: { trigger: element, start: 'top 86%', once: true },
          }),
        });
      } else {
        gsap.from(element, {
          y: 44, autoAlpha: 0, duration: 0.9, ease: 'power3.out',
          scrollTrigger: { trigger: element, start: 'top 90%', once: true },
        });
      }
    });
  }

  // ---- 00 hero: the marbles of the island can be taken and dropped (js/hero-scene.js) --------------------
  // Created here, before the scroll scenes, because it adds the picture of the empty island that they move.
  // Without it (script or data missing) the three decorative marbles keep their old animation.
  const heroScene = (window.HeroScene && window.HERO_ISLAND) ? new window.HeroScene($('.hero'), window.HERO_ISLAND) : null;
  window.__hero = heroScene;   // used by the tests in tools/

  // ---- 00 hero: parallax on scroll and on pointer, living brain ---------------------------------------
  const brainState = { idle: 0, cursor: 0, scroll: 0 };
  function sceneHero(isDesktop) {
    const hero = $('.hero');
    gsap.to('.hero__land img', { yPercent: -10, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero__brain canvas', { yPercent: 35, rotation: 12, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero__title', { yPercent: -18, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to(brainState, { scroll: CONFIG.hero.brainScroll, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    if (!heroScene) gsap.to('.hero__marble', { yPercent: (index) => [-16, 14, -22][index], duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1, stagger: 0.4 });

    if (!isDesktop || !finePointer) return undefined;
    // pointer parallax: each prop moves according to its data-depth
    const movers = $$(heroScene ? '.hero [data-depth]:not(.hero__marble)' : '.hero [data-depth]').map((element) => ({
      depth: Number(element.dataset.depth),
      x: gsap.quickTo(element, 'x', { duration: 0.9, ease: 'power3' }),
      y: gsap.quickTo(element, 'y', { duration: 0.9, ease: 'power3' }),
    }));
    const brainCursor = gsap.quickTo(brainState, 'cursor', { duration: 0.8, ease: 'power3' });
    const onMove = (event) => {
      const nx = event.clientX / window.innerWidth - 0.5;
      const ny = event.clientY / window.innerHeight - 0.5;
      movers.forEach((mover) => { mover.x(-nx * mover.depth * window.innerWidth); mover.y(-ny * mover.depth * window.innerHeight); });
      brainCursor(nx * CONFIG.hero.brainCursor);
    };
    hero.addEventListener('pointermove', onMove, { passive: true });
    return () => hero.removeEventListener('pointermove', onMove);
  }

  // the brain turns slowly on its own, a little more with the cursor and the scroll
  let heroVisible = true;
  gsap.ticker.add((time, deltaTime) => {
    if (!sequences.brain || !heroVisible) return;
    brainState.idle += (deltaTime / 1000) * CONFIG.hero.brainIdle;
    sequences.brain.setFrame(brainState.idle + brainState.cursor + brainState.scroll);
  });

  // ---- 01 film: one pinned stage, lines and marbles driven by the scroll ------------------------------
  function sceneFilm(isDesktop) {
    const film = $('.film');
    const line = (name) => $(`[data-line="${name}"]`, film);
    const source = (name) => $(`[data-source="${name}"]`, film);
    const crowd = $$('[data-crowd] i', film);
    const ill = crowd.filter((marble) => marble.hasAttribute('data-ill'));
    const well = crowd.filter((marble) => !marble.hasAttribute('data-ill'));
    const twins = $('[data-twins]', film);
    const twinMarbles = $$('.twin i', film);
    const twinFirst = $$('.twin i:first-child b', film);
    const twinFollows = $$('.twin i[data-follows] b', film);

    // centring is done with GSAP (not CSS) so that it never fights the animations
    gsap.set($$('.film__line', film), { yPercent: isDesktop ? -50 : 0 });
    if (isDesktop) gsap.set($$('.film__line--big', film), { xPercent: -50 });
    gsap.set($$('.film__crowd i b, .twin i b', film), { opacity: 0 });
    gsap.set(crowd, { scale: 0 });
    gsap.set(twinMarbles, { scale: 0 });

    const timeline = gsap.timeline({
      defaults: { ease: 'power3.out' },
      scrollTrigger: {
        trigger: $('.film__stage', film), start: 'top top', end: `+=${CONFIG.film.scrollLength * 100}%`,
        pin: true, scrub: CONFIG.film.scrub, anticipatePin: 1,
        onToggle: (self) => { pinnedScene = self.isActive; },
      },
    });

    // each line is split into words that rise on entry and sink on exit
    const words = {};
    $$('.film__line', film).forEach((element) => {
      words[element.dataset.line] = SplitText.create(element, { type: 'words', aria: 'auto' }).words;
    });
    const enter = (name, at) => timeline
      .set(line(name), { autoAlpha: 1 }, at)
      .fromTo(words[name], { yPercent: 80, autoAlpha: 0, rotation: 6 }, { yPercent: 0, autoAlpha: 1, rotation: 0, duration: 0.7, stagger: 0.05 }, at);
    const leave = (name, at) => timeline
      .to(words[name], { yPercent: -60, autoAlpha: 0, duration: 0.45, stagger: 0.025, ease: 'power2.in' }, at)
      .set(line(name), { autoAlpha: 0 }, at + 0.8);
    const note = (name, from, to) => timeline
      .fromTo(source(name), { autoAlpha: 0, y: 14 }, { autoAlpha: 0.75, y: 0, duration: 0.5 }, from)
      .to(source(name), { autoAlpha: 0, duration: 0.3 }, to);

    // -- "Take one hundred people."
    enter('people', 0);
    timeline.to(crowd, { scale: 1, duration: 0.9, ease: 'back.out(2.2)', stagger: { amount: 0.9, from: 'random' } }, 0.05);
    leave('people', 1.9);
    // -- "Offer them the same drug."  (a wave runs through the crowd)
    enter('drug', 2.4);
    timeline.to(crowd, { keyframes: { y: [0, -16, 0] }, duration: 0.7, ease: 'sine.inOut', stagger: { amount: 0.8, grid: [10, 10], from: 'start', axis: 'x' } }, 2.5);
    leave('drug', 4.1);
    // -- "Most will walk away."
    enter('most', 4.6);
    timeline.to(well, { autoAlpha: 0.2, scale: 0.72, duration: 0.8, stagger: { amount: 0.6, from: 'random' } }, 4.7);
    leave('most', 6.2);
    // -- "About fifteen will not."
    enter('few', 6.7);
    timeline.to(ill.map((marble) => marble.firstChild), { opacity: 1, duration: 0.4, stagger: 0.05 }, 6.8);
    timeline.to(ill, { scale: 1.28, duration: 0.5, ease: 'back.out(3)', stagger: 0.05 }, 6.8);
    note('few', 7.2, 8.6);
    leave('few', 8.6);
    // -- "Same molecule. Same dose. Different brains."
    enter('same', 9.1);
    timeline.to(well, { autoAlpha: 1, scale: 1, duration: 0.7, stagger: { amount: 0.4, from: 'random' } }, 9.1);
    leave('same', 10.8);
    timeline.to(crowd, { scale: 0, duration: 0.5, ease: 'back.in(2)', stagger: { amount: 0.5, from: 'random' } }, 10.8);
    // -- "Now take identical twins."
    enter('twins', 11.6);
    timeline.set(twins, { autoAlpha: 1 }, 11.6);
    timeline.to(twinMarbles, { scale: 1, duration: 0.7, ease: 'back.out(2.4)', stagger: 0.07 }, 11.7);
    leave('twins', 13.2);
    // -- "... the other follows only one time in three."
    enter('third', 13.7);
    timeline.to(twinFirst, { opacity: 1, duration: 0.4, stagger: 0.12 }, 13.8);
    timeline.to(twinFollows, { opacity: 1, duration: 0.5 }, 14.5);
    timeline.fromTo($$('.twin i[data-follows]', film), { scale: 1 }, { scale: 1.2, duration: 0.3, yoyo: true, repeat: 1, ease: 'power2.inOut' }, 14.5);
    note('third', 14.2, 15.8);
    leave('third', 15.8);
    timeline.to(twinMarbles, { scale: 0, duration: 0.5, ease: 'back.in(2)', stagger: 0.05 }, 15.8);
    // -- "Risk is written in pencil, not in ink."
    enter('pencil', 16.6);
    leave('pencil', 18.4);
    // -- "So what tips the balance?"
    enter('tips', 19.0);
    timeline.to({}, { duration: 1.2 }, 19.8);   // hold the last line before releasing the pin
  }

  // ---- 02 model: the toy starts by itself the first time it is seen ------------------------------------------
  function sceneModel() {
    reveals($('.model'));
    // the molecule of the next chapter: fetch its turntable frames one chapter ahead
    if (sequences.dopamine) ScrollTrigger.create({ trigger: '.model', start: 'top bottom', once: true, onEnter: () => sequences.dopamine.loadRest() });
    if (!toy) return;
    ScrollTrigger.create({ trigger: '.board', start: 'top 70%', once: true, onEnter: () => toy.drop(CONFIG.toy.autoDrop) });
  }

  // ---- 02 (to know more): the threads drop from the rod, then sway gently while they are on screen -------------
  function sceneFactors() {
    const section = $('.factors');
    if (!section) return;
    reveals(section);
    const threads = $$('.family', section);
    const once = { trigger: $('.factors__tree', section), start: 'top 80%', once: true };
    gsap.from(threads, { y: -46, autoAlpha: 0, duration: 0.9, ease: 'bounce.out', stagger: 0.12, scrollTrigger: once });
    gsap.from($$('.bead', section), { scale: 0.5, autoAlpha: 0, duration: 0.45, ease: 'back.out(2)', stagger: 0.035, delay: 0.3, scrollTrigger: once });
    // a hanging mobile is never quite still (transforms only: the layout does not move)
    const sway = threads.map((thread, index) => gsap.fromTo(thread, { rotation: -0.8 }, { rotation: 0.8, duration: 2.7 + index * 0.45, ease: 'sine.inOut', yoyo: true, repeat: -1, paused: true }));
    ScrollTrigger.create({ trigger: section, start: 'top bottom', end: 'bottom top', onToggle: (self) => sway.forEach((tween) => (self.isActive ? tween.play() : tween.pause())) });
  }

  // ---- 03 scales: horizontal journey on desktop, simple stack on mobile ------------------------------------------
  function sceneScales(isDesktop) {
    const section = $('.scales');
    const track = $('.scales__track', section);
    const panels = $$('.panel', section);
    const dopamine = sequences.dopamine;

    if (!isDesktop) {
      panels.forEach((panel) => {
        gsap.from($$('.panel__body > *, .panel--intro > *', panel), { y: 40, autoAlpha: 0, duration: 0.8, stagger: 0.07, ease: 'power3.out', scrollTrigger: { trigger: panel, start: 'top 75%', once: true } });
        const prop = $('.panel__prop', panel);
        if (prop) gsap.from(prop, { scale: 0.7, rotation: -10, autoAlpha: 0, duration: 1, ease: 'back.out(1.6)', scrollTrigger: { trigger: prop, start: 'top 85%', once: true } });
      });
      if (dopamine) ScrollTrigger.create({ trigger: dopamine.canvas, start: 'top bottom', end: 'bottom top', onUpdate: (self) => dopamine.setProgress(self.progress) });
      return;
    }

    const distance = () => track.scrollWidth - window.innerWidth;
    const travel = gsap.to(track, {
      x: () => -distance(), ease: 'none',   // ease "none" keeps scroll and position in step
      scrollTrigger: { trigger: $('.scales__pin', section), start: 'top top', end: () => `+=${distance()}`, pin: true, scrub: 0.6, anticipatePin: 1, invalidateOnRefresh: true, onToggle: (self) => { pinnedScene = self.isActive; } },
    });

    gsap.from($$('.panel--intro > *', section), { y: 50, autoAlpha: 0, duration: 0.9, stagger: 0.08, ease: 'power3.out', scrollTrigger: { trigger: section, start: 'top 60%', once: true } });
    panels.slice(1).forEach((panel) => {
      const prop = $('.panel__prop', panel);
      gsap.from($$('.panel__body > *', panel), {
        y: 70, autoAlpha: 0, duration: 0.8, stagger: 0.08, ease: 'power3.out',
        scrollTrigger: { containerAnimation: travel, trigger: panel, start: 'left 62%', toggleActions: 'play none none reverse' },
      });
      // a living scene (canvas) stays level: only still images tumble while they cross the screen
      const live = prop.classList.contains('is-live');
      gsap.fromTo(prop, { rotation: live ? 0 : -10, scale: live ? 0.9 : 0.78, yPercent: live ? 4 : 8 }, {
        rotation: live ? 0 : 8, scale: live ? 1 : 1.04, yPercent: live ? -3 : -6, ease: 'none',
        scrollTrigger: { containerAnimation: travel, trigger: panel, start: 'left right', end: 'right left', scrub: true },
      });
    });
    if (dopamine) {
      ScrollTrigger.create({
        containerAnimation: travel, trigger: dopamine.canvas.closest('.panel'), start: 'left right', end: 'right left',
        onUpdate: (self) => dopamine.setProgress(self.progress * 1.25),
      });
    }
  }

  // ---- 04 path: a hand-drawn line follows the reader down the timeline ----------------------------------------------
  function scenePath() {
    const section = $('.path');
    reveals(section);
    const body = $('.path__body', section);
    const svg = $('.path__line', section);
    const pathLine = $('[data-path-line]', svg);
    // rebuild the wavy line at the real pixel height (no stretching, so DrawSVG measures it correctly)
    const drawLine = () => {
      const height = Math.max(200, body.offsetHeight - 20);
      const waves = Math.max(3, Math.round(height / 190));
      const step = height / waves;
      svg.setAttribute('viewBox', `0 0 40 ${height}`);
      svg.removeAttribute('preserveAspectRatio');
      pathLine.removeAttribute('vector-effect');
      // one quadratic wave, then "t" commands mirror it: a smooth left-right meander
      pathLine.setAttribute('d', `M20 0 q 16 ${step / 2} 0 ${step}` + ` t 0 ${step}`.repeat(waves - 1));
    };
    drawLine();
    ScrollTrigger.addEventListener('refreshInit', drawLine);
    gsap.fromTo(pathLine, { drawSVG: '0%' }, { drawSVG: '100%', ease: 'none', scrollTrigger: { trigger: body, start: 'top 72%', end: 'bottom 62%', scrub: 0.5 } });
    $$('[data-stop]', section).forEach((stop) => {
      gsap.from(stop, { x: 70, autoAlpha: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: stop, start: 'top 82%', toggleActions: 'play none none reverse' } });
    });
    return () => ScrollTrigger.removeEventListener('refreshInit', drawLine);
  }

  // ---- 05 papers, 06 tools, 07 about ------------------------------------------------------------------------------------
  function sceneLists() {
    reveals($('.papers'));
    ScrollTrigger.batch('.paper', {
      start: 'top 92%', once: true,
      onEnter: (batch) => gsap.from(batch, { y: 36, autoAlpha: 0, duration: 0.7, stagger: 0.07, ease: 'power3.out' }),
    });
  }
  function sceneTools() {
    reveals($('.tools'));
    gsap.from('.card', { y: 90, autoAlpha: 0, rotation: (index) => [-6, 4, -3, 6][index % 4], duration: 1, stagger: 0.1, ease: 'back.out(1.5)', scrollTrigger: { trigger: '.cards', start: 'top 82%', once: true } });
    ScrollTrigger.batch('.shelf li', { start: 'top 94%', once: true, onEnter: (batch) => gsap.from(batch, { x: -40, autoAlpha: 0, duration: 0.6, stagger: 0.06, ease: 'power3.out' }) });
  }
  function sceneAbout() {
    reveals($('.about'));
    gsap.fromTo('[data-portrait]', { rotation: -7 }, { rotation: 5, ease: 'none', scrollTrigger: { trigger: '.about', start: 'top bottom', end: 'bottom top', scrub: true } });
    if (!portrait) return;
    // the marbles fly into place the first time the portrait is seen; the loop only runs while it is visible
    ScrollTrigger.create({
      trigger: portraitElement, start: 'top 85%', end: 'bottom top',
      onEnter: () => portrait.assemble(),
      onToggle: (self) => portrait.setActive(self.isActive),
    });
    gsap.from('.portrait__hint', { autoAlpha: 0, y: 16, duration: 0.8, scrollTrigger: { trigger: portraitElement, start: 'top 60%', once: true } });
  }

  // ---- 08 contact: marquee that speeds up and changes direction with the scroll -----------------------------------------
  function sceneContact() {
    reveals($('.contact'));
    const row = $('.marquee__row');
    if (!row.dataset.doubled) {            // duplicate the content once so the loop is seamless
      row.innerHTML += row.innerHTML;
      row.dataset.doubled = '1';
    }
    const loop = gsap.to(row, { xPercent: -50, ease: 'none', duration: CONFIG.marquee.duration, repeat: -1 });
    ScrollTrigger.create({
      trigger: '.contact', start: 'top bottom', end: 'bottom top',
      onUpdate: (self) => {
        const boost = gsap.utils.clamp(-5, 5, self.getVelocity() / 350);
        gsap.to(loop, { timeScale: (self.direction < 0 ? -1 : 1) * (1 + Math.abs(boost)), duration: 0.3, overwrite: true });
        gsap.to(loop, { timeScale: self.direction < 0 ? -1 : 1, duration: 1.2, delay: 0.3 });
      },
    });
  }

  // ---- build everything in page order (ScrollTrigger measures pins in creation order) ----------------------------------
  const media = gsap.matchMedia();
  media.add({ isDesktop: CONFIG.desktopQuery, isMobile: `not all and ${CONFIG.desktopQuery}` }, (context) => {
    const { isDesktop } = context.conditions;
    const cleanups = [];
    const visitApi = { reveals, setPinned: (value) => { pinnedScene = value; } };
    const scenes = {
      top: () => sceneHero(isDesktop),
      question: () => sceneFilm(isDesktop),
      model: () => sceneModel(),
      factors: () => sceneFactors(),
      approach: () => sceneScales(isDesktop),
      guide: () => (window.GuideScenes ? window.GuideScenes.build(isDesktop, visitApi) : undefined),
      path: () => scenePath(),
      papers: () => sceneLists(),
      tools: () => sceneTools(),
      about: () => sceneAbout(),
      paris: () => (window.VisitScenes ? window.VisitScenes.place(isDesktop, visitApi) : undefined),
      faculty: () => (window.VisitScenes ? window.VisitScenes.faculty(isDesktop, visitApi) : undefined),
      contact: () => sceneContact(),
    };
    $$('.chapter').forEach((section) => {
      const cleanup = scenes[section.id] && scenes[section.id]();
      if (typeof cleanup === 'function') cleanups.push(cleanup);
      themeTrigger(section);
    });
    ScrollTrigger.create({ trigger: '.hero', start: 'top bottom', end: 'bottom top', onToggle: (self) => { heroVisible = self.isActive; } });
    // the top bar slides away while reading downwards and returns when scrolling up
    ScrollTrigger.create({
      start: 0, end: 'max',
      onUpdate: (self) => {
        const hide = self.direction > 0 && self.scroll() > window.innerHeight * 0.5 && !pinnedScene && !indexOpen;
        if (hide === barHidden) return;
        barHidden = hide;
        gsap.to(bar, { yPercent: hide ? -110 : 0, duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
      },
    });
    return () => cleanups.forEach((cleanup) => cleanup());
  });

  // --------------------------------------------------------------------------
  // 6. LOADER + INTRO
  // --------------------------------------------------------------------------
  function intro() {
    const loader = $('.loader');
    const words = SplitText.create('.hero__word', { type: 'chars', aria: 'none' });
    gsap.set('.hero__title', { autoAlpha: 1 });
    const timeline = gsap.timeline({ defaults: { ease: 'power4.out' }, onComplete: () => ScrollTrigger.refresh() });
    if (loader) {
      timeline
        .to('.loader__marbles i', { y: -80, autoAlpha: 0, duration: 0.4, stagger: 0.06, ease: 'power2.in' })
        .to('.loader__count', { autoAlpha: 0, duration: 0.3 }, 0)
        .to(loader, { yPercent: -100, duration: 0.9, ease: 'power4.inOut' }, 0.25)
        .add(() => loader.remove());
    }
    timeline
      .from(words.chars, { yPercent: 75, autoAlpha: 0, rotation: 9, duration: 1, stagger: 0.035 }, 0.55)
      .from('.hero__eyebrow', { y: 20, autoAlpha: 0, duration: 0.7 }, 0.7)
      .from('.hero__brain', { scale: 0, rotation: -50, duration: 1.3, ease: 'back.out(1.5)' }, 0.75)
      .from('.hero__land', { yPercent: 45, autoAlpha: 0, duration: 1.3 }, 0.85)
      .add(heroScene ? () => heroScene.begin() : gsap.from('.hero__marble', { y: () => -window.innerHeight, duration: 1.3, ease: 'bounce.out', stagger: 0.12 }), 1.0)
      .from('.hero__copy > *', { y: 34, autoAlpha: 0, duration: 0.9, stagger: 0.12 }, 1.15)
      .from('.hero__hint', { autoAlpha: 0, duration: 0.6 }, 1.8)
      .from('.bar > *', { y: -30, autoAlpha: 0, duration: 0.7, stagger: 0.08 }, 0.9);
  }

  (function load() {
    const counter = $('[data-loader-count]');
    const shown = { value: 0 };
    const assets = [
      document.fonts ? document.fonts.ready : Promise.resolve(),
      sequences.brain ? sequences.brain.loadFirst() : Promise.resolve(),
      ...$$('.hero img').map((image) => (image.complete ? Promise.resolve() : new Promise((resolve) => { image.onload = resolve; image.onerror = resolve; }))),
    ];
    let done = 0;
    const progress = () => {
      done += 1;
      gsap.to(shown, { value: (done / assets.length) * 100, duration: 0.4, overwrite: true, onUpdate: () => { if (counter) counter.textContent = String(Math.round(shown.value)); } });
    };
    assets.forEach((asset) => asset.then(progress, progress));
    const ready = Promise.all(assets.map((asset) => asset.catch(() => null)));
    const minimum = new Promise((resolve) => setTimeout(resolve, CONFIG.loader.minimum * 1000));
    const timeout = new Promise((resolve) => setTimeout(resolve, CONFIG.loader.timeout * 1000));
    Promise.race([Promise.all([ready, minimum]), timeout]).then(() => {
      // the other frames are fetched only once the page is on screen (brain) or close (molecule)
      if (sequences.brain) sequences.brain.loadRest();
      if (sequences.dopamine) sequences.dopamine.loadFirst();
      intro();
    });
  }());
}());
