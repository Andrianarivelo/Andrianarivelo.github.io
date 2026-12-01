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
    minHeight: 700,           // under this window height the chapter stays vertical
    scrub: 0.6,               // seconds the picture takes to catch up with the scroll
    screens: 0.85,            // scroll needed for one unit of the timeline, in window widths
    hold: 0.45,               // a screen stays still this long (timeline units) before leaving
    stepHold: 0.8,            // a panel with steps gives each step this much
    slide: 1,                 // length of a slide
    zoom: 0.9,                // length of a zoom
    zoomBig: 3.2,             // how large a panel grows when we dive into it
    zoomSmall: 0.32,          // how small the next panel starts
    minWidth: 0.6,            // a part may be narrowed to this share of the window before it is scaled
    minScale: 0.74,           // and never scaled below this
    jumpHeight: 0.2,          // height of the leap, in window heights
    takeOff: 0.05,            // the mouse leaves its screen at this share of the slide
    landing: 0.97,            // and lands on the next one at this share
    hops: 3,                  // hops of the little guide during one slide
    hopHeight: 0.035,         // height of a hop, in window heights
    mouseFiles: ['stage-mouse'],   // pictures of the mouse drawn by the scenes (js/guide-dioramas.js)
    sprites: {                // the white mouse (Blender renders of the other scenes)
      right: './assets/img/art/stage-mouse-perk.webp',
      left: './assets/img/art/stage-mouse-perk-left.webp',
      calm: './assets/img/art/stage-mouse-neutral.webp',
    },
    rider: { marker: '[data-cycle-marker]', width: 150, height: 88 },   // on the ring of the cycle (units of its drawing)
    drug: {                   // "when a drug cuts in": where the mouse stands in each picture
      watcher: { left: 0, bottom: 47, width: 23 },      // beside the jars: percent of the picture
      cartFile: 'brake-cart',                           // the cart it rides on the ramp
      onCart: { width: 1.05, lift: 0.62, tilt: 15 },    // size (cart widths), how high it sits, slope of the ramp (degrees)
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
  function makeReel(reel, api) {
    const gsap = window.gsap;
    const pin = $('.reel__pin', reel);
    const track = $('.reel__track', reel);
    const panels = $$('.reel__panel', track);
    const traveller = $('.reel__mouse', reel);
    const guide = $('.reel__guide', reel);
    const dots = $$('.reel__dot', reel);
    const size = { w: 0, h: 0 };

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
      panels.forEach((panel) => {
        const box = $('.reel__fit', panel);
        if (Number(panel.dataset.span || 1) > 1) {             // several screens: its own stylesheet rules lay it out
          box.style.setProperty('--fit-w', `${Math.round(roomW)}px`);
          box.style.setProperty('--fit-s', '1');
          box.style.setProperty('--room-h', `${Math.round(roomH)}px`);
        } else fit(box, roomW, roomH);
      });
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
      const measure = (element, tag) => {
        tag.classList.add('reel-plinth-mouse');
        const hidden = tag.style.visibility;
        tag.style.visibility = 'visible';
        const box = element.getBoundingClientRect();
        tag.style.visibility = hidden;
        if (box.width && (!best || box.width > best.w)) best = { x: box.left - frame.left, y: box.top - frame.top, w: box.width, h: box.height };
      };
      if (mine) measure(mine, mine);
      else drawn.forEach((image) => measure(image, image.parentNode));   // a scene keeps one picture per pose in one group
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
    const steps = [];
    const jumps = [];
    const timeline = gsap.timeline({ defaults: { ease: 'none' } });
    const shift = (index) => () => -index * size.w;           // read again at every refresh

    stops.forEach((stop, index) => {
      labels.push(timeline.duration());
      timeline.addLabel(`stop-${index}`);
      if (stop.steps) steps.push({ count: stop.steps, start: timeline.duration(), controls: $$(stop.panel.dataset.stepControls, stop.panel), current: -1 });
      timeline.to({}, { duration: stop.steps ? stop.steps * CONFIG.stepHold : CONFIG.hold });    // the screen stays still for a while
      const next = stops[index + 1];
      if (!next) return;
      const zooming = (stop.leave === 'zoom-in' || stop.leave === 'zoom-out') && next.panel !== stop.panel;
      if (zooming) {
        // The next panel is laid over this one for the time of the zoom, so that the two are seen
        // together: one grows and fades while the other arrives. When it is over, the track takes
        // one step and the panel goes back to its own place: nothing moves on screen.
        const diving = stop.leave === 'zoom-in';
        const at = timeline.duration();
        const reveal = $('[data-reveal-on-zoom]', stop.panel);  // something that appears as we dive (the brain in the head)
        if (reveal) timeline.fromTo(reveal, { autoAlpha: 0 }, { autoAlpha: 1, duration: CONFIG.zoom * 0.3, ease: 'power1.out' }, at);
        const from = at + (reveal ? CONFIG.zoom * 0.2 : 0);
        timeline
          .set(next.panel, { x: () => -size.w, autoAlpha: 0 }, from)
          .to(stop.panel, { scale: diving ? CONFIG.zoomBig : CONFIG.zoomSmall, autoAlpha: 0, transformOrigin: () => focusOf(stop.panel), duration: CONFIG.zoom, ease: 'power2.in' }, from)
          .fromTo(next.panel, { scale: diving ? CONFIG.zoomSmall : CONFIG.zoomBig, autoAlpha: 0, transformOrigin: () => focusOf(next.panel) },
            { scale: 1, autoAlpha: 1, duration: CONFIG.zoom * 0.7, ease: 'power2.out', immediateRender: false }, from + CONFIG.zoom * 0.42)
          .set(track, { x: shift(index + 1) })
          .set(next.panel, { x: 0 });
        return;
      }
      const at = timeline.duration();
      timeline.to(track, { x: shift(index + 1), duration: CONFIG.slide });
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
          if (!jump.a) jump.a = anchorOf(jump.from);            // the scenes draw their mouse when they wake up:
          if (!jump.b) jump.b = anchorOf(jump.to);              // look for it when the leap begins
          // ONE mouse: once it has taken off, the screen it left has no mouse any more, and the screen
          // it is going to has none until it lands there
          const known = Boolean(jump.a && jump.b);
          const gone = known && state.p > CONFIG.takeOff;
          const landed = state.p >= CONFIG.landing;
          const flying = gone && !landed;
          jump.from.classList.toggle('is-flying', gone);
          jump.to.classList.toggle('is-flying', known && state.p > 0 && !landed);
          traveller.style.visibility = flying ? 'visible' : 'hidden';
          if (guide) guide.style.visibility = flying ? 'hidden' : 'visible';
          if (!flying) return;
          const x = Number(gsap.getProperty(track, 'x'));
          const t = Math.min(1, (state.p - CONFIG.takeOff) / (CONFIG.landing - CONFIG.takeOff));   // the leap itself, 0 to 1
          const ease = t * t * (3 - 2 * t);                                         // leaves and lands softly, exactly on the two mice
          const left = jump.a.x + (jump.b.x - jump.a.x) * ease + x;
          const top = jump.a.y + (jump.b.y - jump.a.y) * ease - Math.sin(Math.PI * t) * size.h * CONFIG.jumpHeight;
          const width = jump.a.w + (jump.b.w - jump.a.w) * ease;
          gsap.set(traveller, { x: left, y: top, width, rotation: -26 * Math.cos(Math.PI * t) * Math.sin(Math.PI * t) * 2 });
        },
      }, jump.start);
    });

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
      onRefresh: () => jumps.forEach((jump) => { jump.a = null; jump.b = null; }),   // measured again at the next leap
      onToggle: (self) => { if (api && api.setPinned) api.setPinned(self.isActive); },
      onUpdate: (self) => {
        const time = self.progress * timeline.duration();
        let current = 0;
        labels.forEach((label, index) => { if (time >= label - 0.25) current = index; });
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
      else window.scrollTo(0, y);
      return y;
    }
    dots.forEach((dot, index) => dot.addEventListener('click', () => goTo(index, false)));

    return {
      id: reel.dataset.reel, reel, panels, stops, names: stops.map((stop) => stop.name), timeline, trigger, labels, goTo, layout,
      /** The screen that holds an element, or -1. */
      stopOf(element) {
        let found = stops.findIndex((stop) => stop.scope !== stop.panel && stop.scope.contains(element));
        if (found < 0) found = stops.findIndex((stop) => stop.panel.contains(element));
        return found;
      },
      kill() {
        trigger.kill(true);
        timeline.kill();
        gsap.set([track, traveller, guide, ...panels].filter(Boolean), { clearProps: 'all' });
        stops.forEach((stop) => stop.scope.classList.remove('is-flying'));
        panels.forEach((panel) => {
          panel.style.removeProperty('--span');
          const box = $('.reel__fit', panel);
          ['--fit-w', '--fit-s', '--room-h'].forEach((name) => box.style.removeProperty(name));
          $$('[data-reveal-on-zoom]', panel).forEach((el) => gsap.set(el, { clearProps: 'all' }));
        });
        reel.style.removeProperty('--reel-w');
      },
    };
  }

  // ====================================================================================
  // 4. THE MOUSE IN THE SCENES OF ADDICTION
  // ====================================================================================

  /**
   * js/guide.js rolls a marble round the ring of the cycle (class CycleRing). Here the marble
   * becomes the white mouse: its picture is swapped, it looks where it goes, and it is drawn
   * larger. Nothing else changes: the ring still decides where it is.
   * @returns {function} undo
   */
  function ride() {
    const R = CONFIG.rider;
    const marker = $(R.marker);
    if (!marker || !('MutationObserver' in window)) return () => {};
    const keys = ['href', 'x', 'y', 'width', 'height'];
    const before = Object.fromEntries(keys.map((key) => [key, marker.getAttribute(key)]));
    const place = () => (marker.getCTM ? marker.getCTM().e : 0);          // where it is, from left to right
    let last = place();
    let heading = 'right';
    marker.setAttribute('href', CONFIG.sprites.right);
    marker.setAttribute('width', R.width);
    marker.setAttribute('height', R.height);
    marker.setAttribute('x', -R.width / 2);
    marker.setAttribute('y', -R.height * 0.92);                            // its feet on the track
    const watcher = new MutationObserver(() => {
      const now = place();
      if (Math.abs(now - last) < 0.6) return;
      const next = now > last ? 'right' : 'left';
      last = now;
      if (next !== heading) { heading = next; marker.setAttribute('href', CONFIG.sprites[heading]); }
    });
    watcher.observe(marker, { attributes: true, attributeFilter: ['transform', 'style'] });
    return () => {
      watcher.disconnect();
      keys.forEach((key) => { if (before[key] !== null) marker.setAttribute(key, before[key]); });
    };
  }

  /**
   * "When a drug cuts in": the mouse watches the jars, then rides the cart that the serotonin
   * flower holds back. Two pictures of the mouse are laid over the two scenes; the one on the
   * cart follows the cart of the scene at every frame.
   * @returns {function} undo
   */
  function dress() {
    const gsap = window.gsap;
    const D = CONFIG.drug;
    const halves = $$('#hijack .hijack__half');
    if (halves.length < 2) return () => {};
    const stages = halves.map((half) => $('figure', half));
    const make = (stage, src) => {
      const image = document.createElement('img');
      image.className = 'reel-drug-mouse';
      image.src = src;
      image.alt = '';
      image.setAttribute('aria-hidden', 'true');
      image.setAttribute('data-mouse-anchor', '');
      stage.classList.add('has-drug-mouse');
      stage.appendChild(image);
      return image;
    };
    // beside the jars: it looks at them, and nods now and then
    const watcher = make(stages[0], CONFIG.sprites.right);
    Object.assign(watcher.style, { left: `${D.watcher.left}%`, bottom: `${D.watcher.bottom}%`, width: `${D.watcher.width}%` });
    const nod = gsap.to(watcher, { rotation: 4, y: -4, duration: 0.5, ease: 'sine.inOut', yoyo: true, repeat: -1, repeatDelay: 1.6, transformOrigin: '50% 100%' });
    // on the cart: glued to the cart of the scene
    const rider = make(stages[1], CONFIG.sprites.right);
    const follow = () => {
      const cart = $$('image', stages[1]).find((item) => hrefOf(item).includes(D.cartFile));
      if (!cart) return;
      const box = cart.getBoundingClientRect();
      const frame = stages[1].getBoundingClientRect();
      if (!box.width || box.right < 0 || box.left > window.innerWidth) return;
      const width = box.width * D.onCart.width;
      gsap.set(rider, { x: box.left - frame.left + (box.width - width) / 2, y: box.top - frame.top - width * 0.59 * D.onCart.lift, width, rotation: D.onCart.tilt });
    };
    gsap.ticker.add(follow);
    return () => {
      gsap.ticker.remove(follow);
      nod.kill();
      [watcher, rider].forEach((image) => image.remove());
      stages.forEach((stage) => stage.classList.remove('has-drug-mouse'));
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
   * @param {boolean} isDesktop
   * @param {object} api          helpers of js/main.js ({ setPinned })
   * @returns {function|undefined} cleanup, called when the layout changes
   */
  function build(isDesktop, api) {
    const guide = $('#guide');
    const gsap = window.gsap;
    if (!guide || !isDesktop || !gsap || !window.ScrollTrigger) return undefined;
    if (window.innerHeight < CONFIG.minHeight) return undefined;      // too low a window to hold a part
    const reels = $$('.reel[data-reel]', guide);
    if (!reels.length) return undefined;
    guide.classList.add('has-reels');
    reels.forEach((reel) => live.push(makeReel(reel, api)));
    // the scenes draw their toys a moment after the page is built: dress them then
    let undo = [];
    const later = window.setTimeout(() => { undo = [ride(), dress()]; }, 1800);
    document.addEventListener('click', onLink, true);
    window.__reels = live;
    return () => {
      document.removeEventListener('click', onLink, true);
      window.clearTimeout(later);
      undo.forEach((fn) => fn());
      live.splice(0).forEach((item) => item.kill());
      guide.classList.remove('has-reels');
    };
  }

  window.GuideReels = { build, goTo, CONFIG };
}());
