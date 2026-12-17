/* The cover is already on screen. Its controls work independently of the
   scroll libraries, including when a reader opens the index during loading. */
(() => {
  'use strict';
  const flight = document.querySelector('.flight');
  flight.addEventListener('click', () => {
    flight.setAttribute('aria-pressed', flight.getAttribute('aria-pressed') !== 'true');
  });
  flight.disabled = false;

  const notes = document.querySelector('.notes-switch');
  notes.hidden = false;
  notes.addEventListener('click', () => {
    const active = menu.classList.toggle('show-notes');
    notes.setAttribute('aria-pressed',String(active));
  });
  const button = document.querySelector('.bar__index');
  const menu = document.getElementById('index');
  const main = document.getElementById('main');
  function setOpen(open) {
    if (open === !menu.hidden) return;
    menu.hidden = !open;
    button.setAttribute('aria-expanded', open);
    button.setAttribute('aria-label', open ? (document.documentElement.lang==='fr'?'Fermer le sommaire':'Close chapter index') : (document.documentElement.lang==='fr'?'Ouvrir le sommaire':'Open chapter index'));
    button.querySelector('span').textContent = open ? (document.documentElement.lang==='fr'?'fermer':'close index') : (document.documentElement.lang==='fr'?'sommaire':'index');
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

// Keep the address copyable without filling history on each slider step.
window.shareChapter = (hash, changes) => {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries(changes)) {
    if (value == null) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  url.hash = hash;
  history.replaceState(history.state, '', url);
};

/* Only the cover is needed for a first paint. Start watching the next spread
   as soon as the reader moves, tabs into the page or requests a fragment. */
(() => {
  'use strict';
  document.documentElement.classList.replace('no-js','js');
  const sections = [...document.querySelectorAll('main > .chapter')];
  const byId = id => document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const assets = {
    question: ['question valley'],
    model: ['model', 'toy-model'],
    factors: ['factors factor-botany valley', 'factor-stories factor-scenes factors factors-tree'],
    approach: ['approach compute', 'sequence molecules-data molecule-viewer behavior-scene neuron-scene compute-scene'],
    guide: ['guide guide-signals guide-acts guide-reels guide-burden guide-outcomes guide-stories night-line guide-route',
      'sequence guide-route guide-signals guide-night guide-mouse guide-dioramas guide guide-portraits guide-stories guide-acts guide-reels guide-burden guide-outcomes'],
    path: ['path'], 'so-far': ['path'], papers: ['papers','citations'], tools: ['tools'], about: ['about', 'portrait'],
    paris: ['visit','visit'], contact: ['contact'],
  };
  const resources = new Map();
  function load(type, names = '') {
    return Promise.all(names.split(' ').filter(Boolean).map(name => {
      const url = '/' + type + '/' + name + '.' + type + '?v=11d';
      if (!resources.has(url)) resources.set(url, new Promise((resolve, reject) => {
        const node = document.createElement(type === 'css' ? 'link' : 'script');
        // Ordered classic scripts can download in parallel, including dependencies.
        if (type === 'css') { node.rel = 'stylesheet'; node.href = url; }
        else { node.async = false; node.src = url; }
        node.onload = resolve;
        node.onerror = () => reject(new Error('Unavailable resource ' + url));
        document.head.append(node);
      }));
      return resources.get(url);
    }));
  }
  async function readGuide(section) {
    const response = await fetch('./guide.html');
    if (!response.ok) throw new Error('Field guide unavailable');
    const template = document.createElement('template');
    const html = await response.text();
    template.innerHTML = html.replace(/<noscript data-later>([\s\S]*?)<\/noscript>/,'$1');
    const content = template.content.querySelector('main');
    content.querySelectorAll(':scope > h1, :scope > h2, :scope > .reader-note').forEach(heading => heading.remove());
    section.querySelector('.guide__head').after(...content.childNodes);
    for (const link of document.querySelectorAll('a[href^="./guide.html#"]')) link.setAttribute('href', link.hash);
  }

  let core;
  const pending = new Map();
  function prepare(section) {
    if (pending.has(section)) return pending.get(section);
    if (!core) {
      const libraries = reduced ? '' : 'vendor/gsap.min vendor/ScrollTrigger.min vendor/SplitText.min vendor/DrawSVGPlugin.min vendor/lenis.min';
      if (document.documentElement.lang === 'fr') load('js','french');
      core = Promise.all([load('css', 'journey'), load('js', libraries + ' journey main')]);
    }
    const [css,js] = assets[section.id] || [];
    section.setAttribute('aria-busy','true');
    const status = document.createElement('span');
    status.className = 'chapter-loading';
    status.setAttribute('role','status');
    status.textContent = 'Loading ' + section.dataset.label.split(' / ').pop() + '…';
    section.append(status);
    // With scripting disabled the browser draws these illustrations in place.
    // Otherwise parse their SVG only when the chapter is about to be shown.
    for (const art of section.querySelectorAll('noscript[data-art]')) {
      const template = document.createElement('template');
      template.innerHTML = art.textContent;
      art.replaceWith(template.content);
    }
    const markup = section.id === 'guide' ? readGuide(section) : Promise.resolve();
    const task = Promise.all([core, load('css',css), markup.then(() => load('js',js))])
      .then(() => {
        // Keep the same line in view when a spread *above* a deep link
        // replaces its placeholder, including the space added by pinning.
        const next = section.nextElementSibling;
        const before = next?.getBoundingClientRect().top;
        section.setAttribute('data-ready','');
        window.mountChapter(section);
        visible.observe(section);
        if (before <= 1 && !seeking) {
          const delta = next.getBoundingClientRect().top - before;
          if (window.__lenis) window.__lenis.scrollTo(scrollY + delta, {immediate:true,force:true});
          else scrollBy(0,delta);
        }
      })
      .catch(error => {
        console.warn(error);
        section.classList.add('static-view');
        const message = document.createElement('p');
        message.className = 'reader-note';
        message.textContent = 'The interactive view could not load. The text is still available.';
        section.prepend(message);
        if (section.id === 'guide') {
          for (const link of section.querySelectorAll('a[data-route]')) link.href = './guide.html' + link.hash;
        }
      })
      .finally(() => {
        section.setAttribute('data-ready','');
        section.removeAttribute('aria-busy');
        status.remove();
      });
    pending.set(section, task);
    return task;
  }

  const visible = new IntersectionObserver(entries => {
    for (const e of entries) e.target.classList.toggle('is-away', !e.isIntersecting);
  });
  // Only mounted chapters have animations to suspend.
  visible.observe(byId('top'));
  let watch;
  let seeking = false;
  function start() {
    if (watch || seeking) return;
    watch = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) {
        watch.unobserve(e.target);
        prepare(e.target);
      }
    }, {rootMargin:'90% 0px'});
    sections.forEach(section => watch.observe(section));
  }
  for (const event of ['scroll','wheel','touchmove']) addEventListener(event, start, {once:true, passive:true});
  document.addEventListener('focusin', e => {
    const section = e.target.closest('.chapter');
    if (section && section.id !== 'top') { start(); prepare(section); }
  });

  // Preserve old field guide URLs, including hashes inside the optional reels.
  let revision = 0;
  async function jump(hash, push) {
    const rev = ++revision;
    seeking = true;
    const id = hash.slice(1);
    const section = byId(id)?.closest('.chapter') || byId(id) || byId('guide');
    window.chapterIndex.close();
    if (section.matches('.chapter')) {
      const waiting = setTimeout(() => {
        if (rev === revision) document.getElementById('wait').textContent = 'Loading ' + section.dataset.label.split(' / ').pop() + '…';
      }, 240);
      await prepare(section);
      clearTimeout(waiting);
    }
    if (rev === revision) document.getElementById('wait').textContent = '';
    await document.fonts.ready;
    if (rev !== revision) return;
    seeking = false;
    const target = byId(id);
    if (!target) {
      if (section.classList.contains('static-view')) location.href = './guide.html' + hash;
      return;
    }
    requestAnimationFrame(start);
    if (push && hash !== location.hash) history.pushState(null,'',hash);
    if (section.id === 'guide' && window.GuideRoute) return window.GuideRoute.visit(target);
    if (section.id === 'factors' && id.startsWith('factor-')) window.__factors?.select(id.slice(7));
    const pin = id === 'molecules' && window.ScrollTrigger?.getAll().find(entry => entry.trigger === target.closest('.scales__pin'));
    const destination = pin ? pin.start + target.offsetLeft : target;
    if (window.__lenis) {
      window.__lenis.resize();
      window.__lenis.scrollTo(destination, { immediate:true, force:true });
    } else target.scrollIntoView({behavior:'instant'});
    if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
    target.focus({preventScroll:true});
  }
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="#"], a[href^="./guide.html#"]');
    if (!link || link.matches('[data-factor], .guide__station') || !link.hash || link.hash === '#main') return;
    if (window.GuideRoute && link.matches('[data-route],[data-leave-guide],[href="#guide"],[href="#circuit-treatments"]')) return;
    event.preventDefault();
    jump(link.hash,true);
  },true);
  function restore() {
    const hash = location.hash;
    if (hash && !['#top','#main','#index'].includes(hash)) jump(hash,false);
    else if (scrollY) start();
  }
  // Modifier keys keep single-letter screen reader commands available.
  const stops = ['top','question','model','factors','approach','guide',
    'path','so-far','papers','tools','about','paris','contact'];
  document.addEventListener('keydown', event => {
    if (!event.altKey || event.shiftKey || event.ctrlKey || event.metaKey ||
        !['PageUp','PageDown'].includes(event.key) || event.defaultPrevented ||
        event.target.closest('input,textarea,select,[contenteditable],[role=application]')) return;
    const visible = stops.map(byId);
    let number = visible.findLastIndex(n => n?.getClientRects().length &&
      n.getBoundingClientRect().top <= innerHeight*.38);
    event.preventDefault();
    const next = stops[Math.max(0, Math.min(stops.length-1,number+(event.key==='PageUp'?-1:1)))];
    if (next==='guide' && window.GuideRoute) {
      window.chapterIndex.close();
      history.pushState(null,'','#guide');
      window.GuideRoute.visit(byId('guide'));
    } else jump('#'+next,true);
  });
  addEventListener('hashchange',restore);
  addEventListener('pageshow',() => { if (scrollY) start(); });
  // A restored scroll position is handled by pageshow. Avoid a forced
  // layout on a fresh visit while the cover is still settling.
  if (location.hash) restore();
})();

// Tabbing into a horizontally pinned panel should move the panel with focus.
document.addEventListener('focusin', ({target}) => {
  if (!target.matches(':focus-visible') || target.tabIndex < 0) return;
  const panel = target.closest('.scales .panel');
  const pin = panel && window.ScrollTrigger?.getAll().find(entry => entry.trigger === panel.closest('.scales__pin'));
  if (pin) {
    const y = pin.start + panel.offsetLeft;
    if (window.__lenis) window.__lenis.scrollTo(y, {immediate:true,force:true});
    else scrollTo(0,y);
  }
  if (target.closest('.reel__panel')) window.GuideReels?.goTo(target, true);
});

// Use the visible chapter even if the reader scrolled away from a deep link.
(() => {
  const link = document.querySelector('.bar a[hreflang]');
  const path = link.pathname;
  function destination() {
    const chapters = [...document.querySelectorAll('main > .chapter, #faculty, #glance, [data-subchapter], .guide__next')];
    const current = chapters.filter(n => n.getClientRects().length &&
      n.getBoundingClientRect().top <= innerHeight * .42).pop();
    let id = current?.id || (current ? 'circuit-treatments' : 'top');
    const exact = document.getElementById(location.hash.slice(1));
    if (exact && current?.contains(exact) && exact.getBoundingClientRect().bottom > 0 &&
        exact.getBoundingClientRect().top < innerHeight) id = exact.id;
    link.href = path + location.search + (id === 'top' ? '' : '#' + id);
  }
  for(const event of ['focus','pointerdown','click','contextmenu']) link.addEventListener(event,destination);
})();

const printButton = document.querySelector('.handout');
printButton.hidden = false;
printButton.addEventListener('click', () => window.print());
document.querySelector('.bar__index').addEventListener('click', () => {
  const section = [...document.querySelectorAll('main > .chapter,[data-subchapter],.guide__next')]
    .filter(n => n.getClientRects().length && n.getBoundingClientRect().top <= innerHeight*.42).pop();
  const link = document.querySelector('#index .reading-link');
  link.hash = section?.closest('.chapter')?.id || 'top';
});

// On the first visit the worker cannot see requests made before it took
// control. Prime the cache with those resources from the browser HTTP cache.
if ('serviceWorker' in navigator && isSecureContext) {
  addEventListener('load', async () => {
    try {
      const first = !navigator.serviceWorker.controller;
      await navigator.serviceWorker.register('/sw.js');
      if (first) {
        const ready = await navigator.serviceWorker.ready;
        ready.active.postMessage({seen:performance.getEntriesByType('resource').map(e=>e.name)});
      }
    } catch { /* Private browsing and restrictive storage settings are fine. */ }
  },{once:true});
}
