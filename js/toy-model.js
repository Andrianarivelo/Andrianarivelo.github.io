/**
 * The crossing. Ten independent small pushes give a binomial liability.
 * Two cutoffs turn that distribution into a repeatable, illustrated cohort.
 * All probabilities and cutoffs below are creative toy parameters.
 */
(() => {
  'use strict';

  const MODEL = { trials: 10, pMin: 0.36, pMax: 0.55, slipAt: 6, ferryAt: 8 };
  const STAGE = {
    duration: 4.8,
    lip: [449, 220],
    shelves: [[303, 420, 318], [267, 379, 371], [214, 327, 432]],
    seats: [467, 603, 513],
  };

  const art = document.querySelector('[data-crossing]');
  if (!art) return;
  const figure = art.closest('figure');
  const fragment = art.querySelector('[data-fragment]');
  const ferry = art.querySelector('[data-ferry]');
  const prow = art.querySelector('[data-prow]');
  const load = figure.querySelector('[data-load]');
  const events = figure.querySelector('[data-events]');
  const cue = figure.querySelector('#crossing-cue');
  const countAbove = figure.querySelector('[data-count-above]');
  const countLedge = figure.querySelector('[data-count-ledge]');
  const countFerry = figure.querySelector('[data-count-ferry]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const verb = window.matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click';
  let animation = 0;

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
    let aboard = 0;
    for (let k = 0; k <= n; k++) {
      if (k >= MODEL.slipAt) slip += mass;
      if (k >= MODEL.ferryAt) aboard += mass;
      mass *= ((n - k) / (k + 1)) * (p / (1 - p));
    }
    return { slip: Math.round(people.length * slip), aboard: Math.round(people.length * aboard) };
  }

  /** Space each group along its supporting ledge; a second row handles large groups. */
  function perch(index, total, [left, right, y], capacity) {
    const row = Math.floor(index / capacity);
    const column = index % capacity;
    const columns = Math.min(capacity, total - row * capacity);
    return [mix(left, right, (column + 0.5) / columns) + row * 3, y - row * 2.4];
  }

  /** Assign nested outcomes. The ferry passengers are included in everyone who fell. */
  function distribute() {
    const intensity = (Number(load.value) + Number(events.value)) / 200;
    const { slip, aboard } = counts(mix(MODEL.pMin, MODEL.pMax, intensity));
    const caught = slip - aboard;
    countAbove.textContent = String(people.length - slip);
    countLedge.textContent = String(caught);
    countFerry.textContent = String(aboard);
    edgeFirst.forEach((person, rank) => {
      if (rank >= slip) {
        person.outcome = 'above';
      } else if (rank < aboard) {
        person.outcome = 'ferry';
        person.landing = perch(rank, aboard, STAGE.seats, 11);
      } else {
        person.outcome = 'ledge';
        const i = rank - aboard;
        const shelf = i % STAGE.shelves.length;
        const total = Math.ceil((caught - shelf) / STAGE.shelves.length);
        person.landing = perch(Math.floor(i / 3), total, STAGE.shelves[shelf], 10);
      }
      person.node.dataset.outcome = person.outcome;
      person.launch = 0.93 + (person.id * 13 % 19) * 0.036 + (rank % 4) * 0.037;
    });
  }

  function pose(person, x, y, angle, scale) {
    person.node.setAttribute('transform', 'translate(' + x + ' ' + y + ') rotate(' + angle + ') scale(' + scale + ')');
  }

  /** Follow each sheet of ink from its original place to its contact point. */
  function drawPerson(person, t, boatX, boatY) {
    const { x, y, scale, id } = person;
    const towardsLip = smooth(step(t, 0.27, person.launch));
    const edgeX = STAGE.lip[0] + (id % 8) * 4;
    const edgeY = STAGE.lip[1] - (id % 4) * 3;
    if (person.outcome === 'above') {
      // The people who keep their footing step off the loosening seam.
      const safeX = Math.min(x - (2 + id % 4), 373 + id % 14);
      pose(person, mix(x, safeX, towardsLip), y, -5 * Math.sin(Math.PI * towardsLip), scale);
      return;
    }
    const aboard = person.outcome === 'ferry';
    const flightTime = aboard ? 1.32 : 0.77 + (person.landing[1] - 318) * 0.002;
    const flight = step(t, person.launch, person.launch + flightTime);
    if (!flight) {
      pose(person, mix(x, edgeX, towardsLip), mix(y, edgeY, towardsLip), 18 * towardsLip, scale);
      return;
    }
    const targetX = person.landing[0] + (aboard ? boatX : 0);
    const targetY = person.landing[1] + (aboard ? boatY : 0);
    const sway = Math.sin(Math.PI * flight);
    // On the lower shelves the first part arcs out beyond the overhang.
    const fallX = mix(edgeX, targetX, flight) + (aboard ? 5 : 51) * sway;
    const fallY = mix(edgeY, targetY, flight * flight) - 13 * sway;
    const bounce = Math.sin(Math.PI * step(t, person.launch + flightTime, person.launch + flightTime + 0.25));
    const angle = 18 * (1 - flight) + (id % 2 ? 40 : -42) * sway - 8 * bounce;
    pose(person, fallX, fallY - 5 * bounce, angle, mix(scale, aboard ? 0.86 : 0.68, flight));
  }

  /** One short collapse, then the ferryman carries his passengers downstream. */
  function draw(t) {
    const split = step(t, 0.38, 2.13);
    const quake = Math.sin(t * 43) * Math.sin(Math.PI * step(t, 0, 0.74)) * 1.7;
    const drop = split * split;
    fragment.setAttribute('transform', 'translate(' + (quake + 70 * split) + ' ' + (233 * drop) + ') rotate(' + (49 * split) + ' 410 221)');
    fragment.setAttribute('opacity', String(1 - smooth(step(t, 1.73, 2.3))));
    const depart = smooth(step(t, 3.13, STAGE.duration));
    const boatX = depart * 25;
    const boatY = -2 * Math.sin(t * 4) * Math.sin(Math.PI * t / STAGE.duration);
    const boatPose = 'translate(' + boatX + ' ' + boatY + ')';
    ferry.setAttribute('transform', boatPose);
    prow.setAttribute('transform', boatPose);
    people.forEach(p => drawPerson(p, t, boatX, boatY));
  }

  function state(name) {
    art.dataset.crossing = name;
    const moving = name === 'falling';
    const settled = name === 'settled';
    art.setAttribute('aria-disabled', String(moving));
    art.setAttribute('aria-label', settled ? 'Restore the cliff and crowd' : 'Break the cliff beneath the crowd');
    cue.textContent = moving ? 'The edge gives way.' : verb + (settled ? ' the drawing to reset.' : ' the drawing to break the cliff.');
  }

  /** Restore the exact static print, including the unbroken wedge of rock. */
  function restore() {
    cancelAnimationFrame(animation);
    people.forEach(p => p.node.setAttribute('transform', p.home));
    for (const node of [fragment, ferry, prow]) node.removeAttribute('transform');
    fragment.removeAttribute('opacity');
    state('ready');
  }

  function adjust() {
    distribute();
    if (art.dataset.crossing === 'settled') draw(STAGE.duration);
    else if (art.dataset.crossing === 'falling') restore();
  }

  for (const control of [load, events]) control.addEventListener('input', adjust);
  distribute();
  state('ready');
  art.addEventListener('click', () => {
    if (art.dataset.crossing === 'falling') return;
    if (art.dataset.crossing === 'settled') { restore(); return; }
    state('falling');
    const start = performance.now();
    function frame(now) {
      const t = reduce.matches ? STAGE.duration : Math.min(STAGE.duration, (now - start) / 1000);
      draw(t);
      if (t < STAGE.duration) animation = requestAnimationFrame(frame);
      else state('settled');
    }
    animation = requestAnimationFrame(frame);
  });
})();
