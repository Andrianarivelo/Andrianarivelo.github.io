/**
 * The cliff illustration has three poses: balanced, spilling, and settled.
 * The SVG supplies the opening print. A single clock choreographs the slip,
 * the roll to the lip, the airborne marbles, and the five bystanders.
 */
(() => {
  'use strict';

  // Artwork coordinates are in the SVG's 720 by 580 viewBox, time in seconds.
  const STAGE = {
    ankle: [224, 231], wrist: [292, 147], lip: [337, 123],
    firstRelease: 0.67, releaseSpacing: 0.065, bowlRoll: 0.27,
    reboundTime: 0.54, floorBounce: 0.35, runout: 0.39,
    people: [
      { head: [324, 432], foot: [329, 523] },
      { head: [404, 403], foot: [410, 519] },
      { head: [480, 454], foot: [475, 565] },
      { head: [556, 388], foot: [559, 504] },
      { head: [641, 436], foot: [650, 549] },
    ],
  };

  const art = document.querySelector('[data-cliff-state]');
  if (!art) return;
  const caption = document.getElementById('cliff-cue');
  const carrier = art.querySelector('[data-carrier]');
  const basin = art.querySelector('[data-basin]');
  const load = art.querySelector('[data-bowl-load]');
  const spilled = art.querySelector('[data-spilled]');
  const crowd = [...art.querySelectorAll('[data-onlooker]')].map(node => {
    const number = Number(node.getAttribute('href').split('crowd-')[1]);
    return { node, ...STAGE.people[number - 1], number };
  });
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const action = window.matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click';
  const unit = n => Math.max(0, Math.min(1, n));
  const mix = (a, b, t) => a + (b - a) * t;

  /** Smoothstep between two timing marks gives the paper figures a hinged motion. */
  function ease(t, from, to) {
    const u = unit((t - from) / (to - from));
    return u * u * (3 - 2 * u);
  }

  /** Counterbalance first, tip forward, then catch the weight on the front foot. */
  function lean(t) {
    return -6 * ease(t, 0, 0.26) + 22 * ease(t, 0.26, 0.76)
      - 14 * ease(t, 1.65, 2.45) + 3 * ease(t, 2.45, 2.78);
  }

  /** The wrist tips farther than the torso and recovers with an empty bowl. */
  function tip(t) {
    return -8 * ease(t, 0, 0.28) + 69 * ease(t, 0.28, 1.17)
      - 38 * ease(t, 1.88, 2.72);
  }

  function hinge(node, angle, [x, y]) {
    node.setAttribute('transform', 'rotate(' + angle + ' ' + x + ' ' + y + ')');
  }

  /** Apply the same two hinges as the SVG so marbles leave the moving lip exactly. */
  function rotate([x, y], [cx, cy], degrees) {
    const a = degrees * Math.PI / 180;
    return [
      cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a),
      cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a),
    ];
  }

  // Put the marbles nearest the rim into the air first, without changing paint order.
  const marbles = [...load.children].map(node => ({
    node, x: Number(node.getAttribute('x')), y: Number(node.getAttribute('y')),
  })).sort((a, b) => b.x - a.x || a.y - b.y);
  marbles.forEach((m, i) => {
    m.release = STAGE.firstRelease + i * STAGE.releaseSpacing;
    m.origin = rotate(rotate(STAGE.lip, STAGE.wrist, tip(m.release)), STAGE.ankle, lean(m.release));
    m.person = (i * 3 + Math.floor(i / 5)) % STAGE.people.length;
    const person = STAGE.people[m.person];
    const side = i % 2 ? -1 : 1;
    m.contact = [person.head[0] + side * (i % 6), person.head[1] - 8];
    m.flight = 0.7 + 0.0007 * Math.abs(m.origin[0] - m.contact[0]);
    m.floor = [m.contact[0] + side * (19 + i % 4 * 4), person.foot[1] + i % 4 * 3];
    m.drift = side * (15 + i % 4 * 5);
  });
  const end = Math.max(...marbles.map(m => m.release + m.flight))
    + STAGE.reboundTime + STAGE.floorBounce + STAGE.runout;

  /** The same printed dot moves between layers once it clears the bowl. */
  function place(m, parent, x, y) {
    if (m.node.parentNode !== parent) parent.append(m.node);
    m.node.setAttribute('x', x);
    m.node.setAttribute('y', y);
  }

  /** A parabola meeting both endpoints with a controllable upward bow. */
  function arc(from, to, u, lift) {
    return [mix(from[0], to[0], u), mix(from[1], to[1], u) - 4 * lift * u * (1 - u)];
  }

  /** Roll, fall, glance off a head, bounce once on the ground, then roll to rest. */
  function paintMarble(m, t) {
    let age = t - m.release;
    if (age < 0) {
      const u = ease(age, -STAGE.bowlRoll, 0);
      place(m, load, mix(m.x, STAGE.lip[0], u), mix(m.y, STAGE.lip[1], u));
      return;
    }
    let position;
    if (age < m.flight) {
      // A low initial vertical velocity makes gravity visible on the long drop.
      position = arc(m.origin, m.contact, age / m.flight, (m.contact[1] - m.origin[1]) * 0.28);
    } else if ((age -= m.flight) < STAGE.reboundTime) {
      position = arc(m.contact, m.floor, age / STAGE.reboundTime, 43);
    } else if ((age -= STAGE.reboundTime) < STAGE.floorBounce) {
      position = arc(m.floor, [m.floor[0] + m.drift, m.floor[1]], age / STAGE.floorBounce, 14);
    } else {
      const u = unit((age - STAGE.floorBounce) / STAGE.runout);
      position = [m.floor[0] + m.drift * (1 + 0.65 * (1 - (1 - u) ** 2)), m.floor[1]];
    }
    place(m, spilled, ...position);
  }

  /** Each onlooker flinches when one of the marbles reaches their silhouette. */
  function paint(t) {
    hinge(carrier, lean(t), STAGE.ankle);
    hinge(basin, tip(t), STAGE.wrist);
    marbles.forEach(m => paintMarble(m, t));
    crowd.forEach(person => {
      let flinch = 0;
      for (const m of marbles) {
        if (m.person !== person.number - 1) continue;
        const age = t - m.release - m.flight;
        if (age >= 0 && age < 0.53) flinch += Math.sin(Math.PI * age / 0.53) * Math.exp(-2 * age);
      }
      hinge(person.node, Math.min(1, flinch) * (person.number % 2 ? -7 : 9), person.foot);
    });
  }

  function state(name) {
    art.dataset.cliffState = name;
    const settled = name === 'settled';
    art.setAttribute('aria-label', settled ? 'Reset the cliff illustration' : 'Tip the bowl of marbles');
    art.setAttribute('aria-disabled', String(name === 'spilling'));
    caption.textContent = name === 'spilling' ? '' : action + (settled ? ' the drawing to reset.' : ' the drawing to tip the bowl.');
  }

  state('ready');
  art.addEventListener('click', () => {
    if (art.dataset.cliffState === 'spilling') return;
    if (art.dataset.cliffState === 'settled') {
      paint(0);
      state('ready');
      return;
    }
    state('spilling');
    const start = performance.now();
    function frame(now) {
      const t = reduced.matches ? end : Math.min(end, (now - start) / 1000);
      paint(t);
      if (t < end) requestAnimationFrame(frame);
      else state('settled');
    }
    requestAnimationFrame(frame);
  });
})();
