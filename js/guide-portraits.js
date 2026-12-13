/* Each vignette is a still portrait with a separate, silent animated illustration.
   Coordinates use a 600 x 400 stage. No frame work outside the viewport. */
(() => {
  'use strict';
  const { sin, cos, PI } = Math;
  const tau = PI * 2;
  const clamp = x => Math.min(1, Math.max(0, x));

  const ink = '#191936';

  function listen(ctx, t) {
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
        const wave = (sin(phase) * 23 + sin(phase * 2.1) * 6) * envelope * beat;
        ctx.lineTo(361 + 2 * i, 103 + wave + j * 2.8 + .6 * sin(i * 19));
      }
      ctx.stroke();
    }
  }

  function garden(ctx, t) {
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

  function sort(ctx, t) {
    ctx.lineJoin = 'round';
    for (let i = 0; i < 3; ++i) {
      ctx.save();
      ctx.translate(58 + 76 * i, 89 + 3 * sin(t * 1.6 + i));
      ctx.rotate(.045 * sin(t * .93 + i));
      if (i !== 2) {
        block(ctx, 3 + i, -.39 + .15 * sin(t + i), i ? '#ff7862' : '#ffbd23');
      } else {
        const fade = clamp(1.8 + cos(t * 1.16) * 2.2);
        ctx.beginPath();
        ctx.ellipse(0, 0, 27, 26, -.21, 0, tau);
        ctx.globalAlpha = fade;
        ctx.fillStyle = '#90b8e4';
        ctx.fill();
        hatch(ctx, 12);
        ctx.globalAlpha = 1 - fade;
        ctx.setLineDash([6, 5, 4, 4]);
        ctx.strokeStyle = '#accbf0';
        ctx.lineWidth = 2.3;
        ctx.stroke();
      }
      ctx.restore();
    }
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
      let frame, last, time = .65;
      function paint(now) {
        if (moving) frame = requestAnimationFrame(paint);
        if (now - last < 32) return;
        time += last ? Math.min(60, now - last) / 1000 : 0;
        last = now;
        ctx.clearRect(0, 0, 600, 400);
        ctx.save();
        draw(ctx, time);
        ctx.restore();
      }
      if (!moving) return paint(0);
      new IntersectionObserver(([entry]) => {
        cancelAnimationFrame(frame);
        last = 0;
        if (entry.isIntersecting) frame = requestAnimationFrame(paint);
      }).observe(stage);
    });
  }
  window.addEventListener('load', start);
})();
