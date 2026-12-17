/* Same rain, different risks. All levels are invented units, including the line. */
(() => {
  'use strict';
  const model = document.querySelector('#model');
  if (!model) return;
  const find = selector => model.querySelector(selector);
  const scene = find('.model__storm');
  const pause = find('.model__pause');
  const reset = find('.model__reset');
  const stress = find('#model-stress');
  const support = find('#model-support');
  const rain = find('.model__rain');
  const status = find('[data-model-status]');
  const total = find('[data-model-count]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // One person for each pairing of ten inherited and ten past-experience scores.
  const baseline = Array.from({length: 100}, (_, i) =>
    20 + 2.5 * (i % 10 + Math.floor(i / 10)));
  const threshold = 60;
  const examples = [22, 55, 88];
  const jars = Array.from(model.querySelectorAll('.model__level'));
  const boats = model.querySelectorAll('.model__vessel');
  const marks = find('.model__dots');
  const dots = baseline.map(() => marks.appendChild(document.createElement('i')));
  const ranked = baseline.slice().sort((a, b) => b - a);
  let count = 0;
  let visible = false;
  let paused = false;
  let firstVisit = true;
  let frame = 0;
  let announcement;
  let offset = stress.valueAsNumber - support.valueAsNumber;

  jars.forEach((jar, i) => {
    boats[i].querySelector('.model__splash').style.animationDelay = -i * .56 + 's';
    for (const part of [boats[i].querySelector('.model__boat'), jar.querySelector('.model__wave')]) {
      part.style.animationDelay = -i * .95 + 's';
    }
  });

  function paint(value) {
    offset = value;
    jars.forEach((jar, i) => {
      const level = baseline[examples[i]] + value;
      // The glass holds 100 units over 270 SVG pixels, with its floor at 520.
      jar.setAttribute('transform', 'translate(0 ' + (520 - level * 2.7) + ')');
      boats[i].setAttribute('transform', jar.getAttribute('transform'));
      const over = String(level >= threshold);
      if (jar.dataset.over !== over) jar.dataset.over = over;
    });
    let next = ranked.findIndex(start => start + value < threshold);
    if (next === -1) next = ranked.length;
    if (next !== count) {
      // Only repaint the marks that crossed the line this frame.
      for (let i = Math.min(next, count); i < Math.max(next, count); i++) {
        dots[i].classList.toggle('over', i < next);
      }
      count = next;
    }
    if (total.textContent !== String(count)) total.textContent = count;
  }

  const comparison = find('.rain-compare');
  const mark = find('[data-mark]');
  const difference = find('[data-difference]');
  const instruction = difference.textContent;
  let saved;
  const query = new URLSearchParams(location.search);
  const number = (s,max) => /^\d{1,2}$/.test(s) && Number(s)<=max;
  for (const input of [stress,support]) {
    const value = query.get(input.id.slice(6));
    if (number(value, Number(input.max))) { input.value = value; firstVisit = false; }
  }
  const pair = query.get('mark')?.split(',');
  if (pair?.length === 2 && number(pair[0],32) && number(pair[1],16)) {
    const level = Number(pair[0])-Number(pair[1]);
    saved = {stress:pair[0], support:pair[1], count:baseline.filter(n=>n+level>=threshold).length};
    mark.textContent = 'Clear mark';
  }
  paused = query.get('paused') === '1';
  if (paused) {
    pause.classList.add('paused');
    pause.setAttribute('aria-label','Resume animation');
  }
  function share() {
    window.shareChapter('model', {
      stress: stress.value, support: support.value,
      mark: saved ? saved.stress+','+saved.support : null, paused: paused ? '1' : null
    });
  }
  comparison.hidden = false;
  mark.addEventListener('click', () => {
    firstVisit = false;
    update();
    saved = saved ? null : { count, stress: stress.value, support: support.value };
    mark.textContent = saved ? 'Clear mark' : 'Mark this result';
    describe(true);
    share();
    window.ScrollTrigger?.refresh();
  });

  function describe(announce) {
    if (saved) {
      const change = count - saved.count;
      const delta = change ? Math.abs(change) + (change > 0 ? ' more' : ' fewer') + ' at or above the line.' : 'The count is unchanged.';
      difference.textContent = 'Marked ' + saved.count + ' of 100 at stress ' + saved.stress + ' and support ' + saved.support + '. ' + delta;
    } else difference.textContent = instruction;
    const positions = ['Left', 'Middle', 'Right'];
    const levels = examples.map((person, i) =>
      positions[i] + ' jar ' + (baseline[person] + offset >= threshold ? 'at or above' : 'below') + ' the line.');
    find('#model-levels').textContent = levels.join(' ');
    if (announce) {
      announcement = setTimeout(() => {
        status.textContent = count + ' of 100 at or above the line. ' + levels.join(' ') + (saved ? ' ' + difference.textContent : '');
      }, 180);
    }
  }

  function update(duration = 0, announce = false) {
    if (announce) share();
    cancelAnimationFrame(frame);
    clearTimeout(announcement);
    const target = stress.valueAsNumber - support.valueAsNumber;
    for (const input of [stress, support]) {
      input.style.setProperty('--value', (100 * input.valueAsNumber / input.max) + '%');
    }
    const intensity = stress.valueAsNumber / stress.max;
    scene.classList.toggle('dry', intensity === 0);
    scene.style.setProperty('--cloud', .76 + .31 * Math.sqrt(intensity));
    scene.style.setProperty('--sun', Math.min(20, (0.5 - intensity) * 114) + 'px');
    rain.style.opacity = intensity ? .6 + .4 * intensity : 0;
    rain.children[1].style.opacity = Math.min(1, intensity * 3);
    rain.children[2].style.opacity = Math.max(0, intensity * 2 - .65);
    const full = intensity === 1;
    find('.model__cue').textContent = full ? 'Tap to stop the rain' : 'Tap the cloud to add rain';

    if (!duration || paused || reduced.matches || !visible || offset === target) {
      paint(target);
      describe(announce);
      return;
    }
    const start = performance.now();
    const from = offset;
    function tick(now) {
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      paint(from + (target - from) * t * (2 - t));
      if (t < 1) frame = requestAnimationFrame(tick);
      else describe(announce);
    }
    frame = requestAnimationFrame(tick);
  }

  function run() {
    pause.hidden = reduced.matches;
    const moving = visible && !paused && !reduced.matches && !document.hidden;
    model.classList.toggle('raining', moving);
    if (!moving) update();
    if (visible && firstVisit) {
      firstVisit = false;
      if (moving) {
        paint(-support.valueAsNumber);
        update(1850);
      }
    }
  }

  // Any input takes over immediately, including during the opening shower.
  for (const input of [stress, support]) {
    input.addEventListener('input', () => {
      firstVisit = false;
      update(0, true);
    });
  }
  scene.addEventListener('click', () => {
    firstVisit = false;
    const max = Number(stress.max);
    stress.value = stress.valueAsNumber === max ? 0 : Math.min(max, stress.valueAsNumber + 4);
    update(420, true);
  });
  reset.addEventListener('click', () => {
    firstVisit = false;
    stress.value = stress.defaultValue;
    support.value = support.defaultValue;
    update(450, true);
  });
  pause.addEventListener('click', () => {
    paused = !paused;
    share();
    pause.classList.toggle('paused', paused);
    pause.setAttribute('aria-label', paused ? 'Resume animation' : 'Pause animation');
    run();
  });

  scene.disabled = false;
  scene.removeAttribute('aria-label');  // The visible cue now names the button and changes with the rain.
  find('.model__cue').hidden = find('.model__controls').hidden = reset.hidden = false;
  update();
  reduced.addEventListener('change', run);
  document.addEventListener('visibilitychange', run);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .18;
    run();
  }, {threshold: .18});
  observer.observe(scene);
})();
