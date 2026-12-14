// One ten-second performance. Mirror the actor alone to keep the dishes in place.
(() => {
  const film = document.querySelector('.rat-film');
  const parts = new Map(Array.from(film.querySelectorAll('[id^=rat-]'), el => [el.id.slice(4), el]));
  const get = name => parts.get(name);
  const slider = get('time'), play = get('play'), status = get('status');
  const bowls = [get('sweet'), get('alcohol')].map(bowl => ({
    liquid: bowl.querySelector('.rat-liquid'), wave: bowl.querySelector('.rat-wave')
  }));
  const move = (part, x, y, extra = '') =>
    get(part).setAttribute('transform', `translate(${x} ${y}) ${extra}`);
  const draw = (part, d) => get(part).setAttribute('d', d);
  const fade = (part, value) => get(part).setAttribute('opacity', value);
  const mix = (a,b,u) => a + (b-a)*u;
  const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t*t*(3-2*t);
  const turn = 2*Math.PI;
  let ending = 0, time = 0, running = true, visible = false, frame, last;
  const duration = Number(slider.max);
  const blinkTimes = [.46, 2.12, 3.91, 5.86, 7.72, 9.24];

  // The head turns from a symmetrical front view to either profile.
  function face(t, yaw, x, y, tilt, twitch, lick) {
    const q = Math.abs(yaw);
    const side = Math.sign(yaw) || 1;
    const noseX = 89*q, noseY = 53 - 15*q + twitch;
    const chin = 73*q;
    const blink = Math.max(...blinkTimes.map(at => smooth(1-Math.abs(at-t)/.11)));
    move('head',x,y,`scale(${side} 1) rotate(${tilt})`);
    move('ear-far',57-50*q,-34-19*q,`scale(-1 1) rotate(${8*q*Math.sin(t*7)})`);
    move('ear-near',-57+7*q,-34-4*q,`rotate(${6*q*Math.sin(t*8)+twitch*3})`);
    draw('face',`M-75 0C-75 -84 ${75-55*q} -84 ${75-19*q} ${-q*4}
      Q${75+7*q} ${24-7*q} ${noseX+16-14*q} ${noseY+12}
      Q${chin+8} ${72-16*q} ${chin} ${72-16*q}
      C${-24+20*q} ${72-9*q} -75 32 -75 0Z`);
    // Keep the marking on the same side as the head crosses the midline.
    move('blaze',(side < 0 ? -23 : 8)*q,0,`scale(${side} 1) rotate(${14*q} -25 -30)`);
    move('blink',0,0,`scale(1 ${1-.93*blink})`);
    get('eye-near').setAttribute('x',-35+66*q);
    const width = 1-smooth((q-.26)/.34);
    get('eye-far').setAttribute('x',0);
    move('eye-far',35+34*q,0,`scale(${width} 1)`);
    move('cheek',-41+43*q,22);
    fade('cheek',smooth(q*2));
    move('muzzle',noseX,noseY);
    draw('mouth',`M-16 9Q-7 17 0 7Q${7-8*q} 17 ${14-17*q} 9M0 7V0`);
    const sweep = 5*Math.sin(32*t);
    const root = 18-40*q;
    const length = 78-12*q;
    draw('whisker-near',`M-18 -6l-77 ${-20+sweep}M-20 1l-81 ${sweep}M-17 8l-67 ${20+sweep}`);
    fade('whisker-near',1-smooth((q-.35)/.48));
    draw('whisker-far',`M${root} -6l${length} ${-20+sweep}M${root} 1l${length+6} ${sweep}M${root} 8l${length-10} ${20+sweep}`);
    fade('tongue',smooth(lick*4));
    draw('tongue',`M-16 12Q-15 ${16+12*lick} -3 ${14+11*lick}Q4 ${12+10*lick} -3 10Z`);
  }

  // The hindquarters follow the shoulders. Feet stay planted between steps.
  function gait(t, pivot, stride, lean, lift, breath) {
    const hip = 360 + 72*stride;
    const shoulder = hip + 66*pivot + 9*lean;
    const back = 148 + 29*pivot - lift + breath;
    const sway = 8*Math.sin(4*t);
    get('shadow').setAttribute('cx',hip+28*pivot);
    get('shadow').setAttribute('rx',109+16*pivot);
    draw('tail',`M${hip-28} 273C${hip-86} 333 ${174+42*stride} 301 ${208+52*stride} ${247+sway}
      Q${228+51*stride} ${224+sway} ${241+61*stride} ${251+sway}`);
    draw('body',`M${hip-84} 274C${hip-103} ${back+49} ${hip-55} ${back} ${shoulder} ${back}
      Q${shoulder+105-78*pivot} ${back+16} ${shoulder+85-72*pivot} 275
      Q${shoulder+81-62*pivot} 302 ${hip+5} 302Q${hip-76} 306 ${hip-84} 274Z`);
    draw('patch',`M${hip-71} 271Q${hip-86} ${226-lift} ${hip-50} ${213-lift}
      Q${hip-7} ${207-lift} ${hip-21} 258Q${hip-53} 300 ${hip-71} 271Z`);
    function step(part, from, to, start, end, floor, mirror) {
      const f = smooth((t-start)/(end-start));
      const x = mix(from,to,f), y = floor-19*Math.sin(f*Math.PI);
      move(part,x,y,`rotate(${-16*Math.sin(turn*f)}) scale(${mirror ? -1 : 1} 1)`);
      return {x,y};
    }
    function leg(side, root, paw) {
      const bend = (root+paw.x)/2 - 7*pivot;
      const top = 240 - lift - 12*pivot;
      draw('leg-'+side,`M${root-16} ${top}Q${bend-16} ${top+27} ${paw.x-10} ${paw.y-13}
        L${paw.x+10} ${paw.y-13}Q${bend+14} ${top+32} ${root+16} ${top}`);
    }
    step('back-far',431,447,4.52,4.99,303,false);
    const rear = step('back-near',287,395,4.8,5.53,305,true);
    draw('haunch',`M${hip-60} 240C${hip-37} 205 ${hip+19} 231 ${hip-7} 271
      Q${hip-18} 285 ${rear.x+5} ${rear.y-7}L${rear.x-10} ${rear.y-7}`);
    fade('haunch',pivot);
    leg('far',shoulder+34-24*pivot,step('front-far',394,508,4.22,4.97,306,false));
    leg('near',shoulder-31+10*pivot,step('front-near',329,477,4.54,5.24,313,true));
  }

  function pose() {
    const t = time;
    const ramp = (a,b) => Math.min(1,Math.max(0,(t-a)/(b-a)));
    const ease = (a,b) => smooth(ramp(a,b));
    const hold = (a,b,c,d) => ease(a,b)-ease(c,d);
    const glance = hold(.58,1.14,1.78,2.38);
    const reconsider = hold(2.07,2.71,3.37,3.95);
    const commit = ease(3.9,4.51);
    const yaw = .78*glance-.88*reconsider+commit;
    const pivot = ease(4.2,5.04), stride = ease(4.73,5.49);
    const lift = 9*(hold(4.21,4.5,4.57,4.86)+hold(4.82,5.11,5.17,5.48));
    const lean = hold(5.48,6.12,9.1,9.72);
    const breath = 2*Math.sin(5*t);
    const sniff = hold(.86,1.15,1.69,1.9)+hold(2.46,2.73,3.32,3.51)+hold(4,4.32,4.67,4.91);
    const twitch = sniff*2.7*Math.sin(t*27);
    // Pause between two bouts. Advance the meniscus only when the tongue reaches it.
    const count = 5*ramp(6.08,7.53)+4*ramp(7.98,9.13);
    const phase = count%1;
    const lick = Math.sin(Math.PI*phase)**2;
    const consumed = (Math.floor(count)+smooth((phase-.34)/.32))/9;
    const swallow = hold(7.53,7.72,7.78,7.98);
    const x = 360+45*glance-43*reconsider+78*commit+45*pivot+49*stride+10*lean;
    const y = 146+9*glance+17*reconsider+31*commit+13*pivot-lift+19*lean+10*consumed
      +breath*(1-lean)+4*lick-32*swallow-17*ease(9.08,9.8);
    const tilt = 6*glance+9*reconsider-6*swallow-7*ease(9.1,9.85);
    get('actor').setAttribute('transform', ending ? 'translate(0 0)' : 'translate(720 0) scale(-1 1)');
    gait(t,pivot,stride,lean,lift,breath);
    face(t,yaw,x,y,tilt,twitch,lick);
    move('sniff',x+Math.sign(yaw)*112,y+16,`scale(${Math.sign(yaw)} 1)`);
    fade('sniff',sniff*(.62+.38*Math.sin(t*27)));
    const drip = ramp(7.63,7.9);
    move('drop',632,240+drip*drip*36,`scale(${1-drip*.35})`);
    get('drop').setAttribute('fill',ending ? '#c29ddd' : '#69c3a6');
    fade('drop',hold(7.63,7.68,7.86,7.9));
    bowls.forEach(({liquid,wave},i) => {
      const level = i===ending ? consumed : 0;
      liquid.setAttribute('transform',`translate(0 ${13*level}) scale(${1-.1*level} ${1-.22*level})`);
      wave.setAttribute('rx',12+41*phase);
      wave.setAttribute('ry',4+8*phase);
      wave.setAttribute('opacity',i===ending ? ripple(phase) : 0);
    });
    slider.value = t;
    const drink = ending ? 'alcohol' : 'the sweet solution';
    const line = t<.58 ? 'Two dishes. Which one?' : t<3.96 ? 'A sniff one way, then the other…' :
      t<6.12 ? `The rat heads for ${drink}.` : t<9.15 ? `The rat laps up ${drink}.` : `The rat chose ${drink}.`;
    if (status.textContent !== line) status.textContent = line;
    slider.setAttribute('aria-valuetext',`${t.toFixed(1)} seconds. ${line}`);
  }
  function ripple(phase) {
    return smooth((phase-.3)/.19)*(1-smooth((phase-.58)/.42));
  }

  function tick(now) {
    if (last !== undefined) time = Math.min(duration,time+Math.min(now-last,80)/1000);
    last = now;
    pose();
    if (time < duration) frame = requestAnimationFrame(tick);
    else {
      running = false;
      sync();
    }
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = undefined;
    play.hidden = document.body.classList.contains('paused');
    play.textContent = running ? 'Pause' : time >= duration ? 'Replay' : 'Play';
    if (running && visible && !document.hidden && !play.hidden) frame = requestAnimationFrame(tick);
  }
  play.addEventListener('click', () => {
    if (time >= duration) time = 0;
    running = !running;
    sync();
  });
  get('switch').addEventListener('click', () => {
    ending = 1-ending;
    running = !play.hidden;
    time = running ? 0 : 6.23;
    pose();
    sync();
  });
  slider.addEventListener('input', () => {
    time = slider.valueAsNumber;
    running = false;
    pose();
    sync();
  });
  new MutationObserver(sync).observe(document.body,{attributeFilter:['class']});
  document.addEventListener('visibilitychange',sync);
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .5;
    sync();
  },{threshold:.5}).observe(film.querySelector('svg'));
  film.querySelector('.rat-controls').hidden = false;
  pose();
  sync();
})();
