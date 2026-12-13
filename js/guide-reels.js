/**
 * guide-reels.js - the field guide told as the journey of one white mouse: themes from top to
 *                  bottom, and inside a theme everything that goes together scrolls from left to right.
 *
 * READING GUIDE
 *   A "reel" is one theme. In index.html it is a few wrappers around parts that already exist
 *   (written by tools/patches/p80_reels.py and, for the schizophrenia acts, tools/build_acts.py):
 *
 *     .reel[data-reel]            the theme
 *       .reel__pin                what stays on screen while the theme plays
 *         .reel__track            the panels side by side
 *           .reel__panel[data-panel]   a part of the guide
 *             .reel__fit          the part itself, narrowed until it fits the height of the window
 *         .reel__mouse            the white mouse in mid-air between two screens
 *         .reel__guide            the small white mouse that walks with the reader
 *         .reel__dots             where we are in the theme
 *
 *   Without this script (phone, reduced motion, no JavaScript) the wrappers do nothing: the
 *   stylesheet gives them "display: contents" and the chapter reads from top to bottom as before.
 *
 *   On a desktop window js/guide.js calls GuideReels.build() from inside the ordered build of
 *   js/main.js (so that every pin is measured in page order). For each reel it creates ONE GSAP
 *   timeline driven by the scroll (ScrollTrigger, pin + scrub). The timeline goes from screen to
 *   screen ("stop"). Attributes of a panel say what happens:
 *
 *     data-leave="zoom-in"    the panel grows towards a focus and fades while the next one arrives
 *                             small and grows: we go INSIDE something (from the mouse to its synapses)
 *     data-leave="zoom-out"   the reverse: we step back (synapse -> circuit -> the animal)
 *     data-leave="jump"       a slide during which the white mouse leaps to the next screen
 *     (nothing)               a slide: the track moves one screen to the left
 *     data-span="2" data-parts="<selector>" data-inner-leave="jump"
 *                             the panel is two screens wide; its two parts are two stops
 *     data-steps="4" data-step-controls="<selector of 4 buttons>"
 *                             the panel stays for four lengths of scroll and the script presses the
 *                             first, second... button (the mouse stops at each station of the cycle)
 *
 *   Scenes inside the panels start by themselves when they come into view (they all use
 *   IntersectionObserver, which follows the track).
 *
 *   The mouse as a character:
 *     - it leaps between two screens (the place it leaves and the place it lands are the mice
 *       already drawn there, see anchorOf);
 *     - it rides the ring of the addiction cycle in place of the marble (ride);
 *     - it stands by the jars and rides the cart of "when a drug cuts in" (dress);
 *     - a small one hops in the corner of every reel while the parts go by.
 *
 *   window.GuideReels = { build, goTo, CONFIG }; window.__reels lists the live reels for the tests.
 */
(function () {
  'use strict';

  // ====================================================================================
  // 1. PARAMETERS
  // ====================================================================================
  const CONFIG = {
    compactUnit: 0.75,        // on a phone one unit of the timeline is this share of the window HEIGHT (if larger than its width)
    tallRest: 0.5,            // a screen read by scrolling down rests this long at its bottom before leaving
    swipe: 60,                // a sideways swipe of this many pixels goes to the next or the previous screen
    rebuild: 0.2,             // the reels are built again when a screen grows or shrinks by this share of the window height
    scrub: 0.38,               // seconds the picture takes to catch up with the scroll
    screens: 0.85,            // scroll needed for one unit of the timeline, in window widths
    hold: 0.45,               // a screen stays still this long (timeline units) before leaving
    stepHold: 0.8,            // a panel with steps gives each step this much
    slide: 1,                 // length of a slide
    zoom: 0.9,                // length of a zoom
    back: 1.15,               // length of a "return": a picture of one screen shrinks back to its place in the next (the brain into the head)
    // where the brain is in each picture of the standing mouse: its middle (shares of the width and of the
    // height of the picture) and its width (share of the width). The mouse may have changed pose.
    head: { neutral: { x: 0.745, y: 0.43, w: 0.2 }, perk: { x: 0.755, y: 0.36, w: 0.2 }, sad: { x: 0.755, y: 0.43, w: 0.2 } },
    backSwap: 0.08,           // share of a return during which the travelling picture takes over from the one of the screen
    backFade: 0.2,            // share of a return during which the rest of the screen fades away
    backShow: [0.62, 0.92],   // the next screen appears between these shares of a return (earlier it would be hugely enlarged)
    backLand: 0.66,           // from this share on the picture has landed and melts into its place
    reveal: 0.28,             // before a dive: what is inside appears during this long (the brain in the head)
    revealHold: 0.14,         // and is left to be seen this long before the dive starts
    zoomBig: 3.2,             // how large a panel grows when we dive into it
    // where a zoom is centred in a panel that has no [data-focus]: an element of the panel and a point in it
    // (shares of its width and height). The circuit: the midbrain marker of the map (39.26, 35.99 in the 100 x 64
    // box of js/guide.js), so that stepping back from the two synapses lands on the midbrain they belong to.
    focus: { circuit: { within: '.guide__map', at: [0.3926, 0.5623] } },
    zoomSmall: 0.32,          // how small the next panel starts
    zoomInto: 0.07,           // stepping back: how small the panel we leave becomes, at the focus of the next one
    minWidth: 0.6,            // a part may be narrowed to this share of the window before it is scaled
    minScale: 0.74,           // and never scaled below this
    jumpHeight: 0.2,          // height of the leap, in window heights
    takeOff: 0.05,            // the mouse leaves its screen at this share of the slide
    landing: 0.97,            // and lands on the next one at this share
    hops: 3,                  // hops of the little guide during one slide
    hopHeight: 0.035,         // height of a hop, in window heights
    mouseFiles: ['stage-mouse', 'brake-rider', 'brake-cart-only'],   // pictures of the mouse (or of its cart) drawn by the scenes
    sprites: {                // the white mouse and its cart (Blender renders)
      right: './assets/img/art/stage-mouse-perk.webp',
      left: './assets/img/art/stage-mouse-perk-left.webp',
      cart: './assets/img/art/brake-rider.webp',
      cartLeft: './assets/img/art/brake-rider-left.webp',
    },
    seat: { x: 0.36, w: 0.64 },   // where the mouse sits in the picture of the cart (shares of its width)
    rider: {                  // the cart on the ring of the cycle
      marker: '[data-cycle-marker]',
      width: 126, height: 85,   // its size, in units of the drawing of the ring
      sleepers: 60,             // sleepers of the railroad
      gauge: 9,                 // half the distance between the two rails
      lap: 18,                  // seconds for one turn
      rest: 5,                  // seconds the ride waits after the reader picks a station
    },
  };

  const $ = (selector, scope) => (scope || document).querySelector(selector);
  const $$ = (selector, scope) => Array.from((scope || document).querySelectorAll(selector));
  const hrefOf = (image) => image.getAttribute('href') || image.getAttribute('xlink:href') || '';
  const live = [];            // the reels that are running

  // ====================================================================================
  // 2. FITTING A PART IN ONE SCREEN
  // ====================================================================================

  /**
   * Give a part the widest width at which it is not taller than the room it has; if even the
   * narrowest width is too tall, scale it down a little.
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
      [0.72, 0.86, 1].forEach((share) => {         // a wider part is often shorter: keep the best scale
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
   */
  function makeReel(reel, api, compact) {
    const gsap = window.gsap;
    const pin = $('.reel__pin', reel);
    const track = $('.reel__track', reel);
    const panels = $$('.reel__panel', track);
    const traveller = $('.reel__mouse', reel);
    const guide = $('.reel__guide', reel);
    const dots = $$('.reel__dot', reel);
    const size = { w: 0, h: 0 };
    /** Scroll, in pixels, for one unit of the timeline. */
    const perUnit = () => (compact ? Math.max(size.w, size.h * CONFIG.compactUnit) : size.w) * CONFIG.screens;

    // ---- the screens ("stops"): a panel is one, or several when it spans more than one screen ----
    const stops = [];
    panels.forEach((panel) => {
      const span = Math.max(1, Number(panel.dataset.span || 1));
      const parts = span > 1 && panel.dataset.parts ? $$(panel.dataset.parts, panel) : [];
      panel.style.setProperty('--span', String(span));
      for (let k = 0; k < span; k += 1) {
        stops.push({
          panel, scope: parts[k] || panel, name: span > 1 ? `${panel.dataset.panel}-${k + 1}` : panel.dataset.panel,
          leave: k < span - 1 ? (panel.dataset.innerLeave || 'slide') : (panel.dataset.leave || 'slide'),
          steps: span === 1 ? Number(panel.dataset.steps || 0) : 0,
          column: k,          // which screen of its panel it is
          over: 0,            // pixels of this screen that do not fit in the window (read by scrolling down inside it)
        });
      }
    });

    /** Measure the window and fit every part. Runs before ScrollTrigger measures the page. */
    function layout() {
      size.w = pin.clientWidth;
      size.h = pin.clientHeight;
      reel.style.setProperty('--reel-w', `${size.w}px`);
      const style = getComputedStyle(panels[0]);
      const roomW = size.w - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const roomH = size.h - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const slack = compact ? 4 : parseFloat(style.paddingBottom);
      panels.forEach((panel) => {
        const box = $('.reel__fit', panel);
        const mine = stops.filter((stop) => stop.panel === panel);
        panel.classList.remove('is-tall');
        if (mine.length > 1) {                                 // several screens: its own stylesheet rules lay it out
          box.style.setProperty('--fit-w', `${Math.round(roomW)}px`);
          box.style.setProperty('--fit-s', '1');
          box.style.setProperty('--room-h', `${Math.round(roomH)}px`);
          const heights = columnHeights(box, mine.length);
          mine.forEach((stop, k) => { stop.over = Math.max(0, Math.round(heights[k] - roomH)); });
        } else {
          if (compact) {                                       // a phone: full width, never scaled; what is too tall scrolls
            box.style.setProperty('--fit-w', `${Math.round(roomW)}px`);
            box.style.setProperty('--fit-s', '1');
          } else fit(box, roomW, roomH);
          const scale = Number(box.style.getPropertyValue('--fit-s') || 1);
          mine[0].over = Math.max(0, Math.round(box.offsetHeight * scale - roomH));
        }
        // a part may run a little into the empty band at the bottom of the window; beyond that it is "tall":
        // it starts at the top of the window and is read by scrolling down inside its screen
        if (mine.some((stop) => stop.over > slack)) panel.classList.add('is-tall');
        else mine.forEach((stop) => { stop.over = 0; });
      });
    }

    /**
     * A panel of several screens is one grid whose columns are one window wide: the height of each
     * column, from the top of the grid. Offsets are used: they ignore the transforms of the reel.
     */
    function columnHeights(box, count) {
      const items = [];
      const collect = (parent) => Array.from(parent.children).forEach((child) => {
        if (getComputedStyle(child).display === 'contents') collect(child); else items.push(child);
      });
      collect(box.firstElementChild || box);
      if (!items.length) return new Array(count).fill(0);
      const left = Math.min(...items.map((item) => item.offsetLeft));
      const top = Math.min(...items.map((item) => item.offsetTop));
      const heights = new Array(count).fill(0);
      items.forEach((item) => {
        const k = Math.max(0, Math.min(count - 1, Math.floor((item.offsetLeft - left + 2) / size.w)));
        heights[k] = Math.max(heights[k], item.offsetTop + item.offsetHeight - top);
      });
      return heights;
    }
    layout();

    /**
     * Where the mouse of a screen is drawn, measured from the left and top of the track:
     * { x, y, w, h }, or null if the scene has not drawn it yet. The element found is tagged so
     * that the stylesheet can hide it during a leap.
     */
    function anchorOf(scope) {
      const frame = track.getBoundingClientRect();
      const mine = $('[data-mouse-anchor]', scope);               // a mouse put there by this script
      const drawn = $$('image', scope).filter((item) => CONFIG.mouseFiles.some((file) => hrefOf(item).includes(file)));
      let best = null;
      const measure = (element, tag, kind) => {
        tag.classList.add('reel-plinth-mouse');
        const box = element.getBoundingClientRect();
        if (box.width && (!best || box.width > best.w)) best = { x: box.left - frame.left, y: box.top - frame.top, w: box.width, h: box.height, kind, element };
      };
      if (mine) measure(mine, mine, 'mouse');
      else drawn.forEach((image) => {
        const plinth = hrefOf(image).includes('stage-mouse');     // a scene keeps one picture per pose in one group
        measure(image, plinth ? image.parentNode : image, plinth ? 'mouse' : 'cart');
      });
      return best;
    }

    /** Focus of a zoom: the middle of [data-focus] inside the panel, as a transform origin. */
    function focusOf(panel) {
      const named = CONFIG.focus[panel.dataset.panel];
      const target = named ? $(named.within, panel) : $('[data-focus]', panel);
      if (!target) return '50% 50%';
      const [fx, fy] = named ? named.at : [0.5, 0.5];
      const box = target.getBoundingClientRect();
      const frame = panel.getBoundingClientRect();
      return `${((box.left + box.width * fx - frame.left) / frame.width * 100).toFixed(1)}% ${((box.top + box.height * fy - frame.top) / frame.height * 100).toFixed(1)}%`;
    }

    const carried = $('.reel__brain', reel);         // the picture that travels during a "return"

    /** The box of an element inside its panel, whatever scale the panel has at this moment. */
    function boxIn(element, panel) {
      const box = element.getBoundingClientRect();
      const frame = panel.getBoundingClientRect();
      const scale = frame.width / panel.offsetWidth || 1;
      return { x: (box.left - frame.left) / scale, y: (box.top - frame.top) / scale, w: box.width / scale, h: box.height / scale };
    }

    /** One step of a "return" (see the timeline): p from 0 (this screen) to 1 (the next one). */
    function comeBack(stop, next, source, p) {
      const settle = (panel, alpha) => gsap.set(panel, { scale: 1, autoAlpha: alpha, force3D: 'auto' });
      // the picture of the mouse that is shown now (a scene keeps one picture per pose, one visible)
      const poses = $$('image', next.scope).filter((image) => hrefOf(image).includes('stage-mouse'));
      const mouse = poses.find((image) => Number(getComputedStyle(image).opacity) > 0.5) || poses[0];
      const pose = mouse ? Object.keys(CONFIG.head).find((key) => hrefOf(mouse).includes(`stage-mouse-${key}`)) || 'neutral' : 'neutral';
      const head = CONFIG.head[pose];
      if (p <= 0 || p >= 1 || !source || !mouse) {         // before, after, or nothing to carry: plain screens
        settle(stop.panel, p >= 1 ? 0 : 1);
        settle(next.panel, p >= 1 ? 1 : 0);
        gsap.set(carried, { autoAlpha: 0 });
        if (source) source.style.opacity = '';
        return;
      }
      // where the picture is now (this panel may have been moved up on a phone), and where it must land
      const from = boxIn(source, stop.panel);
      from.y += Number(gsap.getProperty(stop.panel, 'y')) || 0;
      const body = boxIn(mouse, next.panel);
      const land = { x: body.x + body.w * head.x, y: body.y + body.h * head.y };
      const small = Math.min(0.9, body.w * head.w / from.w);                   // the picture ends this many times smaller
      const centre = { x: from.x + from.w / 2, y: from.y + from.h / 2 };
      // the fixed point of the pull-back: the point from which `centre`, brought `small` times closer, falls on `land`
      const pole = { x: (land.x - small * centre.x) / (1 - small), y: (land.y - small * centre.y) / (1 - small) };
      const ease = p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p);
      const scale = 1 + (small - 1) * ease;                                    // of the picture; the next screen has scale / small
      const between = (a, b) => Math.max(0, Math.min(1, (p - a) / (b - a)));
      source.style.opacity = String(1 - between(0, CONFIG.backSwap));          // the travelling copy takes its place
      gsap.set(stop.panel, { scale: 1, autoAlpha: 1 - between(0, CONFIG.backFade) });
      // force3D off: the browser draws the enlarged screen afresh instead of stretching a cached picture of it
      gsap.set(next.panel, { scale: scale / small, transformOrigin: `${pole.x.toFixed(1)}px ${pole.y.toFixed(1)}px`, autoAlpha: between(CONFIG.backShow[0], CONFIG.backShow[1]), force3D: false });
      const width = from.w * scale;
      gsap.set(carried, {
        x: pole.x + (centre.x - pole.x) * scale - width / 2, y: pole.y + (centre.y - pole.y) * scale - width * from.h / from.w / 2,
        // it sinks into the head: it starts to melt before it arrives, and is gone when the screen is whole
        width, height: width * from.h / from.w, scaleX: -1, autoAlpha: 1 - between(CONFIG.backLand, 0.98),
      });
    }

    const labels = [];
    let shown = 0;                 // the screen the reader is on
    const steps = [];
    const jumps = [];
    const timeline = gsap.timeline({ defaults: { ease: 'none' } });
    const shift = (index) => () => -index * size.w;           // read again at every refresh

    stops.forEach((stop, index) => {
      labels.push(timeline.duration());
      timeline.addLabel(`stop-${index}`);
      if (stop.steps) steps.push({ count: stop.steps, start: timeline.duration(), controls: $$(stop.panel.dataset.stepControls, stop.panel), current: -1 });
      timeline.to({}, { duration: stop.steps ? stop.steps * CONFIG.stepHold : CONFIG.hold });    // the screen stays still for a while
      stop.built = stop.over;
      if (stop.over > 0) {
        // too tall for the window (a phone, a low window): the reader scrolls down inside it, at the speed of
        // the scroll, before it leaves sideways
        timeline.to(stop.panel, { y: () => -stop.over, duration: stop.over / perUnit() });
        timeline.to({}, { duration: CONFIG.tallRest });
      }
      const next = stops[index + 1];
      if (!next) return;
      if (stop.leave === 'return' && next.panel !== stop.panel && carried) {
        // One pull-back of the camera: the picture of this screen (the brain) shrinks to the place it has in
        // the next screen (the head of the mouse) while that screen appears around it, enlarged by the very
        // same factor about the very same point. The picture therefore stays ON its place all the way.
        const at = timeline.duration();
        const state = { p: 0 };
        const source = $(stop.panel.dataset.returnFrom, stop.panel);
        timeline.set(next.panel, { x: () => -size.w, autoAlpha: 0 }, at);
        timeline.fromTo(state, { p: 0 }, {
          p: 1, duration: CONFIG.back, ease: 'none',
          onUpdate() { comeBack(stop, next, source, state.p); },
        }, at);
        timeline.set(track, { x: shift(index + 1) }).set(next.panel, { x: 0 });
        return;
      }
      const zooming = (stop.leave === 'zoom-in' || stop.leave === 'zoom-out') && next.panel !== stop.panel;
      if (zooming) {
        // The next panel is laid over this one for the time of the zoom, so that the two are seen
        // together: one grows and fades while the other arrives. When it is over, the track takes
        // one step and the panel goes back to its own place: nothing moves on screen.
        const diving = stop.leave === 'zoom-in';
        const at = timeline.duration();
        const reveal = $('[data-reveal-on-zoom]', stop.panel);  // something that appears as we dive (the brain in the head)
        if (reveal) timeline.fromTo(reveal, { autoAlpha: 0 }, { autoAlpha: 1, duration: CONFIG.reveal, ease: 'power1.inOut' }, at);
        const from = at + (reveal ? CONFIG.reveal + CONFIG.revealHold : 0);
        timeline
          .set(next.panel, { x: () => -size.w, autoAlpha: 0 }, from)
          .set(next.panel, { transformOrigin: () => focusOf(next.panel) }, from);     // measured when the zoom starts, not when the page is built
        if (diving) {
          timeline.to(stop.panel, { scale: CONFIG.zoomBig, autoAlpha: 0, transformOrigin: () => focusOf(stop.panel), duration: CONFIG.zoom, ease: 'power2.in' }, from);
        } else {
          // Stepping back: the panel we leave shrinks INTO the focus of the next one (the two synapses into the
          // midbrain of the map). It is steered at every frame towards where that focus is on screen at that
          // moment, because the next panel is itself still settling; it only fades at the end.
          const state = { p: 0 };
          const place = () => {
            const named = CONFIG.focus[next.panel.dataset.panel];
            const target = named ? $(named.within, next.panel) : $('[data-focus]', next.panel);
            gsap.set(stop.panel, { x: 0, y: 0, scale: 1, transformOrigin: '50% 50%' });
            if (!target || state.p === 0) return;
            const [fx, fy] = named ? named.at : [0.5, 0.5];
            const box = target.getBoundingClientRect();
            const frame = stop.panel.getBoundingClientRect();
            const k = gsap.parseEase('power2.inOut')(state.p);
            gsap.set(stop.panel, {
              x: (box.left + box.width * fx - (frame.left + frame.width / 2)) * k,
              y: (box.top + box.height * fy - (frame.top + frame.height / 2)) * k,
              scale: 1 + (CONFIG.zoomInto - 1) * k,
            });
          };
          timeline
            .to(state, { p: 1, duration: CONFIG.zoom, ease: 'none', onUpdate: place }, from)
            .to(stop.panel, { autoAlpha: 0, duration: CONFIG.zoom * 0.35, ease: 'power1.in' }, from + CONFIG.zoom * 0.65);
        }
        timeline
          .fromTo(next.panel, { scale: diving ? CONFIG.zoomSmall : CONFIG.zoomBig, autoAlpha: 0 },
            { scale: 1, autoAlpha: 1, duration: CONFIG.zoom * 0.7, ease: 'power2.out', immediateRender: false }, from + CONFIG.zoom * 0.42)
          .set(track, { x: shift(index + 1) })
          .set(next.panel, { x: 0 });
        return;
      }
      const at = timeline.duration();
      timeline.to(track, { x: shift(index + 1), duration: CONFIG.slide });
      // two screens of ONE panel: the next one is read from its top again
      if (next.panel === stop.panel && stop.over > 0) timeline.to(stop.panel, { y: 0, duration: CONFIG.slide }, at);
      if (stop.leave === 'jump' && traveller) jumps.push({ from: stop.scope, to: next.scope, start: at, a: null, b: null });
      else if (guide) {
        // the little guide walks with the reader: it hops on the spot while the parts go by
        const walk = { p: 0 };
        timeline.fromTo(walk, { p: 0 }, {
          p: 1, duration: CONFIG.slide, ease: 'none',
          onUpdate() {
            const hop = Math.abs(Math.sin(Math.PI * CONFIG.hops * walk.p));
            gsap.set(guide, { y: -hop * size.h * CONFIG.hopHeight, rotation: -7 * hop });
          },
        }, at);
      }
    });

    // ---- the leap of the white mouse between two screens ----
    jumps.forEach((jump) => {
      const state = { p: 0 };
      timeline.fromTo(state, { p: 0 }, {
        p: 1, duration: CONFIG.slide, ease: 'none',
        onUpdate() {
          jump.a = anchorOf(jump.from) || jump.a;               // the scenes draw their mouse when they wake up; a tall screen moves
          jump.b = anchorOf(jump.to) || jump.b;                 // the place of landing may move (the cart on the ring)
          // ONE mouse: once it has taken off, the screen it left has no mouse any more, and the screen
          // it is going to has none until it lands there
          const known = Boolean(jump.a && jump.b);
          const gone = known && state.p > CONFIG.takeOff;
          const landed = state.p >= CONFIG.landing;
          const flying = gone && !landed;
          const cartFlies = known && jump.a.kind === 'cart';     // the cart leaves with its mouse
          const ontoCart = known && !cartFlies && jump.b.kind === 'cart';
          jump.from.classList.toggle('is-flying', gone);
          if (ontoCart) {
            // an empty cart waits for the mouse: its picture is swapped until the mouse sits on it
            const image = jump.b.element;
            const wanted = state.p > 0 && !landed ? image.getAttribute('data-empty-href') : CONFIG.sprites.cart;
            if (wanted && image.getAttribute('href') !== wanted) image.setAttribute('href', wanted);
          } else jump.to.classList.toggle('is-flying', known && state.p > 0 && !landed);
          const sprite = cartFlies ? CONFIG.sprites.cart : CONFIG.sprites.right;
          if (traveller.getAttribute('src') !== sprite) traveller.setAttribute('src', sprite);
          traveller.style.visibility = flying ? 'visible' : 'hidden';
          if (guide) guide.style.visibility = flying ? 'hidden' : 'visible';
          if (!flying) return;
          // the mouse lands on the SEAT of the cart, at its own size: not on the whole picture of the cart
          const b = ontoCart ? { x: jump.b.x + jump.b.w * CONFIG.seat.x, y: jump.b.y, w: jump.b.w * CONFIG.seat.w } : jump.b;
          if (!flying) return;
          const x = Number(gsap.getProperty(track, 'x'));
          const t = Math.min(1, (state.p - CONFIG.takeOff) / (CONFIG.landing - CONFIG.takeOff));   // the leap itself, 0 to 1
          const ease = t * t * (3 - 2 * t);                                         // leaves and lands softly, exactly on the two mice
          const left = jump.a.x + (b.x - jump.a.x) * ease + x;
          const top = jump.a.y + (b.y - jump.a.y) * ease - Math.sin(Math.PI * t) * size.h * CONFIG.jumpHeight;
          const width = jump.a.w + (b.w - jump.a.w) * ease;
          gsap.set(traveller, { x: left, y: top, width, rotation: -26 * Math.cos(Math.PI * t) * Math.sin(Math.PI * t) * 2 });
        },
      }, jump.start);
    });

    const trigger = window.ScrollTrigger.create({
      animation: timeline,
      trigger: pin,
      start: 'top top',
      end: () => `+=${Math.round(timeline.duration() * perUnit())}`,
      pin: true,
      scrub: CONFIG.scrub,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onRefreshInit: layout,
      onRefresh: () => jumps.forEach((jump) => { jump.a = null; jump.b = null; }),   // measured again at the next leap
      onToggle: (self) => { if (api && api.setPinned) api.setPinned(self.isActive); },
      onUpdate: (self) => {
        const time = self.progress * timeline.duration();
        let current = 0;
        labels.forEach((label, index) => { if (time >= label - 0.25) current = index; });
        shown = current;
        dots.forEach((dot, index) => dot.classList.toggle('is-on', index === current));
        // a panel with steps: press the button of the step the scroll has reached
        steps.forEach((item) => {
          if (time < item.start - 0.05 || time > item.start + item.count * CONFIG.stepHold + 0.05) { item.current = -1; return; }
          const now = Math.max(0, Math.min(item.count - 1, Math.floor((time - item.start) / CONFIG.stepHold)));
          if (now === item.current) return;
          item.current = now;
          if (item.controls[now]) item.controls[now].click();
        });
      },
    });

    /** Scroll the page to one screen of this reel. */
    function goTo(index, immediate) {
      const label = labels[Math.max(0, Math.min(labels.length - 1, index))];
      const y = trigger.start + (label + CONFIG.hold * 0.4) / timeline.duration() * (trigger.end - trigger.start);
      if (window.__lenis) window.__lenis.scrollTo(y, { immediate: immediate !== false, force: true });
      else window.scrollTo({ top: y, behavior: immediate === false ? 'smooth' : 'auto' });
      return y;
    }
    dots.forEach((dot, index) => dot.addEventListener('click', () => goTo(index, false)));

    // ---- a finger that swipes sideways goes to the next or the previous screen (a tap stays a tap) ----
    const touch = { x: 0, y: 0, on: false };
    /** True if the finger is on something that itself moves sideways (a picture that scrolls, a slider). */
    const sideways = (target) => {
      for (let node = target; node && node !== pin; node = node.parentElement) {
        if (node.matches && node.matches('input, select, textarea')) return true;
        if (node.scrollWidth > node.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(node).overflowX)) return true;
      }
      return false;
    };
    const onTouchStart = (event) => {
      touch.on = event.touches.length === 1 && !sideways(event.target);
      if (touch.on) { touch.x = event.touches[0].clientX; touch.y = event.touches[0].clientY; }
    };
    const onTouchEnd = (event) => {
      if (!touch.on || !event.changedTouches.length) return;
      touch.on = false;
      const dx = event.changedTouches[0].clientX - touch.x;
      const dy = event.changedTouches[0].clientY - touch.y;
      if (Math.abs(dx) < CONFIG.swipe || Math.abs(dx) < 1.6 * Math.abs(dy)) return;
      const target = shown + (dx < 0 ? 1 : -1);
      if (target >= 0 && target < stops.length && trigger.isActive) goTo(target, false);
    };
    pin.addEventListener('touchstart', onTouchStart, { passive: true });
    pin.addEventListener('touchend', onTouchEnd, { passive: true });

    return {
      id: reel.dataset.reel, reel, panels, stops, names: stops.map((stop) => stop.name), timeline, trigger, labels, goTo, layout,
      /** The screen that holds an element, or -1. */
      stopOf(element) {
        let found = stops.findIndex((stop) => stop.scope !== stop.panel && stop.scope.contains(element));
        if (found < 0) found = stops.findIndex((stop) => stop.panel.contains(element));
        return found;
      },
      /** True when a screen is no longer as tall as when the timeline was built (rotation, resized window). */
      stale() {
        return stops.some((stop) => Math.abs(stop.over - stop.built) > size.h * CONFIG.rebuild || (stop.over > 0) !== (stop.built > 0));
      },
      kill() {
        pin.removeEventListener('touchstart', onTouchStart);
        pin.removeEventListener('touchend', onTouchEnd);
        trigger.kill(true);
        timeline.kill();
        gsap.set([track, traveller, guide, carried, ...panels].filter(Boolean), { clearProps: 'all' });
        stops.forEach((stop) => stop.scope.classList.remove('is-flying'));
        panels.forEach((panel) => {
          panel.classList.remove('is-tall');
          panel.style.removeProperty('--span');
          const box = $('.reel__fit', panel);
          ['--fit-w', '--fit-s', '--room-h'].forEach((name) => box.style.removeProperty(name));
          $$('[data-reveal-on-zoom]', panel).forEach((el) => gsap.set(el, { clearProps: 'all' }));
          if (panel.dataset.returnFrom) $$(panel.dataset.returnFrom, panel).forEach((el) => { el.style.opacity = ''; });
        });
        reel.style.removeProperty('--reel-w');
      },
    };
  }

  // ====================================================================================
  // 4. THE MOUSE IN THE SCENES OF ADDICTION
  // ====================================================================================

  /**
   * The ring of the addiction cycle becomes a railroad that the mouse rides on its cart, round
   * and round. js/guide.js owns the ring (class CycleRing, window.__guide.ring): its marble is
   * dressed as the cart, rails and sleepers are drawn along its route, and its `progress` is
   * turned without end; each time the cart passes a station, that station is selected.
   * A click on a station still takes the cart there (the ring does it); the ride resumes after.
   * @returns {function} undo
   */
  function ride() {
    const gsap = window.gsap;
    const R = CONFIG.rider;
    const ring = window.__guide && window.__guide.ring;
    const marker = $(R.marker);
    if (!ring || !marker || ring.still) return () => {};
    const svg = marker.ownerSVGElement;
    const keys = ['href', 'x', 'y', 'width', 'height'];
    const before = Object.fromEntries(keys.map((key) => [key, marker.getAttribute(key)]));

    // ---- rails and sleepers along the route ----
    const rails = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    rails.setAttribute('class', 'reel-rails');
    const at = (fraction) => ring.onPicture(ring.path.getPointAtLength((((fraction % 1) + 1) % 1) * ring.length));
    const inner = [];
    const outer = [];
    let sleepers = '';
    for (let i = 0; i <= R.sleepers; i += 1) {
      const p = at(i / R.sleepers);
      const q = at(i / R.sleepers + 0.004);
      const length = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const nx = -(q.y - p.y) / length;
      const ny = (q.x - p.x) / length;
      inner.push(`${(p.x - nx * R.gauge).toFixed(1)} ${(p.y - ny * R.gauge * 0.6).toFixed(1)}`);
      outer.push(`${(p.x + nx * R.gauge).toFixed(1)} ${(p.y + ny * R.gauge * 0.6).toFixed(1)}`);
      sleepers += `M${(p.x - nx * R.gauge * 1.5).toFixed(1)} ${(p.y - ny * R.gauge * 0.9).toFixed(1)}L${(p.x + nx * R.gauge * 1.5).toFixed(1)} ${(p.y + ny * R.gauge * 0.9).toFixed(1)}`;
    }
    rails.innerHTML = `<path class="reel-rails__sleepers" d="${sleepers}"/><path class="reel-rails__rail" d="M${inner.join('L')}Z"/><path class="reel-rails__rail" d="M${outer.join('L')}Z"/>`;
    svg.insertBefore(rails, marker);

    // ---- the marble becomes the cart with the mouse ----
    let heading = 'right';
    const dress = () => {
      marker.setAttribute('href', CONFIG.sprites[heading === 'right' ? 'cart' : 'cartLeft']);
      marker.setAttribute('width', R.width);
      marker.setAttribute('height', R.height);
      marker.setAttribute('x', -R.width / 2);
      marker.setAttribute('y', -R.height * 0.9);                           // its wheels on the rails
    };
    dress();

    // ---- round and round ----
    let lastX = at(ring.progress).x;
    const turn = () => {
      ring.put();
      const now = at(ring.progress);
      if (Math.abs(now.x - lastX) > 0.8) {                                  // it looks where it goes
        const next = now.x > lastX ? 'right' : 'left';
        lastX = now.x;
        if (next !== heading) { heading = next; dress(); }
      }
      // the station it has just passed
      const place = ((ring.progress % 1) + 1) % 1;
      let station = ring.stops.length - 1;
      ring.stops.forEach((stop, index) => { if (place >= stop - 0.012) station = index; });
      if (place < ring.stops[0] - 0.012) station = ring.stops.length - 1;
      if (station !== ring.station) ring.select(station, true);
    };
    let loop = null;
    const start = () => {
      if (loop) loop.kill();
      if (ring.move) ring.move.kill();
      if (ring.call) ring.call.kill();
      ring.held = true;                                                    // the ring no longer tours by itself
      loop = gsap.to(ring, { progress: ring.progress + 1000, duration: 1000 * R.lap, ease: 'none', onUpdate: turn });
      loop.paused(!visible);
    };
    // a click on a station: the ring takes the cart there; the ride resumes a moment later
    let resume = null;
    const onPick = () => {
      if (loop) { loop.kill(); loop = null; }
      if (resume) resume.kill();
      resume = gsap.delayedCall(R.rest, start);
    };
    ring.buttons.forEach((button) => button.addEventListener('click', onPick));
    const watching = new MutationObserver(() => { if (!loop) { const now = at(ring.progress); const next = now.x >= lastX ? 'right' : 'left'; lastX = now.x; if (next !== heading) { heading = next; dress(); } } });
    watching.observe(marker, { attributes: true, attributeFilter: ['transform'] });
    let visible = false;
    const seen = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      if (loop) loop.paused(!visible);
    }, { threshold: 0.2 });
    seen.observe(svg);
    start();
    return () => {
      if (loop) loop.kill();
      if (resume) resume.kill();
      seen.disconnect();
      watching.disconnect();
      ring.buttons.forEach((button) => button.removeEventListener('click', onPick));
      rails.remove();
      keys.forEach((key) => { if (before[key] !== null) marker.setAttribute(key, before[key]); });
    };
  }

  // ====================================================================================
  // 5. ALL THE REELS
  // ====================================================================================

  /** A link to a part that lives in a reel must scroll to its screen, not to where the part happens to be. */
  function onLink(event) {
    const link = event.target.closest && event.target.closest('a[href^="#"]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (link.matches('[data-station], [data-factor]')) return;      // controls of a scene, not links to follow
    const target = document.getElementById(link.getAttribute('href').slice(1));
    if (!target || (link.closest('.reel__panel') && link.closest('.reel__panel') === target.closest('.reel__panel'))) return;
    if (!goTo(target, false)) return;
    event.preventDefault();
    event.stopPropagation();
    if (location.hash !== link.getAttribute('href')) history.pushState(null, '', link.getAttribute('href'));
  }

  /**
   * Scroll to the screen that holds an element (or to "reel/screen" names such as 'brain/dopamine').
   * @returns {boolean} true if the target is in a live reel
   */
  function goTo(target, immediate) {
    if (typeof target === 'string') {
      const [reelId, name] = target.split('/');
      const owner = live.find((item) => item.id === reelId);
      const index = owner ? owner.names.indexOf(name) : -1;
      if (index < 0) return false;
      owner.goTo(index, immediate);
      return true;
    }
    if (!target || !target.closest || !target.closest('.reel__panel')) return false;
    for (const owner of live) {
      const index = owner.stopOf(target);
      if (index >= 0) { owner.goTo(index, immediate); return true; }
    }
    return false;
  }

  /**
   * Called by js/guide.js at the start of its own build, inside the ordered build of js/main.js.
   * @param {boolean} isDesktop   false on a phone or in a narrow window: full-width screens that scroll inside themselves
   * @param {object} api          helpers of js/main.js ({ setPinned })
   * @returns {function|undefined} cleanup, called when the layout changes
   */
  function build(isDesktop, api) {
    const guide = $('#guide');
    const gsap = window.gsap;
    const ScrollTrigger = window.ScrollTrigger;
    if (!guide || !gsap || !ScrollTrigger) return undefined;
    const reels = $$('.reel[data-reel]', guide);
    if (!reels.length) return undefined;
    const compact = !isDesktop;                                       // a phone or a narrow window
    guide.classList.add('has-reels');
    guide.classList.toggle('reels-compact', compact);
    if (compact) ScrollTrigger.config({ ignoreMobileResize: true });  // the address bar that comes and goes must not rebuild the page
    reels.forEach((reel) => live.push(makeReel(reel, api, compact)));

    // A rotated phone or a resized window can make a screen much taller or shorter than when its
    // timeline was built: the reels are then built again, in the order of the page.
    let again = 0;
    const onRefresh = () => {
      if (again || !live.some((item) => item.stale())) return;
      again = window.setTimeout(() => {
        // js/main.js creates every ScrollTrigger of the page in a chosen order (a chapter's colour change
        // comes AFTER the pinned scenes it holds, so that it counts their length). The new reels take the
        // exact places of the old ones in that order: sorting by position would put them after their chapter.
        const order = new Map();
        ScrollTrigger.getAll().forEach((item, index) => order.set(item, index));
        const places = live.map((item) => order.get(item.trigger));
        live.splice(0).forEach((item) => item.kill());
        reels.forEach((reel) => live.push(makeReel(reel, api, compact)));
        live.forEach((item, index) => order.set(item.trigger, places[index]));
        ScrollTrigger.sort((one, two) => (order.has(one) ? order.get(one) : 1e9) - (order.has(two) ? order.get(two) : 1e9));
        ScrollTrigger.refresh();
        again = 0;
        window.__reelsRebuilt = (window.__reelsRebuilt || 0) + 1;      // for the tests
      }, 60);
    };
    ScrollTrigger.addEventListener('refresh', onRefresh);

    // the scenes draw their toys a moment after the page is built: dress them then
    let undo = [];
    const later = window.setTimeout(() => { undo = [ride()]; }, 1800);
    document.addEventListener('click', onLink, true);
    window.__reels = live;
    return () => {
      ScrollTrigger.removeEventListener('refresh', onRefresh);
      window.clearTimeout(again);
      document.removeEventListener('click', onLink, true);
      window.clearTimeout(later);
      undo.forEach((fn) => fn());
      live.splice(0).forEach((item) => item.kill());
      guide.classList.remove('has-reels', 'reels-compact');
    };
  }

  window.GuideReels = { build, goTo, CONFIG };
}());
