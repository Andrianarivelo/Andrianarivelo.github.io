// Each group selects a matching caption, drawing or evidence panel.
function connect(groupSelector, panelSelectors, onSelect) {
  const group = document.querySelector(groupSelector);
  const buttons = [...group.querySelectorAll('button')];
  const panels = panelSelectors.map(selector => [...document.querySelectorAll(selector)]);
  function select(index) {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
    panels.forEach(set => set.forEach((panel, i) => panel.toggleAttribute('hidden', i !== index)));
    onSelect?.(buttons[index]);
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => select(i)));
  select(0);
  group.hidden = false;
}

const sliders = document.querySelectorAll('.player rect');
connect('.moments', ['.lines p'], button => {
  const heights = button.dataset.mix.split(' ');
  sliders.forEach((slider, i) => slider.setAttribute('y', heights[i]));
});
const routeNames = {
  release: 'Transporters release messengers from a nerve ending.',
  block: 'Cocaine obstructs the return of dopamine into the cell.',
  gaba: 'GHB binds to a receptor that can reduce nerve activity.',
  vessel: 'The vessel widens as smooth muscle relaxes.',
  nmda: 'Ketamine blocks the flow of ions through an NMDA channel.'
};
const strip = document.querySelector('.action-strip');
connect('.bars', ['.sleeve > div'], button => {
  const model = button.dataset.model;
  strip.querySelectorAll('[data-route]').forEach(route => {
    route.toggleAttribute('hidden', route.dataset.route !== model);
  });
  strip.querySelector('figcaption').textContent = routeNames[model];
  strip.hidden = false;
});
document.querySelector('.hint').hidden = false;
connect('.lenses', ['.notes > div', '.atlas .layer']);
document.body.classList.add('ready');

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const pause = document.querySelector('#pause');
function setPaused(paused) {
  document.body.classList.toggle('paused', paused);
  pause.setAttribute('aria-label', paused ? 'Resume animation' : 'Pause animation');
}
function syncMotion() {
  pause.hidden = motion.matches;
  setPaused(motion.matches);
}
pause.addEventListener('click', () => setPaused(!document.body.classList.contains('paused')));
motion.addEventListener('change', syncMotion);
syncMotion();

const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => entry.target.classList.toggle('playing', entry.isIntersecting));
});
document.querySelectorAll('[data-animate]').forEach(scene => observer.observe(scene));
