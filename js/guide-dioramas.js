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
    const mouse=window.NightMouse.mount($('.nl-actor',art));
    const button=$('.nl-listen',root);
    button.onclick=()=>{
      root.classList.remove('nl-call');
      void root.offsetWidth;
      root.classList.add('nl-call');
      button.textContent='Ring again';
      if(still) root.classList.toggle('nl-still-bell');
      else {
        const {rest,pulse}=window.NightMouse;
        gsap.fromTo(mouse,{t:0},{t:1,duration:1.04,ease:'none',overwrite:true,onUpdate(){
          const t=mouse.t;
          const hear=pulse(t,.05,.41,1);
          const spring=pulse(t,.25,.47,.68);
          const crouch=pulse(t,0,.22,.33)+pulse(t,.62,.7,.92);
          mouse.pose({...rest,ear:23*hear,tilt:-12*hear,paw:-24*hear,
            tail:14*hear,bob:23*spring,stretch:.05*spring-.12*crouch,look:4*hear});
        }});
      }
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
    const {mount,blend,reaction,up,pulse}=window.NightMouse;
    let learner=M.createLearner(),tween,started=false;
    paint(svg,746,station(kind)+group('nl-paper',''));
    const part=key=>$('.nl-'+key,svg);
    const actor=mount(part('actor'));
    const bird=kind==='lc';
    const motes=$$('.nl-mote',svg);
    const layers=Object.fromEntries(['bell','ringing','drop','missing','air','visitor','wing','moon','feast','shadow'].map(n=>[n,part(n)]));
    function play(id,preview=false) {
      tween?.kill();
      if(id==='forget')learner=M.createLearner();
      const p=plot(kind,id,learner,random);
      part('paper').innerHTML=p.svg;
      const cursor=part('cursor'), graph=part('plot');
      const from=actor.current;
      say(root,p.text,id);
      const state={u:0};
      const juice=!bird&&!['omit','forget','unpleasant'].includes(id);
      const duration=kind==='value'?4.25:3.75;
      const update=()=>{
        const u=state.u,t=(u-p.drop)*duration;
        const cue=p.cue===null?null:(u-p.cue)*duration;
        const ringing=cue===null?0:clamp(cue/.78);
        const swing=Math.sin(ringing*4*Math.PI)*(1-ringing);
        const pose=reaction(id,t,cue,kind);
        if(!preview||still) actor.pose(blend(from,pose,up(u,0,.085)));
        layers.bell.setAttribute('transform',`rotate(${22*swing})`);
        layers.ringing.style.opacity=(still&&cue!==null)?1:Math.abs(swing);
        layers.shadow.style.opacity=1-pose.bob*.02;
        layers.air.style.opacity=id==='unpleasant'?(still?1:pulse(t,-.12,.02,.5)):0;
        layers.missing.style.opacity=id==='omit'?up(t,0,.22):0;
        layers.missing.setAttribute('transform',`translate(542 ${230+12*up(t,0,.45)})`);
        const fall=clamp((t+.26)/.26);
        const size=up(t,-.58,-.26)*(1-up(t,-.015,.084));
        layers.drop.style.opacity=juice&&(still||size>0)?1:0;
        // A bead swells at the brass lip, then accelerates into the tongue.
        layers.drop.setAttribute('transform',still?'translate(539 228)':
          `translate(${541-21*fall} ${206+13*size+23*fall**2}) rotate(19) scale(${size})`);
        if(juice) motes.forEach((g,i)=>{
          const v=clamp((t-.05-i*.068)/.93);
          const r=(still?.8:pulse(v,0,.19,1))*(1-i*.064);
          g.setAttribute('transform',`translate(${245+i*72+12*Math.sin(v*4+i)} ${114-85*v+i%2*14}) rotate(${(i-2)*9}) scale(${r})`);
        });
        layers.feast.style.opacity=juice?1:0;
        if(bird){
          const flight=smooth(clamp(u/p.drop)), flutter=1-up(t,-.19,.25);
          const bob=4*Math.sin(23*t)*flutter+3*pulse(t,0,.09,.26);
          layers.visitor.setAttribute('transform',`translate(${215*(1-flight)} ${-135*(1-flight)-21*Math.sin(Math.PI*flight)+bob}) scale(-1 1)`);
          layers.wing.setAttribute('transform',`rotate(${-65+flutter*(34+43*Math.sin(23*t))} -9 -11)`);
          layers.visitor.style.filter=id==='change'?'hue-rotate(155deg)':'';
        }
        if(kind==='value'){
          const anticipation=clamp((u-.1)/(p.drop-.1));
          const lift=id==='ramp'?anticipation**2:up(u,p.cue??p.drop,(p.cue??p.drop)+.1);
          layers.moon.setAttribute('transform',`translate(0 ${76-89*lift*(id==='unpleasant'?-1:1)*(1-up(t,0,.94))})`);
        }
        graph.style.clipPath=`inset(-5px ${100*(1-X(u)/800)}% -5px -5px) view-box`;
        cursor.setAttribute('transform',`translate(${X(u)} 0)`);
        cursor.style.opacity=1-up(u,.95,1);
      };
      if(still||preview){state.u=1;update();return;}
      update();
      tween=gsap.to(state,{u:1,duration,ease:'none',onUpdate:update});
    }
    const first={rpe:'surprise',value:'ramp',lc:'novel'}[kind];
    play(first,true);
    $$('.signal__picks button',root).forEach(b=>b.onclick=()=>{
      started=true;
      if(b.dataset.run==='train'){
        // Keep the learning rule and the illustration on separate clocks.
        learner=M.createLearner();
        for(let i=0;i<10;i++) M.learnTrial(learner,{bell:true,drop:true});
        play('pair');
        say(root,'learned','train');
      }else play(b.dataset.run);
    });
    let arrived=still, inFrame=false;
    function resume(){
      const on=inFrame&&arrived;
      if(!still&&on&&!started){started=true;play(first);}
      else tween?.paused(!on);
    }
    visible(svg,on=>{inFrame=on;resume();});
    function arrive(on){arrived=on;resume();}
    return {play,actor,arrive,get learner(){return learner;}};
  }


  // The train represents the return of a place preference, not time in seconds.
  function returnJourney(root,still){
    const svg=$('[data-return-svg]',root);
    if(!svg) return;
    const {at,lamp,teal,clock,valley,arch,engine}=window.NightLine;
    const fr=document.documentElement.lang==='fr';
    function stop(x,label,c){
      const windows=count(3,i=>at(-61+i*61,0,
        rect(-21,183,42,90,ink,18,ink,5)+rect(-15,190,30,73,paper,14)
        +line('M0 192V263M-16 219H16',ink,4)+rect(-25,262,50,9,c,3,ink)));
      return at(x,0,rect(-96,117,192,188,c,4,ink,5)
        +rect(52,54,23,52,ink,3)+rect(47,51,33,10,c,3,ink,4)
        +path('M-110 114L-61 34H61L110 114Z',c,ink,5)
        +path('M-94 114L0 21L94 114Z',ink,ink,6)
        +path('M-79 111L0 32L79 111Z',c,ink,4)
        +at(0,65,clock,.35)
        +windows+rect(-113,86,226,52,ink,11,gold,4)+word(0,122,label,paper,32)
        +line('M-109 148H109',ink,10)+line('M-109 145H109',paper,3)
        +rect(-110,280,220,23,ink,4)+line('M-107 280H107',gold,5)
        +count(2,i=>at(i?109:-109,0,line('M0 284V204',ink,7)
          +rect(-11,185,22,32,gold,5,ink,4)+lamp(0,200,7,paper))));
    }
    const storm=path('M-97 56Q-118 19-78 16C-67-18-27-14-12 5Q24-24 47 10Q84 3 93 29Q113 27 109 56Z','#55547e',ink,5)
      +line('M-78 18Q-61-11-34 4M10 1Q33-6 44 14','#aba1d3',5)
      +count(8,i=>at(i*24-80,67+i%2*13,line('M0 0l-7 14',mint,4)))
      +path('M-5 34H21L3 62H24L-19 107L-6 75H-25Z',gold,ink,3);
    const signal=at(500,0,line('M0 298V108',ink,11)
      +rect(-37,81,74,55,ink,12,gold,4)+word(0,119,'β₂',paper,31)
      +group('nl-interrupt',line('M-27 135L27 81',ink,13)+line('M-27 135L27 81',coral,8)));
    const bridge=count(7,i=>at(i*116,341,arch,1.02))
      +rect(0,318,800,25,'#613344',4,ink,4)
      +count(24,i=>rect(i*34,305,23,22,'#bb6a4e',3,ink,3))
      +line('M3 304H797',ink,12)+line('M3 302H797',gold,5);
    paint(svg,434,valley('nl-return',2)
      +stop(135,fr?'Sérum salé':'Saline',teal)
      +stop(665,fr?'Cocaïne':'Cocaine','#ad4654')
      +group('nl-storm',at(353,24,storm,.93))
      +signal+bridge
      +group('nl-engine','<g data-mouse-anchor="train">'+engine()+'</g>'));
    const train=$('.nl-engine',svg), state={x:390}, scale=.675;
    const choices=$$('[data-return-test]',root);
    function position(){
      train.setAttribute('transform',`translate(${state.x} 301) scale(${scale}) translate(-163 -235)`);
      turn(train,state.x/scale);
    }
    function choose(test){
      choices.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.returnTest===test)));
      $$('[data-return-say]',root).forEach(p=>p.classList.toggle('is-on',p.dataset.returnSay===test));
      $('.nl-storm',svg).style.opacity=test==='before'?0:1;
      $('.nl-interrupt',svg).style.opacity=test==='blocked'?1:0;
      const x=test==='stress'?647:390;
      if(still || state.x===x){
        gsap?.killTweensOf(state);
        state.x=x;
        position();
      } else gsap.to(state,{x,duration:1.35,ease:'sine.inOut',overwrite:true,onUpdate:position});
    }
    choices.forEach(button=>button.onclick=()=>choose(button.dataset.returnTest));
    choose('before');
    visible(svg);
  }

  function junction(root,still){
    const svg=$('[data-signal-svg]',root),brake=$('[data-brake-svg]',root);
    paint(svg,521,tanks());
    paint(brake,434,descent());
    returnJourney(root,still);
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
      return { tile, sequence, state, show, middle, face, input: document.getElementById(tile.closest('label').getAttribute('for')) };
    });
    if (still || !gsap) return tiles;
    let inView = false;
    /** The picked molecule rocks for as long as the tray is on screen; the others rest facing the reader. */
    const update = () => {
      tiles.forEach((item) => {
        if (inView) item.face();  // the lazy image covers the tray until it enters view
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
