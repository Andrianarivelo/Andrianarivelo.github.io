/**
 * guide-reels.js - the field guide told as a journey: themes from top to bottom, and inside a
 *                  theme everything that goes together scrolls from left to right.
 *
 * READING GUIDE
 *   A "reel" is one theme. In index.html it is three wrappers around parts that already exist:
 *
 *     .reel[data-reel]            the theme
 *       .reel__pin                what stays on screen while the theme plays
 *         .reel__track            the panels side by side
 *           .reel__panel[data-panel][data-leave]   one screen: a part of the guide
 *             .reel__fit          the part itself, narrowed until it fits the height of the window
 *         .reel__mouse            the white mouse that travels between two panels
 *
 *   Without this script (phone, reduced motion, no JavaScript) the wrappers do nothing: the
 *   stylesheet gives them "display: contents" and the chapter reads from top to bottom as before.
 *
 *   On a desktop window js/guide.js calls GuideReels.build() from inside the ordered build of
 *   js/main.js (so that every pin is measured in page order). For each reel it creates ONE GSAP
 *   timeline driven by the scroll (ScrollTrigger, pin + scrub). The timeline goes from panel to
 *   panel; what happens between two panels is chosen by the attribute data-leave of the first:
 *
 *     (nothing)   slide: the track moves one screen to the left
 *     zoom-in     the panel grows towards a focus and fades, the next one arrives small and grows:
 *                 we go INSIDE something (from the mouse to its synapses)
 *     zoom-out    the reverse: we step back (from a synapse to a circuit, from a circuit to the animal)
 *     jump        a slide during which the white mouse leaps from the plinth of one panel to the
 *                 plinth of the next one
 *
 *   Scenes inside the panels start by themselves when they come into view (they all use
 *   IntersectionObserver, which follows the track).
 *
 *   window.GuideReels = { build, goTo, CONFIG }; window.__reels lists the live reels for the tests.
 */
(function () {
  'use strict';

  // ====================================================================================
  // 1. PARAMETERS
  // ====================================================================================
  const CONFIG = {
    scrub: 0.6,               // seconds the picture takes to catch up with the scroll
    screens: 0.85,            // scroll needed for one unit of the timeline, in window widths
    hold: 0.45,               // a panel stays still this long (timeline units) before leaving
    slide: 1,                 // length of a slide
    zoom: 0.9,                // length of a zoom (out and in together)
    zoomBig: 3.2,             // how large a panel grows when we dive into it
    zoomSmall: 0.32,          // how small the next panel starts
    minWidth: 0.6,            // a part may be narrowed to this share of the window before it is scaled
    minScale: 0.74,           // and never scaled below this
    padTop: 1.1,              // room kept above a panel, in rem, under the top bar
    padBottom: 2.4,           // room kept under it, in rem
    jumpHeight: 0.2,          // height of the leap, in window heights
    mouseFile: 'stage-mouse',  // file name of the mouse drawn on a plinth (js/guide-dioramas.js)
  };

  const $ = (selector, scope) => (scope || document).querySelector(selector);
  const $$ = (selector, scope) => Array.from((scope || document).querySelectorAll(selector));
  const live = [];            // the reels that are running

  // ====================================================================================
  // 2. FITTING A PART IN ONE SCREEN
  // ====================================================================================

  /**
   * Give a part the widest width at which it is not taller than the room it has; if even the
   * narrowest width is too tall, scale it down a little.
   * @param {HTMLElement} box     the .reel__fit element
   * @param {number} roomW        width available, in pixels
   * @param {number} roomH        height available, in pixels
   */
  function fit(box, roomW, roomH) {
    const set = (width, scale) => {
      box.style.setProperty('--fit-w', `${Math.round(width)}px`);
      box.style.setProperty('--fit-s', String(scale));
    };
    set(roomW, 1);
    if (box.offsetHeight <= roomH) return;
    let low = roomW * CONFIG.minWidth;
    let high = roomW;
    set(low, 1);
    if (box.offsetHeight > roomH) {               // too tall even when narrow: scale
      const best = { width: low, height: box.offsetHeight };
      // a wider part is often shorter per unit of width: try three widths, keep the best scale
      [0.72, 0.86, 1].forEach((share) => {
        set(roomW * share, 1);
        const h = box.offsetHeight;
        if (roomH / h * (roomW * share) > roomH / best.height * best.width) { best.width = roomW * share; best.height = h; }
      });
      set(best.width, Math.max(CONFIG.minScale, Math.min(1, roomH / best.height, roomW / best.width)));
      return;
    }
    for (let i = 0; i < 7; i += 1) {              // the widest width that fits
      const mid = (low + high) / 2;
      set(mid, 1);
      if (box.offsetHeight <= roomH) low = mid; else high = mid;
    }
    set(low, 1);
  }

  // ====================================================================================
  // 3. ONE REEL
  // ====================================================================================

  /**
   * Build the timeline of one reel.
   * @param {HTMLElement} reel
   * @param {{setPinned: function(boolean)}} api   helpers of js/main.js
   * @returns {object} { id, timeline, trigger, labels, goTo(index), kill() }
   */
  function makeReel(reel, api) {
    const gsap = window.gsap;
    const pin = $('.reel__pin', reel);
    const track = $('.reel__track', reel);
    const panels = $$('.reel__panel', track);
    const traveller = $('.reel__mouse', reel);
    const dots = $$('.reel__dot', reel);
    const size = { w: 0, h: 0 };
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

    /** Measure the window and fit every part. Runs before ScrollTrigger measures the page. */
    function layout() {
      size.w = pin.clientWidth;
      size.h = pin.clientHeight;
      reel.style.setProperty('--reel-w', `${size.w}px`);
      const style = getComputedStyle(panels[0]);
      const roomW = size.w - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const roomH = size.h - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      panels.forEach((panel) => fit($('.reel__fit', panel), roomW, roomH));
    }
    layout();

    /** Where the mouse of a plinth sits inside its panel: { x, y, w, h } in pixels, or null if it is not drawn yet. */
    function plinthMouse(panel) {
      // a plinth may hold several pictures of the mouse (one per pose, one per shape of the stage)
      const images = $$('image', panel).filter((item) => (item.getAttribute('href') || item.getAttribute('xlink:href') || '').includes(CONFIG.mouseFile));
      const frame = panel.getBoundingClientRect();
      let best = null;
      images.forEach((image) => {
        const group = image.parentNode;
        group.classList.add('reel-plinth-mouse');               // so that the stylesheet can hide it during the leap
        const hidden = group.style.visibility;
        group.style.visibility = 'visible';
        const box = image.getBoundingClientRect();
        group.style.visibility = hidden;
        if (box.width && (!best || box.width > best.w)) best = { x: box.left - frame.left, y: box.top - frame.top, w: box.width, h: box.height };
      });
      return best;
    }

    /** Focus of a zoom: the middle of [data-focus] inside the panel, as a transform origin. */
    function focusOf(panel) {
      const target = $('[data-focus]', panel);
      if (!target) return '50% 50%';
      const box = target.getBoundingClientRect();
      const frame = panel.getBoundingClientRect();
      return `${((box.left + box.width / 2 - frame.left) / frame.width * 100).toFixed(1)}% ${((box.top + box.height / 2 - frame.top) / frame.height * 100).toFixed(1)}%`;
    }

    const labels = [];
    const timeline = gsap.timeline({ defaults: { ease: 'none' } });
    const shift = (index) => () => -index * size.w;           // read again at every refresh
    const jumps = [];

    panels.forEach((panel, index) => {
      labels.push(timeline.duration());
      timeline.addLabel(`panel-${index}`);
      timeline.to({}, { duration: CONFIG.hold });               // the panel stays still for a while
      const next = panels[index + 1];
      if (!next) return;
      const leave = panel.dataset.leave || 'slide';
      if (leave === 'zoom-in' || leave === 'zoom-out') {
        // The next panel is laid over this one for the time of the zoom, so that the two are seen
        // together: one grows and fades while the other arrives. When it is over, the track takes
        // one step and the panel goes back to its own place: nothing moves on screen.
        const diving = leave === 'zoom-in';
        const at = timeline.duration();
        const reveal = $('[data-reveal-on-zoom]', panel);       // something that appears as we dive (the brain in the head)
        if (reveal) timeline.fromTo(reveal, { autoAlpha: 0 }, { autoAlpha: 1, duration: CONFIG.zoom * 0.3, ease: 'power1.out' }, at);
        const from = at + (reveal ? CONFIG.zoom * 0.2 : 0);
        timeline
          .set(next, { x: () => -size.w, autoAlpha: 0 }, from)
          .to(panel, { scale: diving ? CONFIG.zoomBig : CONFIG.zoomSmall, autoAlpha: 0, transformOrigin: () => focusOf(panel), duration: CONFIG.zoom, ease: 'power2.in' }, from)
          .fromTo(next, { scale: diving ? CONFIG.zoomSmall : CONFIG.zoomBig, autoAlpha: 0, transformOrigin: () => focusOf(next) },
            { scale: 1, autoAlpha: 1, duration: CONFIG.zoom * 0.7, ease: 'power2.out', immediateRender: false }, from + CONFIG.zoom * 0.42)
          .set(track, { x: shift(index + 1) })
          .set(next, { x: 0 });
      } else {
        const at = timeline.duration();
        timeline.to(track, { x: shift(index + 1), duration: CONFIG.slide });
        if (leave === 'jump' && traveller) jumps.push({ from: panel, to: next, index, start: at });
      }
    });

    // ---- the leap of the white mouse between two plinths ----
    jumps.forEach((jump) => {
      const state = { p: 0 };
      timeline.fromTo(state, { p: 0 }, {
        p: 1, duration: CONFIG.slide, ease: 'none',
        onUpdate() {
          if (!jump.a) jump.a = plinthMouse(jump.from);
          if (!jump.b) jump.b = plinthMouse(jump.to);
          const flying = state.p > 0.04 && state.p < 0.96 && Boolean(jump.a && jump.b);
          jump.from.classList.toggle('is-flying', flying);
          jump.to.classList.toggle('is-flying', flying);
          traveller.style.visibility = flying ? 'visible' : 'hidden';
          if (!flying) return;
          const x = Number(gsap.getProperty(track, 'x'));
          const ease = state.p * state.p * (3 - 2 * state.p);                       // leaves and lands softly
          const ax = jump.index * size.w + x + jump.a.x;                             // where it left from, on screen
          const bx = (jump.index + 1) * size.w + x + jump.b.x;                       // where it lands
          const left = ax + (bx - ax) * ease;
          const top = jump.a.y + (jump.b.y - jump.a.y) * ease - Math.sin(Math.PI * state.p) * size.h * CONFIG.jumpHeight;
          const width = jump.a.w + (jump.b.w - jump.a.w) * ease;
          gsap.set(traveller, { x: left, y: top, width, rotation: -26 * Math.cos(Math.PI * state.p) });
        },
      }, jump.start);
    });

    /** After a change of window size the places of the plinth mice are measured again at the next leap. */
    function forgetJumps() {
      jumps.forEach((jump) => { jump.a = null; jump.b = null; });
    }

    const trigger = window.ScrollTrigger.create({
      animation: timeline,
      trigger: pin,
      start: 'top top',
      end: () => `+=${Math.round(timeline.duration() * size.w * CONFIG.screens)}`,
      pin: true,
      scrub: CONFIG.scrub,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onRefreshInit: layout,
      onRefresh: forgetJumps,
      onToggle: (self) => { if (api && api.setPinned) api.setPinned(self.isActive); },
      onUpdate: (self) => {
        // light the dot of the panel we are on
        const time = self.progress * timeline.duration();
        let current = 0;
        labels.forEach((label, index) => { if (time >= label - 0.25) current = index; });
        dots.forEach((dot, index) => dot.classList.toggle('is-on', index === current));
      },
    });
    /** Scroll the page to one panel of this reel. */
    function goTo(index, immediate) {
      const label = labels[Math.max(0, Math.min(labels.length - 1, index))];
      const y = trigger.start + (label + CONFIG.hold * 0.4) / timeline.duration() * (trigger.end - trigger.start);
      if (window.__lenis) window.__lenis.scrollTo(y, { immediate: immediate !== false, force: true });
      else window.scrollTo(0, y);
      return y;
    }
    dots.forEach((dot, index) => dot.addEventListener('click', () => goTo(index, false)));

    return {
      id: reel.dataset.reel, reel, panels, timeline, trigger, labels, goTo, layout,
      kill() {
        trigger.kill(true);
        timeline.kill();
        gsap.set([track, traveller, ...panels].filter(Boolean), { clearProps: 'all' });
        panels.forEach((panel) => {
          panel.classList.remove('is-flying');
          const box = $('.reel__fit', panel);
          box.style.removeProperty('--fit-w');
          box.style.removeProperty('--fit-s');
          $$('[data-reveal-on-zoom]', panel).forEach((el) => gsap.set(el, { clearProps: 'all' }));
        });
        reel.style.removeProperty('--reel-w');
      },
    };
  }

  // ====================================================================================
  // 4. ALL THE REELS
  // ====================================================================================

  /** A link to a part that lives in a reel must scroll to its panel, not to where the part happens to be. */
  function onLink(event) {
    const link = event.target.closest && event.target.closest('a[href^="#"]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(link.getAttribute('href').slice(1));
    if (!target || !goTo(target, false)) return;
    event.preventDefault();
    event.stopPropagation();
    if (location.hash !== link.getAttribute('href')) history.pushState(null, '', link.getAttribute('href'));
  }

  /**
   * Scroll to the panel that holds an element (or to "reel/panel" names).
   * @param {HTMLElement|string} target   an element inside a panel, or 'brain/dopamine'
   * @param {boolean} immediate           false = glide there
   * @returns {boolean} true if the target is in a live reel
   */
  function goTo(target, immediate) {
    let panel = null;
    if (typeof target === 'string') {
      const [reelId, panelId] = target.split('/');
      const found = live.find((item) => item.id === reelId);
      panel = found && found.panels.find((p) => p.dataset.panel === panelId);
    } else panel = target.closest && target.closest('.reel__panel');
    const owner = panel && live.find((item) => item.panels.includes(panel));
    if (!owner) return false;
    owner.goTo(owner.panels.indexOf(panel), immediate);
    return true;
  }

  /**
   * Called by js/guide.js at the start of its own build, inside the ordered build of js/main.js.
   * @param {boolean} isDesktop
   * @param {object} api          helpers of js/main.js ({ setPinned })
   * @returns {function|undefined} cleanup, called when the layout changes
   */
  function build(isDesktop, api) {
    const guide = $('#guide');
    const gsap = window.gsap;
    if (!guide || !isDesktop || !gsap || !window.ScrollTrigger) return undefined;
    if (window.innerHeight < 700) return undefined;            // too low a window to hold a part: keep the page vertical
    const reels = $$('.reel[data-reel]', guide);
    if (!reels.length) return undefined;
    guide.classList.add('has-reels');
    reels.forEach((reel) => live.push(makeReel(reel, api)));
    document.addEventListener('click', onLink, true);
    window.__reels = live;
    return () => {
      document.removeEventListener('click', onLink, true);
      live.splice(0).forEach((item) => item.kill());
      guide.classList.remove('has-reels');
    };
  }

  window.GuideReels = { build, goTo, CONFIG };
}());
