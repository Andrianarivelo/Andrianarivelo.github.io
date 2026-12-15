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

// The two sets of footprints are invented, independent of the synapse diagram.
const prints = document.querySelectorAll('#shoeprints use');
const offsets = [[0,2,-4], [8,4,8], [-7,-14,-13], [11,-13,4], [-8,21,19], [-19,15,12], [-14,-18,-12], [1,9,5]];
prints.forEach((print, i) => {
  const [dx,dy,angle] = offsets[i];
  print.style.setProperty('--shift', 'translate(' + dx + 'px,' + dy + 'px) rotate(' + angle + 'deg)');
  print.style.setProperty('--delay', i * 120 + 'ms');
  print.style.setProperty('--side', i % 2 ? -1 : 1);
});

for (const inset of document.querySelectorAll('.inset[data-mode]')) {
  const selector = '#' + inset.id;
  choices(selector + ' .choices', selector + ' .finding-copy > p', ({mode}) => {
    inset.dataset.mode = mode;
  });
}

// The illustration mirrors the four accessible buttons, including after resizing.
const gutTour = document.querySelector('#gut-tour svg');
gutTour.classList.add('explore');
gutTour.addEventListener('click', event => {
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(gutTour.getScreenCTM().inverse());
  const mode = point.y >= 400 ? 'liver' : point.y >= 188 ? 'wall' : point.x >= 410 ? 'fungi' : 'bacteria';
  document.querySelector('#gut-tour button[data-mode="' + mode + '"]').click();
});

// Compare the same finite batch at the same instant. Times and spacing are
// illustrative. The second gate can process only one molecule at a time.
const liver = document.querySelector('#liver');
const clock = document.querySelector('#elapsed');
const play = document.querySelector('#run-liver');
const batch = liver.querySelector('.metabolites');
const pieces = Array.from({ length: 7 }, () => document.createElementNS('http://www.w3.org/2000/svg', 'use'));
batch.replaceChildren(...pieces);
function showBatch() {
  const time = clock.valueAsNumber * .2;
  const slow = liver.dataset.mode === 'slow';
  let waiting = 0, converted = 0;
  pieces.forEach((part, i) => {
    const age = time - i;
    const conversion = slow ? 5.2 + i * 1.2 : 4;
    // Each waiting molecule has a place behind the others at the enzyme.
    const ahead = Math.max(0, (conversion - age) / 2.2);
    const x = age < 1.6 ? 42 + 100 * age :
      age < conversion ? Math.min(202 + (age - 1.6) * 107.5, 460 - (slow ? ahead * 41 : 0)) :
      460 + (age - conversion) * 110;
    const kind = age < 1.6 ? 'substrate' : age < conversion ? 'intermediate' : 'product';
    if (kind === 'intermediate') waiting++;
    if (kind === 'product') converted++;
    part.setAttribute('href', '#' + kind);
    part.setAttribute('x', x);
    part.setAttribute('y', 213);
    part.style.opacity = Math.max(0, Math.min(1, age * 5, (604 - x) / 21));
  });
  const total = 'Converted to acetate · ' + converted + ' of ' + pieces.length;
  document.querySelector('#converted').textContent = total;
  clock.setAttribute('aria-valuetext', clock.value + '% through the illustration, ' + waiting + ' acetaldehyde symbols. ' + total);
}
// Stop the first pass at a useful comparison point. Play continues to the end.
let stopAt = 40;
let lastFrame = 0, progress = 0, running = !document.body.classList.contains('paused');
let animationId;
function paintBatch(now) {
  if (lastFrame) progress += Math.min(100, now - lastFrame) / 150;
  lastFrame = now;
  progress = Math.min(progress, stopAt);
  clock.value = progress;
  showBatch();
  if (progress < stopAt) animationId = requestAnimationFrame(paintBatch);
  else {
    running = false;
    updatePlayback();
  }
}
function updatePlayback() {
  cancelAnimationFrame(animationId);
  lastFrame = 0;
  const paused = document.body.classList.contains('paused');
  play.hidden = paused;
  play.textContent = running ? 'Pause' : progress >= 100 ? 'Replay' : 'Play';
  if (!paused && running && liver.classList.contains('playing')) animationId = requestAnimationFrame(paintBatch);
}
function setTime(value) {
  progress = value;
  clock.value = value;
  showBatch();
  updatePlayback();
}
play.addEventListener('click', () => {
  stopAt = 100;
  running = !running;
  setTime(progress >= 100 ? 0 : progress);
});
clock.addEventListener('input', () => {
  running = false;
  setTime(clock.valueAsNumber);
});
liver.querySelector('.clearance').addEventListener('click', event => {
  if (!event.target.closest('button')) return;
  showBatch();
});
// Honour the article's existing visibility and motion controls.
const playbackObserver = new MutationObserver(updatePlayback);
for (const node of [document.body, liver]) playbackObserver.observe(node, {attributeFilter:['class']});
liver.querySelector('.timeline').hidden = false;
setTime(running ? 10 : 40);

const weight = document.querySelector('#weight');
const thoughts = [
  '“They’re all here. If I leave now, I’ll miss the end of the story.”',
  '“I want to stay. I want to be there in the morning, too.”',
  '“I can already picture the two of us catching up over coffee.”'
];
function weigh() {
  const value = weight.valueAsNumber;
  const index = value < -12 ? 0 : value > 12 ? 2 : 1;
  document.querySelector('#weigh').style.setProperty('--lean', value * .3 + 'deg');
  document.querySelector('#outlook').textContent = thoughts[index];
  weight.setAttribute('aria-valuetext', ['Tonight', 'Both moments', 'Tomorrow'][index] + ', ' + thoughts[index]);
}
weight.addEventListener('input', weigh);
weigh();
document.querySelector('.priority').hidden = false;
