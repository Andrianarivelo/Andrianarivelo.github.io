/**
 * The crossing. Ten independent small pushes give a binomial liability.
 * Two cutoffs turn that distribution into a repeatable, illustrated cohort.
 * All probabilities and cutoffs below are creative toy parameters.
 */
(() => {
  'use strict';

  const MODEL = { trials: 10, pMin: 0.36, pMax: 0.55, slipAt: 6, swimAt: 8 };
  const STAGE = {
    duration: 4.8,
    lip: [476, 220],
    fracture: { outer: 404, inner: 218, toe: [442, 298] },
    shelves: [[303, 420, 318], [267, 379, 371], [214, 327, 432]],
    river: [410, 692, 514],
    swimFrame: 1 / 30,
  };

  const art = document.querySelector('[data-crossing]');
  if (!art) return;
  const figure = art.closest('figure');
  const fragment = art.querySelector('[data-fragment]');
  const fixedCut = art.querySelector('[data-bedrock-cut]');
  const looseCut = art.querySelector('[data-slide-cut]');
  const faultInk = art.querySelector('[data-fault-ink]');
  let faultX = STAGE.fracture.outer;
  const swimmers = new window.RiverSwimmers(art.querySelector('[data-river-performance]'));
  const umbrella = art.querySelector('[data-crossing-umbrella]');
  const canopy = umbrella.querySelector('[data-canopy]');
  const load = figure.querySelector('[data-load]');
  const events = figure.querySelector('[data-events]');
  const cue = figure.querySelector('#crossing-cue');
  const countAbove = figure.querySelector('[data-count-above]');
  const countLedge = figure.querySelector('[data-count-ledge]');
  const countSwim = figure.querySelector('[data-count-swim]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const verb = window.matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click';
  let animation = 0;
  let elapsed = 0;
  let previousFrame = null;
  let lastPaint = -1;
  let visible = true;
  let inRiver = [];

  // Read the original print. Its SVG document order already gives the crowd depth.
  const people = [...art.querySelector('[data-travellers]').children].map((node, id) => {
    const m = node.transform.baseVal.consolidate().matrix;
    return { node, id, x: m.e, y: m.f, scale: m.a, home: node.getAttribute('transform') };
  });

  // Distance to the broken lip assigns outcomes consistently across slider values.
  const edgeFirst = [...people].sort((a, b) => (b.x + b.y * 0.06) - (a.x + a.y * 0.06));
  const unit = n => Math.min(1, Math.max(0, n));
  const mix = (a, b, t) => a + (b - a) * t;
  const step = (t, a, b) => unit((t - a) / (b - a));
  const smooth = t => t * t * (3 - 2 * t);

  /** Rounded expected tail counts conserve the cohort and avoid random jitter on drag. */
  function counts(p) {
    const n = MODEL.trials;
    let mass = (1 - p) ** n;
    let slip = 0;
    let inWater = 0;
    for (let k = 0; k <= n; k++) {
      if (k >= MODEL.slipAt) slip += mass;
      if (k >= MODEL.swimAt) inWater += mass;
      mass *= ((n - k) / (k + 1)) * (p / (1 - p));
    }
    return { slip: Math.round(people.length * slip), inWater: Math.round(people.length * inWater) };
  }

  /** Space each group along its supporting ledge; a second row handles large groups. */
  function perch(index, total, [left, right, y], capacity) {
    const row = Math.floor(index / capacity);
    const column = index % capacity;
    const columns = Math.min(capacity, total - row * capacity);
    return [mix(left, right, (column + 0.5) / columns) + row * 3, y - row * 2.4];
  }

  /** Slice the same woodcut along two complementary edges. The inclined seam
   * crosses the plateau, runs through the rock face and exits above the ledges. */
  function cutCliff(intensity) {
    const { inner, outer, toe } = STAGE.fracture;
    faultX = mix(outer, inner, intensity);
    const deck = [[-13, 85], [-8, 102], [-12, 118], [-6, 132], [-10, 149],
      [-3, 170], [-7, 186], [1, 202], [0, 218]];
    const surface = deck.map(([dx, y]) => [faultX + dx, y]);
    const exposed = [[0.08, 230], [0.24, 238], [0.21, 248], [0.51, 259],
      [0.60, 273], [0.85, 283], [1, toe[1]]].map(([ratio, y]) => [mix(faultX, toe[0], ratio), y]);
    const seam = [...surface, ...exposed];
    const edge = 'M' + (faultX - 13) + ' 0L' + seam.map(p => p.join(' ')).join('L');
    fixedCut.setAttribute('d', edge + 'H760V590H0V0Z');
    looseCut.setAttribute('d', edge + 'H760V0Z');
    // Keep the preview ink inside the rock surface; the clips continue into open air.
    faultInk.setAttribute('d', 'M' + [...surface, ...exposed.slice(0, 2)].map(p => p.join(' ')).join('L'));
  }

  /** Assign nested outcomes. Swimmers are included in the group that lost its footing. */
  function distribute() {
    const intensity = (Number(load.value) + Number(events.value)) / 200;
    cutCliff(intensity);
    const { slip, inWater } = counts(mix(MODEL.pMin, MODEL.pMax, intensity));
    const caught = slip - inWater;
    countAbove.textContent = String(people.length - slip);
    countLedge.textContent = String(caught);
    countSwim.textContent = String(inWater);
    edgeFirst.forEach((person, rank) => {
      if (rank >= slip) {
        person.outcome = 'above';
      } else if (rank < inWater) {
        person.outcome = 'swim';
        person.landing = perch(rank, inWater, STAGE.river, 11);
        person.landing[1] += (rank % 3) * 10;
      } else {
        person.outcome = 'ledge';
        const i = rank - inWater;
        const shelf = i % STAGE.shelves.length;
        const total = Math.ceil((caught - shelf) / STAGE.shelves.length);
        person.landing = perch(Math.floor(i / 3), total, STAGE.shelves[shelf], 10);
      }
      person.umbrella = rank === inWater && caught > 0;
      const flight = person.outcome === 'swim' ? 1.33 : person.outcome === 'ledge'
        ? 0.81 + (person.landing[1] - 318) * 0.002 : 0;
      person.flightTime = flight + (person.umbrella ? 0.56 : 0);
      person.node.dataset.outcome = person.outcome;
      person.launch = 0.93 + (person.id * 13 % 19) * 0.036 + (rank % 4) * 0.037;
    });
  }

  /** Turn around the belly, so a somersault keeps the body on its falling arc. */
  function pose(person, x, y, angle, scale, squash = 1) {
    person.node.setAttribute('transform', 'translate(' + x + ' ' + y + ') scale(' +
      (scale / squash) + ' ' + (scale * squash) + ') rotate(' + angle + ' 0 -18)');
  }

  /** The umbrella briefly catches the air and then turns inside out. */
  function flyUmbrella(x, y, flight, scale) {
    const open = smooth(step(flight, 0, 0.18));
    const inverted = smooth(step(flight, 0.47, 0.55));
    const tilt = 12 - 23 * Math.sin(Math.PI * flight) + inverted * 24;
    umbrella.setAttribute('visibility', flight > 0 ? 'visible' : 'hidden');
    umbrella.setAttribute('transform', 'translate(' + (x + 6) + ' ' + (y - 11 * scale) +
      ') rotate(' + tilt + ') scale(' + scale + ')');
    canopy.setAttribute('transform', 'translate(0 -29) scale(' + mix(0.13, 1, open) +
      ' ' + mix(1, -0.75, inverted) + ') translate(0 29)');
  }

  /** Each figure has a wind-up, a moment suspended over the rim and a landing. */
  function drawPerson(person, t) {
    const { x, y, scale, id } = person;
    const start = 0.18 + (id % 6) * 0.045;
    const approach = smooth(step(t, start, person.launch - 0.18));
    const edgeX = Math.min(STAGE.lip[0], Math.max(faultX + 9, x + 17 + id % 13));
    const edgeY = STAGE.lip[1] - (id % 4) * 3;
    if (person.outcome === 'above') {
      // The double take travels through the rows from the broken edge to the back.
      const recoil = step(t, start + (449 - x) / 420, 1.75 + (449 - x) / 420);
      const hop = Math.abs(Math.sin(recoil * Math.PI * 2)) * (1 - recoil);
      const safeX = Math.min(x - (2 + id % 4), faultX - 18 - id % 7);
      pose(person, mix(x, safeX, approach), y - hop * (4 + id % 7),
        -12 * hop + 5 * Math.sin(recoil * Math.PI), scale);
      return;
    }
    const swimming = person.outcome === 'swim';
    const age = t - person.launch - person.flightTime;
    if (swimming && age >= 0) {
      person.node.setAttribute('visibility', 'hidden');
      swimmers.draw(person, age, reduce.matches);
      return;
    }
    if (t <= person.launch) {
      const skid = Math.sin(Math.PI * approach);
      const feet = Math.abs(Math.sin(approach * Math.PI * (3 + id % 3)));
      pose(person, mix(x, edgeX, approach), mix(y, edgeY, approach) - feet * 4.2,
        (13 + id % 9) * approach - skid * 9, scale, 1 - skid * 0.07);
      return;
    }
    const flight = step(t, person.launch, person.launch + person.flightTime);
    const sway = Math.sin(Math.PI * flight);
    let gravity = flight * flight;
    if (person.umbrella) {
      // Drift under the canopy, hang for a beat, then plunge as it folds.
      gravity = 0.24 * smooth(step(flight, 0, 0.48)) + 0.76 * step(flight, 0.48, 1) ** 2;
    }
    const fallX = mix(edgeX, person.landing[0], flight) + (swimming ? 8 : 51) * sway;
    const fallY = mix(edgeY, person.landing[1], gravity) - (13 + id % 10) * sway;
    const spring = step(age, 0, 0.45);
    const bounce = Math.abs(Math.sin(spring * 2 * Math.PI)) * (1 - spring);
    let angle = 20 * (1 - flight);
    if (person.umbrella) angle += 23 * Math.sin(flight * 3 * Math.PI) * sway;
    else if (id % 4 === 1) angle += 360 * smooth(flight);
    else if (id % 4 === 2) angle -= 305 * smooth(flight) + 55 * flight;
    else angle += Math.sin(flight * 3 * Math.PI) * sway * (id % 2 ? 42 : -31);
    const size = mix(scale, swimming ? 0.87 : 0.68, flight);
    pose(person, fallX, fallY - 8 * bounce, angle - 12 * bounce, size, 1 - 0.14 * bounce);
    if (person.umbrella) flyUmbrella(fallX, fallY - 8 * bounce, flight, size);
  }

  /** One short collapse before the swimmers take over the clock. */
  function draw(t) {
    const split = step(t, 0.38, 2.13);
    const quake = Math.sin(t * 43) * Math.sin(Math.PI * step(t, 0, 0.74)) * 1.7;
    const drop = split * split;
    fragment.setAttribute('transform', 'translate(' + (quake + 70 * split) + ' ' + (233 * drop) + ') rotate(' + (49 * split) + ' ' + faultX + ' 221)');
    fragment.setAttribute('opacity', String(1 - smooth(step(t, 1.73, 2.3))));
    people.forEach(p => drawPerson(p, t));
  }

  function state(name) {
    art.dataset.crossing = name;
    const moving = name === 'falling';
    const settled = name === 'settled';
    art.setAttribute('aria-disabled', String(moving));
    art.setAttribute('aria-label', settled ? 'Restore the cliff and crowd' : 'Break the cliff beneath the crowd');
    cue.textContent = moving ? 'The edge gives way.' : verb + (settled ? ' the drawing to reset.' : ' the drawing to break the cliff.');
  }

  /** Rebuild aquatic layers on a slider change so former swimmers reappear on land. */
  function clearWater() {
    swimmers.clear();
    umbrella.setAttribute('visibility', 'hidden');
    people.forEach(p => p.node.removeAttribute('visibility'));
  }

  function restore() {
    stopClock();
    elapsed = 0;
    clearWater();
    people.forEach(p => p.node.setAttribute('transform', p.home));
    fragment.removeAttribute('transform');
    fragment.removeAttribute('opacity');
    state('ready');
  }

  /** Suspend the river out of view. Returning resumes the stroke in the same position. */
  function stopClock() {
    cancelAnimationFrame(animation);
    animation = 0;
    previousFrame = null;
    lastPaint = -1;
  }

  function tick(now) {
    animation = 0;
    if (previousFrame !== null) elapsed += (now - previousFrame) / 1000;
    previousFrame = now;
    if (art.dataset.crossing === 'falling') {
      if (reduce.matches) elapsed = STAGE.duration;
      draw(elapsed);
      if (elapsed >= STAGE.duration) state('settled');
    } else if (elapsed - lastPaint >= STAGE.swimFrame) {
      for (const p of inRiver) swimmers.draw(p, elapsed - p.launch - p.flightTime, reduce.matches);
      lastPaint = elapsed;
    }
    runClock();
  }

  function runClock() {
    if (animation || !visible || document.hidden || art.dataset.crossing === 'ready') return;
    if (art.dataset.crossing === 'settled' && (reduce.matches || !inRiver.length)) return;
    animation = requestAnimationFrame(tick);
  }

  function adjust() {
    distribute();
    inRiver = people.filter(p => p.outcome === 'swim');
    if (art.dataset.crossing === 'falling') restore();
    if (art.dataset.crossing === 'settled') {
      clearWater();
      draw(elapsed);
      runClock();
    }
  }

  function motionPreference() {
    if (reduce.matches && art.dataset.crossing !== 'ready') {
      stopClock();
      elapsed = STAGE.duration;
      draw(elapsed);
      state('settled');
    } else runClock();
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) runClock(); else stopClock();
    }).observe(art);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopClock(); else runClock();
  });
  reduce.addEventListener('change', motionPreference);
  for (const control of [load, events]) control.addEventListener('input', adjust);
  adjust();
  state('ready');
  art.addEventListener('click', () => {
    if (art.dataset.crossing === 'falling') return;
    if (art.dataset.crossing === 'settled') { restore(); return; }
    state('falling');
    runClock();
  });
})();
