/* Field guide controls. Selected projections on the illustrated side
 * view, the train and four stops, and the later clinical panels. */
(() => {
  'use strict';
  const CONFIG={countUp:1.1, lap:24};
  const $=(key,root=document)=>root.querySelector(key);
  const $$=(key,root=document)=>Array.from(root.querySelectorAll(key));
  const gsap=window.gsap;
  const {ink,paper,gold,mint,teal,coral,path,line,at,dot,rect,word,group,count,engine,forest,skyDots,lamp,grad,paint}=window.NightLine;

  // Project selected connections onto one sagittal outline. Each curve
  // begins at a cell population and ends at a target, regardless of colour.
  const circuits={
    vta:{
      origins:[['VTA',338,326,340,442],['SN',290,299,208,110]],
      routes:[
        ['nac','NAc',528,309,562,421,'M338 326C402 359 474 338 528 309'],
        ['mpfc','mPFC',643,201,708,94,'M338 326C391 316 408 279 483 280S620 293 643 201'],
        ['striatum','Dorsal striatum',516,229,488,39,'M290 299C345 216 445 193 516 229']
      ],
      colours:[gold,'#ff815e','#94e3d3','#b1b2ff']
    },
    raphe:{
      origins:[['Dorsal raphe',259,273,158,85]],
      routes:[
        ['ofc','OFC',634,280,706,384,'M259 273C333 115 528 101 608 209Q630 236 634 280'],
        ['cea','CeA',405,326,370,441,'M259 273Q335 357 405 326'],
        ['social','NAc',528,309,535,421,'M259 273C380 199 442 274 528 309']
      ],
      colours:['#ffa4bc','#ffacc4','#ff896d','#d5acff']
    },
    lc:{
      origins:[['LC',210,329,238,445]],
      routes:[
        ['attention','mPFC',643,201,708,96,'M210 329C328 384 409 279 519 284Q617 288 643 201'],
        ['memory','Hippocampus',356,198,462,44,'M210 329C245 326 307 216 356 198'],
        ['sound','Auditory cortex',276,155,146,69,'M210 329Q195 218 276 155']
      ],
      colours:[mint,'#83ead4','#8acfff','#d9e787']
    }
  };
  class PathwayMap {
    constructor(stage,{onPick}) {
      this.svg=$('.nl-routes',stage);
      this.menu=$('.nl-systems',stage.parentElement);
      this.targets=$('[data-guide-places]',stage.parentElement);
      this.onPick=onPick;
      this.svg.onclick=e=>{
        const node=e.target.closest('[data-node]');
        if(node)this.pick(node.dataset.node);
      };
      this.menu.querySelectorAll('button').forEach((b,i)=>{
        b.insertAdjacentHTML('afterbegin',`<svg viewBox="-16 -16 32 32" aria-hidden="true">${window.NightLine.glyph(i)}</svg>`);
        b.onclick=()=>this.pick(b.dataset.pick);
      });
      this.pick('vta');
    }
    pick(key){
      const source=circuits[key]?key:this.source;
      const {routes,origins,colours}=circuits[source];
      const changed=source!==this.source;
      this.source=source;
      const selected=this.selected=(!key||key===this.selected)?source:key;
      if(changed){
        $$('.nl-systems button',this.menu).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pick===source)));
        this.targets.replaceChildren(...routes.map(([id,label],i)=>{
          const b=document.createElement('button');
          b.type='button';
          b.className='guide__pick';
          b.dataset.pick=id;
          b.style.setProperty('--route',colours[i+1]);
          b.textContent=label;
          b.onclick=()=>this.pick(id);
          return b;
        }));
        const pin=(id,[name,x,y,lx,ly],c)=>{
          const width=name.length*16+44;
          return `<g class="nl-pin" data-node="${id}" style="--route:${c}">`
            +line(`M${x} ${y}L${lx} ${ly}`,ink,7)+line(`M${x} ${y}L${lx} ${ly}`,c,3)
            +rect(lx-width/2,ly-25,width,51,ink,26,c)
            +word(lx,ly+10,name,paper,28)
            +dot(x,y,20,ink,c,4)+dot(x,y,10,c)+dot(x-2,y-2,3,paper)+dot(x,y,34,'transparent')+'</g>';
        };
        this.svg.innerHTML=routes.map(([id,,,,,,d],i)=>
          `<g class="nl-tract" data-route="${id}">`+line(d,ink,16)+line(d,colours[i+1],8)
          +`<path class="nl-pulse" d="${d}" pathLength="100" stroke="${paper}" fill="none" stroke-width="8" stroke-dasharray="4 46"/></g>`).join('')
          +origins.map(o=>pin(source,o,colours[0])).join('')
          +routes.map(([id,...region],i)=>pin(id,region,colours[i+1])).join('');
        // Direction stays visible even when motion is disabled.
        $$('.nl-tract',this.svg).forEach(g=>{
          const curve=g.firstElementChild,mid=curve.getTotalLength()*.59;
          const p=curve.getPointAtLength(mid),q=curve.getPointAtLength(mid+1);
          g.insertAdjacentHTML('beforeend',at(p.x,p.y,path('M-9-11L11 0L-9 11L-3 0Z',paper,ink,2),1,Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI));
        });
      }
      $$('button',this.targets).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pick===selected)));
      $$('.nl-pin',this.svg).forEach(g=>g.classList.toggle('is-lit',g.dataset.node===selected));
      $$('.nl-tract',this.svg).forEach(g=>g.classList.toggle('is-muted',selected!==source&&g.dataset.route!==selected));
      this.onPick(selected);
    }
    setActive(on){this.svg.classList.toggle('nl-running',on);}
  }


  class CardStack {
    /**
     * @param {HTMLElement[]} cards     the cards, each carrying data-<attribute>="key"
     * @param {string} attribute        name of that data attribute
     */
    constructor(cards, attribute) {
      this.cards = cards;
      this.attribute = attribute;
      this.current = null;
    }

    /** Show the card with this key (null: the first card, which is the introduction). */
    show(key, animate) {
      const wanted = this.cards.find((card) => card.dataset[this.attribute] === key) || this.cards[0];
      if (wanted === this.current) return;
      this.cards.forEach((card) => {
        card.classList.toggle('is-on', card === wanted);
        card.setAttribute('aria-hidden', String(card !== wanted));
      });
      this.current = wanted;
      if (animate && gsap) gsap.fromTo(wanted.children, { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.45, stagger: 0.05, ease: 'power3.out', overwrite: true });
    }
  }

  // --------------------------------------------------------------------------
  // 3. THE CYCLE
  // --------------------------------------------------------------------------
  // A station is an arc length on a closed railway. Movement, stops,
  // wheel rotation and direction all use that same distance.
  class CycleRing {
    constructor(stage,{onStation,still}) {
      this.print=$('.guide__print',stage);
      this.buttons=$$('[data-station]',stage);
      this.hold=$('.nl-loop-toggle');
      this.branch=$('.nl-branch');
      this.detour=0;
      this.onStation=onStation;
      this.still=still;
      this.held=still;
      this.running=false;
      this.progress=0;
      const orbit=$('.guide__orbit',stage);
      // The locomotive passes in front of the centre print on the near
      // rail. Separate SVGs keep its driver visible all the way around.
      const carriage=document.createElementNS(orbit.namespaceURI,'svg');
      carriage.setAttribute('viewBox',orbit.getAttribute('viewBox'));
      carriage.setAttribute('aria-hidden','true');
      carriage.setAttribute('class','nl-carriage');
      orbit.after(carriage);
      const d='M240 160Q480 123 720 160C966 195 965 454 720 493Q480 534 240 493C-5 454-6 195 240 160Z';
      const spur='M240 493C38 464 24 266 204 316Q406 374 563 349';
      const rails=d=>line(d,ink,39)+line(d,paper,30)+line(d,'#412b47',22)
        +`<path stroke="#b37c64" stroke-width="18" stroke-dasharray="6 12" d="${d}"/>`;
      const cabin=rect(-42,-53,84,53,'#75445c',3,ink,5)+rect(17,-80,13,35,ink)
        +path('M-54-49L0-95L54-49Z','#ed7455',ink,5)+line('M-56-50L0-97L56-50',paper,5)
        +rect(-31,-39,18,39,ink,4)+rect(0,-39,29,25,gold,2,ink)+line('M15-38v24M1-26h27',ink);
      orbit.innerHTML=`<defs>${grad('nlLake','#49315d','#467388','#254862')}</defs>`
        +skyDots(960,211)+lamp(491,102,60,gold)
        +path('M55 278L234 98L310 152L395 52L558 143L660 86L928 297V410H55Z','#615884')
        +path('M321 141L395 52L474 96L406 80L393 119L368 98Z',paper)
        +path('M57 281Q66 165 490 157Q876 162 901 305L884 406Q811 555 412 538Q65 518 57 354Z',paint('nlLake'),ink,6)
        +forest(111,304,15,1,ink)+forest(513,305,11,1,ink)
        +count(34,i=>rect(100+(113*i)%735,336+i*43%152,17+i*11%44,4,'#75a5b9',2))
        +at(195,309,cabin,1.15)+at(769,324,cabin,.86)+at(721,305,cabin,.63)
        +forest(137,424,5,.9,ink)+forest(727,445,5,.98,ink)
        +count(9,i=>at(126+i*80,486,rect(-8,0,20,73,ink)+line('M-4 64V0','#736086',4)))
        +at(0,20,line(d,ink,48))+line(d,'#824854',48)
        +`<path data-cycle-path="" stroke="#ffb076" stroke-dasharray="8 12" stroke-width="46" d="${d}"/>`
        +rails(d)
        +group('nl-spur',at(470,330,cabin,1.52)+at(356,314,cabin,.93)
          +rect(322,174,198,46,ink,12,mint)+word(421,206,'Home',paper,30)
          +`<path data-spur="" d="${spur}"/>`+rails(spur)
          +at(763,265,`<g transform="scale(-1 1)">${window.NightLine.mouse(0,0,124,false,false)}</g>`))
        +line('M108 556Q480 596 852 556','#736089',7);
      const endView=rect(-42,-81,84,66,'#246f73',8,ink,5)
        +window.NightLine.mouse(-73,-146,134,true,false)
        +rect(-45,-65,90,48,'#185465',7,gold,4)
        +rect(-49,-21,98,13,coral,3,ink)
        +rect(-38,-13,19,14,ink,5)+rect(19,-13,19,14,ink,5);
      const front=dot(0,-46,35,teal,ink,5)+dot(0,-46,28,'#28525c',gold,4)
        +lamp(0,-46,11,gold)+dot(0,-46,8,paper)
        +path('M-34-21H34L46-2H-46Z',coral,ink,4)+line('M-18-15L-22-7M0-15V-7M18-15L22-7',gold,4);
      const rear=rect(-39,-58,78,33,'#276670',4,gold,3)
        +dot(-26,-40,6,coral,ink)+dot(26,-40,6,coral,ink);
      carriage.innerHTML=`<g data-cycle-marker=""><g class="nl-facing"><g transform="translate(-96 -140) scale(.60)" data-mouse-anchor="train">${engine()}</g></g>`
        +group('nl-bend',endView+group('nl-front',front)+group('nl-rear',rear))+'</g>';
      this.marker=$('[data-cycle-marker]',carriage);
      this.face=$('.nl-facing',carriage);
      this.bend=$('.nl-bend',carriage);
      this.front=$('.nl-front',carriage);
      this.rear=$('.nl-rear',carriage);
      this.path=$('[data-cycle-path]',orbit);
      this.length=this.path.getTotalLength();
      this.siding=$('[data-spur]',orbit);
      this.extra=this.siding.getTotalLength();
      this.branch.onclick=()=>{
        this.held=this.still||this.station!==4;
        this.go(this.station===4?0:4);
      };
      this.stops=[0,.25,.5,.75];
      // The long straight and the two bends differ slightly in length.
      this.stops[1]=this.nearest(720,160);
      this.stops[3]=this.nearest(240,493);
      this.buttons.forEach((b,i)=>b.addEventListener('click',e=>{
        if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey) return;
        e.preventDefault();
        this.held=true;
        this.go(i);
      }));
      // Travel continuously, including across the join between stop 4
      // and stop 1. The nearest station owns the caption and illustration.
      this.advance=(_time,elapsed)=>{
        this.progress=(this.progress+Math.min(elapsed,80)/(1000*CONFIG.lap))%1;
        const distances=this.stops.map(stop=>{
          const delta=Math.abs(stop-this.progress);
          return Math.min(delta,1-delta);
        });
        const nearest=distances.indexOf(Math.min(...distances));
        if(nearest!==this.station)this.select(nearest);
        this.put();
      };
      this.hold.hidden=still;
      this.hold.addEventListener('click',()=>{
        this.held=!this.held;
        this.braking=this.held;
        this.move?.paused(this.braking);
        this.label();
        this.drive();
      });
      this.select(0);
      this.put();
    }
    nearest(x,y){
      let best=0,dist=Infinity;
      for(let n=0;n<400;n++){
        const p=this.path.getPointAtLength(n/400*this.length);
        const delta=Math.hypot(p.x-x,p.y-y);
        if(delta<dist){best=n/400;dist=delta;}
      }
      return best;
    }
    label(){this.hold.textContent=this.held?'Resume the ride':'Stop the train';}
    select(i){
      this.station=i;
      this.print.dataset.cycleActive=i+1;
      this.hold.hidden=this.still||i===4;
      this.branch.setAttribute('aria-pressed',String(i===4));
      this.branch.textContent=i===4?'Return to the loop':'Take the branch line';
      this.buttons.forEach((b,j)=>{
        b.classList.toggle('is-on',i===j);
        if(i===j)b.setAttribute('aria-current','step');
        else b.removeAttribute('aria-current');
      });
      this.label();
      this.onStation(i,!this.still);
    }
    put(){
      const branch=this.detour>0;
      const track=branch?this.siding:this.path;
      const distance=branch?this.detour*this.extra:(this.progress%1)*this.length;
      const a=track.getPointAtLength(distance);
      const b=track.getPointAtLength(branch?Math.min(distance+3,this.extra):(distance+3)%this.length);
      const previous=track.getPointAtLength(branch?Math.max(0,distance-3):(distance-3+this.length)%this.length);
      const dx=b.x-previous.x,dy=b.y-previous.y;
      const cosine=dx/Math.max(.1,Math.hypot(dx,dy));
      // Cross the vertical tangent through a head-on or rear view so the
      // side illustration never snaps from facing right to facing left.
      const side=window.NightMouse.up(Math.abs(cosine),.13,.53);
      const slope=Math.atan2(dy,Math.abs(dx))*180/Math.PI;
      this.marker.setAttribute('transform',`translate(${a.x} ${a.y}) rotate(${slope*.22*side}) scale(.95)`);
      this.print.classList.toggle('nl-offtrack',branch);
      this.face.setAttribute('transform',`scale(${Math.sign(cosine)*(.47+.53*Math.abs(cosine))} 1)`);
      this.face.style.opacity=side;
      this.bend.style.opacity=1-side;
      this.front.style.display=dy>0?'':'none';
      this.rear.style.display=dy>0?'none':'';
      window.NightLine.turn(this.face,distance/.60);
    }
    go(i){
      this.move?.kill();
      this.braking=false;
      this.select(i);
      this.progress%=1;
      const exit=i===4;
      let target=this.stops[exit?3:i];
      if(this.still){
        this.detour=exit?1:0;this.progress=target;this.put();return;
      }
      if(target<this.progress-.001) target+=1;
      this.move=gsap.timeline({onUpdate:()=>this.put(),onComplete:()=>{
        this.move=null;
        this.drive();
      }});
      this.drive();
      if(this.detour&&!exit) this.move.to(this,{detour:0,duration:1.55,ease:'sine.inOut'});
      this.move.to(this,{progress:target,duration:Math.min(3,Math.max(.06,(target-this.progress)*9)),ease:'sine.inOut'});
      if(exit)this.move.to(this,{detour:1,duration:1.95,ease:'sine.inOut'});
    }
    drive(){
      if(this.still)return;
      const rolling=this.running&&!this.held&&!this.move;
      if(rolling)gsap.ticker.add(this.advance);
      else gsap.ticker.remove(this.advance);
      this.print.classList.toggle('is-in-view',this.running&&(rolling||!!this.move&&!this.braking));
    }
    setActive(on){
      this.running=on;
      this.move?.paused(!on||this.braking);
      this.drive();
    }
  }

  // 4. START
  // --------------------------------------------------------------------------
  let parts = null;      // what is created once: the map, the ring, the card stacks

  /** Create the interactive pieces (once). */
  function create(section, still = false) {
    if (parts) return parts;
    parts = {};
    section.classList.add('is-live');
    // Place the conductor and prepare the molecule controls before measuring the stops.
    window.GuideDioramas?.prepare(section, still);
    const mapStage = $('[data-guide-map]', section);
    if (mapStage) {
      const places = new CardStack($$('[data-place]', section), 'place');
      const map = new PathwayMap(mapStage, { onPick: (key) => places.show(key, !still) });
      if (!still) new IntersectionObserver(([entry]) => map.setActive(entry.isIntersecting), { threshold: .05 }).observe(mapStage);
      Object.assign(parts, { map, places });
    }
    // Each print starts its gesture on entry and holds it when the reader scrolls past.
    if (!still) {
      const familyVisibility = new IntersectionObserver((entries) => {
        entries.forEach((entry) => entry.target.classList.toggle('is-in-view', entry.isIntersecting));
      }, { threshold: 0.12 });
      $$('.guide__family', section).forEach((figure) => familyVisibility.observe(figure));
    }

    const ringStage = $('[data-guide-cycle]', section);
    if (ringStage) {
      const stages = new CardStack($$('[data-stage]', section), 'stage');
      const ring = new CycleRing(ringStage, { still, onStation: (index, animate) => stages.show(String(index + 1), animate) });
      if (!still) new IntersectionObserver((entries) => ring.setActive(entries[entries.length - 1].intersectionRatio > 0.4), { threshold: [0, 0.4, 0.8] }).observe(ringStage);
      Object.assign(parts, { ring, stages });
    }
    // Signal models and the water tower share the same illustrated station.
    if (window.GuideDioramas) parts.signals = window.GuideDioramas.create(section, still);
    window.__guide = parts;     // used by the tests in tools/
    return parts;
  }

  /**
   * Build the scroll animations of the chapter. Called by js/main.js inside gsap.matchMedia().
   * @param {boolean} isDesktop
   * @param {{reveals: function(HTMLElement)}} api  helpers of main.js
   * @returns {function} cleanup, called when the layout changes
   */
  function build(isDesktop, api) {
    const section = $('#guide');
    if (!section || !gsap || !window.ScrollTrigger) return undefined;
    // themes whose parts scroll sideways (js/guide-reels.js): their pins are made first, in page order
    create(section);
    const undoReels = window.GuideReels ? window.GuideReels.build(isDesktop, api) : null;
    const context = gsap.context(() => {
      if (api && api.reveals) api.reveals(section);

      // The portraits carry their own motion. Reveal each complete print as it enters.
      const families = $('.guide__families', section);
      if (families) {
        gsap.from($$('.guide__family', families), { y: 18, duration: 0.65, stagger: 0.09, ease: 'power2.out', scrollTrigger: { trigger: families, start: 'top 85%', once: true } });
      }

      // ---- the numbers: the lit dots pop one by one, the age counts up ----
      const field = $('.guide__dots', section);
      if (field) {
        gsap.timeline({ scrollTrigger: { trigger: field, start: 'top 82%', once: true } })
          .from(field, { autoAlpha: 0, scale: 0.94, duration: 0.7, ease: 'power2.out' })
          .from($$('i', field), { scale: 0, duration: 0.6, stagger: 0.22, ease: 'back.out(3.5)' }, '-=0.1')
          .to($$('i', field), { scale: 1.6, duration: 0.5, yoyo: true, repeat: 1, stagger: 0.08, ease: 'sine.inOut' });
      }
      $$('[data-guide-count]', section).forEach((element) => {
        const value = Number(element.dataset.guideCount);
        const counter = { value: 0 };
        gsap.to(counter, {
          value, duration: CONFIG.countUp, ease: 'power2.out',
          onUpdate: () => { element.textContent = counter.value.toFixed(1); },
          scrollTrigger: { trigger: element, start: 'top 85%', once: true },
        });
      });
    }, section);
    return () => { context.revert(); if (undoReels) undoReels(); };
  }

  /** Expose the same regions and cycle choices without autoplay or scroll effects. */
  function buildStill() {
    const section = $('#guide');
    if (section) create(section, true);
  }

  window.GuideScenes = { build, buildStill, CONFIG };
})();
