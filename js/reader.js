/* Each standalone reading has static HTML. Activate below-fold plates near
   the viewport. The same links load normally when scripting is disabled. */
(() => {
  'use strict';
  const tasks = [];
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
    if (!sections.length) load();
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
