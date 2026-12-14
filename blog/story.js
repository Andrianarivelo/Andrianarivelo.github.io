const motion = matchMedia('(prefers-reduced-motion: reduce)');
const pause = document.querySelector('#pause');
const quiet = () => motion.matches || document.body.classList.contains('paused');
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) entry.target.classList.toggle('playing', entry.isIntersecting);
});
document.querySelectorAll('[data-animate]').forEach(scene => observer.observe(scene));
function setMotion() {
  pause.hidden = motion.matches;
  pause.setAttribute('aria-label', quiet() ? 'Resume animation' : 'Pause animation');
}
pause.addEventListener('click', () => {
  document.body.classList.toggle('paused');
  setMotion();
});
motion.addEventListener('change', setMotion);
setMotion();

const phone = document.querySelector('.phone');
const wire = document.querySelector('#wire');
const spark = document.querySelector('#spark');
const bubble = phone.querySelector('.speech');
const send = phone.querySelector('.send');
const dialogue = [
  ['I got the job!', 'Read Jules’s reply'],
  ['You must be thrilled!', 'Léa’s answer'],
  ['I’m scared to leave Dad.', 'Jules’s reply'],
  ['Want to talk about it?', 'Play it again']
];
let line = 0;
let pulse;
function speak() {
  line = (line + 1) % dialogue.length;
  const right = line % 2 === 1;
  phone.classList.toggle('concerned', line >= 2);
  phone.dataset.speaker = right ? 'right' : 'left';
  const [message, next] = dialogue[line];
  bubble.firstElementChild.textContent = right ? 'Jules says ' : 'Léa says ';
  bubble.lastChild.textContent = message;
  send.firstChild.textContent = next + ' ';
  cancelAnimationFrame(pulse);
  spark.style.opacity = 0;
  if (quiet()) return;
  bubble.animate([{scale:'.96',opacity:.45},{scale:'1',opacity:1}],{ duration:310 });
  const start = performance.now();
  const length = wire.getTotalLength();
  function draw(now) {
    const t = Math.max(0, Math.min(1,(now - start) / 850));
    const point = wire.getPointAtLength(length * (right ? t : 1 - t));
    spark.setAttribute('cx', point.x);
    spark.setAttribute('cy', point.y);
    spark.style.opacity = t < 1 && !quiet() ? 1 : 0;
    if (t < 1 && !quiet()) pulse = requestAnimationFrame(draw);
  }
  pulse = requestAnimationFrame(draw);
}
send.hidden = false;
send.addEventListener('click', speak);
phone.querySelector('.evening').addEventListener('click', speak);
phone.querySelector('.evening').classList.add('live');

// The two answers stay independent. The rating only changes the heart on the train.
const rating = document.querySelector('#feel');
const heart = document.querySelector('.heart');
const task = document.querySelector('.task');
function rate() {
  const value = rating.valueAsNumber;
  task.querySelector('output').value = value + ' / 9';
  heart.style.transform = 'scale(' + (.52 + value * .096) + ')';
  heart.firstElementChild.setAttribute('fill', 'hsl(' + (19 + value * 4) + ' 98% 70%)');
}
rating.addEventListener('input', rate);
rate();
task.hidden = false;

function choose(group, onChoice) {
  const buttons = group.querySelectorAll('button');
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => {
      buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      onChoice(index,button.textContent);
    });
  });
}
const response = task.querySelector('.response');
choose(task, (_, guess) => {
  const quote = document.createElement('q');
  quote.textContent = 'I’m relieved. Dad just texted. He’s coming to visit next weekend.';
  const comment = document.createElement('p');
  comment.textContent = guess === 'Relief'
    ? 'You picked the word Léa used. Could you tell why from her face?'
    : 'You chose ' + guess.toLowerCase() + '. One wave leaves a lot unsaid.';
  response.replaceChildren(quote, comment);
});

// Match the same facial landmarks across expressions, with an immediate still
// when motion is paused. These drawings illustrate the results, not test stimuli.
const faces = document.querySelector('.faces');
const results = faces.querySelector('.expressions');
const features = ['brow', 'eye', 'mouth'].map(id => document.getElementById(id));
const pupils = faces.querySelector('.pupils');
const expressions = [
  features.map(path => path.getAttribute('d')),
  ['M130 138Q153 128 168 119M232 119Q249 128 270 138',
   'M138 166Q153 133 169 166M231 166Q247 133 262 166',
   'M180 224Q200 189 220 224Q200 250 180 224Z'],
  ['M130 133Q149 145 168 148M232 148Q251 145 270 133',
   'M138 164Q153 158 169 168M231 168Q247 158 262 164',
   'M169 228Q200 204 231 228Q200 214 169 228Z']
];
const findings = [
  results.querySelector('.finding').textContent,
  'For fearful faces, accuracy fell. People also needed a stronger expression of fear before they could identify it.',
  'People were less accurate at identifying anger under MDMA. Feeling closer could still leave a warning signal unread.'
];
results.hidden = false;
choose(results, (index, label) => {
  const settings = {duration:quiet() ? 0 : 400, easing:'ease-out'};
  features.forEach((path, i) => {
    const d = expressions[index][i];
    const before = path.getAttribute('d');
    path.setAttribute('d', d);
    if (!quiet() && CSS.supports('d', 'path("M0 0")')) {
      path.animate([{d:'path("' + before + '")'}, {d:'path("' + d + '")'}],settings);
    }
  });
  const opacity = index ? 1 : 0;
  pupils.animate([{opacity:pupils.getAttribute('opacity')},{opacity}],settings);
  pupils.setAttribute('opacity',opacity);
  document.getElementById('expression-title').textContent = 'Illustration of ' + label.toLowerCase();
  results.querySelector('.finding').textContent = findings[index];
});

// A single phase controls all molecules. The range input also works without autoplay.
const synapse = document.querySelector('.synapse');
const modes = document.querySelector('.modes');
const scrub = document.querySelector('.scrub');
const dial = scrub.querySelector('input');
const play = scrub.querySelector('button');
const flash = synapse.querySelector('.activation');
const descriptions = {
  normal: 'Serotonin is released from a nerve ending. SERT transports serotonin back into the cell.',
  mdma: document.querySelector('#syn-desc').textContent,
  psilocybin: 'Psilocin binds to a serotonin receptor on the lower cell. SERT still takes up serotonin.',
  mmc: '4-MMC enters via SERT. Serotonin can exit through SERT and reach nearby receptors.'
};
const markers = Array.from(synapse.querySelectorAll('[data-track]'), node => {
  const name = node.dataset.track;
  const path = document.getElementById(name);
  return {node, name, path, length:path.getTotalLength()};
});
let phase = .3;
let autoplay = true;
let inView = false;
let lastFrame;
let runner;

const trackTiming = {
  inward: [0,.86,1],
  entry: [0,.38,.45],
  outward: [.42,.87,1],
  release: [.06,.65,1],
  bind: [.03,.48,1]
};
const frameCaption = synapse.querySelector('.frame-caption');
function describePhase(mode, arrival) {
  if (phase >= arrival) {
    return mode === 'psilocybin' ? 'Psilocin activates the receptor.' : 'Serotonin activates the receptor.';
  }
  if (mode === 'psilocybin') return 'Psilocin approaches the receptor.';
  if (mode === 'normal') return 'SERT brings serotonin back in.';
  if (phase < .42) return 'SERT carries ' + (mode === 'mdma' ? 'MDMA' : '4-MMC') + ' into the cell.';
  if (phase < .67) return 'Serotonin travels out through SERT.';
  return 'Serotonin crosses the gap.';
}
function drawSynapse() {
  const mode = synapse.dataset.mode;
  const reversing = mode === 'mdma' || mode === 'mmc';
  for (const {node,name,path,length} of markers) {
    const [start,arrive,end] = trackTiming[name === 'inward' && reversing ? 'entry' : name];
    const fraction = Math.max(0, Math.min(1, (phase-start)/(arrive-start)));
    const pos = path.getPointAtLength(length * fraction);
    node.setAttribute('transform','translate(' + pos.x + ' ' + pos.y + ')');
    const progress = Math.max(0, Math.min(1, (phase-start)*30, (end-phase)*30));
    node.style.opacity = (phase === 1 && arrive >= .48) || (phase === 0 && !start) ? 1 : progress;
  }
  const destination = reversing ? 'outward' : mode === 'normal' ? 'release' : 'bind';
  const arrival = trackTiming[destination][1];
  const message = describePhase(mode, arrival);
  if (frameCaption.textContent !== message) frameCaption.textContent = message;
  flash.style.opacity = phase >= arrival && phase < .98 ? 1 : 0;
  dial.value = Math.round(phase*1000);
  const value = Math.round(phase*100) + '%. ' + message;
  if (dial.getAttribute('aria-valuetext') !== value) dial.setAttribute('aria-valuetext', value);
}
function animateSynapse(now) {
  if (lastFrame != null) phase = (phase + Math.min(now - lastFrame, 100)/5400) % 1;
  lastFrame = now;
  drawSynapse();
  runner = requestAnimationFrame(animateSynapse);
}
function syncPlayback() {
  cancelAnimationFrame(runner);
  lastFrame = null;
  const stopped = !autoplay || quiet();
  scrub.classList.toggle('stopped', stopped);
  play.hidden = quiet();
  play.setAttribute('aria-label', stopped ? 'Play synapse animation' : 'Pause synapse animation');
  drawSynapse();
  if (inView && !document.hidden && !stopped) runner = requestAnimationFrame(animateSynapse);
}
function setMode(mode) {
  synapse.dataset.mode = mode;
  for (const panel of synapse.querySelectorAll('[data-copy]')) panel.hidden = panel.dataset.copy !== mode;
  document.querySelector('#syn-desc').textContent = descriptions[mode];
  phase = mode === 'psilocybin' ? .61 : mode === 'normal' ? .47 : .23;
  syncPlayback();
}
choose(modes, index => setMode(modes.children[index].dataset.mode));
play.addEventListener('click', () => {
  autoplay = !autoplay;
  syncPlayback();
});
dial.addEventListener('input', () => {
  autoplay = false;
  phase = dial.valueAsNumber/1000;
  syncPlayback();
});
pause.addEventListener('click', syncPlayback);
motion.addEventListener('change', syncPlayback);
document.addEventListener('visibilitychange', syncPlayback);
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  syncPlayback();
}).observe(synapse.querySelector('.cutaway'));
synapse.classList.add('single');
synapse.querySelector('.explain').classList.add('single');
frameCaption.hidden = scrub.hidden = modes.hidden = false;
setMode('mdma');

const tests = document.querySelector('.tests');
const studies = document.querySelector('.observations');
function showStudy(index) {
  Array.from(studies.children).forEach((study, i) => { study.hidden = i !== index; });
}
choose(tests, showStudy);
showStudy(0);
studies.classList.add('single');
tests.hidden = false;

// A feeling has a first-person witness. Checking a guess requires the other person.
const inlet = document.querySelector('.inlet');
const lenses = document.querySelector('.beacon-controls');
const lightNotes = document.querySelectorAll('.light-notes p');
const lightDescriptions = [
  document.querySelector('#bay-desc').textContent,
  'A paper boat carries a heart between Jules and Léa.',
  'Léa signals rain from her lighthouse. Across the water, Jules imagines sunshine.'
];
function showLight(index) {
  inlet.dataset.light = lenses.children[index].dataset.light;
  document.querySelector('#bay-desc').textContent = lightDescriptions[index];
  lightNotes.forEach((note,i) => { note.hidden = i !== index; });
}
choose(lenses,showLight);
showLight(0);
lenses.hidden = false;
