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
      || guide.getBoundingClientRect().bottom < innerHeight - 25;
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

  // Distances along #guide-line, in SVG units. Pull up to the near edge of
  // the platform. At the first station we back the coach in from the right.
  const platforms = { brain: 306, addiction: 730, schizophrenia: 1544, circuits: 2312 };
  function railway() {
    if (!window.IntersectionObserver) return;
    const map = head.querySelector('.route-map');
    const track = map.querySelector('#guide-line');
    const engine = head.querySelector('.route-engine');
    const coach = head.querySelector('.route-coach');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false, frame, last, length, distance = 400, trip;

    // Each car takes the bends independently.
    function place(car, s) {
      const point = track.getPointAtLength(s);
      const next = track.getPointAtLength(s + 2);
      const dx = (next.x - point.x) / 2;
      const tilt = Math.atan((next.y - point.y) * Math.sign(dx) / 2) * 180 / Math.PI;
      car.setAttribute('transform', `translate(${point.x} ${point.y}) rotate(${tilt}) scale(${dx} 1)`);
    }

    function cancel() {
      if (!trip) return;
      trip.link.classList.remove('is-travelling');
      trip.station.classList.remove('is-destination');
      head.classList.remove('is-arriving');
      trip = null;
    }

    function finish() {
      const open = trip.open;
      cancel();
      open();
    }

    function travel(link, open) {
      if (trip?.link === link) return;
      cancel();
      if (motion.matches || document.body.classList.contains('paused')) return open();
      // Keyboard focus or Back can bring the map into view a frame before
      // the observer reports it. Start the clock immediately in that case.
      if (!visible) {
        const rect = map.getBoundingClientRect();
        if (rect.bottom <= 0 || rect.top >= innerHeight) return open();
        visible = true;
        sync();
      }
      const station = link.dataset.route === 'all' ? choices[0] : link;
      const to = platforms[station.dataset.route];
      // Retarget from the current position, including on a second tap mid-ride.
      const duration = Math.min(1550, 470 + Math.sqrt(Math.abs(to - distance)) * 24);
      trip = { link, station, open, from: distance, to, duration, start: performance.now() };
      link.classList.add('is-travelling');
      station.classList.add('is-destination');
    }

    function run(now) {
      frame = requestAnimationFrame(run);
      if (document.body.classList.contains('paused')) {
        if (trip) finish();
        return;
      }
      if (trip) {
        if (trip.arrived) {
          if (now - trip.arrived >= 320) finish();
          return;
        }
        const t = Math.max(0, Math.min(1, (now - trip.start) / trip.duration));
        distance = trip.from + (trip.to - trip.from) * t * t * (3 - 2 * t);
        if (t === 1) {
          trip.arrived = now;
          head.classList.add('is-arriving');
        }
      } else {
        length ||= track.getTotalLength();
        distance = (distance + Math.min(now - last, 60) * .075) % (length + 70);
      }
      place(engine, distance);
      place(coach, distance - 68);
      last = now;
    }

    function sync() {
      cancelAnimationFrame(frame);
      if (!visible) cancel();
      else if (motion.matches) {
        if (trip) finish();
      } else {
        last = performance.now();
        frame = requestAnimationFrame(run);
      }
    }
    new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    }).observe(map);
    motion.addEventListener?.('change', sync);
    document.addEventListener('keydown', event => { if (event.key === 'Escape') cancel(); });
    window.addEventListener('pagehide', cancel);
    return { travel, cancel };
  }

  // The plain HTML ticket points to the first stop without scripting.
  head.querySelector('.route-ticket').setAttribute('href','#guide-tour');
  display(routeFor(byHash(location.hash)));
  const train = railway();
  window.addEventListener('scroll',updateNav,{passive:true});
  window.addEventListener('resize',updateNav);
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link?.matches('.route-station,.route-ticket')) train?.cancel();
    if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const hash = link.hash;
    if (!(link.matches('[data-route],[data-leave-guide]') || hash === '#guide' ||
          hash === '#circuit-treatments' || (hash === '#path' && guide.dataset.route !== 'map'))) return;
    const target = byHash(hash);
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    const open = () => {
      if (hash !== location.hash) history.pushState(null, '', hash);
      visit(target);
    };
    if (train && link.matches('.route-station,.route-ticket')) train.travel(link, open);
    else open();
  },true);

  // History navigation and manually entered fragments also need the right
  // amount of document above the destination before scrolling to it.
  window.addEventListener('hashchange',() => {
    train?.cancel();
    const target = byHash(location.hash);
    if (target && (guide.contains(target) || target.id === 'path')) {
      // Back/Forward may restore the native scroll before Lenis receives
      // its scroll event. Resolve the new anchor against that actual position.
      window.__lenis?.resize();
      visit(target);
    } else {
      choose('map');
    }
  });

  window.GuideRoute = {
    connect(api) { controls = api; },
    visit, land, updateNav,
    get open() { return guide.dataset.route !== 'map'; }
  };
})();
