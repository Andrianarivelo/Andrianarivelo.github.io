/* Field guide controls. Selected projections on the illustrated side
 * view, the train and four stops, and the later clinical panels. */
(() => {
  'use strict';
  const CONFIG={countUp:1.1, dwell:5.8, lap:9};
  const $=(key,root=document)=>root.querySelector(key);
  const $$=(key,root=document)=>Array.from(root.querySelectorAll(key));
  const gsap=window.gsap;
  const {ink,paper,gold,mint,coral,path,line,at,dot,rect,word,group,count,engine,forest,skyDots,lamp,grad,paint}=window.NightLine;

  // Separate origins for the nigrostriatal and ventral tegmental routes.
  // Shown in the same orientation as the conductor looking to the right.
  class PathwayMap {
    constructor(stage,{onPick}) {
      this.svg=$('.nl-routes',stage);
      this.grown=1;
      this.onPick=onPick;
      this.active=false;
      this.regions=[
        ['vta','VTA',338,326,340,442,gold],['vta','SN',290,299,211,142,gold],
        ['nac','NAc',528,309,562,421,'#ff815e'],['mpfc','mPFC',643,201,712,109,mint],
        ['striatum','Dorsal striatum',516,229,504,39,'#b1b2ff'],
        ['raphe','Dorsal raphe',259,273,243,104,'#ffa4bc'],['lc','LC',210,329,146,431,mint]
      ];
      this.routes=[
        ['nac','M338 326C402 359 474 338 528 309','#ff815e'],
        ['mpfc','M338 326C391 316 408 279 483 280S620 293 643 201',mint],
        ['striatum','M290 299C345 216 445 193 516 229','#b1b2ff'],
        ['raphe','M259 273C349 128 565 99 643 201','#ffa4bc'],
        ['raphe','M259 273C366 247 401 378 528 309','#ffa4bc'],
        ['lc','M210 329C313 337 319 217 441 159Q540 115 643 201',mint],
        ['lc','M210 329Q268 164 377 144',mint]
      ];
      this.pick(null);
    }
    pick(key){
      this.selected=key && key===this.selected ? null : key;
      const sel=this.selected;
      const other=sel==='lc'||sel==='raphe';
      const tracks=this.routes.filter(([k])=>other?k===sel:k!=='raphe'&&k!=='lc');
      const nodes=this.regions.filter(([k])=>other?k===sel||k==='mpfc'||(sel==='raphe'&&k==='nac'):k!=='lc'&&k!=='raphe');
      if(sel==='lc') nodes.push(['lc','Cortex',377,144,412,40,mint]);
      const name={raphe:'Serotonin',lc:'Noradrenaline'}[sel]||'Dopamine';
      this.svg.innerHTML=word(92,43,name,paper,25)
        +tracks.map(([k,d,c])=>{
          const off=sel && !other && sel!=='vta' && sel!==k;
          return `<g class="nl-tract" opacity="${off ? .2 : 1}">`+line(d,ink,15)+line(d,c,7)
            +(off?'':`<path class="nl-pulse" d="${d}" pathLength="100" stroke="${paper}" fill="none" stroke-width="8" stroke-dasharray="3 47"/>`)+'</g>';
        }).join('')
        +nodes.map(([k,name,x,y,lx,ly,c])=>{
          const width=name.length*15+36;
          return `<g class="nl-pin" data-node="${k}">`+line(`M${x} ${y}L${lx} ${ly}`,ink,6)
            +line(`M${x} ${y}L${lx} ${ly}`,c,3)+rect(lx-width/2,ly-22,width,45,k===sel?c:ink,22,c)
            +word(lx,ly+9,name,k===sel?ink:paper,25)+dot(x,y,18,ink,c,4)+dot(x,y,9,c)+dot(x-2,y-2,3,paper)+dot(x,y,32,'transparent')+'</g>';
        }).join('');
      this.svg.onclick=e=>{
        const node=e.target.closest('[data-node]');
        if(node) this.pick(node.dataset.node);
      };
      this.draw();
      this.onPick(sel);
    }
    draw(){this.svg.style.opacity=this.grown;}
    setActive(on){this.active=on;this.svg.classList.toggle('nl-running',on);}
  }


  class CardStack {
    /**
     * @param {HTMLElement[]} cards     the cards, each carrying data-<attribute>="key"
     * @param {string} attribute        name of that data attribute
     * @param {HTMLElement[]} buttons   buttons carrying the same key in data-pick (optional)
     */
    constructor(cards, attribute, buttons = []) {
      this.cards = cards;
      this.attribute = attribute;
      this.buttons = buttons;
      this.current = null;
    }

    /** Show the card with this key (null: the first card, which is the introduction). */
    show(key, animate) {
      const wanted = this.cards.find((card) => card.dataset[this.attribute] === key) || this.cards[0];
      this.buttons.forEach((button) => {
        const on = button.dataset.pick === key;
        button.classList.toggle('is-on', on);
        button.setAttribute('aria-pressed', String(on));
      });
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
        +line('M108 556Q480 596 852 556','#736089',7)
        +`<g data-cycle-marker=""><g class="nl-facing"><g transform="translate(-96 -140) scale(.60)" data-mouse-anchor="train">${engine()}</g></g></g>`;
      this.marker=$('[data-cycle-marker]',orbit);
      this.face=$('.nl-facing',orbit);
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
      this.hold.hidden=still;
      this.hold.addEventListener('click',()=>{
        this.held=!this.held;
        if(!this.held) this.go(this.station===4?0:(this.station+1)%4);
        else {this.call?.kill();this.move?.pause();this.label();}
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
      const previous=track.getPointAtLength(Math.max(0,distance-3));
      const dx=b.x-previous.x,dy=b.y-previous.y;
      const slope=Math.atan2(dy,Math.abs(dx))*180/Math.PI;
      const facing=dx<0?-1:1;
      this.marker.setAttribute('transform',`translate(${a.x} ${a.y}) rotate(${slope*.22})`);
      this.print.classList.toggle('nl-offtrack',branch);
      this.face.setAttribute('transform',`scale(${facing*(.56+.44*Math.abs(dx)/Math.max(Math.hypot(dx,dy),.1))} 1)`);
      window.NightLine.turn(this.face,distance/.60);
    }
    go(i){
      this.call?.kill();
      this.move?.kill();
      this.select(i);
      this.progress%=1;
      const exit=i===4;
      let target=this.stops[exit?3:i];
      if(this.still){
        this.detour=exit?1:0;this.progress=target;this.put();return;
      }
      if(target<this.progress-.001) target+=1;
      this.move=gsap.timeline({onUpdate:()=>this.put(),onComplete:()=>this.schedule()});
      if(this.detour&&!exit) this.move.to(this,{detour:0,duration:1.55,ease:'sine.inOut'});
      this.move.to(this,{progress:target,duration:Math.min(3,Math.max(.06,(target-this.progress)*CONFIG.lap)),ease:'sine.inOut'});
      if(exit)this.move.to(this,{detour:1,duration:1.95,ease:'sine.inOut'});
    }
    schedule(){
      this.call?.kill();
      if(this.running&&!this.held)this.call=gsap.delayedCall(CONFIG.dwell,()=>this.go((this.station+1)%4));
    }
    setActive(on){
      this.running=on;
      this.print.classList.toggle('is-in-view',on);
      if(!on) {
        this.movingWhenHidden=this.move?.isActive();
        this.move?.pause();
      } else if(this.movingWhenHidden) this.move?.resume();
      this.schedule();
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
      const places = new CardStack($$('[data-place]', section), 'place', $$('[data-guide-places] [data-pick]', section));
      const map = new PathwayMap(mapStage, { onPick: (key) => places.show(key, !still) });
      places.show(null, false);
      places.buttons.forEach((button) => button.addEventListener('click', () => map.pick(button.dataset.pick)));
      if (still) {
        map.grown = 1;
        map.draw();
      } else {
        new IntersectionObserver((entries) => map.setActive(entries[entries.length - 1].isIntersecting), { threshold: 0.05 }).observe(mapStage);
      }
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
    const { map } = create(section);
    const undoReels = window.GuideReels ? window.GuideReels.build(isDesktop, api) : null;
    const context = gsap.context(() => {
      if (api && api.reveals) api.reveals(section);

      // ---- the brain floats in, then the fibres grow out of the source ----
      const mapStage = $('[data-guide-map]', section);
      if (mapStage && map) {
        const float = $('.guide__float', mapStage);
        map.grown = 0;
        map.draw();
        gsap.timeline({ scrollTrigger: { trigger: mapStage, start: 'top 72%', once: true } })
          .from(float, { y: 70, scale: 0.86, rotation: -5, autoAlpha: 0, duration: 1.1, ease: 'back.out(1.4)' })
          .to(map, { grown: 1, duration: 1.5, ease: 'power2.inOut', onUpdate: () => { if (!map.active) map.draw(); } }, '-=0.25')
          .from($$('[data-guide-places] [data-pick]', section), { y: 18, autoAlpha: 0, duration: 0.5, stagger: 0.07, ease: 'power3.out' }, '-=0.9')
          // then a slow hover, for as long as the page is open
          .to(float, { yPercent: -2.4, duration: 3.2, yoyo: true, repeat: -1, ease: 'sine.inOut' });
        // a small drift with the scroll
        gsap.fromTo(mapStage, { y: 30 }, { y: -30, ease: 'none', scrollTrigger: { trigger: mapStage, start: 'top bottom', end: 'bottom top', scrub: true } });
      }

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
