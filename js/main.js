/**
 * main.js - choreography of the website (GSAP + ScrollTrigger + SplitText + Lenis).
 *
 * READING GUIDE
 *   1. CONFIG              every tunable value (timings, lengths, counts)
 *   2. helpers
 *   3. static widgets      toy model, publication filters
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
    loader: { minimum: 0.12, timeout: 2.4 },             // seconds
    hero: {
      brainIdle: 2.4,          // frames per second of the idle brain rotation
      brainCursor: 10,         // frames of rotation across the full width of the screen
      brainScroll: 15,         // frames of rotation while the hero scrolls away
    },
    film: {
      scrollLength: 4.45,       // pinned scroll distance, in viewport heights
      scrub: 0.29,
      portraitInk: '#ebdcc7', redInk: '#ff765e', twinInk: '#9bd9c3', coralInk: '#ff8168',
    },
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
  initFilters();
  const sequences = initSequences();
  // the "to know more" explorer: beads to pick, one card at a time (js/factors.js). It works without animation too.
  const factorsSection = $('#factors');
  const factors = factorsSection && window.FactorExplorer ? new window.FactorExplorer(factorsSection) : null;
  if (factors && location.hash.startsWith('#factor-')) factors.select(location.hash.slice(8));
  window.__factors = factors;   // used by the tests in tools/

  // The target gallery can show still binding poses without the animation libraries.
  const moleculesElement = $('[data-molecules]');
  let molecules = null;
  if (moleculesElement && window.MoleculeViewer && window.MOLECULES) {
    moleculesElement.classList.add('is-live');
    molecules = new window.MoleculeViewer(moleculesElement, { still: staticMode });
    window.__molecules = molecules;
  }

  // One disclosure for touch, keyboard and reduced motion. A click changes state
  // immediately, so an interrupted closing animation cannot hide a reopened index.
  const indexButton = $('.bar__index');
  const indexPanel = $('#index');
  const mainContent = $('#main');
  let lenis = null;
  let indexOpen = false;
  function setIndexOpen(open) {
    if (open === indexOpen) return;
    indexOpen = open;
    indexPanel.hidden = !open;
    indexButton.setAttribute('aria-expanded', String(open));
    indexButton.setAttribute('aria-label', open ? 'Close chapter index' : 'Open chapter index');
    $('span', indexButton).textContent = open ? 'close index' : 'index';
    mainContent.inert = open;
    root.classList.toggle('index-open', open);
    if (open) {
      lenis?.stop();
      indexPanel.scrollTop = 0;
      $('.index__list a', indexPanel).focus({ preventScroll: true });
    } else {
      lenis?.start();
      indexButton.focus({ preventScroll: true });
    }
  }
  // The standalone blog links back to the open chapter index.
  if (location.hash === '#index') {
    setIndexOpen(true);
    history.replaceState(history.state, '', location.pathname + location.search);
  }
  indexButton.addEventListener('click', () => setIndexOpen(!indexOpen));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && indexOpen) setIndexOpen(false);
  });

  if (staticMode) {
    Object.values(sequences).forEach((sequence) => sequence.loadFirst());
    if (factors && location.hash === '#factor-' + factors.current) {
      window.addEventListener('load', () => requestAnimationFrame(() => {
        factors.panel.scrollIntoView({ block: 'start' });
      }), { once: true });
    }
    window.GuideScenes?.buildStill();
    dropLoader();
    document.addEventListener('click', (event) => {
      const link = event.target.closest('a');
      if (!indexOpen || !link) return;
      setIndexOpen(false);
      if (link.hash && link.origin === location.origin) {
        const target = document.getElementById(link.hash.slice(1));
        if (target) {
          if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
          target.focus({ preventScroll: true });
        }
      }
    });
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
  if (window.Lenis) {
    lenis = new window.Lenis({ lerp: CONFIG.smooth.lerp, wheelMultiplier: CONFIG.smooth.wheelMultiplier });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    if (indexOpen) lenis.stop();
    window.__lenis = lenis;   // used by the screenshot harness in tools/
  }
  // top bar: hidden while reading downwards (see the scroll scenes), shown again on demand
  const bar = $('.bar');
  let barHidden = false;
  const showBar = () => {
    barHidden = false;
    gsap.to('.bar', { yPercent: 0, duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
  };
  function scrollToTarget(target) {
    // A long jump crosses several pinned scenes. Land directly in the requested chapter.
    const distance = Math.abs(target.getBoundingClientRect().top);
    if (lenis) {
      lenis.scrollTo(target, { immediate: distance > innerHeight * 1.5, duration: .55, onComplete: showBar });
    } else {
      target.scrollIntoView();
      showBar();
    }
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  }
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
    gsap.to('.bar__index', { backgroundColor: fg, color: bg, duration: CONFIG.theme.duration, overwrite: 'auto' });
    if (themeMeta) themeMeta.setAttribute('content', bg);
    // the coral cursor would vanish on the coral chapter: switch it to ink there
    if (cursor) gsap.to(cursor, { backgroundColor: section.id === 'contact' ? '#15102e' : '#ff5436', color: section.id === 'contact' ? '#f6efe2' : '#15102e', duration: 0.4 });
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
      const playing = event.target.closest('canvas[data-board], [data-live-canvas], .hero, .model, [data-factors], [data-factors-stage], .guide__families, .reel__dots, .j-jumps');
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

  // Local selectors that operate a figure handle their own clicks.
  $$('a[href^="#"]:not([data-factor], .guide__station)').forEach((link) => link.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const hash = link.getAttribute('href');
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    event.preventDefault();
    setIndexOpen(false);
    scrollToTarget(target);
    if (location.hash !== hash) history.pushState(null, '', hash);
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
      const frame = entry.boundingClientRect;
      const view = entry.rootBounds;
      const visible = entry.intersectionRect;
      // A tall panel in landscape can fill the window without exposing most of its own area.
      const available = Math.min(frame.width, view?.width ?? innerWidth) * Math.min(frame.height, view?.height ?? innerHeight);
      const fraction = available > 0 ? visible.width * visible.height / available : 0;
      scene.setActive(fraction >= 0.12);
      if (fraction >= 0.6) scene.begin();
    }, { threshold: Array.from({ length: 41 }, (_, i) => i / 40) }).observe(element);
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
        if (seenCount.textContent !== String(seen.size)) seenCount.textContent = String(seen.size);
        const elapsed = seconds > 1 && seen.size < chips.length ? `· ${clock(seconds)}` : '';
        if (seenTime.textContent !== elapsed) seenTime.textContent = elapsed;
      },
      onComplete: (seconds) => {
        $('[data-ethogram-result]', arenaElement).textContent = `All 13 behaviors in ${clock(seconds)}.`;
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
  if (molecules) runWhileVisible(moleculesElement, molecules);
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
      trigger: section, start: 'top 11%', end: 'bottom 11%',
      onToggle: (self) => { if (self.isActive) setTheme(section); },
    });
  }

  /**
   * A part of a chapter with its own name in the top bar (data-subchapter, with data-bg, data-fg, data-label).
   * Entering it shows its label; leaving it upwards gives the label back to its chapter.
   * Leaving it downwards does nothing: the next chapter's own trigger takes over.
   * Created after the chapter's scene, so the pins of that scene are already counted.
   */
  function subThemeTrigger(part, section) {
    ScrollTrigger.create({
      trigger: part, start: 'top 11%', end: 'bottom 11%',
      onToggle: (self) => {
        if (self.isActive) setTheme(part);
        else if (self.direction < 0) setTheme(section);
      },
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

  // ---- 00 hero: the sleds share the same camera as the illustrated mountain. ----
  const heroScene = (window.HeroScene && window.HERO_ISLAND) ? new window.HeroScene($('.hero'), window.HERO_ISLAND) : null;
  window.__hero = heroScene;   // used by the tests in tools/

  // ---- 00 hero: parallax on scroll and on pointer, living brain ---------------------------------------
  const brainState = { idle: 0, cursor: 0, scroll: 0 };
  function sceneHero(isDesktop) {
    const hero = $('.hero');
    gsap.to('.hero__land', { yPercent: -4, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero__brain canvas', { yPercent: -4, rotation: 5, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero__title', { yPercent: -18, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to(brainState, { scroll: CONFIG.hero.brainScroll, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });

    if (!isDesktop || !finePointer) return undefined;
    // pointer parallax: each prop moves according to its data-depth
    const movers = $$('.hero [data-depth]').map((element) => ({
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
    if (!sequences.brain || !heroVisible || indexOpen) return;
    brainState.idle += (Math.min(deltaTime, 80) / 1000) * CONFIG.hero.brainIdle;
    sequences.brain.setFrame(brainState.idle + brainState.cursor + brainState.scroll);
  });

  // Three stops on one scroll-linked railway. All positions, including jumps
  // from the route buttons, refer to the same reversible timeline.
  function sceneFilm(isDesktop) {
    const film = $('.film');
    const ink = CONFIG.film;
    const plate = $('[data-crowd]', film);
    const twins = $('[data-twins]', film);
    const balance = $('.film__balance', film);
    const route = $('.film__route', film);
    const stops = $$('button', route);
    const bounds = [0, 6, 11.6, 15];
    const track = $('.valley > svg > path:last-child', film);
    const train = $('.valley__train', film);
    const length = track.getTotalLength();
    const clock = { time: 0 };
    route.hidden = false;
    const valley = $('.valley', film);
    const visibility = new IntersectionObserver(([entry]) => {
      valley.classList.toggle('is-visible', entry.isIntersecting);
    });
    visibility.observe(film);
    function travel() {
      const t = clock.time;
      stops.forEach((button, i) => {
        const part = (t - bounds[i]) / (bounds[i + 1] - bounds[i]);
        button.style.setProperty('--route', Math.min(1, Math.max(0, part)));
        if (part >= 0 && (part < 1 || i === 2)) button.setAttribute('aria-current', 'step');
        else button.removeAttribute('aria-current');
      });
      const d = length * t / 15;
      const pt = track.getPointAtLength(d);
      const a = track.getPointAtLength(Math.max(0, d - 15));
      const b = track.getPointAtLength(Math.min(length, d + 15));
      const turn = Math.atan2((b.y - a.y) * 1.6 * innerHeight, (b.x - a.x) * innerWidth);
      train.style.left = pt.x / 14.4 + '%';
      train.style.top = pt.y / 9 + '%';
      train.style.transform = `translate(-50%, -97%) rotate(${turn}rad)`;
    }
    const tl = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      scrollTrigger: {
        trigger: $('.film__stage', film), start: 'top top', end: '+=' + ink.scrollLength * 100 + '%',
        pin: true, scrub: ink.scrub, anticipatePin: 1,
        onToggle: (self) => { pinnedScene = self.isActive; },
      },
    });
    function jump(event) {
      const button = event.target.closest('[data-stop]');
      if (!button) return;
      const { start, end } = tl.scrollTrigger;
      const target = start + (end - start) * [.4, 7.55, 13.9][button.dataset.stop] / 15;
      if (lenis) lenis.scrollTo(target, { duration: .98 });
      else window.scrollTo({ top: target, behavior: 'smooth' });
    }
    route.addEventListener('click', jump);
    travel();
    tl.to(clock, { time: 15, duration: 15, onUpdate: travel, ease: 'none' }, 0)
      .to('.valley__stars', { y: -84, x: -27, duration: 15, ease: 'none' }, 0)
      .to('.valley__sun', { y: '-40svh', x: '1.2vw', duration: 15, ease: 'none' }, 0)
      .to('.valley__ranges', { y: 82, duration: 15, ease: 'none' }, 0);

    // Keep centering relative to the live SVG bounds across orientation changes.
    gsap.set([plate, twins, balance], { x: 0, y: 0, xPercent: isDesktop ? 0 : -50, yPercent: -50 });
    gsap.set($$('.film__line', film), { yPercent: isDesktop ? -50 : 0 });
    function caption(name, start, end) {
      const elements = $$(`[data-line="${name}"],[data-source="${name}"]`, film);
      if (start === 0) gsap.set(elements, { autoAlpha: 1 });
      else tl.fromTo(elements, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: .48, ease: 'power2.out' }, start);
      if (end) tl.to(elements, { autoAlpha: 0, y: -18, duration: .41, ease: 'power2.in' }, end);
    }
    caption('people', 0, 1.22);
    caption('drug', 1.52, 3.04);
    caption('few', 3.34, 5.84);
    caption('twins', 6.14, 8.22);
    caption('third', 8.52, 11.43);
    caption('tips', 11.73);

    gsap.set('.sitter', { color: ink.portraitInk });
    gsap.set('.impression', { color: ink.twinInk });
    gsap.set('.ink-circle,.proof-mark,.kinship path:first-child', { strokeDasharray: 1, strokeDashoffset: 1 });
    gsap.set('.window-glow', { opacity: .09 });
    gsap.from('.sitter', { opacity: 0, y: 12, stagger: .009, duration: .43, ease: 'power1.out',
      scrollTrigger: { trigger: film, start: 'top 82%', end: 'top 6%', scrub: true } });
    tl.fromTo(plate, { scale: .93 }, { scale: 1, duration: 5.6, ease: 'none' }, 0)
      .to('.sitter:not([data-ill])', { opacity: .39, duration: .73 }, 3.13)
      .to('.sitter[data-ill]', { color: ink.redInk, duration: .38, stagger: .04 }, 3.23)
      .to('.sitter[data-ill] .window-glow', { opacity: .6, duration: .46, stagger: .04 }, 3.24)
      .to('.ink-circle', { strokeDashoffset: 0, duration: .68, stagger: .04 }, 3.3)
      .to(plate, { y: 105, scale: .83, autoAlpha: 0, duration: 1.15 }, 5.46);

    tl.set(twins, { autoAlpha: 1 }, 5.88)
      .from('.impression:first-child', { opacity: 0, xPercent: 45, duration: .82, stagger: .16 }, 5.89)
      .from('.impression:last-child', { opacity: 0, xPercent: -45, duration: .82, stagger: .16 }, 5.97)
      .to('.kinship path:first-child', { strokeDashoffset: 0, duration: .86, stagger: .13 }, 6.18)
      .from('.kinship path:last-child', { opacity: 0, duration: .48, stagger: .13 }, 6.54)
      .to('.impression:first-child', { color: ink.coralInk, duration: .5, stagger: .11 }, 8.31)
      .to('.impression:first-child .proof-mark', { strokeDashoffset: 0, duration: .7, stagger: .11 }, 8.36)
      .to('.impression:last-child[data-affected]', { color: ink.coralInk, duration: .6 }, 9.02)
      .to('.impression:last-child .proof-mark', { strokeDashoffset: 0, duration: .74 }, 9.07)
      .to(twins, { autoAlpha: 0, scale: 1.12, y: -42, duration: .93 }, 11.1)
      .fromTo(balance, { autoAlpha: 0, scale: .82 }, { autoAlpha: 1, scale: 1, duration: .97 }, 11.53);
    const beam = $('.scale-beam', balance);
    const pans = $$('.scale-pan', balance);
    gsap.set(pans[0], { svgOrigin: '78 118', rotation: 12 });
    gsap.set(pans[1], { svgOrigin: '332 118', rotation: 12 });
    gsap.set(beam, { svgOrigin: '205 111', rotation: -12 });
    for (const [at, duration, angle] of [[11.66, 1.22, 10], [12.88, 1, -6], [13.88, 1.12, 3]]) {
      tl.to(beam, { rotation: angle, duration, ease: 'sine.inOut' }, at)
        .to(pans, { rotation: -angle, duration, ease: 'sine.inOut' }, at);
    }
    return () => {
      visibility.disconnect();
      route.hidden = true;
      route.removeEventListener('click', jump);
    };
  }

  // ---- 02 model: preload the next chapter ------------------------------------------
  function sceneModel() {
    // the molecule of the next chapter: fetch its turntable frames one chapter ahead
    if (sequences.dopamine) ScrollTrigger.create({ trigger: '.model', start: 'top bottom', once: true, onEnter: () => sequences.dopamine.loadRest() });
  }

  // The canopy appears from its roots. The labels stay still once they can be picked.
  function sceneFactors() {
    const section = $('.factors');
    if (!section) return;
    reveals(section);
    const tree = $('.factors__tree', section);
    gsap.from(tree, {
      clipPath: 'inset(100% -1rem -1rem -1rem)', duration: 1.3, ease: 'power2.inOut',
      clearProps: 'clipPath', scrollTrigger: { trigger: tree, start: 'top 88%', once: true },
    });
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
      scrollTrigger: { trigger: $('.scales__pin', section), start: 'top top', end: () => `+=${distance()}`, pin: true, scrub: 0.29, anticipatePin: 1, invalidateOnRefresh: true, onToggle: (self) => { pinnedScene = self.isActive; } },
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
      $$('[data-subchapter]', section).forEach((part) => subThemeTrigger(part, section));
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
  // Native fragment navigation runs before the pinned chapters have their
  // final heights. Revisit the requested section once the layout is measured.
  const entryHash = location.hash;
  function alignEntry() {
    if (!entryHash || entryHash !== location.hash) return;
    const target = document.getElementById(entryHash.slice(1));
    if (factors && target?.matches('#factors .factor')) {
      lenis?.resize();
      if (lenis) lenis.scrollTo(factors.panel, { immediate: true, force: true });
      else factors.panel.scrollIntoView({ block: 'center' });
      return;
    }
    if (!target || !target.matches('.chapter, .guide__third, .reel, .reel__panel, .reel__panel *')) return;
    ScrollTrigger.refresh();
    lenis?.resize();
    if (window.GuideReels?.goTo(target, true)) return;
    if (!target.matches('.chapter, .guide__third, .reel')) return;
    if (lenis) lenis.scrollTo(target, { immediate: true, force: true });
    else target.scrollIntoView();
  }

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
      .from(words.chars, { yPercent: 75, autoAlpha: 0, rotation: 9, duration: 1, stagger: 0.025 }, 0.55)
      .from('.hero__eyebrow', { y: 20, autoAlpha: 0, duration: 0.7 }, 0.7)
      .from('.hero__brain', { scale: 0, rotation: -18, duration: 1.05, ease: 'power3.out' }, 0.75)
      .from('.hero__land', { yPercent: 6, autoAlpha: 0, duration: 1.1 }, 0.56)
      .add(() => heroScene?.begin(), 1.0)
      .from('.hero__lede, .hero__lines, .hero__launch', { y: 18, autoAlpha: 0, duration: 0.75, stagger: 0.09 }, 0.78)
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
      if (sequences.brain) {
        const nearby = new IntersectionObserver(([entry]) => {
          if (!entry.isIntersecting) return;
          nearby.disconnect();
          sequences.brain.loadRest();
        });
        nearby.observe($('.hero'));
      }
      if (sequences.dopamine) sequences.dopamine.loadFirst();
      if (entryHash) {
        if (document.readyState === 'complete') alignEntry();
        else window.addEventListener('load', alignEntry, { once: true });
      }
      intro();
    });
  }());
}());
