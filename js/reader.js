/* Each standalone reading has static HTML. Activate below-fold plates near
   the viewport. The same links load normally when scripting is disabled. */
(() => {
  'use strict';
  const tasks = [];
  // Parse the illustrated cases when a reader starts the journey. A direct
  // link, print, search or keyboard navigation also needs the named targets.
  let later = document.querySelector('noscript[data-later]');
  function unfold() {
    if (!later) return;
    const cases = document.createElement('template');
    cases.innerHTML = later.textContent;
    later.replaceWith(cases.content);
    later = null;
    for (const task of tasks) {
      for (const section of document.querySelectorAll(task.selector)) near.observe(section);
    }
  }
  if (later) {
    for (const type of ['scroll','wheel','touchstart','focusin','pointerdown','keydown','beforeprint','hashchange'])
      addEventListener(type,unfold,{once:true,passive:true});
    if (location.hash) unfold();
  }
  const near = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      near.unobserve(entry.target);
      for (const task of tasks) if (entry.target.matches(task.selector)) task.load();
    }
  }, {rootMargin: '125% 0px'});
  for (const slot of document.head.querySelectorAll('[data-near]')) {
    const selector = slot.dataset.near;
    const sections = document.querySelectorAll(selector);
    let pending;
    const load = () => pending ||= new Promise(resolve => {
      const template = document.createElement('template');
      if (slot.localName === 'noscript') template.innerHTML = slot.textContent;
      const link = template.content.querySelector('link[rel="stylesheet"]');
      const source = slot.content?.querySelector('script[src][integrity]');
      const node = link || document.createElement('script');
      if (source) {
        node.integrity = source.integrity;
        node.src = source.src;
        node.async = false;
      }
      node.onload = node.onerror = resolve;
      slot.before(node);
    });
    tasks.push({selector, load});
    for (const section of sections) near.observe(section);
    if (!sections.length && !later) load();
  }
  function followHash() {
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    // Resolve the sizes above a direct link as well as its own diagram.
    Promise.all(tasks.map(task => task.load())).then(() => document.fonts.ready).then(() => {
      if (location.hash === '#' + target.id) target.scrollIntoView({behavior: 'instant'});
    });
  }
  if (location.hash) followHash();
  addEventListener('hashchange', followHash);
  addEventListener('beforeprint', () => tasks.forEach(task => task.load()));
  document.addEventListener('focusin', e => {
    for (const task of tasks) if (e.target.closest(task.selector)) task.load();
  });
})();

// The standalone guide keeps a vertical reading order. Its controls use
// the same manual, non-autoplay mode as the reduced-motion homepage.
if (document.querySelector('main#guide')) {
  const page = document.documentElement;
  const guide = document.querySelector('main#guide');
  const fallback = () => {
    guide.classList.remove('is-live');
    page.classList.add('no-js');
    document.getElementById('still-guide').setAttribute('data-failed', '');
  };
  const load = name => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/js/' + name + '.js?v=11c';
    script.async = false;
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  let started;
  function enable() {
    if (started) return started;
    guide.setAttribute('aria-busy','true');
    started = Promise.all([...(page.lang==='fr'?['french']:[]),'sequence','guide-signals','guide-night','guide-mouse',
      'guide-dioramas','guide'].map(load)).then(() => {
      if (!window.GuideDioramas) throw Error('Missing guide controls');
      window.GuideScenes.buildStill();
      page.classList.remove('no-js');
    }).catch(fallback).finally(() => guide.removeAttribute('aria-busy'));
    return started;
  }
  // The opening plate is already complete. Start the remaining instruments
  // on approach, and replay an early bell press once the listener exists.
  const bell = guide.querySelector('.nl-listen');
  bell.addEventListener('click', event => {
    if (bell.onclick) return;
    event.preventDefault();
    enable().then(() => bell.onclick?.());
  }, { once:true });
  for (const event of ['scroll','pointerdown','keydown','focusin']) {
    addEventListener(event, enable, { once:true, passive:true });
  }
  if (location.hash) enable();
}
