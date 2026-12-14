const motion = matchMedia('(prefers-reduced-motion: reduce)');
const pause = document.querySelector('#pause');
function pauseMotion(paused) {
  document.body.classList.toggle('paused', paused);
  pause.setAttribute('aria-label', paused ? 'Resume animation' : 'Pause animation');
}
function syncMotion() {
  pause.hidden = motion.matches;
  pauseMotion(motion.matches);
}
pause.addEventListener('click', () => pauseMotion(!document.body.classList.contains('paused')));
motion.addEventListener('change', syncMotion);
syncMotion();
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) entry.target.classList.toggle('playing', entry.isIntersecting);
});
document.querySelectorAll('[data-animate]').forEach(scene => observer.observe(scene));

// With scripting disabled, the reader gets every caption in order.
function choices(selector, panelSelector, update) {
  const group = document.querySelector(selector);
  const buttons = [...group.querySelectorAll('button')];
  const panels = panelSelector ? document.querySelectorAll(panelSelector) : [];
  function select(index) {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
    panels.forEach((panel, i) => { panel.hidden = i !== index; });
    if (update) update(buttons[index].dataset, buttons[index].textContent);
  }
  buttons.forEach((button, index) => button.addEventListener('click', () => select(index)));
  select(buttons.findIndex(button => button.getAttribute('aria-pressed') === 'true'));
  group.hidden = false;
}

// Move the lens and its enlarged copy of the orchard in opposite directions.
const loupe = document.querySelector('#loupe');
const detail = document.querySelector('#detail');
let x = 541, y = 331, move;
choices('.clues', '.clue-copy p', target => {
  cancelAnimationFrame(move);
  const start = performance.now();
  const x0 = x, y0 = y;
  function travel(now) {
    const t = document.body.classList.contains('paused') ? 1 : Math.max(0, Math.min(1, (now - start) / 480));
    const eased = 1 - (1 - t) ** 3;
    x = x0 + (target.x - x0) * eased;
    y = y0 + (target.y - y0) * eased;
    loupe.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
    detail.setAttribute('transform', 'scale(1.65) translate(' + -x + ' ' + -y + ')');
    if (t < 1 && (x !== +target.x || y !== +target.y)) move = requestAnimationFrame(travel);
  }
  travel(start);
});
const illustration = document.querySelector('.orchard svg');
const clues = [...document.querySelectorAll('.clues button')];
illustration.addEventListener('click', event => {
  const spot = new DOMPoint(event.clientX, event.clientY).matrixTransform(illustration.getScreenCTM().inverse());
  const distance = button => Math.hypot(button.dataset.x - spot.x, button.dataset.y - spot.y);
  clues.reduce((a, b) => distance(a) < distance(b) ? a : b).click();
});
illustration.classList.add('inspect');
choices('.species', '.plates > figure');

// Keep weekly and daily windows inside the larger group of past-year drinkers.
const panes = document.querySelector('.panes');
for (let i = 0; i < 100; i++) {
  const pane = document.createElement('span');
  pane.style.setProperty('--delay', ((i * 17) % 100) * 3 + 'ms');
  panes.append(pane);
}
choices('.periods', null, ({count}, period) => {
  [...panes.children].forEach((pane, i) => pane.classList.toggle('lit', (i * 37) % 100 < count));
  document.querySelector('#share').textContent = count + ' in 100 · ' + period;
});
document.querySelector('.town').hidden = false;

choices('.compare', '.channel-text p', ({state}) => {
  document.querySelector('.channels').dataset.state = state;
});
choices('.matches', '.comparison p');
choices('.moments', '.stories > div', ({time}) => {
  document.querySelector('.learning').dataset.time = time;
});

// One fictional timeline drives the three faces and their matching strips.
const intervals = [[5, 55], [28, 78], [45, 95]];
const guests = document.querySelectorAll('.guest');
const frame = document.querySelector('#frame');
const marker = document.querySelector('.strips b');
const captions = ['Nobody is smiling', 'One person smiling', 'Two people smiling together', 'Three people smiling together'];
document.querySelectorAll('.strips i').forEach((strip, i) => {
  const [a, b] = intervals[i];
  strip.style.left = a + '%';
  strip.style.width = (b - a) + '%';
});
function replay() {
  const t = frame.valueAsNumber;
  let smiles = 0;
  guests.forEach((guest, i) => {
    const [a, b] = intervals[i];
    const smiling = t >= a && t <= b;
    guest.classList.toggle('still', !smiling);
    if (smiling) smiles++;
  });
  marker.style.left = t + '%';
  frame.setAttribute('aria-valuetext', t + '% · ' + captions[smiles]);
  document.querySelector('#smiles').textContent = captions[smiles];
}
frame.addEventListener('input', replay);
replay();
document.querySelector('.film').hidden = false;
