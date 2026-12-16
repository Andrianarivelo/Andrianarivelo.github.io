/* Each printed scene has one independent clock, in seconds of visible time.
   The radio and monitor traces are illustrative. Outcome scales use the published values in HTML. */
(() => {
  'use strict';
  const { PI, sin, cos } = Math;
  const tau = 2 * PI;
  const paper = '#fff0d6', ink = '#161535', mint = '#85f7ce', sun = '#ffc53a', pink = '#ff99b9', blue = '#8ed6ff';
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = x => .5 - .5 * cos(PI * clamp(x));

  function line(c, points, color, width = 2) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    for (const [x,y] of points) c.lineTo(x,y);
    c.stroke();
  }
  function dot(c,x,y,r,color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x,y,r,0,tau);
    c.fill();
  }
  function ring(c,x,y,r,color,width=2,from=0,to=tau) {
    c.beginPath();
    c.arc(x,y,r,from,to);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  function label(c,txt,x,y,size,color=paper) {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.font = 'bold ' + size + 'px "Hanken Grotesk", sans-serif';
    c.fillText(txt,x,y);
  }
  function pulse(c,x,y,r,t,color) {
    c.save();
    c.globalAlpha *= 1-t;
    ring(c,x,y,r*(.2+.8*t),color,4-2*t);
    c.restore();
  }

  // Before the switch is on there is no treatment marker, no attenuation,
  // and no result to read. A single sweep reveals the selected example.
  function radio(c, t, choice, focus = -1) {
    const on = choice !== 'off';
    const start = .25;
    const edge = start + (1 - start) * clamp(t / 2.45);
    ['Positive','Negative','Cognitive'].forEach((name, i) => {
      const color = [sun,pink,blue][i], y = 164 + i * 36;
      c.globalAlpha = focus < 0 || focus === i ? 1 : .35;
      label(c,name,126,y,16,color);
      const points = [];
      for (let j = 0; j <= 350; j++) {
        const u = j/350;
        const response = choice === 'early' ? 0 : choice === 'later' ? 1-ease((u-.62)*9) : 1;
        const change = on ? ease((u-start)*8) * ease((edge-u)*13 + 1) : 0;
        const relief = change * (i ? .1 : .86 * response);
        const phase = u*68 - t*3.1 + i*2;
        const amplitude = 12*(1-relief);
        points.push([171+j, y+amplitude*(.7*sin(phase)+.28*sin(phase*2.7)+.21*cos(phase*5.2))]);
      }
      line(c,[[171,y],[521,y]],color+'55',1);
      line(c,points,color,2.4);
      if (on && edge < 1) dot(c,...points[Math.round(edge * 350)],3.3,paper);
    });
    c.globalAlpha = 1;
    if (!on) return;
    if (edge < 1) {
      const x = 171 + edge * 350;
      line(c,[[x,144],[x,255]],mint+'a0',1.8);
    }
    c.setLineDash([3,5]);
    line(c,[[258,144],[258,255]],paper+'c5',1.5);
  }

  function wireRadio(story, buttons, select, paint) {
    const power = story.querySelector('.radio-power');
    const dials = [...story.querySelectorAll('.radio-dials button')];
    const keys = [...story.querySelectorAll('.radio-key p')];
    let on = false;
    let focus = -1;
    function changeFocus(index) {
      focus = index;
      dials.forEach((dial, i) => dial.setAttribute('aria-pressed', i === focus));
      const active = focus < 0 && on ? keys.length - 1 : focus + 1;
      keys.forEach((key, i) => key.classList.toggle('active', i === active));
    }
    function powerUp(enabled) {
      on = enabled;
      power.setAttribute('aria-checked', on);
      story.classList.toggle('radio-live', on);
      buttons.forEach(button => { button.disabled = !on; });
      changeFocus(-1);
      select(on ? 'responds' : 'off');
    }
    dials.forEach((dial, i) => dial.addEventListener('click', () => {
      changeFocus(i === focus ? -1 : i);
      paint();
    }));
    power.addEventListener('click', () => powerUp(power.getAttribute('aria-checked') !== 'true'));
    powerUp(false);
    return (ctx, time, key) => radio(ctx, time, key, focus);
  }

  // Ten buildings, five columns and twenty storeys each. Four fixed addresses light up.
  function windows(c,t) {
    const homes = [64,328,574,813];
    for (let b=0;b<10;b++) {
      const x = 10+b*58, y = [133,91,157,122,64,92,139,112,148,101][b];
      c.fillStyle = b%2 ? '#202756' : '#12193f';
      c.fillRect(x,y,55,400-y);
      c.fillRect(x+7,y-10,32,12);
      line(c,[[x+14,y],[x+14,y-28],[x+19,y-22]],ink,2);
      line(c,[[x+9,y-24],[x+21,y-24]],ink);
      line(c,[[x,y],[x+54,y],[x+54,400]],'#f49a77',1.7);
      const floor = (393-y)/20;
      for (let j=0;j<100;j++) {
        const wx=x+4+10*(j%5), wy=y+6+Math.floor(j/5)*floor;
        const k=homes.indexOf(100*b+j);
        c.fillStyle = (j*7+b)%3 ? '#444f83' : '#6270a2';
        c.fillRect(wx,wy,6,floor*.62);
        if(k<0) continue;
        c.save();
        c.globalAlpha = ease((t-k*.58)*2.5);
        c.shadowBlur=15;
        c.shadowColor=sun;
        c.fillStyle=sun;
        c.fillRect(wx-1,wy-1,8,floor*.75);
        c.shadowBlur=0;
        ring(c,wx+3,wy+4,10,paper,1.5);
        pulse(c,wx+3,wy+4,27,(t*.56+k*.25)%1,sun);
        c.restore();
      }
    }
  }

  function clock(c,t) {
    c.translate(297,193);
    const point=(age,r) => [sin(tau*age/40)*r, -cos(tau*age/40)*r];
    for(let i=0;i<40;i++) {
      line(c,[point(i,125),point(i,i%5?117:109)],paper,i%5?1.4:3);
      if(i%5===0) label(c,i,...point(i,94),21,i===25?blue:paper);
    }
    const age=20.5*ease(t/2.5);
    ring(c,0,0,73,sun,4,-PI/2,-PI/2+age*tau/40);
    label(c,'AGE',0,-43,16);
    line(c,[point(age,-21),point(age,111)],sun,5);
    dot(c,0,0,10,sun);
    dot(c,0,0,5,ink);
    pulse(c,...point(age,111),20,t*.65%1,sun);
  }

  const leaf = new Path2D('M0 13 L-12 11 -10 6 -20 -1 -14 -2 -15 -10 -6 -6 -7 -12 -3 -10 0 -21 3 -10 7 -12 6 -6 15 -10 14 -2 20 -1 10 6 12 11 Z');
  function leaves(c,t) {
    for(let i=0;i<15;i++) {
      const u=clamp((t-.085*i)/2.3);
      const wind=sin(i*17+u*7)*26*(1-u);
      c.save();
      c.translate(112+(i%5)*94+wind+5*cos(i*7+t*.7),60+u*(250-Math.floor(i/5)*66)+5*sin(t+i*54));
      c.rotate((1-u)*i*.67+.24*sin(i+t)+.17*cos(i*7));
      c.scale(1.15-.42*sin(u*PI)*sin(u*8+i),1.2);
      c.fillStyle=i%2?'#ce3735':'#ee6332';
      c.lineWidth=1.6;
      c.strokeStyle=ink;
      if(i===14) {
        c.setLineDash([2,3]);
        c.stroke(leaf);
        c.setLineDash([]);
        c.beginPath();
        c.rect(-22,-22,22,44);
        c.clip();
      }
      c.fill(leaf);
      c.stroke(leaf);
      line(c,[[0,-15],[0,19]],ink,1.5);
      line(c,[[-11,-4],[0,6],[11,-4]],ink,1);
      c.restore();
    }
  }

  // Orthographic projection. Each latitude samples the appropriate part of the rotating map.
  function globe() {
    const map=document.createElement('canvas');
    map.width=1440; map.height=720;
    const g=map.getContext('2d');
    g.fillStyle='#3864b6'; g.fillRect(0,0,1440,720);
    const sphere=document.createElement('canvas');
    sphere.width=sphere.height=360;
    const s=sphere.getContext('2d');
    const frame=s.createImageData(360,360);
    const rows=new Int32Array(360*360);
    const longitude=new Int16Array(rows.length);
    const light=new Float32Array(rows.length);
    for(let y=0;y<360;y++) for(let x=0;x<360;x++) {
      const u=(x-180)/180, v=(y-180)/180, z=Math.sqrt(1-u*u-v*v);
      if(!Number.isFinite(z)) continue;
      const lat=Math.min(719,Math.floor((Math.asin(v)/PI+.5)*720));
      const lon=Math.floor(1440*Math.atan2(u,z)/tau);
      const point=y*360+x;
      rows[point]=lat*1440;
      longitude[point]=lon;
      light[point]=.62+.45*z-.24*u-.15*v;
    }
    let pixels;
    return {
      async load() {
        const response=await fetch('./assets/img/stories/land.json');
        if(!response.ok) return;
        g.fillStyle='#95ebc8';
        for(const polygon of await response.json()) {
          g.beginPath();
          for(const [x,y] of polygon) g.lineTo(720+x*4,360-y*4);
          g.fill();
        }
        for(let i=0;i<1440;i+=120) line(g,[[i,0],[i,720]],'#d0f9ff55',1.8);
        for(let j=0;j<720;j+=120) line(g,[[0,j],[1440,j]],'#d0f9ff55',1.8);
        pixels=g.getImageData(0,0,1440,720).data;
      },
      draw(c,t) {
        const rotation=2160+Math.floor(t*36)%1440;
        if(pixels) {
          const data=frame.data;
          for(let i=0;i<rows.length;i++) {
            if(!light[i]) continue;
            const index=i*4;
            const src=4*(rows[i]+(longitude[i]+rotation)%1440);
            data[index]=pixels[src]*light[i];
            data[index+1]=pixels[src+1]*light[i];
            data[index+2]=pixels[src+2]*light[i];
            data[index+3]=255;
          }
          s.putImageData(frame,0,0);
          c.drawImage(sphere,157,57,286,286);
        } else dot(c,300,200,143,'#3864b6');
        ring(c,300,200,143,blue,3);
        // Two separate snapshots, scaled against the same 25-million circumference.
        const end=-PI/2;
        [[14.2,157,paper,0],[23.6,172,mint,.7]].forEach(([count,r,color,delay])=>{
          ring(c,300,200,r,'#ffffff33',7);
          ring(c,300,200,r,color,7,end,end+tau*count/25*ease((t-delay)/2.1));
        });
        label(c,'1990',58,178,23);
        label(c,'14.2m',58,207,27);
        label(c,'2019',541,206,23,mint);
        label(c,'23.6m',541,235,27,mint);
      }
    };
  }

  const targets = {
    voices: [329,146, .35],
    drive: [187,109,-.85],
    back: [385,194,1.32]
  };
  function head(c,t,choice,from,coil) {
    // The coil rotates onto the next cortical target before its field appears.
    const travel=from===choice ? 1 : ease(t/.85);
    const [x,y,a]=targets[choice].map((v,i)=>targets[from][i]*(1-travel)+v*travel);
    const height=54+36*sin(travel*PI);
    const cx=x+sin(a)*height, cy=y-cos(a)*height;
    const color=choice==='back'?mint:choice==='drive'?pink:sun;
    const phase=t*(choice==='drive'?1.65:1)%1;
    c.save();
    c.globalAlpha=travel;
    if(choice==='back') {
      const curve=[];
      for(let j=0;j<=80;j++) {
        const u=j/80;
        curve.push([x-u*(x-187),y-(y-109)*u-99*sin(u*PI)]);
      }
      line(c,curve,ink,7);
      line(c,curve,mint,3);
      dot(c,...curve[Math.floor(t*.65%1*80)],6,paper);
      ring(c,187,109,10,paper,3);
    }
    dot(c,x,y,17,ink);
    dot(c,x,y,8,color);
    ring(c,x,y,18,paper,2);
    pulse(c,x,y,50,phase,color);
    c.restore();
    // Flexible lead and opposing windings, on the same local axis.
    c.save();
    c.translate(cx,cy);
    c.rotate(a);
    for(const [w,col] of [[11,ink],[6,'#719bbf'],[2,paper]]) {
      c.beginPath();
      c.moveTo(0,-29);
      c.bezierCurveTo(0,-99,95,-42,90,-206);
      c.lineWidth=w; c.strokeStyle=col; c.stroke();
    }
    for(const sign of [-1,1]) {
      c.beginPath();
      c.moveTo(sign*36,13);
      c.bezierCurveTo(sign*78,47,sign*6,height+8,sign*2,15);
      c.strokeStyle=paper;
      c.lineWidth=2;
      c.stroke();
    }
    dot(c,0,10+(height-10)*phase,4+2*phase,paper);
    if(coil.naturalWidth) c.drawImage(coil,-74,-46,148,91);
    c.restore();
  }

  const scan = new Path2D('M-80 17 C-104 -5 -76 -44 -52 -49 Q-35 -65 -12 -61 Q15 -69 35 -56 C79 -51 99 -1 72 26 Q66 47 28 41 L30 55 L19 55 L8 33 C-38 44 -26 12 -52 20 Q-67 29 -80 17 Z');
  function lab(c,t,choice) {
    // Display and task light are anchored to the desk in the print.
    c.save();
    c.translate(295,212);
    for(let i=-5;i<=5;i++) line(c,[[i*23,-62],[i*23,62]],'#738ecc44',1);
    for(let j=-3;j<=3;j++) line(c,[[-118,j*19],[118,j*19]],'#738ecc44',1);
    if(choice==='measure' || choice==='check') {
      const check=choice==='check';
      for(const row of check ? [-27,30] : [0]) {
        const wave=[];
        for(let i=0;i<230;i++) {
          const u=i*.094-t*3+row;
          const v=sin(u)+.5*sin(2.4*u)+.36*cos(4.5*u);
          wave.push([i-115,row+(check?11:21)*v*(.83+.24*sin(u*.51))]);
        }
        line(c,wave,row>0?pink:mint,3);
      }
      const x=-116+232*(t*.32%1);
      line(c,[[x,-60],[x,60]],paper,1.6);
      if(check) label(c,'?',0,1,18);
    } else {
      c.fillStyle='#2d4388'; c.fill(scan);
      c.strokeStyle=blue; c.lineWidth=2; c.stroke(scan);
      const nodes=[[-60,-12],[-34,-38],[-12,16],[13,-20],[28,-43],[43,19],[63,-6]];
      for(let j=0;j<nodes.length;j++) {
        line(c,[nodes[j],nodes[(j+1)%7]],'#a8d7ffe0');
        line(c,[nodes[j],nodes[(j+3)%7]],'#a8d7ff70',1.3);
      }
      nodes.forEach(([x,y])=>dot(c,x,y,4,mint));
      const aim=choice==='aim', u=aim?ease(t*.65):1;
      const x=52-112*u,y=15-27*u;
      line(c,[[x,-62],[x,60]],sun,1.5);
      line(c,[[-111,y],[111,y]],sun,1.5);
      ring(c,x,y,14,sun,3);
      if(!aim) pulse(c,x,y,35,t%1,paper);
    }
    c.restore();
    if(choice==='stimulate') pulse(c,522,149,32,t%1,sun);
    for(let k=0;k<3;k++) {
      const u=(t*.4+k/3)%1;
      c.globalAlpha=.52*sin(PI*u);
      const vapor=[];
      for(let i=0;i<16;i++) vapor.push([359+sin(u*8+i*.23)*3+6*k,319-u*18-i]);
      line(c,vapor,paper,1.3);
    }
  }

  // Effect sizes share a zero and scale. The points on each winding have their
  // own depth, so the back of the helix passes behind the track.
  function effect(c,t,color,value) {
    const where=n=>36+1440*n;
    const amount=ease(t/2.1)*value;
    const end=where(amount);
    function wire(front) {
      for(let j=0;j<end-36;j+=2) {
        const phase=j*.128-t*2;
        if((cos(phase)>=0)!==front) continue;
        const y=76+sin(phase)*23;
        line(c,[[36+j,y],[38+j,76+sin(phase+.256)*23]],front?color:color+'80',5);
      }
    }
    wire(false);
    line(c,[[36,76],[1044,76]],'#0a0920',24);
    line(c,[[36,76],[1044,76]],'#595276',17);
    line(c,[[36,71],[1044,71]],'#a1a0bd',3);
    line(c,[[36,76],[end,76]],color,9);
    wire(true);
    for(let i=0;i<=14;i++) {
      const x=where(i*.05);
      line(c,[[x,103],[x,i%2?109:118]],paper,2);
      if(i%2===0) label(c,i? (i/20).toFixed(1):'0',x,145,30,i===4||i===10?paper:'#bbb4ce');
    }
    if(value===.44) {
      const x=where(.63);
      c.setLineDash([6,5]);
      line(c,[[x,44],[x,106]],sun,3);
      c.setLineDash([]);
      label(c,'0.63',x,24,29,sun);
    }
    const bead=c.createRadialGradient(end-11,64,1,end,76,29);
    bead.addColorStop(0,'#fff'); bead.addColorStop(.42,color); bead.addColorStop(1,'#241447');
    dot(c,end,76,29,bead);
    ring(c,end,76,29,color,2);
    pulse(c,end,76,46,t*.58%1,color);
  }

  function ocd(c,t) {
    // A small travelling highlight on the lead and an expanding magnetic field.
    const u=t*.58%1;
    dot(c,203-66*u,71*u,4,paper);
    c.translate(123,115);
    c.rotate(.23);
    c.scale(1,.38);
    pulse(c,0,0,115,u,blue);
    pulse(c,0,0,115,(u+.5)%1,paper);
  }
  function depression(c,t) {
    const y=188+142*(1-cos(t*1.52))/2;
    const x=155-(y-188)*.12;
    line(c,[[x,y],[253,y-6]],mint,2);
    pulse(c,212,227,23,t*.57%1,sun);
  }
  function parkinson(c,t) {
    for(let i=0;i<3;i++) {
      const u=(t*.42+i/3)%1;
      const steam=[];
      for(let j=0;j<20;j++) steam.push([160+i*6+4*sin(u*6+j*.18),344-36*u-j]);
      c.globalAlpha=sin(u*PI)*.87;
      line(c,steam,paper,2.1);
    }
  }

  function start() {
    const moving=document.documentElement.classList.contains('motion') && 'IntersectionObserver' in window;
    const coil=new Image();

    const book={ radio, clock, leaves, windows, lab, ocd, depression, parkinson };
    const bars=document.querySelectorAll('.benchmark');
    if(moving) {
      const watch=new IntersectionObserver(entries=>{
        for(const entry of entries) entry.target.classList.toggle('revealed',entry.isIntersecting);
      });
      bars.forEach(bar=>watch.observe(bar));
    } else bars.forEach(bar=>bar.classList.add('revealed'));

    document.querySelectorAll('.story canvas').forEach(canvas=>{
      const c=canvas.getContext('2d');
      if(!c) return;
      const name=canvas.closest('[data-print]')?.dataset.print;
      const color=getComputedStyle(canvas).getPropertyValue('--tone').trim();
      const story=canvas.closest('.story');
      const buttons=name ? Array.from(story.querySelectorAll('[data-choice]')) : [];
      let choice=buttons[0]?.dataset.choice, prior=choice;
      let draw=book[name], load;
      if(name) {
        const portrait=canvas.parentElement.classList.contains('trial-print');
        canvas.width=portrait?506:1200;
        canvas.height=portrait?830:800;
        c.scale(2,2);
      }
      if(name==='earth') {
        load=()=>{
          const earth=globe();
          draw=earth.draw;
          earth.load().then(paint).catch(()=>paint());
        };
      }
      if(name==='head') {
        draw=(ctx,t,key)=>head(ctx,t,key,prior,coil);
        load=()=>{
          coil.addEventListener('load',paint,{once:true});
          coil.src='./assets/img/stories/stimulator.webp';
        };
      }
      if(canvas.dataset.effect) draw=(ctx,t)=>effect(ctx,t,color,Number(canvas.dataset.effect));

      let frame, last=0, time=0, visible=false, manual=false;
      function paint() {
        c.clearRect(0,0,canvas.width,canvas.height);
        c.save();
        c.lineCap=c.lineJoin='round';
        draw(c,moving?time:7.3,choice);
        c.restore();
      }
      function select(key) {
        prior=choice;
        choice=key;
        time=0;
        buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.choice===key)));
        story.querySelectorAll('[data-note]').forEach(p=>p.classList.toggle('active',p.dataset.note===key));
        paint();
      }
      if(buttons.length) {
        story.classList.add('interactive');
        buttons.forEach(b=>b.addEventListener('click',()=>{manual=true; select(b.dataset.choice);}));
        if (name === 'radio') draw = wireRadio(story, buttons, select, paint);
        else select(choice);
      }
      function tick(now) {
        if(!visible) return;
        if(now-last>=33) {
          if(last) time+=Math.min(.25,(now-last)/1000);
          last=now;
          if(name==='lab' && !manual && time>6.5 && choice!=='check') {
            select(buttons[buttons.findIndex(b=>b.dataset.choice===choice)+1].dataset.choice);
          } else paint();
        }
        frame=requestAnimationFrame(tick);
      }
      function toggle(on) {
        visible=on;
        cancelAnimationFrame(frame);
        if(!on) return;
        if(load) { load(); load=null; }
        if(!buttons.length) time=0;
        last=0;
        paint();
        if(moving) frame=requestAnimationFrame(tick);
      }
      if('IntersectionObserver' in window) {
        new IntersectionObserver(entries=>toggle(entries[entries.length-1].isIntersecting)).observe(canvas);
      } else toggle(true);
    });
  }
  // Reserve the height of the longest note before the horizontal panels are measured.
  document.querySelectorAll('.story-choices').forEach(row=>{
    row.closest('.story').classList.add('interactive');
    if (!row.closest('.story--radio')) row.nextElementSibling.firstElementChild.classList.add('active');
  });
  document.addEventListener('DOMContentLoaded',start);
})();
