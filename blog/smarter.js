// Each gear button is the single source of its weight, value and illustration.
const gear = [...document.querySelectorAll('.gear button')];
const pocket = document.querySelector('.pocket');
const score = document.querySelector('#score');
const feedback = document.querySelector('#feedback');
const packed = new Set();
const drawings = new Map(gear.map(item => [item, item.querySelector('use').cloneNode()]));
const total = field => [...packed].reduce((sum, item) => sum + Number(item.dataset[field]), 0);
let moves = 0;

function showBag() {
  const weight = total('kg');
  const points = total('points');
  score.textContent = weight + ' / 7 kg · ' + points + ' points · ' + moves + (moves === 1 ? ' move' : ' moves');
  const x = -36 * (packed.size - 1);
  [...packed].forEach((item, index) => {
    const icon = drawings.get(item);
    icon.setAttribute('x', x + 72 * index);
    if (!icon.isConnected) pocket.append(icon);
  });
  feedback.textContent = points === 13 ? 'Best possible score! You found the most valuable pair.' :
    weight === 7 ? 'Full pack. Could a different combination be worth more?' :
    weight ? (7 - weight) + ' kg left. You can swap items.' : 'Tap an item to pack it. Tap again to take it out.';
}

gear.forEach(item => {

  item.addEventListener('click', () => {
    if (packed.has(item)) {
      packed.delete(item);
      drawings.get(item).remove();
    } else {
      if (total('kg') + Number(item.dataset.kg) > 7) {
        feedback.textContent = 'Too heavy. Remove a packed item to make room.';
        return;
      }
      packed.add(item);
    }
    moves++;
    item.setAttribute('aria-pressed', packed.has(item));
    showBag();
  });
});
document.querySelector('#empty').addEventListener('click', () => {
  packed.clear();
  moves = 0;
  pocket.replaceChildren();
  gear.forEach(item => item.setAttribute('aria-pressed', 'false'));
  showBag();
});
document.querySelector('.puzzle').hidden = false;

function choices(selector, choose, initial = 0) {
  const group = document.querySelector(selector);
  const buttons = [...group.children];
  function select(index) {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
    choose(index);
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => select(i)));
  if (initial >= 0) select(initial);
  group.hidden = false;
}

// Draw the bars from the accessible table. Both periods use the same zero-to-100 scale.
const poll = document.querySelector('.poll');
poll.classList.add('chart');
choices('.periods', index => {
  document.querySelector('#period-title').textContent = index ? 'At least once in their lives' : 'In the month before an exam';
  for (const row of poll.rows) {
    row.cells[1].hidden = index !== 0;
    row.cells[2].hidden = index !== 1;
    row.style.setProperty('--share', row.cells[index + 1].textContent);
  }
});
const reports = document.querySelectorAll('.results > div');
choices('.reports', index => reports.forEach((report, i) => { report.hidden = i !== index; }));
const answer = document.querySelector('#answer');
answer.hidden = true;
choices('.guesses', index => {
  answer.querySelector('strong').textContent = index === 1 ? 'You got it. ' : 'Here’s what the study found. ';
  answer.hidden = false;
  document.querySelector('.sound').classList.add('calmer');
}, -1);

const dial = document.querySelector('#signal');
const pin = document.querySelector('#pin');
const echoes = document.querySelector('.echoes');
const bird = document.querySelector('.subject');
function focusBird() {
  const t = dial.valueAsNumber / 100;
  // Quadratic Bézier of the conceptual curve. No dose or fitted data.
  const strength = 4 * t * (1 - t);
  pin.setAttribute('cx', 64 + 432 * t);
  pin.setAttribute('cy', 404 - 87 * strength);
  bird.style.opacity = .12 + .88 * strength;
  echoes.style.opacity = Math.max(0, .64 - 1.8 * t);
  const description = t < .3 ? 'Weak support. Competing locations are hard to rule out.' :
    t > .7 ? 'Strong signalling. Even the target can fade from memory.' :
    'Moderate signalling. The location stands out from background activity.';
  dial.setAttribute('aria-valuetext', description);
  document.querySelector('#dial-result').textContent = description;
}
dial.addEventListener('input', focusBird);
focusBird();
document.querySelector('.dial').hidden = false;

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

// The field manual has one caption and one drawing state per choice.
// Keep the first drawing and every caption readable without JavaScript.
for (const scene of document.querySelectorAll('.study-art')) {
  const tabs = [...scene.querySelectorAll('.field-tabs button')];
  const notes = scene.querySelectorAll('.observations p');
  choices('#' + scene.id + ' .field-tabs', index => {
    const data = tabs[index].dataset;
    scene.dataset.view = data.view;
    notes.forEach((note,i) => { note.hidden = i !== index; });
    if (data.count) {
      const mentions = Number(data.count);
      scene.querySelector('#tweet-count').textContent = mentions.toLocaleString('en-US');
      scene.querySelector('#tweet-bar').style.setProperty('--volume', mentions/3000);
    }
    if (data.means) {
      const [placebo, drug] = data.means.split(' ');
      scene.querySelector('svg').setAttribute('aria-label', data.task + ' mean scores. Placebo ' + placebo + ', Adderall ' + drug + '.');
      scene.querySelector('#test-name').textContent = data.task;
      scene.querySelector('#placebo-result').textContent = placebo;
      scene.querySelector('#drug-result').textContent = drug;
    }
    if (data.route) scene.querySelector('#route-name').textContent = data.route;
    if (data.score) {
      scene.querySelector('#pack-value').textContent = data.score + ' pts';
      scene.querySelector('#pack-cost').textContent = data.cost;
    }
  }, tabs.findIndex(tab => tab.dataset.view === scene.dataset.view));
}

// An optional, untimed response to a short or long cue. Keep the flash in the
// visual example above independent of the playable version.
const lightTask = document.querySelector('#light-task');
const lamps = [...lightTask.querySelectorAll('.cue-buttons button')];
const offers = [...lightTask.querySelectorAll('[data-points]')];
const message = lightTask.querySelector('.cue-feedback');
let cueTimer, target = -1, reward = 0, totalPoints = 0, rounds = 0;

function clearTrial() {
  clearTimeout(cueTimer);
  lamps.forEach(lamp => lamp.classList.remove('lit'));
  offers.forEach(offer => { offer.disabled = false; });
  target = -1;
  reward = 0;
}
function recordScore() {
  lightTask.querySelector('.cue-record').textContent =
    totalPoints + (totalPoints === 1 ? ' point' : ' points') + ' · ' + rounds + (rounds === 1 ? ' round' : ' rounds');
}
function startTrial(offer) {
  reward = Number(offer.dataset.points);
  offers.forEach(item => { item.disabled = true; });
  lamps[0].focus({preventScroll:true});
  message.textContent = 'Wait for the light…';
  cueTimer = setTimeout(() => {
    target = Math.floor(Math.random() * lamps.length);
    lamps[target].classList.add('lit');
    message.innerHTML = '<span class="cue-spoken">Light ' + (target + 1) + '.</span>Which light flashed?';
    if (!document.body.classList.contains('paused')) {
      cueTimer = setTimeout(() => lamps[target].classList.remove('lit'), reward === 1 ? 1000 : 200);
    }
  }, 750 + Math.random() * 850);
}
function pickLamp(index) {
  if (!reward) return;
  if (target === -1) message.textContent = 'Too soon. The light hadn’t flashed yet.';
  else if (target === index) {
    totalPoints += reward;
    message.textContent = 'Right light! You earned ' + (reward === 1 ? 'one point.' : 'two points.');
  } else message.textContent = 'It was light ' + (target + 1) + '. Try another round.';
  rounds++;
  recordScore();
  clearTrial();
}
offers.forEach(offer => offer.addEventListener('click', () => startTrial(offer)));
lamps.forEach((lamp, index) => lamp.addEventListener('click', () => pickLamp(index)));
lightTask.addEventListener('keydown', event => {
  if (/^[1-5]$/.test(event.key) && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey) pickLamp(Number(event.key)-1);
});
lightTask.querySelector('.cue-reset').addEventListener('click', () => {
  totalPoints = rounds = 0;
  clearTrial();
  recordScore();
  message.textContent = 'Choose a round to start.';
});
lightTask.addEventListener('toggle', () => {
  if (!lightTask.open && reward) {
    clearTrial();
    message.textContent = 'Choose a round to start.';
  }
});
lightTask.hidden = false;
