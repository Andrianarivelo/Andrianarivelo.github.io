/** Ink swimmers for the crossing. The host supplies the elapsed time since each impact. */
(() => {
  'use strict';

  const SVG = 'http://www.w3.org/2000/svg';
  const HEADS = './assets/img/crossing-people.svg?v=river-bathers-1#swimmer-';
  const TAU = 2 * Math.PI;
  const RIVER = { left: 390, right: 709, submerged: 0.32, surfaced: 1.05, splashEnd: 1.18 };
  const INK = '#2c2834';
  const FOAM = '#f1dfb8';

  // Four poses make a stroke cycle. Each pose locates the elbow and hand relative to the neck.
  const STROKES = [
    { name: 'crawl', rate: 0.82, offset: 0.50, tilt: 12, poses: [[-8,-2,-12,1],[-5,-10,-9,-7],[4,-9,10,-4],[6,-1,12,1]] },
    { name: 'breaststroke', rate: 0.64, offset: 0.06, tilt: 7, poses: [[3,-1,12,0],[1,-3,8,-2],[-7,-1,-8,2],[-3,1,3,1]] },
    { name: 'backstroke', rate: 0.70, offset: 0.50, tilt: -41, poses: [[1,0,10,1],[4,-5,7,-12],[-4,-7,-9,-12],[-8,-2,-14,0]] },
    { name: 'paddle', rate: 1.16, offset: 0.5, tilt: 2, poses: [[-1,0,3,-1],[1,-4,6,-3],[3,-2,7,1],[-1,1,1,3]] },
  ];

  const round = n => Math.round(n * 100) / 100;
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const ease = t => t * t * (3 - 2 * t);
  const place = (x, y) => 'translate(' + round(x) + ' ' + round(y) + ')';

  /** Build a namespaced element only once. Subsequent frames update its geometry. */
  function node(parent, tag, attributes = {}) {
    const element = document.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    parent.append(element);
    return element;
  }

  function path(parent, d, fill, stroke, width) {
    return node(parent, 'path', { d, fill, stroke, 'stroke-width': width });
  }

  /** A fine dark edge separates the wrist from the head and the light water. */
  function makeArm(group, tone, far) {
    const arm = node(group, 'g', { opacity: far ? 0.84 : 1 });
    return [
      path(arm, '', 'none', INK, far ? 2.85 : 3.35),
      path(arm, '', 'none', tone, far ? 1.55 : 2.05),
    ];
  }

  /** Smoothly join each hand-inked pose, keeping the elbow bent through the recovery. */
  function drawArm(arm, stroke, cycle, far) {
    const frame = (cycle - Math.floor(cycle)) * stroke.poses.length;
    const i = Math.floor(frame);
    const a = stroke.poses[i];
    const b = stroke.poses[(i + 1) % stroke.poses.length];
    const t = ease(frame - i);
    const [ex, ey, hx, hy] = a.map((v, k) => round(v + (b[k] - v) * t));
    const shoulder = far ? '-2,-1' : '-3,0';
    const handX = round(hx + (hx - ex) * 0.16);
    const handY = round(hy + (hy - ey) * 0.06);
    const d = 'M' + shoulder + ' L' + ex + ',' + ey + ' ' + hx + ',' + hy + ' ' + handX + ',' + handY;
    for (const line of arm) line.setAttribute('d', d);
  }

  /** Make a diver's splash and a cropped water surface for their stroke. */
  function makeSwimmer(layer, person) {
    const group = node(layer, 'g', { 'aria-hidden': 'true', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    const impact = node(group, 'g');
    const rings = path(impact, 'M-17 1Q-9 4 3 3.4T19 .8 M-11 -.4Q-4 -1.7 2 -1.2 M8 4.7l5-.7', 'none', FOAM, 1);
    const crown = node(impact, 'g');
    path(crown, 'M-12 .5Q-13 -2 -17 -6Q-10 -5 -7 -2Q-8 -8 -10 -12Q-4 -8 -2 -4L-.4 -15Q2 -9 3 -5Q7 -10 12 -12L7 -3Q12 -6 16 -5L11 -.3Q3 3 -5 1Z', '#8eb8ad', INK, 1.05);
    path(crown, 'M-10 -.4l-3 -3.4 6 3.1m3 -1.5-2.8-5.3M2 -1.2l.6-5.3m4.7 4.3 2.9-3.1', 'none', FOAM, 1.05);
    const drops = path(impact, 'M-15 -8.7l-2.2-2.2m9.1-3.3-.9-2.8m10.5 1.6.7-3m10.9 6.7 2.7-2.2m3 8.3 1.8-1', 'none', FOAM, 1.65);

    const moving = node(group, 'g');
    const wake = path(moving, 'M-8 1.8q-8 2-17 .3m8 2.1-5 .3m18-4q5-1.6 12-.2', 'none', '#b5c3b4', 1);
    // Clip only the body at the local waterline. The crown and reflected ripples can extend below it.
    const surface = node(moving, 'svg', { x: -24, y: -27, width: 48, height: 29, viewBox: '-24 -27 48 29', overflow: 'hidden' });
    const body = node(surface, 'g');
    const { skin, shirt } = person.node.dataset;
    const farArm = makeArm(body, skin, true);
    path(body, 'M-14 3Q-12 -.4 -8 -.4Q-5 -2 -2 -.7L2 .5 2 4Z', shirt, INK, 1.1);
    const head = node(body, 'use', { href: HEADS + person.id });
    const nearArm = makeArm(body, skin, false);
    const wash = path(moving, 'M-13 2q4-1.1 8 .1t8 .1m3-1.6 4-.7', 'none', FOAM, 1.1);
    return { group, impact, rings, crown, drops, moving, body, head, nearArm, farArm, wake, wash };
  }

  /** The crown opens, droplets arc down, and the last widening ring survives the impact. */
  function splash(swimmer, age, x, y) {
    const elapsed = clamp(age / RIVER.splashEnd, 0, 1);
    swimmer.impact.setAttribute('transform', place(x, y));
    swimmer.rings.setAttribute('transform', 'scale(' + round(0.25 + 1.45 * elapsed) + ' ' + round(0.45 + elapsed) + ')');
    swimmer.rings.setAttribute('opacity', round(1 - elapsed * elapsed));
    const crest = Math.min(1, age / 0.72);
    const height = 0.08 + Math.sin(Math.PI * Math.pow(crest, 0.75));
    swimmer.crown.setAttribute('transform', 'scale(' + round(0.4 + crest * 0.8) + ' ' + round(height) + ')');
    swimmer.crown.setAttribute('opacity', round(1 - crest * crest));
    const flight = clamp(age / 0.88, 0, 1);
    swimmer.drops.setAttribute('transform', place(0, 5 - 8 * Math.sin(Math.PI * flight) + 10 * flight * flight) + ' scale(' + round(0.38 + flight) + ' ' + round(0.55 + flight * 0.8) + ')');
    swimmer.drops.setAttribute('opacity', round(Math.sin(Math.PI * flight)));
  }

  class RiverSwimmers {
    constructor(layer) {
      this.layer = layer;
      this.swimmers = new Map();
    }

    clear() {
      this.layer.replaceChildren();
      this.swimmers.clear();
    }

    /** Draw one person's performance. At rest, choose a readable midstroke for each individual. */
    draw(person, age, still = false) {
      const { id, landing: [homeX, homeY] } = person;
      let swimmer = this.swimmers.get(id);
      if (!swimmer) {
        swimmer = makeSwimmer(this.layer, person);
        this.swimmers.set(id, swimmer);
      }

      const showImpact = !still && age < RIVER.splashEnd;
      swimmer.impact.style.display = showImpact ? '' : 'none';
      if (showImpact) splash(swimmer, age, homeX, homeY);
      const aboveWater = still || age > RIVER.submerged;
      swimmer.moving.style.display = aboveWater ? '' : 'none';
      if (!aboveWater) return;

      const style = id + Math.floor(id / 10);  // neighbouring rows use different strokes
      const stroke = STROKES[style % STROKES.length];
      const swimTime = still ? 0 : Math.max(0, age - RIVER.submerged);
      const cycle = ((id * 17) % 31) / 31 + swimTime * (stroke.rate + (id % 5) * 0.015);
      const beat = Math.sin(cycle * TAU);
      const emergence = still ? 1 : ease(clamp(swimTime / (RIVER.surfaced - RIVER.submerged), 0, 1));
      const radius = 9 + id % 8;
      const center = clamp(homeX, RIVER.left + radius, RIVER.right - radius);
      const start = Math.asin(clamp((homeX - center) / radius, -1, 1));
      const phase = ((style % 2) ? Math.PI - start : start) + swimTime * (0.32 + (id % 5) * 0.035);
      const travelX = center + Math.sin(phase) * radius;
      const facing = still ? (style % 2 ? -1 : 1) : Math.tanh(5 * Math.cos(phase));
      swimmer.moving.setAttribute('transform', place(travelX, homeY) + ' scale(' + round(facing) + ' 1)');
      swimmer.body.setAttribute('transform', place(0, (1 - emergence) * 16 + beat * 0.72));
      swimmer.head.setAttribute('transform', 'rotate(' + round(stroke.tilt + beat * 4) + ')');
      drawArm(swimmer.farArm, stroke, cycle + stroke.offset, true);
      drawArm(swimmer.nearArm, stroke, cycle, false);
      swimmer.wake.setAttribute('transform', 'scale(' + round(0.8 + (1 + beat) * 0.12) + ' 1)');
      swimmer.wake.setAttribute('opacity', round(emergence * 0.8));
      swimmer.wash.setAttribute('opacity', round(emergence));
    }
  }

  window.RiverSwimmers = RiverSwimmers;
})();
