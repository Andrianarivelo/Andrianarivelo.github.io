/* A detour from the research path. The default route has no guide pins.
   Existing links to experiments open just the section containing them. */
(() => {
  'use strict';
  const guide = document.getElementById('guide');
  const head = guide.querySelector('.guide__head');
  const nav = document.querySelector('.route-nav');
  const reels = Array.from(guide.querySelectorAll('[data-reel]'));
  const choices = Array.from(head.querySelectorAll('[data-route]'));
  const byHash = hash => document.getElementById(hash.slice(1));
  const owner = target => target?.closest('[data-reel]') || target?.closest('.guide__third')?.querySelector('[data-reel]');
  const routeFor = target => target?.id === 'guide-tour' ? 'all' : owner(target)?.dataset.reel || 'map';
  let controls;

  function display(route) {
    for (const reel of reels) {
      // The last two sections each have a sibling medical note.
      const block = reel.closest('.guide__third') || reel;
      block.hidden = route !== 'all' && route !== reel.dataset.reel;
    }
    for (const link of choices) {
      if (link.dataset.route === route) link.setAttribute('aria-current','step');
      else link.removeAttribute('aria-current');
    }
    guide.dataset.route = route;
  }

  function updateNav() {
    const edge = innerHeight * .25;
    const hide = guide.dataset.route === 'map' || head.getBoundingClientRect().bottom > edge
      || guide.getBoundingClientRect().bottom < edge;
    if (nav.hidden !== hide) nav.hidden = hide;
  }

  function choose(route) {
    if (guide.dataset.route === route) return;
    controls?.unmount?.();
    display(route);
    controls?.mount();
  }

  function land(target) {
    const reel = target.id === 'guide-tour' ? reels[0] : owner(target);
    const stop = target.closest('.reel__panel') ? target : reel?.querySelector('.reel__panel');
    const destination = stop || target;
    if (!stop || !window.GuideReels?.goTo(stop, true)) {
      // In the linear (reduced motion) layout the reel wrappers have no box.
      const block = stop?.querySelector('.reel__fit > *') || target;
      if (window.__lenis) window.__lenis.scrollTo(block, { immediate:true, force:true });
      else block.scrollIntoView({ block:'start', behavior:'instant' });
    }
    const focus = destination.matches('.reel__panel') ?
      destination.querySelector('h2,h3,h4') || destination : destination;
    if (!focus.hasAttribute('tabindex')) focus.tabIndex = -1;
    focus.focus({ preventScroll:true });
    updateNav();
  }

  function visit(target) {
    window.chapterIndex?.close();
    // Load the later scroll controllers first if this came from the index.
    controls?.prepare?.();
    choose(routeFor(target));
    land(target);
  }

  // Let the locomotive and coach follow the bends independently. The
  // train turns away from us at the two hairpins, then comes back in profile.
  function railway() {
    if (!window.IntersectionObserver) return;
    const track = head.querySelector('#guide-line');
    const engine = head.querySelector('.route-engine');
    const coach = head.querySelector('.route-coach');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false, frame, last, length, distance = 400;
    function place(car, s) {
      const point = track.getPointAtLength(s);
      const next = track.getPointAtLength(s + 2);
      const dx = (next.x - point.x) / 2;
      const tilt = Math.atan((next.y - point.y) * Math.sign(dx) / 2) * 180 / Math.PI;
      car.setAttribute('transform', `translate(${point.x} ${point.y}) rotate(${tilt}) scale(${dx} 1)`);
    }
    function run(now) {
      if (!document.body.classList.contains('paused')) {
        length ||= track.getTotalLength();
        distance = (distance + Math.min(now - last, 60) * .075) % (length + 70);
        place(engine, distance);
        place(coach, distance - 68);
      }
      last = now;
      frame = requestAnimationFrame(run);
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (visible && !motion.matches) {
        last = performance.now();
        frame = requestAnimationFrame(run);
      }
    }
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(head.querySelector('.route-map'));
    motion.addEventListener?.('change', sync);
  }

  // The plain HTML ticket points to the first stop without scripting.
  head.querySelector('.route-ticket').setAttribute('href','#guide-tour');
  display(routeFor(byHash(location.hash)));
  railway();
  window.addEventListener('scroll',updateNav,{passive:true});
  window.addEventListener('resize',updateNav);
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const hash = link.hash;
    if (!(link.matches('[data-route],[data-leave-guide]') || hash === '#guide' ||
          hash === '#circuit-treatments' || (hash === '#path' && guide.dataset.route !== 'map'))) return;
    const target = byHash(hash);
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    if (hash !== location.hash) history.pushState(null, '', hash);
    visit(target);
  },true);

  // History navigation and manually entered fragments also need the right
  // amount of document above the destination before scrolling to it.
  window.addEventListener('hashchange',() => {
    const target = byHash(location.hash);
    if (target && (guide.contains(target) || target.id === 'path')) {
      visit(target);
    } else {
      choose('map');
    }
  });

  window.GuideRoute = {
    connect(api) { controls = api; },
    land, updateNav,
    get open() { return guide.dataset.route !== 'map'; }
  };
})();
