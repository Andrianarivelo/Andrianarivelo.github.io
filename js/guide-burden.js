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

    // Each foot holds its own mark on the boards until the other lands.
    // The pair of shorter steps at either end start and stop the walk.
    function leg(near, step, x, y, weight, pace) {
      const prefix = near ? 'near-' : 'far-';
      const hip = near ? -3 : 3;
      const start = near ? 0 : 1;
      const stride = start + 2 * Math.floor((step - start) / 2);
      const lift = clamp(step - stride);
      const land = n => {
        const offset = near ? -11 : 11;
        if (n <= 0) return offset;
        if (n >= 4) return 4 * pace + offset;
        return pace * n;
      };
      const from = land(stride - 1), to = land(stride + 1);
      const arc = sin(PI * lift) * Math.min(1, (to - from) / 100);
      // The heel lifts first. The toes clear the boards, then lift for contact.
      const roll = arc * (5 + 24 * cos(PI * lift));
      const ankleX = 258 + mix(from, to, ease(lift)) - x;
      const ankleY = 446 - y - arc * (18 + 5 * cos(PI * lift));
      const dx = ankleX - hip;
      const distance = Math.hypot(dx, ankleY);
      const halfBend = Math.sqrt(Math.max(0, 92 ** 2 - (distance / 2) ** 2));
      const kneeX = hip + dx / 2 + halfBend * ankleY / distance;
      const kneeY = ankleY / 2 - halfBend * dx / distance;
      const direction = (dx, dy) => -Math.atan2(dx, dy) * 180 / PI;
      move(prefix + 'thigh', hip, 0, direction(kneeX - hip, kneeY), 1 + .21 * weight);
      move(prefix + 'shin', kneeX, kneeY, direction(ankleX - kneeX, ankleY - kneeY), 1 + .09 * weight);
      move(prefix + 'boot', ankleX, ankleY, roll);
    }

    // During the dizzy spell her torso sways above a fixed support.
    // Transform the bench edge to shoulder space, then solve the two links
    // (62 and 56 units) so the fingers stay draped over the same slat.
    function brace(tilt, breathing) {
      const angle = tilt * PI / 180;
      const dx = 70 * cos(angle) + (breathing - 11) * sin(angle) + 8;
      const dy = (breathing - 11) * cos(angle) - 70 * sin(angle) + 98;
      const cosine = (dx * dx + dy * dy - 62 ** 2 - 56 ** 2) / (2 * 62 * 56);
      const bend = -Math.acos(Math.max(-1, Math.min(1, cosine)));
      const upper = -Math.atan2(dx, dy) - Math.atan2(56 * sin(bend), 62 + 56 * cos(bend));
      return [upper * 180 / PI, bend * 180 / PI, -48 - tilt - (upper + bend) * 180 / PI];
    }

    // Swing from the shoulder opposite the advancing leg. A relaxed elbow
    // opens on the backswing. The wrist trails the forearm by a few degrees.
    function arm(near, {step, amplitude, weight, gesture, turn, sit, tilt, breathing}) {
      const side = near ? 1 : -1;
      const phase = PI * (step - .055);
      const swing = -side * amplitude * cos(phase);
      const lag = -side * amplitude * sin(phase);
      let shoulder = 5 + 16 * swing;
      let elbow = -12 + 5 * swing - 3 * lag;
      let wrist = 2 - 4 * lag;
      // Angles below are local to the preceding joint. Let the elbow lead
      // when reaching up and keep the palm aligned as it makes contact.
      function reach(u, upper, bend, hand) {
        shoulder = mix(shoulder, upper, u);
        elbow = mix(elbow, bend, u + .16 * sin(PI * u));
        wrist = mix(wrist, hand, u);
      }
      if (near) {
        switch (topic) {
          case 'movement':
            shoulder -= 3 * turn;
            elbow -= 7 * turn;
            wrist -= 18 * turn;
            break;
          case 'sleep': reach(sit, -16, -77, 5); break;
          case 'hormones': reach(gesture, -21, -103, 9); break;
          case 'heart': reach(gesture, ...brace(tilt, breathing)); break;
          case 'gut': reach(gesture, 28, -96, -8); break;
          case 'blood': reach(gesture, -19, -80, 14); break;
          case 'fever': reach(gesture, -95, -97, -5); break;
        }
      } else {
        reach(sit, -11, -78, 4);
      }
      const prefix = near ? '' : 'rear-';
      move(prefix + 'arm', near ? -8 - 3 * weight : 6, -98, shoulder, 1 + .08 * weight);
      move(prefix + 'elbow', 0, 62, elbow);
      move(prefix + 'wrist', 0, 56, wrist);
    }

    function pose(t, still = false) {
      const effect = name => +(name === topic);
      const step = Math.min(5, t / .53);
      // Ramp from rest to a constant pace, then coast to the final mark.
      const distance = step < 1 ? step ** 2 / 2 : step < 4 ? step - .5 : 4 - (5 - step) ** 2 / 2;
      const moving = ease(step) * ease(5 - step);
      const stride = sin(PI * step) * moving;
      const breathing = still ? 0 : sin(t * 2.4);
      const progress = ease((step - .6) / 4.1);
      const gesture = ease((t - 1.86) / 1.15);
      const weight = effect('weight') * progress;
      const sleepy = effect('sleep') * progress;
      const sit = effect('sleep') * ease((t - 2.56) / .86);
      const doze = effect('sleep') * ease((t - 3.18) / .85);
      const gut = effect('gut') * gesture;
      const dizzy = effect('heart') * gesture;
      const fever = effect('fever') * gesture;
      const dates = effect('hormones') * gesture;
      const test = effect('blood') * gesture;
      const movement = effect('movement') * ease((step - 1) / 1.6);
      // Small, intermittent movements independent of the walking rhythm.
      const turn = movement * (still ? 1 : Math.max(0, sin(6.6 * t + sin(3 * t))) ** 2);
      const purse = movement * (still ? 1 : Math.max(0, sin(8 * t + 1.4 * cos(4 * t))) ** 2);
      // Plant both feet in front of the bench before lowering the hips.
      const pace = topic === 'sleep' ? 69.5 : 64;
      const x = 258 + pace * distance - 88 * sit;
      const y = 262.3 + moving * (5.8 - 4.4 * stride ** 2) + 71 * sit + 3 * (gut + fever);
      move('shadow', x - 438 + sit * 77, 0);
      move('body', x, y);
      leg(false, step, x, y, weight, pace);
      leg(true, step, x, y, weight, pace);

      const bend = 15 * sin(PI * sit) + 12 * sit + 13 * gut + 6 * fever + 6 * dizzy;
      const sway = still ? 0 : 2.6 * dizzy * sin(t * 3);
      const tilt = 1 + 2 * moving + bend + sway + .8 * stride;
      move('upper', 0, -breathing, tilt);
      move('back', 0, -breathing, tilt);
      const nod = sleepy * 9 + doze * (19 + 2 * breathing);
      move('head', 2, -123, nod + 13 * gut + 20 * dates + 27 * test + 5 * fever + 8 * dizzy - stride);
      // Widen the silhouette from hem to ribcage, keeping the collar and head fixed.
      move('jumper', 2 * weight, 0, 0, 1 + .21 * weight);
      const waist = 32 + 11 * weight;
      set('knit', 'd', `M-28-109Q-44-99-34-54L-38-25Q-44-16-35-9L-34 7Q-2 16 32 6L34-7Q${waist + 6}-15 ${waist}-33L34-53Q47-67 29-85L20-111Z`);
      set('rim', 'd', `M26-82Q42-63 28-56M${waist - 5}-34L${waist - 3}-24`);
      const blink = !still && t % 3.75 > 1.84 && t % 3.75 < 1.99;
      const shut = blink || (sleepy > .5 && step < 3.8) || doze > .3 || gut > .94 || fever > .87 || dizzy > .92;
      set('eye', 'opacity', shut ? '0' : '1');
      set('lid', 'd', shut ? 'M14-44Q20-39 30-43' : 'M14-45Q19-44 24-47L31-48');
      const strain = gut + dizzy + fever + .45 * (test + dates);
      move('lips', 5.6 * strain - 14 * purse, 7 * strain + 7 * purse, -12 * strain, 1 + .47 * purse, 1 + .30 * purse);
      set('mouth-motion', 'opacity', purse.toFixed(2));
      set('hand-motion', 'opacity', turn.toFixed(2));

      const amplitude = moving * (1 - .34 * sleepy - .4 * (gut + dizzy + fever));
      const arms = {step, amplitude, weight, gesture, turn, sit, tilt, breathing};
      arm(false, arms);
      arm(true, arms);
      const flat = sit + gut + fever + dizzy + test > .65;
      set('loose', 'opacity', flat ? 0 : 1);
      set('flat', 'opacity', flat ? 1 : 0);
      move('cuff', 0, 0, 0, 1, 1 - .78 * test);
      set('test', 'opacity', effect('blood'));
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

  const commute = document.querySelector('.rx-commute');
  const times = all(commute, '.rx-ticket button');
  const advance = commute.querySelector('.rx-advance');
  let next;
  const showMoment = choices(commute, index => {
    next = (index + 1) % times.length;
    advance.setAttribute('aria-label', (next ? 'Continue to ' : 'Start again at ') + times[next].textContent);
    advance.firstElementChild.textContent = next ? '→' : '↺';
  });
  advance.addEventListener('click', () => showMoment(next));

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
