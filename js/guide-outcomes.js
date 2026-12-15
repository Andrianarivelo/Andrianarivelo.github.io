/* Each scene also has a readable static version. Put all captions in one
   measured cell before the reel calculates the length of its vertical pan. */
(() => {
  'use strict';
  const all = (root, selector) => [...root.querySelectorAll(selector)];
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');

  function story(section) {
    const pages = all(section, '.out-story p');
    // Keep alternative captions in the layout so longer ones never move a control.
    pages.forEach(page => { page.hidden = false; });
    section.classList.add('out-ready');
    return active => pages.forEach(page => page.classList.toggle('is-current', page === active));
  }

  const fit = document.getElementById('finding-a-treatment');
  const shop = fit.querySelector('.rx-shop');
  const switches = all(fit, '[role="switch"]');
  const describe = story(fit);
  function shift() {
    const [quiet, alert] = switches.map(button => button.getAttribute('aria-checked') === 'true');
    const scene = quiet ? (alert ? 'both' : 'quiet') : (alert ? 'alert' : 'neither');
    shop.classList.toggle('is-loud', !quiet);
    shop.classList.toggle('is-alert', alert);
    describe(fit.querySelector('[data-shift="' + scene + '"]'));
  }
  switches.forEach(button => button.addEventListener('click', () => {
    button.setAttribute('aria-checked', button.getAttribute('aria-checked') !== 'true');
    shift();
  }));
  shift();

  // Arrow keys work alongside the same two choices on touch screens.
  function picker(section, selector, paint) {
    const buttons = all(section, selector);
    function select(index, play = true) {
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
      paint(index, document.getElementById(buttons[index].getAttribute('aria-controls')), play);
    }
    buttons.forEach((button, i) => {
      button.addEventListener('click', () => select(i));
      button.addEventListener('keydown', event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        const next = (i + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
        buttons[next].focus({preventScroll:true});
        select(next);
      });
    });
    select(0, false);
    return select;
  }

  function stops(section, move) {
    const show = story(section);
    return picker(section, '.out-controls button', (index, note) => {
      show(note);
      move(index);
    });
  }

  function onView(scene, callback) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const visible = entry.intersectionRatio >= .26;
        scene.classList.toggle('in-view', visible);
        callback(visible);
      }
    }, {threshold: .26});
    observer.observe(scene);
  }

  // Each sky is a fresh comparison of 100 people, not a reconstruction of
  // individual participants. Numerical findings are always available as prose.
  const lake = document.getElementById('trial-lanterns');
  const sky = lake.querySelector('.lantern-lake');
  const totals = all(lake, '.light-totals b');
  const lanterns = all(sky, '[data-sky]').map(group => Array.from({length:100}, (_, i) => {
    const lamp = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    lamp.setAttribute('x', 34 * (i % 10));
    lamp.setAttribute('y', 356 - Math.floor(i / 10) * 26);
    lamp.style.setProperty('--delay', (i * 13) + 'ms');
    group.append(lamp);
    return lamp;
  }));
  let threshold;
  const lightUp = picker(lake, '.field-picker button', (index, note) => {
    threshold = index;
    all(lake, '.light-findings p').forEach(p => p.classList.toggle('chosen', p === note));
    const counts = note.dataset.counts.split(' ').map(Number);
    counts.forEach((count, side) => {
      totals[side].textContent = count;
      lanterns[side].forEach((lamp, i) => {
        lamp.setAttribute('href', i < count ? '#lantern-gold' : '#lantern-dark');
        lamp.classList.toggle('lit', i < count);
      });
    });
  });
  sky.addEventListener('click', () => lightUp(1 - threshold));
  lake.classList.add('field-ready');
  onView(sky, visible => { if (visible) sky.classList.add('revealed'); });

  // One schematic railway per OPUS symptom pattern. The rail itself is the
  // motion path. Its local tangent also sets the angle of the carriage.
  const hill = document.getElementById('twenty-year-journey');
  const scene = hill.querySelector('.rail-valley');
  const track = scene.querySelector('#valley-rail');
  const markers = all(scene, '.track-scenery circle');
  const train = scene.querySelector('.hill-train');
  const trace = scene.querySelector('.rail-ride');
  const ticket = scene.querySelector('.rail-ticket');
  let routes, pathIndex, length, frame, entered = false;

  function position(progress) {
    const d = length * progress;
    const point = track.getPointAtLength(d);
    const back = track.getPointAtLength(Math.max(0, d - 24));
    const ahead = track.getPointAtLength(Math.min(length, d + 24));
    const angle = Math.atan2(ahead.y - back.y, ahead.x - back.x) * 180 / Math.PI;
    train.setAttribute('transform', 'translate(' + point.x + ' ' + point.y + ') rotate(' + angle + ')');
    trace.style.strokeDashoffset = length - d;
  }
  function ride(play) {
    cancelAnimationFrame(frame);
    if (!play || !motion.matches) {
      position(1);
      return;
    }
    const start = performance.now();
    function step(now) {
      const t = Math.max(0, Math.min(1, (now - start) / 2950));
      position(.5 - .5 * Math.cos(Math.PI * t));
      if (t < 1) frame = requestAnimationFrame(step);
    }
    position(0);
    frame = requestAnimationFrame(step);
  }
  function showPath(index, play = true) {
    pathIndex = (index + routes.length) % routes.length;
    const page = routes[pathIndex];
    all(hill, '[data-rate]').forEach(p => p.classList.toggle('chosen', p === page));
    ticket.querySelector('.rail-number').textContent = 'Path ' + (pathIndex + 1) + ' of ' + routes.length;
    ticket.querySelector('b').textContent = page.dataset.rate + ' in 100';
    track.setAttribute('d', page.dataset.route);
    length = track.getTotalLength();
    markers.forEach((marker, i) => marker.setAttribute('cy', track.getPointAtLength(i * length).y));
    trace.style.strokeDasharray = length;
    ride(play);
  }
  picker(hill, '.field-picker button', (index, group, play) => {
    routes = all(group, '[data-rate]');
    all(hill, '.field-source p').forEach((p, i) => p.classList.toggle('chosen', index === i));
    hill.classList.toggle('show-negative', index === 1);
    showPath(0, play);
  });
  all(ticket, 'button').forEach((button, i) => {
    button.addEventListener('click', () => showPath(pathIndex + (i ? 1 : -1)));
  });
  scene.addEventListener('click', event => {
    if (!event.target.closest('button')) showPath(pathIndex + 1);
  });
  hill.classList.add('field-ready');
  onView(scene, visible => {
    if (!visible) ride(false);
    else if (!entered) {
      entered = true;
      ride(true);
    }
  });

  // The golden line is the same voice she heard on the riverbank.
  const beyond = document.getElementById('beyond-the-voices');
  const balcony = beyond.querySelector('.rx-balcony');
  let evening;
  const compare = stops(beyond, index => {
    evening = index;
    balcony.classList.toggle('later', index === 1);
  });
  balcony.addEventListener('click', () => compare(1 - evening));

  const persist = document.getElementById('when-symptoms-persist');
  const crossing = persist.querySelector('.rx-crossing');
  const lights = all(crossing, '.rx-signal');
  let current = 0;
  const travel = stops(persist, index => {
    current = index;
    lights.forEach((lamp, i) => lamp.classList.toggle('is-lit', i === index));
    crossing.style.setProperty('--travel', (270 * index) + 'px');
  });
  crossing.addEventListener('click', () => travel((current + 1) % lights.length));
})();
