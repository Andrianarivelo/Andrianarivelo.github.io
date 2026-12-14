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
