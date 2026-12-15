/* Signal experiments on the night train. Keep drawings, model output and
 * the explanatory captions separate. All times in the charts are simulated. */
(() => {
  'use strict';
  const $=(key,root=document)=>root.querySelector(key);
  const $$=(key,root=document)=>Array.from(root.querySelectorAll(key));
  const gsap=window.gsap;
  const {models:M,CONFIG:S}=window.GuideSignals;
  const {ink,paper,gold,mint,coral,path,line,rect,word,group,count,station,synapse,tanks,descent,turn}=window.NightLine;
  const CONFIG={tray:{rock:3.4,hover:.9}};
  const clamp=x=>Math.min(1,Math.max(0,x));
  const smooth=x=>x*x*(3-2*x);
  function paint(svg,height,art) {
    svg.setAttribute('viewBox','0 0 800 '+height);
    svg.innerHTML=art;
  }
  function visible(element,fn){
    const observer=new IntersectionObserver(entries=>{
      const active=entries.at(-1).isIntersecting;
      element.classList.toggle('nl-running',active);
      fn?.(active);
    },{threshold:.08});
    observer.observe(element);
  }
  function say(root,id,button=id){
    $$('[data-say]',root).forEach(el=>el.classList.toggle('is-on',el.dataset.say===id));
    $$('.signal__picks button',root).forEach(el=>el.setAttribute('aria-pressed',el.dataset.run===button));
  }
  function intro(section,still){
    const root=$('.meet',section), figure=$('.meet__figure',root);
    const art=document.createElementNS('http://www.w3.org/2000/svg','svg');
    art.setAttribute('aria-hidden','true');
    art.classList.add('nl-platform');
    paint(art,474,station('meet'));
    figure.prepend(art);
    visible(root);
    const button=$('.nl-listen',root);
    button.onclick=()=>{
      root.classList.remove('nl-call');
      void root.offsetWidth;
      root.classList.add('nl-call');
      button.textContent='Ring again';
      if(still) root.classList.toggle('nl-still-bell');
    };
  }
  function cabinet(root){
    const modes={
      normal:['in','in','in'], cocaine:['block','block','block'],
      amphetamine:['mobilise','weak','out'], mdma:['out','mobilise','out'],
      mdpv:['block','in','block'], mephedrone:['out','out','out']
    };
    const tabs=$$('.cab-plate h4',root);
    const menu=document.createElement('div');
    menu.className='nl-tabs';
    $('.cab-plates',root).before(menu);
    function focus(i){
      tabs.forEach((h,j)=>{
        h.parentElement.classList.toggle('nl-chosen',i===j);
        menu.children[j].setAttribute('aria-pressed',i===j);
      });
    }
    tabs.forEach((h,i)=>{
      const b=document.createElement('button');
      b.type='button'; b.textContent=h.textContent;
      b.onclick=()=>focus(i);
      menu.append(b);
    });
    focus(0);
    const refresh=()=>{
      const modesNow=modes[$('.cab-choice:checked',root).value];
      $$('.cab-art',root).forEach((svg,i)=>svg.innerHTML=synapse(i,modesNow[i]));
    };
    refresh();
    $$('.cab-choice',root).forEach(b=>b.onchange=refresh);
    visible(root);
  }

  // The two numerical models share a time axis with the events on the
  // platform. The third panel uses an explicitly qualitative cartoon.
  const X=u=>166+600*u;
  const pointLine=(points,y)=>points.map((v,i)=>(i?'L':'M')+X(i/(points.length-1)).toFixed(1)+' '+y(v).toFixed(1)).join('');
  function plot(kind,id,learner,random){
    let curve='', cue, drop, text=id, ticks=[], tone=gold;
    const label=(title,y,c=paper)=>word(24,y,title,c,27,'start');
    if(kind==='rpe'){
      const R=S.rpe, bell=id==='pair'||id==='omit', juice=id==='pair'||id==='surprise';
      const predicted=learner.weights[learner.weights.length-1];
      const trial=M.learnTrial(learner,{bell,drop:juice});
      const trains=Array.from({length:R.neurons},()=>M.dopamineSpikes(trial.errors,random));
      const bars=M.psth(trains,R.window,R.bin);
      const time=t=>(t-R.window[0])/(R.window[1]-R.window[0]);
      cue=bell?time(0):null; drop=time(R.rewardAt);
      if(id==='pair')text=predicted<.05?'early':predicted<.86?'moving':'learned';
      if(id==='omit')text=predicted>.15?'omission':'nothing';
      if(id==='forget') text='forgot';
      ticks=[[cue,'Bell'],[id==='forget'?null:drop,juice?'Juice':'No drop']];
      curve=label('Rate',577,gold)+label('12 cells',674)
        +bars.map((v,i)=>{const h=clamp(v/R.psthTop)*79; return rect(X(i/bars.length),605-h,600/bars.length-2,h,gold,2);}).join('')
        +`<path d="M166 ${605-79*R.baseline/R.psthTop}h600" stroke="${paper}" stroke-width="2" stroke-dasharray="6 7"/>`
        +trains.map((train,i)=>line(train.map(t=>`M${X(time(t)).toFixed(1)} ${618+i*8}v5`).join(''),paper,2)).join('');
    }else if(kind==='value'){
      const V=S.value;
      const runs=V.scenes[id].map(run=>({...V.presets[run.preset],...run}));
      const lead=Math.max(...runs.map(p=>p.trialDuration))+.8;
      const span=lead+2.2;
      const traces=runs.map(p=>M.serotoninTrial(p,-lead,2.2));
      const max=Math.max(1.2,...traces.flatMap(s=>s.rate));
      tone='#ffa4bc';
      drop=lead/span; cue=['bell','omit','unpleasant'].includes(id) ? .8/span : null;
      ticks=[[cue,'Bell'],[drop,id==='unpleasant'?'Puff':id==='omit'?'No drop':'Juice']];
      curve=label('Outlook',568)+label('Firing',676,tone)
        +line('M166 601H766M166 709H766','#705774',2)
        +traces.map((s,i)=>`<g opacity="${runs[i].ghost ? .33 : 1}">`
          +line(pointLine(s.value,v=>601-70*v),paper,4)
          +line(pointLine(s.rate,v=>709-83*v/max),tone,5)+'</g>').join('');
    }else{
      tone=mint; drop=.37; cue=null;
      ticks=[[drop,id==='repeat'?'Return':'Arrival']];
      const height=id==='repeat'?13:108;
      const values=Array.from({length:220},(_,j)=>{
        const x=j/219;
        return height*Math.exp(-(((x-.46)/.043)**2))+Math.sin(j*.7)*3+Math.sin(j*1.6)*2.1;
      });
      const draw=v=>676-v;
      curve=label('LC firing',664,mint)+line(pointLine(values,draw),mint,5)
        +word(762,566,'Illustrative response',paper,21,'end');
    }
    const marks=ticks.filter(([t])=>t!==null).map(([time,name])=>
      word(X(time),511,name,paper,26)+`<path d="M${X(time)} 519V710" stroke="#ad8da8" stroke-dasharray="4 6" stroke-width="2"/>`).join('');
    const svg=rect(1,463,798,282,'#100e27',27,'#ab8397',3)+marks
      +word(24,510,kind==='lc'?'Sketch':'Model',paper,20,'start')
      +group('nl-plot',curve)+line('M166 725H766l-9-5m9 5-9 5',paper,2)+label('Time',732)
      +group('nl-cursor',line('M0 523V710',tone,3));
    return {svg,cue,drop,text};
  }

  function experiment(root,still){
    const kind=root.dataset.signal, svg=$('[data-signal-svg]',root);
    const random=M.randomFrom(S.rpe.seed);
    let learner=M.createLearner(),tween,started=false;
    paint(svg,746,station(kind)+group('nl-paper',''));
    const part=key=>$('.nl-'+key,svg);
    function play(id,immediate=false) {
      tween?.kill();
      if(id==='forget')learner=M.createLearner();
      const p=plot(kind,id,learner,random);
      part('paper').innerHTML=p.svg;
      say(root,p.text,id);
      const layers=Object.fromEntries(['cursor','bell','ringing','drop','missing','air','visitor','moon','plot','actor'].map(n=>[n,part(n)]));
      const state={u:0};
      const bird=kind==='lc';
      const juice=!bird&&!['omit','forget','unpleasant'].includes(id);
      const update=()=>{
        const u=state.u, dt=u-p.drop, ringing=p.cue===null?0:clamp((u-p.cue)*5);
        const swing=Math.sin(ringing*4*Math.PI)*(1-ringing);
        const peak=Math.sin(Math.PI*clamp((dt+.09)*5));
        layers.bell.setAttribute('transform',`rotate(${22*swing})`);
        layers.ringing.style.opacity=(still&&p.cue!==null)?1:Math.abs(swing);
        layers.actor.setAttribute('transform',`translate(${(id==='unpleasant'?-20:12)*peak} ${-11*(bird&&id==='repeat'?0:peak)})`);
        layers.air.style.opacity=id==='unpleasant'?(still?1:peak):0;
        layers.missing.style.opacity=id==='omit'&&dt>=0?1:0;
        layers.missing.setAttribute('transform','translate(538 282)');
        layers.drop.style.opacity=juice&&(still||dt>-.1&&dt<.045)?1:0;
        layers.drop.setAttribute('transform',`translate(${576-68*clamp((dt+.1)*10)} ${259+27*clamp((dt+.1)*10)})`);
        if(bird){
          const flight=smooth(clamp(u/p.drop));
          layers.visitor.setAttribute('transform',`translate(${205*(1-flight)} ${-135*(1-flight)-21*Math.sin(Math.PI*flight)}) scale(-1 1)`);
          layers.visitor.style.filter=id==='change'?'hue-rotate(155deg)':'';
        }
        if(kind==='value'){
          const anticipation=clamp((u-.1)/(p.drop-.1));
          const lift=id==='ramp'?anticipation**2:clamp((u-(p.cue??p.drop))*13);
          layers.moon.setAttribute('transform',`translate(0 ${76-89*lift*(id==='unpleasant'?-1:1)*(1-clamp(dt*4))})`);
        }
        layers.plot.style.clipPath=`inset(-5px ${100*(1-X(u)/800)}% -5px -5px) view-box`;
        layers.cursor.setAttribute('transform',`translate(${X(u)} 0)`);
        layers.cursor.style.opacity=u===1?0:1;
      };
      if(still||immediate){state.u=1;update();return;}
      update();
      tween=gsap.to(state,{u:1,duration:kind==='value'?3.9:3.3,ease:'none',onUpdate:update});
    }
    const first={rpe:'surprise',value:'ramp',lc:'novel'}[kind];
    play(first,true);
    $$('.signal__picks button',root).forEach(b=>b.onclick=()=>{
      started=true;
      if(b.dataset.run==='train'){
        // Run the same learning rule as ten individual pairings, then
        // animate the next trial so the shift to the bell is visible.
        learner=M.createLearner();
        for(let i=0;i<10;i++) M.learnTrial(learner,{bell:true,drop:true});
        play('pair');
        say(root,'learned','train');
      }else play(b.dataset.run);
    });
    visible(svg,on=>{
      if(!still&&on&&!started){started=true;play(first);}
      else tween?.paused(!on);
    });
    return {play,get learner(){return learner;}};
  }


  function junction(root,still){
    const svg=$('[data-signal-svg]',root),brake=$('[data-brake-svg]',root);
    paint(svg,521,tanks());
    paint(brake,434,descent());
    const pilot=$('.nl-pilot',svg);
    const pool=$$('.nl-water',svg).map(group=>({water:$('path',group),edge:$$('path',group)[1],bubbles:$$('circle',group)}));
    const hold=$('[data-run="hold"]',root),count=$('.nl-round',svg);
    const {natural,drug}=M.hijackRounds();
    const scrub=document.createElement('input');
    scrub.className='nl-scrub';
    scrub.type='range';scrub.min=0;scrub.max=natural.length;scrub.step=1;
    scrub.setAttribute('aria-label','Learning round');
    svg.after(scrub);
    const length=natural.length;
    const time={round:still?length:0};
    const captions=$$('[data-say]',root);
    let at=-1;
    function water(){
      const r=time.round, i=Math.floor(r),f=smooth(r-i);
      if(at!==Math.ceil(r)){
        scrub.value=Math.ceil(r);
        count.textContent='Round '+Math.ceil(r)+' / '+length;
        captions.forEach((p,j)=>p.classList.toggle('is-on',j===Number(r>=6)));
        at=Math.ceil(r);
      }
      [natural,drug].forEach((list,k)=>{
        const start=list[i-1]?.expects||0;
        const level=start+((list[i]?.expects??start)-start)*f;
        const y=347-123*level;
        const w=pool[k],amp=clamp(level*5)*4.3;
        const tide=x=>y+amp*Math.sin(r*3.1+x/34+k)+amp*.44*Math.sin(r*4.4-x/16);
        let edge='';
        for(let x=-112;x<=112;x+=8)edge+=(x===-112?'M':'L')+x+' '+tide(x).toFixed(2);
        w.water.setAttribute('d',edge+'V354H-112Z');
        w.edge.setAttribute('d',edge);
        w.bubbles.forEach((b,j)=>{
          const progress=(r*.22+j*.38)%1;
          b.setAttribute('cy',345-progress*(345-y));
          b.style.opacity=level>.1?Math.sin(progress*Math.PI)*.74:0;
        });
        if(!k) pilot.setAttribute('transform',`translate(${217+5*Math.sin(r)} ${tide(0)}) rotate(${2.8*Math.sin(r*2.7)})`);
      });
    }
    const ride=$('.nl-engine',brake), state={x:170};
    const lever=$('[data-run="brake"]',root);
    function position(){
      const x=state.x, y=243+(x-402)*Math.tan(Math.PI/20);
      ride.setAttribute('transform',`translate(${x} ${y}) rotate(9) scale(.93) translate(-154 -235)`);
      turn(ride,x/.93);
    }
    function flip(off){
      lever.setAttribute('aria-pressed',String(off));
      lever.textContent=off?'Restore the serotonin rise':'Remove the serotonin rise';
      $$('[data-brake-say]',root).forEach(p=>p.classList.toggle('is-on',p.dataset.brakeSay===(off?'off':'on')));
      brake.classList.toggle('nl-go',off);
      const x=off?624:298;
      if(still){state.x=x;position();}
      else gsap.to(state,{x,duration:1.75,overwrite:true,ease:'sine.inOut',onUpdate:position});
    }
    position();
    lever.onclick=()=>flip(lever.getAttribute('aria-pressed')!=='true');
    let gone=false;
    visible(brake,on=>{if(on&&!gone){gone=true;flip(false);}});
    if(still)flip(false);
    water();
    const fill=still?null:gsap.to(time,{round:length,duration:12,ease:'none',paused:true,onUpdate:water,onComplete:()=>{hold.disabled=true;hold.textContent='Full';}});
    let held=false;
    function pause(value){
      held=value;
      hold.setAttribute('aria-pressed',String(held));
      hold.textContent=held?'Continue':'Pause';
      fill?.paused(held);
    }
    scrub.oninput=()=>{
      const round=Number(scrub.value);
      if(!still){
        hold.disabled=round===length;
        pause(true);
        if(hold.disabled)hold.textContent='Full';
        fill.progress(round/length,true);
      }
      time.round=round;
      at=-1;water();
    };
    hold.hidden=still;
    hold.onclick=()=>pause(!held);
    visible(svg,on=>fill?.paused(!on||held));
    const refill=$('[data-run="again"]',root);
    if(still)refill.textContent='First round';
    refill.onclick=()=>{
      if(still){
        time.round=time.round===1?length:1;
        refill.textContent=time.round===1?'Last round':'First round';
        water();
      }else{
        hold.disabled=false;pause(false);fill.restart();
      }
    };
    return {get round(){return time.round;},setBrake:on=>flip(!on)};
  }

  function buildTray(section, still) {
    const pause=$('.cab-pause',section);
    const tiles = $$('.cab-mol', section).map((tile) => {
      const canvas = $('canvas', tile);
      const sequence = new window.ImageSequence(canvas);
      const middle = Math.floor(sequence.count / 2);
      const state = { frame: middle };
      const show = () => sequence.setFrame(Math.max(0, Math.min(sequence.count - 1, Math.round(state.frame))));
      sequence.wanted = middle;
      /** Load the frame that faces the reader; the still <img> stays in place until it is painted. */
      const face = () => { if (!tile.classList.contains('is-drawn')) sequence.loadFrame(middle).then((ok) => { if (ok) tile.classList.add('is-drawn'); }); };
      face();
      return { tile, sequence, state, show, middle, face, input: document.getElementById(tile.closest('label').getAttribute('for')) };
    });
    if (still || !gsap) return tiles;
    let inView = false;
    /** The picked molecule rocks for as long as the tray is on screen; the others rest facing the reader. */
    const update = () => {
      tiles.forEach((item) => {
        item.face();                                       // a download that failed at page load is tried again
        item.rock?.kill();
        item.rock = null;
        if (item.input.checked && inView && !pause.checked) {
          item.sequence.loadRest();
          item.rock = gsap.timeline({ repeat: -1 })
            .to(item.state, { frame: item.sequence.count - 1, duration: CONFIG.tray.rock / 4, ease: 'sine.out', onUpdate: item.show })
            .to(item.state, { frame: 0, duration: CONFIG.tray.rock / 2, ease: 'sine.inOut', onUpdate: item.show })
            .to(item.state, { frame: item.middle, duration: CONFIG.tray.rock / 4, ease: 'sine.in', onUpdate: item.show });
        } else {
          gsap.to(item.state, { frame: item.middle, duration: 0.4, ease: 'power2.out', onUpdate: item.show, overwrite: true });
        }
      });
    };
    tiles.forEach((item) => {
      item.input.addEventListener('change', () => {
        update();
        gsap.fromTo(item.tile, { scale: 0.86 }, { scale: 1, duration: 0.7, ease: 'elastic.out(1.1, 0.45)' });
      });
      item.tile.closest('label').addEventListener('pointerenter', () => {
        if (item.input.checked || pause.checked) return;
        item.sequence.loadRest();
        gsap.timeline({ overwrite: true }).to(item.state, { frame: item.sequence.count - 1, duration: CONFIG.tray.hover / 2, ease: 'sine.out', onUpdate: item.show })
          .to(item.state, { frame: item.middle, duration: CONFIG.tray.hover / 2, ease: 'sine.inOut', onUpdate: item.show });
      });
    });
    pause.addEventListener('change',update);
    const tray = $('.cab-tray', section);
    if (tray && 'IntersectionObserver' in window) new IntersectionObserver((entries) => { inView = entries[entries.length - 1].isIntersecting; update(); }, { threshold: 0.2 }).observe(tray);
    return tiles;
  }

  let prepared,scenes;
  function prepare(section,still){
    if(prepared)return prepared;
    intro(section,still);
    cabinet($('.cab-instrument',section));
    prepared={tray:window.ImageSequence?buildTray(section,still):[]};
    return prepared;
  }
  function create(section,still=false){
    if(scenes)return scenes;
    scenes={};
    $$('[data-signal]',section).forEach(root=>{
      const key=root.dataset.signal;
      root.classList.add('is-live');
      scenes[key]=key==='hijack'?junction(root,still):experiment(root,still);
    });
    window.__signals=scenes;
    return scenes;
  }
  window.GuideDioramas={prepare,create,CONFIG};
})();
