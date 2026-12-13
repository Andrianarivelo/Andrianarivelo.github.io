/* Three depth-layered wave fields. x runs from 0 to 1 along a treatment course.
   A hull samples the same surface as the water, at the bow and stern.
   The colours, scale and motion are illustrative. No clinical quantities here. */
window.GuideSeas = (() => {
  'use strict';
  const { sin, cos, PI } = Math;
  const colors = [
    ['#ffec9a', '#f7af23', '#c46210', '#622526'],
    ['#ffcfeb', '#fa78ad', '#bb316d', '#511939'],
    ['#c5fcff', '#50c7fa', '#196eba', '#10295d'],
  ];
  const smooth = x => {
    const p = Math.min(1, Math.max(0, x));
    return p * p * (3 - 2 * p);
  };

  function amplitude(row, x, state) {
    const onset = smooth((x - .2) / .16);
    const after = smooth((x - .46) / .09);
    if (row) return 1.4 + (row === 1 ? 18 : 15) * onset * (1 - .13 * after);
    const relief = state.relief * (1 - state.returning * smooth((x - .61) / .12));
    return 1.2 + 23 * onset * (1 - relief * after);
  }

  function surface(row, x, depth, time, state) {
    const a = amplitude(row, x, state);
    const phase = x * (64 - 4 * row) - time * 1.85 + row * 9 + depth * 2.4;
    const wave = cos(phase + .3 * sin(phase + .6) + .43 * cos(phase * .37 - time));
    return 51 + 46 * depth - a * (.66 + .88 * wave + .19 * sin(phase * 2 + time))
      + .8 * sin(phase * 5 + depth * 31);
  }

  // Draw back to front, including the ribbons of reflected light on each swell.
  function water(ctx, row, time, state) {
    const inks = colors[row];
    ctx.save();
    ctx.translate(61, 87 + row * 105);
    ctx.beginPath();
    ctx.rect(0, -26, 878, 99);
    ctx.clip();
    for (let layer = 0; layer < 9; ++layer) {
      const depth = (layer - 4) / 9;
      const horizon = 50 + 46 * depth;
      const gradient = ctx.createLinearGradient(0, horizon - 35, 0, horizon + 16);
      gradient.addColorStop(0, inks[0]);
      gradient.addColorStop(.35, inks[1]);
      gradient.addColorStop(.7, inks[2]);
      gradient.addColorStop(1, inks[3]);
      const path = new Path2D();
      for (let i = 0; i <= 440; ++i) {
        const x = i / 440;
        path.lineTo(x * 878, surface(row, x, depth, time, state));
      }
      ctx.fillStyle = gradient;
      const body = new Path2D(path);
      body.lineTo(878, 84);
      body.lineTo(0, 84);
      ctx.fill(body);
      ctx.lineWidth = layer % 3 === 0 ? 1.6 : .55;
      ctx.strokeStyle = inks[0] + (layer % 3 ? '75' : 'ce');
      ctx.stroke(path);
      // Foam streaks and wind-blown spray are concentrated at the crests.
      for (let i = 0; i < 123; ++i) {
        const x = (i * .618034 + time * .018 + row * .013 + layer * .07) % 1;
        const y = surface(row, x, depth, time, state);
        const rise = horizon - y;
        const u = (time * .94 + i * .373) % 1;
        ctx.fillStyle = rise > 18 ? '#fffde4' : inks[0] + '8a';
        ctx.fillRect(x * 878, y + 1 + sin(i) * 2, 1 + (i % 5), .7);
        if (rise > 17) {
          ctx.fillRect(x * 878 + u * 9, y - 4 * u * (1 - u) * (rise - 15), 1.4, 1.3);
        }
      }
    }
    const shade = ctx.createLinearGradient(0, 0, 878, 0);
    shade.addColorStop(0, '#070e29e0');
    shade.addColorStop(.19, '#080d27ce');
    shade.addColorStop(.32, '#08112500');
    shade.addColorStop(.95, '#08112500');
    shade.addColorStop(1, '#08112545');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 1, 878, 72);
    ctx.restore();
  }

  function create(pan, boats, api, settings) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    canvas.width = 1600;
    canvas.height = 722;
    ctx.scale(1.6, 1.6);
    canvas.className = 'seas__layer seas__water';
    canvas.setAttribute('aria-hidden', 'true');
    pan.querySelector('[data-splash]').before(canvas);
    const state = { relief: 0, returning: 0 };
    const keys = ['positive', 'negative', 'cognitive'];
    let last = 0, t = 0;
    function frame() {
      const now = performance.now();
      if (now - last < 32) return;
      t += Math.min(60, now - last) / 1000;
      last = now;
      ctx.clearRect(0, 0, 1000, 452);
      keys.forEach((key, row) => {
        water(ctx, row, t, state);
        const phase = (settings.sailStart[key] + t / settings.sailSeconds) * PI;
        const x = .32 + .62 * (.5 - .5 * cos(phase));
        const y = dx => surface(row, x + dx, 0, t, state);
        const angle = Math.atan2(y(.019) - y(-.019), .038 * 878);
        const left = 61 + 878 * x;
        const top = 87 + 105 * row + y(0);
        const heading = sin(phase) > 0 ? 1 : -1;
        const boat = boats[key];
        boat.style.left = left / 10 + '%';
        boat.style.top = top / 4.51 + '%';
        boat.style.transform = 'translate(-50%, -73%) rotate(' + angle * .58 + 'rad) scaleX(' + heading + ')';
        ctx.fillStyle = '#fff8dba0';
        for (let j = 0; j < 20; ++j) {
          const age = (t + j / 20) % 1;
          ctx.fillRect(left - heading * (19 + age * 45), top + sin(17 * j) * age * 6, 4 - age * 3, 1);
        }
      });
      api.frames++;
    }
    return {
      canvas,
      setCourse(course) {
        gsap.to(state, { relief: course === 'early' ? 0 : 1, returning: course === 'later' ? 1 : 0,
          duration: settings.wipe, ease: 'power2.inOut', overwrite: true });
      },
      visible(on) {
        if (on) gsap.ticker.add(frame);
        else gsap.ticker.remove(frame);
      },
    };
  }
  return { create, water };
})();
