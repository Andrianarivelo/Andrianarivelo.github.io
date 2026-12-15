/* Each vignette is a still portrait with a separate, silent animated illustration.
   Coordinates use a 600 x 400 stage. No frame work outside the viewport. */
(() => {
  'use strict';
  const { sin, cos, PI } = Math;
  const tau = PI * 2;
  const clamp = x => Math.min(1, Math.max(0, x));

  const ease = x => .5 - .5 * cos(PI * clamp(x));
  const ink = '#191936';

  function listen(ctx, t, state) {
    // Match the narrow, slanted marks in the sky and the pen loops on the river.
    for (let i = 1; i < 96; ++i) {
      const z = i / 96;
      const y = (i * 197 + t * (224 + z * 245)) % 440 - 30;
      const x = (73 * i) % 648 - y * .11;
      ctx.strokeStyle = i % 4 ? '#b1c9ee79' : '#ffe7bba3';
      ctx.lineWidth = .4 + z * .85;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - z * 2.4, y + z * 21);
      ctx.stroke();
    }
    for (let i = 0; i < 9; i++) {
      const age = (i * .73 + t * .85) % 1;
      const y = 282 + i * 12;
      const x = 395 + i * 17 + (i * 43) % (169 - i * 17);
      ctx.globalAlpha = .67 * sin(age * PI);
      ctx.strokeStyle = '#ffdfab';
      ctx.lineWidth = .95;
      ctx.beginPath();
      ctx.ellipse(x, y, 2 + age * 22, .5 + age * 3, 0, i, i + 5.6);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Dissolve the voice into rain as the listener changes. The rain itself
    // stays the same on both sides of the comparison.
    const blend = ease(state.age / .88);
    const voice = state.choice ? 1 - blend : blend;
    const glow = ctx.createRadialGradient(314, 134, 2, 314, 134, 50 + 10 * sin(t));
    glow.addColorStop(0, '#fff3aece');
    glow.addColorStop(1, '#ffb52e00');
    ctx.fillStyle = glow;
    ctx.fillRect(250, 69, 130, 130);
    ctx.save();
    ctx.globalAlpha = 1 - voice;
    for (let i = 0; i < 24; i++) {
      const age = (i * .56 + t * .94) % 1;
      const x = 372 + i * 9 - age * 23;
      const y = 32 + age * 140;
      ctx.strokeStyle = i % 4 ? '#b9defa' : '#fff1c0';
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = sin(age * PI) * (1 - voice);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 2, y + 13);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = voice;
    // Two strokes of a travelling phrase, slightly out of register.
    const beat = .36 + .64 * sin(1.48 * t) ** 2;
    for (let j = 0; j < 2; j++) {
      ctx.strokeStyle = j ? '#ffbd27' : '#ffe5ae';
      ctx.lineWidth = j ? 3.2 : 1.15;
      ctx.beginPath();
      for (let i = 0; i <= 105; i++) {
        const u = i / 105;
        const phase = u * 31 + t * 5 + j * .46;
        const envelope = sin(PI * u) * (1 + .58 * cos(u * 18 + t * 3));
        const wave = (sin(phase) * 23 + sin(phase * 2.1) * 6) * envelope * beat * voice;
        ctx.lineTo(361 + 2 * i, 103 + wave + j * 2.8 + .6 * sin(i * 19));
      }
      ctx.stroke();
    }
  }

  function garden(ctx, t, state) {
    ctx.fillStyle = '#fff2bdc9';
    for (let i = 0; i < 22; i++) {
      const x = 310 + (i * 79) % 285 + 11 * sin(i + t * .65);
      const y = 400 - (i * 57 + t * (6 + i % 9)) % 400;
      ctx.fillRect(x, y, 2, 1 + i % 3);
    }
    // A petal rolls in the breeze, exposing the darker ink on its reverse.
    for (let i = 0; i < 8; ++i) {
      const a = i * 41 + t * (1.45 + .12 * i);
      const y = (t * (29 + 2 * i) + i * 181) % 452 - 26;
      const x = (i % 3 ? 430 + i * 20 : 100) - .24 * y + sin(a) * 40;
      const tilt = cos(a * 1.23);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(.58 * sin(a) + a * .4);
      ctx.scale(.6 + i * .09, tilt);
      ctx.fillStyle = tilt > 0 ? '#ff806b' : '#db5351';
      ctx.strokeStyle = '#552837';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-11, 1);
      ctx.bezierCurveTo(-3, -9, 10, -8, 8, -1);
      ctx.bezierCurveTo(13, 4, 1, 10, -11, 1);
      ctx.fill();
      ctx.quadraticCurveTo(-4, 0, 3, 2);
      ctx.stroke();
      ctx.restore();
    }
    // The projected outline is her intention. The can on the table stays put.
    if (state.choice) {
      const lift = ease(state.age / 1.15);
      const tilt = ease((state.age - .74) / .86);
      const alpha = ease(state.age * 4) * (1 - .66 * ease((state.age - 4.1) / 1.5));
      ctx.save();
      ctx.translate(324 + 30 * lift, 335 - 132 * lift);
      ctx.rotate(.55 * tilt);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#2c1e49a9';
      ctx.strokeStyle = '#ffefc0';
      ctx.lineWidth = 3.2;
      ctx.setLineDash([9, 5]);
      ctx.lineDashOffset = -t * 15;
      const tin = new Path2D('M-45 -36H45L42 -5 85 -52 101 -40 43 26 45 45H-46Z');
      ctx.fill(tin);
      ctx.stroke(tin);
      ctx.stroke(new Path2D('M-43 29C-86 -52 2 -109 35 -37 M-44 -17H43 M-48 38H46 M-37 -36Q-5 -59 34 -36'));
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.ellipse(99, -55, 22, 8, .72, 0, tau);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = alpha * tilt;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12 + t * 1.5) % 1;
        const x = 472 + a * (12 + (i % 5) * 11);
        const y = 207 + a * a * 95 - 27 * a;
        ctx.fillStyle = i % 2 ? '#f5fbff' : '#9fefff';
        ctx.beginPath();
        ctx.ellipse(x, y, 2.4, 5.3, a - 1.35, 0, tau);
        ctx.fill();
      }
      ctx.restore();
    } else {
      // A patterned butterfly visits the two large blooms.
      const a = state.age;
      const flight = (1 - cos(a * 1.22)) / 2;
      ctx.save();
      ctx.translate(492 - 67 * flight + 15 * sin(3 * a), 102 + 51 * flight - 66 * sin(flight * PI));
      ctx.rotate(.45 * cos(a * 2));
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = ink;
      ctx.stroke(new Path2D('M-1 -5Q-4 -14 -9 -14M1 -5Q4 -14 9 -14M0 -7L0 11'));
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side * (.66 + .33 * sin(17 * a)), 1);
        ctx.fillStyle = '#ffbd39';
        const wing = new Path2D('M1 3C4 -7 28 -28 25 -11Q24 1 13 3C28 4 12 26 3 12Z');
        ctx.fill(wing);
        ctx.stroke(wing);
        ctx.lineWidth = 1.4;
        ctx.stroke(new Path2D('M1 4L22 -13M1 4L14 3M1 4L12 12M14 -10L18 -2'));
        ctx.restore();
      }
      ctx.restore();
    }
  }

  // Clip diagonal pen marks to the shadow side of each solid.
  function hatch(ctx, start) {
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = ink;
    for (let x = start; x < 75; x += 5) {
      ctx.lineWidth = 1.1 + .4 * sin(x);
      // Preserve the current outline for the stroke after clipping.
      const mark = new Path2D();
      mark.moveTo(x - 35, 40);
      mark.lineTo(x + 35 + sin(x), -40);
      ctx.stroke(mark);
    }
    ctx.restore();
  }

  // Orthographic projection of a triangular prism and a cube.
  function block(ctx, sides, angle, color) {
    const vertices = [];
    for (let j = 0; j < 2; ++j) {
      for (let i = 0; i < sides; ++i) {
        const a = tau * i / sides + (sides === 4 ? PI / 4 : 0);
        const x = 35 * sin(a), y = -35 * cos(a), z = (j - .5) * 36;
        const depth = z * cos(angle) - x * sin(angle);
        vertices.push([x * cos(angle) + z * sin(angle), y + depth * .23, depth]);
      }
    }
    const front = Array.from({length: sides}, (_, i) => i);
    const faces = [{ points: front }, ...front.map(i => {
      const j = (i + 1) % sides;
      const top = sides === 4 && (i === 0 || i === 2);
      return { points: [i, j, j + sides, i + sides], shade: top ? 'light' : 'hatch' };
    }), { points: front.map(i => i + sides) }];
    const depth = ({points}) => points.reduce((n, i) => n + vertices[i][2], 0) / points.length;
    ctx.lineWidth = 1.9;
    ctx.strokeStyle = ink;
    faces.sort((a,b) => depth(a) - depth(b)).forEach(({points, shade}) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      points.forEach(i => ctx.lineTo(vertices[i][0], vertices[i][1]));
      ctx.closePath();
      ctx.fill();
      if (shade === 'light') {
        ctx.fillStyle = '#ffeac259';
        ctx.fill();
      } else if (shade === 'hatch') hatch(ctx, -60);
      ctx.stroke();
    });
  }

  const table = [[204,335],[293,327],[381,326]];
  function sort(ctx, t, state) {
    ctx.lineJoin = 'round';
    const {order, count, playing, age} = state;
    if (playing) {
      // Small arcs on the table mark the pieces the reader can touch.
      table.forEach(([x, y], i) => {
        ctx.strokeStyle = '#fff3b9';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(x, 343, 35 + 3 * sin(t * 4 - i), 12, 0, -.2, PI + .2);
        ctx.stroke();
      });
    }
    order.forEach((shape, i) => {
      const x = 58 + 76 * i, y = 89 + 3 * sin(t * 1.6 + i);
      if (playing && i >= count) {
        ctx.save();
        ctx.strokeStyle = '#accbf0';
        ctx.setLineDash([6, 5, 4, 4]);
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        ctx.arc(x, y, 26, 0, tau);
        ctx.stroke();
        ctx.restore();
        return;
      }
      const fly = i === count - 1 ? 1 - ease(age / .46) : 0;
      const [tx, ty] = table[shape];
      ctx.save();
      ctx.translate(x + (tx - x) * fly, y + (ty - y) * fly - 65 * sin(PI * fly));
      ctx.rotate(.045 * sin(t * .93 + i) + .75 * sin(PI * fly));
      if (shape !== 2) {
        block(ctx, 3 + shape, -.39 + .15 * sin(t + i), shape ? '#ff7862' : '#ffbd23');
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 0, 27, 26, -.21, 0, tau);
        ctx.fillStyle = '#90b8e4';
        ctx.fill();
        hatch(ctx, 12);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.9;
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  function perspectives(stage, state, refresh) {
    const figure = stage.closest('figure');
    const buttons = [...figure.querySelectorAll('.scene-bar button')];
    const lines = [...figure.querySelectorAll('.scene-lines p')];
    function pick(i) {
      state.choice = i;
      buttons.forEach((button, j) => button.setAttribute('aria-pressed', i === j));
      lines.forEach((line, j) => line.classList.toggle('is-current', i === j));
      refresh();
    }
    buttons.forEach((button, i) => button.addEventListener('click', () => pick(i)));
    stage.addEventListener('click', event => {
      const bounds = stage.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
      if (stage.dataset.vignette === 'garden') {
        if (x > .41 && x < .76 && y > .59) return pick(1);
        if (x >= .65) return pick(0);
      }
      pick(1 - state.choice);
    });
  }

  function memory(stage, state, refresh) {
    const bar = stage.nextElementSibling;
    const action = bar.querySelector('button');
    const prompt = bar.querySelector('.memory-prompt');
    const readout = bar.querySelector('.visually-hidden');
    const pieces = [...stage.querySelectorAll('button')];
    const name = i => pieces[i].getAttribute('aria-label');
    // Keep the order different from the three fixed positions on the table.
    const orders = [[2,0,1],[0,2,1],[1,0,2],[2,1,0],[1,2,0]];
    let round = 0;
    function show(message) {
      state.order = orders[round];
      state.count = 0;
      state.playing = false;
      prompt.textContent = message;
      readout.textContent = ' ' + state.order.map(name).join(', ');
      pieces.forEach(b => b.disabled = true);
      action.textContent = 'Hide shapes';
      refresh();
    }
    action.addEventListener('click', event => {
      if (state.count === 3) {
        round = (round + 1) % orders.length;
        return show('Remember the order');
      }
      if (state.playing) return show('Here’s the order');
      state.playing = true;
      pieces.forEach(b => b.disabled = false);
      prompt.textContent = 'Tap shapes in order';
      readout.textContent = ' Choose the shapes on the table.';
      action.textContent = 'Show again';
      if (!event.detail) pieces[0].focus({preventScroll:true});
      refresh();
    });
    pieces.forEach((button, i) => button.addEventListener('click', event => {
      if (i !== state.order[state.count]) {
        show('Take another look');
      } else {
        state.count++;
        readout.textContent = ' ' + state.order.slice(0, state.count).map(name).join(', ');
        if (state.count === 3) {
          state.playing = false;
          pieces.forEach(b => b.disabled = true);
          prompt.textContent = 'Order complete!';
          action.textContent = 'New order';
        } else {
          prompt.textContent = state.count === 1 ? 'What comes next?' : 'One more';
        }
        refresh();
      }
      if (!state.playing && !event.detail) action.focus({preventScroll:true});
    }));
    show('Remember the order');
  }

  function start() {
    const moving = document.documentElement.classList.contains('motion') && 'IntersectionObserver' in window;
    document.querySelectorAll('[data-vignette]').forEach(stage => {
      const draw = {listen, garden, sort}[stage.dataset.vignette];
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      canvas.width = 900;
      canvas.height = 600;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      stage.append(canvas);
      ctx.scale(1.5, 1.5);
      const state = {choice: 0, age: 2};
      let frame, last = 0, time = .65;
      function paint() {
        ctx.clearRect(0, 0, 600, 400);
        ctx.save();
        draw(ctx, time, state);
        ctx.restore();
      }
      function refresh() {
        state.age = moving ? 0 : 2;
        paint();
      }
      function tick(now) {
        frame = requestAnimationFrame(tick);
        if (now - last < 32) return;
        const delta = last ? Math.min(100, now - last) / 1000 : 0;
        time += delta;
        state.age += delta;
        last = now;
        paint();
      }
      stage.closest('figure').classList.add('can-explore');
      if (draw === sort) memory(stage, state, refresh);
      else perspectives(stage, state, refresh);
      paint();
      if (!moving) return;
      new IntersectionObserver(entries => {
        cancelAnimationFrame(frame);
        last = 0;
        if (entries[entries.length - 1].isIntersecting) frame = requestAnimationFrame(tick);
      }).observe(stage);
    });
  }
  document.addEventListener('DOMContentLoaded', start);
})();
