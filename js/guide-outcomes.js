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

  function stops(section, move) {
    const show = story(section);
    const buttons = all(section, '.out-controls button');
    function select(index, play = true) {
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
      show(document.getElementById(buttons[index].getAttribute('aria-controls')));
      move(index, play);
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

  const beyond = document.getElementById('beyond-the-voices');
  const valley = beyond.querySelector('.rx-valley');
  const cars = all(valley, '.rx-car');
  function ride(index) {
    const car = cars[index];
    const cabin = car.firstElementChild;
    [car,cabin].forEach(part => part.getAnimations().forEach(animation => animation.cancel()));
    if (!motion.matches) return;
    // End at the printed position and use the same speed along both cables.
    const {e:x, f:y} = car.transform.baseVal.getItem(0).matrix;
    const duration = x * 3.2;
    car.animate([
      {transform: 'translate(0px,0px)'},
      {transform: 'translate(' + x + 'px,' + y + 'px)'}
    ], {duration, easing:'cubic-bezier(.36,.04,.32,1)'});
    cabin.animate([
      {transform:'rotate(0deg)'}, {transform:'rotate(6deg)', offset:.18},
      {transform:'rotate(-4deg)', offset:.64}, {transform:'rotate(1.5deg)', offset:.85},
      {transform:'rotate(0deg)'}
    ], duration + 460);
  }
  const follow = stops(beyond, (index, play) => { if (play) ride(index); });
  valley.addEventListener('click', event => {
    const rect = valley.getBoundingClientRect();
    follow(event.clientY - rect.top < rect.height * .52 ? 0 : 1);
  });
  const start = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.intersectionRatio >= .45)) return;
    start.disconnect();
    cars.forEach((car, index) => ride(index));
  }, {threshold:.45});
  start.observe(valley);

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
