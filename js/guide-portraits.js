/* Each vignette is a still portrait with a separate, silent animated illustration.
   Coordinates use a 600 x 400 stage. No frame work outside the viewport. */
(() => {
  'use strict';
  const { sin, cos, PI } = Math;
  const tau = PI * 2;
  const clamp = x => Math.min(1, Math.max(0, x));

  function halo(ctx, x, y, radius, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    ctx.fillStyle = g;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function listen(ctx, t) {
    ctx.strokeStyle = '#b6deff52';
    for (let i = 1; i < 145; ++i) {
      const z = i / 145;
      const y = ((i * 197 + t * (316 + z * 385)) % 440) - 30;
      const x = (73 * i) % 625 - y * .065;
      ctx.lineWidth = .4 + z;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - z, y + z * 22);
      ctx.stroke();
    }
    // A phrase forms, travels toward the listener, and goes quiet.
    const beat = .38 + .62 * Math.pow(sin(1.48 * t), 2);
    ctx.globalCompositeOperation = 'lighter';
    halo(ctx, 367, 132, 74, '#ff961432');
    halo(ctx, 486, 106, 90, '#ff982124');
    for (let j = 0; j < 6; ++j) {
      ctx.beginPath();
      for (let i = 0; i <= 192; ++i) {
        const u = i / 192;
        const phase = u * 29 + t * 5 + j * .34;
        const envelope = sin(PI * u) ** 2 * (1 + .68 * cos(u * 18 + t * 3));
        ctx.lineTo(392 + i, 108 + (sin(phase) * 28 + sin(phase * 2.4) * 7) * envelope * beat);
      }
      ctx.lineWidth = j === 0 ? 2.7 : 1.4;
      ctx.strokeStyle = j === 0 ? '#ffc968' : '#ffae4a68';
      ctx.stroke();
    }
    for (let i = 0; i < 36; ++i) {
      const u = (i / 36 + t * .18) % 1;
      halo(ctx, 584 - u * 192, 108 + sin(i * 83 + t) * 40 * sin(u * PI), 1 + i % 4, '#ffd386');
    }
  }

  function garden(ctx, t) {
    halo(ctx, 423, 16, 230, '#ffbd4e' + Math.round(30 + 14 * sin(t)).toString(16));
    for (let i = 0; i < 48; ++i) {
      const x = (i * 79) % 600 + 14 * sin(i + t * .65);
      const y = 400 - (i * 57 + t * (6 + i % 9)) % 400;
      halo(ctx, x, y, 2 + i % 5, '#fff39cbe');
    }
    // Tumble a curved petal around its local axis while air resistance
    // limits the descent. The can stays still as time passes.
    for (let i = 0; i < 8; ++i) {
      const a = i * 41 + t * (1.45 + .12 * i);
      const y = (t * (29 + 2 * i) + i * 181) % 452 - 26;
      const x = (i % 3 ? 430 + i * 20 : 100) - .24 * y + sin(a) * 40;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(.58 * sin(a) + a * .4);
      ctx.scale(.48 + i * .12, cos(a * 1.23));
      const g = ctx.createLinearGradient(-7, -4, 9, 6);
      g.addColorStop(0, '#ffe4be');
      g.addColorStop(.4, '#ff92ac');
      g.addColorStop(1, '#b32b52');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.bezierCurveTo(-3, -11, 11, -9, 9, -1);
      ctx.bezierCurveTo(13, 6, 0, 9, -10, 0);
      ctx.fill();
      ctx.restore();
    }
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
    const faces = [front, ...front.map(i => {
      const j = (i + 1) % sides;
      return [i, j, j + sides, i + sides];
    }), front.map(i => i + sides)];
    const depth = f => f.reduce((n, i) => n + vertices[i][2], 0) / f.length;
    ctx.strokeStyle = '#fff2d6';
    ctx.lineWidth = 1.8;
    faces.sort((a,b) => depth(a) - depth(b)).forEach(face => {
      ctx.fillStyle = color;
      ctx.beginPath();
      face.forEach(i => ctx.lineTo(vertices[i][0], vertices[i][1]));
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = face[0] >= sides ? '#ffffff27' : '#15083655';
      ctx.fill();
      ctx.stroke();
    });
  }

  function sort(ctx, t) {
    halo(ctx, 33, 215, 105, '#ffab3a36');
    for (let i = 0; i < 3; ++i) {
      const color = ['#ffb124', '#ff5381', '#22bfff'][i];
      const fade = i === 2 ? clamp(1.8 - cos(t * 1.16 + PI) * 2.2) : 1;
      const x = 62 + 79 * i, y = 83 + 4 * sin(t * 1.6 + i);
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = fade;
      halo(ctx, 0, 0, 62, color + '63');
      if (i !== 2) block(ctx, 3 + i, .43 * sin(t + i), color);
      else {
        const g = ctx.createRadialGradient(-10, -14, 1, 0, 0, 28);
        g.addColorStop(0, '#eeffff');
        g.addColorStop(.35, color);
        g.addColorStop(.9, '#2455a0');
        g.addColorStop(1, '#91ebff');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, tau);
        ctx.fill();
        ctx.globalAlpha = 1 - fade;
        ctx.setLineDash([4, 6]);
        ctx.strokeStyle = '#a4e7ff';
        ctx.lineWidth = 2;
        ctx.stroke();
        for (let k = 0; k < 26; ++k) {
          const r = 28 + (t * 21 + k * 31) % 32;
          halo(ctx, r * cos(k * 7), r * sin(k * 7), 3, '#90daff');
        }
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
