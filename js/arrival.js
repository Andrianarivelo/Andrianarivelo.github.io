/* The cover is already on screen. Its controls work independently of the
   scroll libraries, including when a reader opens the index during loading. */
(() => {
  'use strict';
  const flight = document.querySelector('.flight');
  flight.addEventListener('click', () => {
    flight.setAttribute('aria-pressed', flight.getAttribute('aria-pressed') !== 'true');
  });
  flight.disabled = false;

  const button = document.querySelector('.bar__index');
  const menu = document.getElementById('index');
  const main = document.getElementById('main');
  function setOpen(open) {
    if (open === !menu.hidden) return;
    menu.hidden = !open;
    button.setAttribute('aria-expanded', open);
    button.setAttribute('aria-label', open ? 'Close chapter index' : 'Open chapter index');
    button.querySelector('span').textContent = open ? 'close index' : 'index';
    main.inert = open;
    document.documentElement.classList.toggle('index-open', open);
    if (open) {
      window.__lenis?.stop();
      menu.scrollTop = 0;
      menu.querySelector('.index__list a').focus({ preventScroll: true });
    } else {
      window.__lenis?.start();
      button.focus({ preventScroll: true });
    }
  }
  button.addEventListener('click', () => setOpen(menu.hidden));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') setOpen(false);
  });
  menu.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    setOpen(false);
    // Before the scroll controller starts, native fragment navigation handles
    // both parsed and not-yet-parsed targets. Keep keyboard focus with the link.
    if (!link.hash || link.origin !== location.origin || link.pathname !== location.pathname) return;
    const target = document.getElementById(link.hash.slice(1));
    if (target && !event.defaultPrevented) {
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({preventScroll: true});
    }
  });
  if (location.hash === '#index') {
    setOpen(true);
    history.replaceState(history.state, '', location.pathname + location.search);
  }
  window.chapterIndex = { get open() { return !menu.hidden; }, close: () => setOpen(false) };
})();
