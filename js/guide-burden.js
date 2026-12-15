/* The station platform and the two hotels. Keep the numbers in the text:
   each hotel has one window per person in the printed rate per hundred. */
(() => {
  'use strict';
  const all = (root, selector) => [...root.querySelectorAll(selector)];
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) target.classList.toggle('is-seen', isIntersecting);
  });
  document.querySelectorAll('.rx-scene').forEach(scene => observer.observe(scene));

  function choices(section, paint) {
    const buttons = all(section, '.rx-switch button');
    const notes = buttons.map(button => document.getElementById(button.getAttribute('aria-controls')));
    function choose(index) {
      buttons.forEach((button, i) => {
        button.setAttribute('aria-pressed', String(i === index));
        notes[i].classList.toggle('is-shown', i === index);
      });
      paint(index, notes[index], buttons[index].textContent);
    }
    buttons.forEach((button, i) => {
      button.addEventListener('click', () => choose(i));
      button.addEventListener('keydown', event => {
        const offset = {ArrowLeft:-1, ArrowRight:1, Home:-i, End:buttons.length-1-i}[event.key];
        if (offset === undefined) return;
        event.preventDefault();
        const next = (i + offset + buttons.length) % buttons.length;
        buttons[next].focus({preventScroll:true});
        choose(next);
      });
    });
    choose(0);
    section.classList.add('is-ready');
    return choose;
  }

  // Pose the passenger in the platform's 800 × 540 coordinates. The walk
  // consists of four strides and a last half step to bring her feet together.
  function passenger(scene) {
    const parts = Object.fromEntries(all(scene, '.rx-passenger [id]').map(el => [el.id.slice(3), el]));
    // Avoid re-painting stationary limbs during blinks and breathing.
    const set = (part, key, value) => {
      const node = parts[part];
      if (node.getAttribute(key) !== String(value)) node.setAttribute(key, value);
    };
    const move = (part, x, y, angle = 0, width = 1, height = 1) => {
      set(part, 'transform',
        `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${angle.toFixed(2)}) scale(${width.toFixed(3)} ${height.toFixed(3)})`);
    };
    const clamp = x => Math.max(0, Math.min(1, x));
    const ease = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
    const mix = (a, b, u) => a + (b - a) * u;
    const { sin, cos, PI } = Math;
    const motion = matchMedia('(prefers-reduced-motion:no-preference)');
    let topic, frame, last, elapsed, visible = false;

    // Solve the hip and knee against each planted boot. The swing foot lifts
    // and rolls through the stride while the other foot stays on its board.
    function leg(near, step, x, y, sit, weight) {
      const prefix = near ? 'near-' : 'far-';
      const hip = near ? -6 : 8;
      const start = near ? 0 : 1;
      const stride = start + 2 * Math.floor((step - start) / 2);
      const lift = clamp(step - stride);
      const arc = sin(PI * lift);
      const land = n => 64 * Math.min(4, Math.max(0, n));
      const foot = 258 + mix(land(stride - 1), land(stride + 1), ease(lift));
      const ankleX = foot - x + (near ? -13 + 36 * sit : 14 + 31 * sit);
      const ankleY = 446 - y - 25 * arc;
      const dx = ankleX - hip;
      const distance = Math.hypot(dx, ankleY);
      const halfBend = Math.sqrt(Math.max(0, 92 ** 2 - (distance / 2) ** 2));
      const kneeX = hip + dx / 2 + halfBend * ankleY / distance;
      const kneeY = ankleY / 2 - halfBend * dx / distance;
      const direction = (dx, dy) => -Math.atan2(dx, dy) * 180 / PI;
      move(prefix + 'thigh', hip, 0, direction(kneeX - hip, kneeY), 1 + .21 * weight);
      move(prefix + 'shin', kneeX, kneeY, direction(ankleX - kneeX, ankleY - kneeY), 1 + .09 * weight);
      move(prefix + 'boot', ankleX, ankleY, 20 * sin(2 * PI * lift) + 5 * arc);
    }

    function pose(t, still = false) {
      const effect = name => +(name === topic);
      const step = Math.min(5, t / .53);
      // Ramp from rest to a constant pace, then coast to the final mark.
      const distance = step < 1 ? step ** 2 / 2 : step < 4 ? step - .5 : 4 - (5 - step) ** 2 / 2;
      const stride = sin(PI * step) * ease(step) * ease(5 - step);
      const breathing = still ? 0 : sin(t * 2.4);
      const progress = ease((step - .6) / 4.1);
      const weight = effect('weight') * progress;
      const sleepy = effect('sleep') * progress;
      const sit = effect('sleep') * ease((t - 2.42) / .86);
      const doze = effect('sleep') * ease((t - 3.14) / .75);
      const gut = effect('gut') * progress;
      const dizzy = effect('heart') * ease((step - 2.3) / 2.55);
      const fever = effect('fever') * ease((step - 1.8) / 2.7);
      const dates = effect('hormones') * progress;
      const test = effect('blood') * progress;
      const movement = effect('movement') * ease((step - .5) / 2.3);
      // Separated, irregular movements of wrist and lips, independent of the gait.
      const turn = movement * (still ? 1 : Math.max(0, sin(6.6 * t + sin(3 * t))) ** 2);
      const purse = movement * (still ? 1 : Math.max(0, sin(8 * t + 1.4 * cos(4 * t))) ** 2);
      const x = 258 + 64 * distance - 66 * sit;
      const moving = ease(step) * ease(5 - step);
      const y = 262.3 + moving * (7.5 - 5.5 * stride ** 2) + 71 * sit + 4 * (gut + fever);
      move('shadow', x - 438 + sit * 60, 0);
      move('body', x, y);
      leg(false, step, x, y, sit, weight);
      leg(true, step, x, y, sit, weight);

      const bend = 12 * sin(PI * sit) + 8 * sit + 15 * gut + 6 * fever;
      const sway = still ? 0 : 4.5 * dizzy * sin(t * 3);
      move('upper', 0, -breathing, 1 + bend + sway + 1.5 * stride);
      const nod = sleepy * 9 + doze * (17 + 2 * breathing);
      move('head', 2, -123, nod + 13 * gut + 20 * dates + 27 * test + 5 * fever - 4 * dizzy - stride);
      // Widen the silhouette from hem to ribcage, keeping the collar and head fixed.
      move('jumper', 2 * weight, 0, 0, 1 + .21 * weight);
      const waist = 32 + 11 * weight;
      set('knit', 'd', `M-28-109Q-44-99-34-54L-38-25Q-44-16-35-9L-34 7Q-2 16 32 6L34-7Q${waist + 6}-15 ${waist}-33L34-53Q47-67 29-85L20-111Z`);
      set('rim', 'd', `M26-82Q42-63 28-56M${waist - 5}-34L${waist - 3}-24`);
      const blink = !still && t % 3.75 > 1.84 && t % 3.75 < 1.99;
      const shut = blink || (sleepy > .5 && step < 3.8) || doze > .3 || gut > .94 || fever > .87 || dizzy > .92;
      set('eye', 'opacity', shut ? '0' : '1');
      set('lid', 'd', shut ? 'M14-44Q20-39 30-43' : 'M14-45Q19-44 24-47L31-48');
      move('lips', -14 * purse, 7 * purse, 0, 1 + .47 * purse, 1 + .30 * purse);
      set('mouth-motion', 'opacity', purse.toFixed(2));
      set('hand-motion', 'opacity', turn.toFixed(2));

      // Arms swing in opposition. All pose angles are absolute relative to
      // the torso, then converted to local rotations for the elbow and wrist.
      const swing = -24 * cos(step * PI) * moving;
      move('rear-arm', 14, -98, -6 - swing - 18 * sit - 7 * weight - 15 * dizzy);
      move('rear-elbow', 0, 62, -16 + 6 * stride - 43 * sit);
      let arm = 8 + swing, forearm = arm - 17 - 7 * stride, wrist = forearm + 6;
      function reach(amount, shoulder, elbow, hand) {
        arm = mix(arm, shoulder, amount);
        forearm = mix(forearm, elbow, amount);
        wrist = mix(wrist, hand, amount);
      }
      reach(weight, 8 + swing, -24 + swing, -23 + swing);
      reach(movement, -11 + swing * .52 - 6 * turn, -54 - 22 * turn, -46 - 81 * turn);
      reach(sleepy, 6 + swing * .65, -12 + swing * .65, -8 + swing * .65);
      reach(sit, -52, -177, -197);
      reach(dates, -30, -127, -111);
      reach(dizzy, -55, -167, -173);
      reach(gut, 16, -80, -77);
      reach(test, -27, -104, -104);
      reach(fever, -94, -191, -204);
      move('arm', -12 - 5 * weight, -98, arm, 1 + .1 * weight);
      move('elbow', 0, 62, forearm - arm);
      move('wrist', 0, 56, wrist - forearm);
      move('cuff', 0, 0, 0, 1, 1 - .78 * test);
      set('test', 'opacity', test);
      set('dates', 'opacity', ease((dates - .4) / .6));
      set('heat', 'opacity', fever * (.8 + .18 * breathing));
      move('heat', 12, 3 * breathing);
      set('dizzy', 'opacity', dizzy);
      move('dizzy', 2, -221, 7 * breathing);
    }

    function tick(now) {
      // Keep the walk fluid and use a lower rate for the small resting poses.
      const period = elapsed < 4 || topic === 'movement' ? 16 : 40;
      if (last && now - last < period) {
        frame = requestAnimationFrame(tick);
        return;
      }
      if (last) elapsed += Math.min(.09, (now - last) / 1000);
      last = now;
      pose(elapsed);
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      last = 0;
      if (!motion.matches) pose(5, true);
      else if (visible && !document.hidden) frame = requestAnimationFrame(tick);
    }
    new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= .4;
      sync();
    }, {threshold:.4}).observe(scene);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    function play(name) {
      // A reader may change topics after scrolling to the bottom of a
      // long note. Bring her face back below the header for the new walk.
      if (topic && motion.matches && scene.getBoundingClientRect().top < document.querySelector('.bar').offsetHeight) {
        window.GuideReels?.goTo(scene, false);
      }
      if (topic && motion.matches && visible) {
        scene.querySelector('.rx-passenger').animate(
          [{opacity: 0}, {opacity: 1}], {duration: 210, easing: 'ease-out'}
        );
      }
      topic = name;
      elapsed = 0;
      sync();
    }
    scene.querySelector('.rx-replay').addEventListener('click', () => play(topic));
    return play;
  }

  const effects = document.querySelector('.rx--effects');
  const pieces = all(effects, '.rx-piece');
  const walk = passenger(effects.querySelector('.rx-platform'));
  choices(effects, (index, note) => {
    const topic = note.id.slice(3);
    pieces.forEach(piece => piece.classList.toggle('is-shown', piece.id === 'plate-' + topic));
    walk(topic);
  });

  const ticket = document.querySelector('.rx-ticket');
  const prompts = all(ticket, '.rx-prompts p');
  let page = 0;
  function showQuestion() {
    prompts.forEach((question, i) => question.classList.toggle('is-shown', i === page));
    ticket.querySelector('.mono').textContent = (page + 1) + ' / ' + prompts.length;
  }
  showQuestion();
  ticket.classList.add('is-ready');
  ticket.querySelector('button').addEventListener('click', () => {
    page = (page + 1) % prompts.length;
    showQuestion();
  });

  const village = document.querySelector('.rx-village');
  const lever = village.querySelector('input');
  const hotels = all(village, '.rx-hotel').map(hotel =>
    Array.from({length:100}, (_, i) => {
      const light = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      light.setAttribute('href', '#rx-lamp');
      light.setAttribute('x', 26 * (i % 10));
      light.setAttribute('y', 21 * (9 - Math.floor(i / 10)));
      light.style.setProperty('--delay', (i * 9) + 'ms');
      hotel.append(light);
      return light;
    })
  );

  const drive = progress => village.style.setProperty('--journey', progress);
  const selectThreshold = choices(document.querySelector('.rx--need'), (index, note, label) => {
    drive(index);
    lever.value = index;
    lever.setAttribute('aria-valuetext', label);
    all(note, '.rx-counts b').forEach((value, side) => {
      const count = Number(value.textContent);
      hotels[side].forEach((light, i) => light.classList.toggle('is-lit', i < count));
    });
  });
  lever.addEventListener('input', () => selectThreshold(Number(lever.value)));

  // Keep the published thresholds discrete. Only the carriage moves during a drag.
  // The range remains a native two-position control for the keyboard and AT.
  let start;
  lever.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    lever.setPointerCapture(event.pointerId);
    start = {x:event.clientX, value:Number(lever.value), width:lever.getBoundingClientRect().width};
    village.classList.add('is-dragging');
  });
  const position = x => Math.min(1, Math.max(0, start.value + (x-start.x) / (start.width * .55)));
  lever.addEventListener('pointermove', event => {
    if (start && event.isPrimary) drive(position(event.clientX));
  });
  lever.addEventListener('pointerup', event => {
    if (!start || !event.isPrimary) return;
    const tapped = Math.abs(event.clientX-start.x) < 6;
    village.classList.remove('is-dragging');
    selectThreshold(tapped ? 1-start.value : Math.round(position(event.clientX)));
    start = null;
  });
  lever.addEventListener('lostpointercapture', event => {
    if (!start || !event.isPrimary) return;
    village.classList.remove('is-dragging');
    drive(start.value);
    start = null;
  });
})();
