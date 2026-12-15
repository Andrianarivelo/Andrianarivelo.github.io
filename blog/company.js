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

// Let readers change the experience between tests and replay the cue test.
const test = document.querySelector('#cue-test');
const reveal = test.querySelector('.co-reveal');
const forecast = test.querySelector('.forecast');
const feedback = test.querySelector('.co-feedback');
const result = test.querySelector('.animal-result');

function showTest(active, guess) {
  const rise = test.dataset.frame !== '2';
  let message = '';
  if (active) {
    const matches = guess === (rise ? 'rise' : 'steady');
    const finding = rise ? 'Seeking increased.' : 'There was no clear increase.';
    message = guess && matches ? 'Your prediction fits the group result. ' + finding : finding;
  }
  test.classList.toggle('tested', active);
  forecast.hidden = active;
  feedback.textContent = message;
  reveal.textContent = active ? 'Back to the interval' : 'Reveal the result';
  result.hidden = !active;
}
test.querySelector('.animal-controls').addEventListener('click', event => {
  if (event.target.closest('button')) showTest(false);
});
forecast.addEventListener('click', event => {
  const button = event.target.closest('[data-guess]');
  if (!button) return;
  showTest(true, button.dataset.guess);
  reveal.focus({preventScroll:true});
});
reveal.addEventListener('click', () => showTest(!test.classList.contains('tested')));
showTest(false);
reveal.hidden = false;
