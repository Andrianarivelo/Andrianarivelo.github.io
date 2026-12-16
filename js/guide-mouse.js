/* One articulated portrait for the platform, the experiments and the leap.
 * The external SVG remains the fallback while the drawing loads. Each instance
 * needs its own paint IDs because inactive panels can be hidden or detached. */
(() => {
  'use strict';
  const ns='http://www.w3.org/2000/svg';
  const drawing=fetch('./assets/img/night-mouse.svg?v=2')
    .then(r=>r.ok?r.text():null)
    // The standalone SVG styles its own cap. The jointed version poses it
    // directly, so discard that stylesheet before the XML parser sees it.
    .then(text=>text?.replace(/<style>[\s\S]*?<\/style>/g,'')).catch(()=>null);
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
  const up=(t,a,b)=>ease((t-a)/(b-a));
  const pulse=(t,a,b,c)=>up(t,a,b)*(1-up(t,b,c));
  const rest={cap:0,lean:0,stretch:0,bob:0,tilt:0,ear:0,paw:0,tail:0,flutter:0,
    joy:0,sad:0,lick:0,shut:0,reach:0,feet:0,look:0};
  function blend(a,b,t){
    const pose={};
    for(const k in rest)pose[k]=(a[k]??0)*(1-t)+(b[k]??0)*t;
    return pose;
  }
  let serial=0;
  function mount(host,cap=false){
    const original=host.querySelector('image');
    const joint={};
    let current={...rest,cap:+cap};
    function pose(p){
      current=p;
      if(!joint.root)return;
      const move=(name,transform)=>joint[name].setAttribute('transform',transform);
      const alpha=(name,x)=>joint[name].setAttribute('opacity',clamp(x));
      const {lean,stretch,bob,tilt,ear,paw,tail,flutter,joy,sad,lick,shut,reach,feet,look}=p;
      move('root',`translate(0 ${-bob})`);
      move('body',`translate(330 394) rotate(${lean}) scale(${1-stretch*.46} ${1+stretch}) translate(-330 -394)`);
      move('feet',`rotate(${feet} 308 373)`);
      move('tail',`translate(${-lean*1.1} ${-stretch*53}) rotate(${tail} 209 336)`);
      move('scarf',`rotate(${flutter} 301 245)`);
      move('paws',`translate(${reach} ${-reach*.14}) rotate(${paw} 311 279)`);
      move('head',`rotate(${tilt} 334 238)`);
      move('ear',`rotate(${ear} 299 148)`);
      move('farEar',`rotate(${-ear*.58} 465 121)`);
      move('eyes',`translate(${look} 158) scale(1 ${1-.95*Math.max(joy,shut)}) translate(0 -158)`);
      move('tongue',`translate(469 222) scale(${.18+.82*lick} ${.55+.45*lick}) translate(-469 -222)`);
      move('cap',`translate(0 ${-76*(1-p.cap)}) rotate(${(p.cap-1)*25-.13*ear} 396 70)`);
      alpha('cap',p.cap);alpha('brows',1-sad);alpha('eyes',1-joy);
      alpha('joy',joy);alpha('sad',sad);alpha('frown',sad);
      alpha('smile',1-joy-sad);alpha('laugh',joy);alpha('tongue',lick*4);
    }
    const api={pose,get current(){return current;}};
    drawing.then(text=>{
      if(!text)return;
      const prefix='nightRig'+(++serial)+'-';
      const source=new DOMParser().parseFromString(text,'image/svg+xml');
      const root=source.querySelector('[data-joint="root"]');
      if(!root)return;
      source.querySelector('#captain')?.removeAttribute('id');
      source.querySelectorAll('[id]').forEach(node=>node.id=prefix+node.id);
      source.querySelectorAll('use,[fill],[stroke]').forEach(el=>{
        for(const key of ['href','fill','stroke']){
          const value=el.getAttribute(key);
          if(value?.startsWith('url(#')||key==='href'&&value?.startsWith('#'))
            el.setAttribute(key,value.replace('#','#'+prefix));
        }
      });
      const skin=document.createElementNS(ns,'g');
      skin.setAttribute('class','nl-skin');
      const [x,y,w]=['x','y','width'].map(k=>Number(original.getAttribute(k)));
      skin.setAttribute('transform',`translate(${x} ${y}) scale(${w/600})`);
      skin.append(source.querySelector('defs'),root);
      skin.querySelectorAll('[data-joint]').forEach(g=>joint[g.dataset.joint]=g);
      pose(current);
      host.append(skin);
      original.style.opacity='0';
    });
    return api;
  }

  // Local time is in seconds from the arrival (or omission) on the chart.
  function reaction(id,t,cue,kind){
    const bird=kind==='lc', air=id==='unpleasant';
    const p={...rest,cap:+bird};
    if(id==='forget')return p;
    const listen=cue===null?0:pulse(cue,0,.19,.68);
    const wait=(id==='ramp'?up(t,-2.4,-.23):cue!==null?up(cue,0,.36):0)*(1-up(t,-.25,.04));
    p.tilt=-8*listen-6*wait;
    p.ear=13*listen+6*wait;
    p.stretch=.04*listen+.035*wait;
    p.paw=-10*wait;
    p.tail=9*wait;
    if(bird){
      const strength=id==='repeat'?.24:1;
      const attend=pulse(t,-.48,.06,1.42)*strength;
      const hop=pulse(t,-.08,.14,.4)*strength;
      p.ear=20*attend+8*hop;
      p.tilt=-9*attend+6*up(t,.15,.65);
      p.lean=-5*hop+4*up(t,.45,1.08)*strength;
      p.stretch=.105*attend-.12*pulse(t,.32,.41,.62)*strength;
      p.look=5*attend;p.paw=-19*attend;p.tail=15*attend;p.bob=18*hop;
    }else if(air){
      const recoil=pulse(t,-.04,.14,.82);
      p.lean=-14*recoil;p.tilt-=6*recoil;p.shut=pulse(t,-.04,.03,.46);
      p.ear-=31*recoil;p.paw=-32*recoil;p.flutter-=28*recoil;
      p.stretch-=.14*recoil;p.tail=-10*recoil;
    }else if(id==='omit'){
      const search=pulse(t,-.07,.16,.56);
      const sink=up(t,.22,.71);
      p.lean=6*search-3*sink;
      p.tilt+=5*search+16*sink;
      p.ear-=28*sink;p.tail-=9*sink;p.paw+=27*sink;
      p.look=5*search-4*sink;p.sad=sink;p.stretch-=.115*sink;
      p.shut=pulse(t,.09,.19,.31);
    }else{
      const reach=pulse(t,-.36,-.015,.34);
      const smile=up(t,-.07,.13);
      const hop=pulse(t,.12,.34,.58);
      const lift=pulse(t,.09,.24,.46);
      const bounce=pulse(t,.46,.59,.78);
      p.lean=9*reach-5*lift;
      p.tilt+=-5*reach-9*hop+6*bounce-4*smile;
      p.paw+=-19*reach-25*smile-14*hop;
      p.reach=15*reach;
      p.stretch+=.025*reach+.08*lift-.11*bounce;
      p.ear+=10*reach-14*hop+10*bounce;
      p.bob=27*hop;p.flutter=16*hop;
      p.tail+=17*smile+10*bounce;
      p.joy=smile;p.lick=pulse(t,-.14,0,.2)+.55*pulse(t,.35,.47,.61);
    }
    return p;
  }
  function leap(a,b,t){
    const load=pulse(t,0,.115,.205);
    const fly=clamp((t-.155)/.655);
    const arc=4*fly*(1-fly);
    const rise=Math.sin(fly*2*Math.PI);
    const land=pulse(t,.765,.856,1);
    const p={...rest,cap:a.cap+(b.cap-a.cap)*up(t,.43,.78),
      stretch:-.18*load+.12*rise-.16*land,tilt:7*load-9*rise+7*land,
      lean:7*load+10*arc+6*land,tail:8*load-15*rise+18*land,
      paw:15*load-38*arc+8*land,reach:31*arc,feet:24*arc,
      ear:-16*load-25*arc+19*land,flutter:-18*rise-7*arc,
      joy:.94*pulse(t,.185,.41,.69),shut:load*.8+land*.96};
    return blend(blend(a,p,up(t,0,.12)),b,up(t,.84,1));
  }
  window.NightMouse={mount,rest,blend,reaction,leap,up,pulse};
})();
