/* The travelling cabinet and the two hotels. Keep the numbers in the text:
   each hotel has one window per person in the printed rate per hundred. */
(() => {
  'use strict';
  const all = (root, selector) => [...root.querySelectorAll(selector)];
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) target.classList.toggle('is-seen', isIntersecting);
  });
  document.querySelectorAll('.rx-scene').forEach(scene => observer.observe(scene));

  function choices(section, paint) {
    const buttons = all(section, '.rx-switch button');
    const notes = buttons.map(button => document.getElementById(button.getAttribute('aria-controls')));
    function choose(index) {
      buttons.forEach((button, i) => {
        button.setAttribute('aria-pressed', String(i === index));
        notes[i].classList.toggle('is-shown', i === index);
      });
      paint(index, notes[index], buttons[index].textContent);
    }
    buttons.forEach((button, i) => {
      button.addEventListener('click', () => choose(i));
      button.addEventListener('keydown', event => {
        const offset = {ArrowLeft:-1, ArrowRight:1, Home:-i, End:buttons.length-1-i}[event.key];
        if (offset === undefined) return;
        event.preventDefault();
        const next = (i + offset + buttons.length) % buttons.length;
        buttons[next].focus({preventScroll:true});
        choose(next);
      });
    });
    choose(0);
    section.classList.add('is-ready');
    return choose;
  }

  const cabinet = document.querySelector('.rx--effects');
  const pieces = all(cabinet, '.rx-piece');
  const advance = cabinet.querySelector('.rx-next');
  const topics = all(cabinet, '.rx-stops button');
  const keeper = cabinet.querySelector('.rx-keeper');
  const motion = matchMedia('(prefers-reduced-motion:no-preference)');
  let next;
  const showTopic = choices(cabinet, (index, note) => {
    next = (index + 1) % topics.length;
    advance.setAttribute('aria-label', 'Next side effect, ' + topics[next].textContent);
    const id = note.id.replace('rx-', 'plate-');
    pieces.forEach(piece => piece.classList.toggle('is-shown', piece.id === id));
    if (motion.matches && keeper.closest('.is-seen')) {
      keeper.animate([
        { transform:'none' },
        { transform:'translateY(2%) rotate(5deg)', offset:.27 },
        { transform:'translateY(-3%) rotate(-2deg)', offset:.58 },
        { transform:'none' }
      ], {duration:520, easing:'ease-in-out'});
    }
  });

  advance.addEventListener('click', () => showTopic(next));

  const ticket = document.querySelector('.rx-ticket');
  const prompts = all(ticket, '.rx-prompts p');
  let page = 0;
  function showQuestion() {
    prompts.forEach((question, i) => question.classList.toggle('is-shown', i === page));
    ticket.querySelector('.mono').textContent = (page + 1) + ' / ' + prompts.length;
  }
  showQuestion();
  ticket.classList.add('is-ready');
  ticket.querySelector('button').addEventListener('click', () => {
    page = (page + 1) % prompts.length;
    showQuestion();
  });

  const village = document.querySelector('.rx-village');
  const lever = village.querySelector('input');
  const hotels = all(village, '.rx-hotel').map(hotel =>
    Array.from({length:100}, (_, i) => {
      const light = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      light.setAttribute('href', '#rx-lamp');
      light.setAttribute('x', 26 * (i % 10));
      light.setAttribute('y', 21 * (9 - Math.floor(i / 10)));
      light.style.setProperty('--delay', (i * 9) + 'ms');
      hotel.append(light);
      return light;
    })
  );

  const drive = progress => village.style.setProperty('--journey', progress);
  const selectThreshold = choices(document.querySelector('.rx--need'), (index, note, label) => {
    drive(index);
    lever.value = index;
    lever.setAttribute('aria-valuetext', label);
    all(note, '.rx-counts b').forEach((value, side) => {
      const count = Number(value.textContent);
      hotels[side].forEach((light, i) => light.classList.toggle('is-lit', i < count));
    });
  });
  lever.addEventListener('input', () => selectThreshold(Number(lever.value)));

  // Keep the published thresholds discrete. Only the carriage moves during a drag.
  // The range remains a native two-position control for the keyboard and AT.
  let start;
  lever.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    lever.setPointerCapture(event.pointerId);
    start = {x:event.clientX, value:Number(lever.value), width:lever.getBoundingClientRect().width};
    village.classList.add('is-dragging');
  });
  const position = x => Math.min(1, Math.max(0, start.value + (x-start.x) / (start.width * .55)));
  lever.addEventListener('pointermove', event => {
    if (start && event.isPrimary) drive(position(event.clientX));
  });
  lever.addEventListener('pointerup', event => {
    if (!start || !event.isPrimary) return;
    const tapped = Math.abs(event.clientX-start.x) < 6;
    village.classList.remove('is-dragging');
    selectThreshold(tapped ? 1-start.value : Math.round(position(event.clientX)));
    start = null;
  });
  lever.addEventListener('lostpointercapture', event => {
    if (!start || !event.isPrimary) return;
    village.classList.remove('is-dragging');
    drive(start.value);
    start = null;
  });
})();
