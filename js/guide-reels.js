/**
 * guide-reels.js - the field guide told as the journey of one black mouse: themes from top to
 *                  bottom, and inside a theme everything that goes together scrolls from left to right.
 *
 * READING GUIDE
 *   A "reel" is one theme. In index.html it is a few wrappers around parts that already exist
 *   (written by tools/patches/p80_reels.py and, for the schizophrenia acts, tools/build_acts.py):
 *
 *     .reel[data-reel]            the theme
 *       .reel__pin                what stays on screen while the theme plays
 *         .reel__track            the panels side by side
 *           .reel__panel[data-panel]   a part of the guide
 *             .reel__fit          the part itself, narrowed until it fits the height of the window
 *         .reel__mouse            the black mouse in mid-air between two screens
 *         .reel__guide            the small black mouse that walks with the reader
 *         .reel__dots             where we are in the theme
 *
 *   Without this script (reduced motion or no JavaScript) the wrappers do nothing: the
 *   stylesheet gives them "display: contents" and the chapter reads from top to bottom as before.
 *
 *   On desktop and mobile, js/guide.js calls GuideReels.build() from inside the ordered build of
 *   js/main.js (so that every pin is measured in page order). For each reel it creates ONE GSAP
 *   timeline driven by the scroll (ScrollTrigger, pin + scrub). The timeline goes from screen to
 *   screen ("stop"). Attributes of a panel say what happens:
 *
 *     data-leave="zoom-in"    the panel grows towards a focus and fades while the next one arrives
 *                             small and grows: we go INSIDE something (from the mouse to its synapses)
 *     data-leave="zoom-out"   the reverse: we step back (synapse -> circuit -> the animal)
 *     data-leave="jump"       a slide during which the black mouse leaps to the next screen
 *     (nothing)               a slide: the track moves one screen to the left
 *     data-span="2" data-parts="<selector>" data-inner-leave="jump"
 *                             the panel is two screens wide; its two parts are two stops
 *     data-steps="4" data-step-controls="<selector of 4 buttons>"
 *                             the panel stays for four lengths of scroll and the script presses the
 *                             first, second... button (the mouse stops at each station of the cycle)
 *
 *   Scenes inside the panels start by themselves when they come into view (they all use
 *   IntersectionObserver, which follows the track).
 *
 *   Each illustrated scene provides a [data-mouse-anchor]. The mouse
 *   boards the waiting locomotive, then the whole train crosses the bridge.
 *
 *   window.GuideReels = { build, goTo, CONFIG }; window.__reels lists the live reels for the tests.
 */
(function () {
  'use strict';

  // ====================================================================================
  // 1. PARAMETERS
  // ====================================================================================
  const CONFIG = {
    compactUnit: 0.75,        // on a phone one unit of the timeline is this share of the window HEIGHT (if larger than its width)
    tallRest: 0.5,            // a screen read by scrolling down rests this long at its bottom before leaving
    swipe: 60,                // a sideways swipe of this many pixels goes to the next or the previous screen
    rebuild: 0.2,             // the reels are built again when a screen grows or shrinks by this share of the window height
    scrub: 0.38,               // seconds the picture takes to catch up with the scroll
    screens: 0.85,            // scroll needed for one unit of the timeline, in window widths
    hold: 0.45,               // a screen stays still this long (timeline units) before leaving
    stepHold: 0.8,            // a panel with steps gives each step this much
    slide: 1,                 // length of a slide
    zoom: 0.9,                // length of a zoom
    back: 1.15,               // length of a "return": a picture of one screen shrinks back to its place in the next (the brain into the head)
    // Brain centre and width relative to the head portrait.
    head: { x: .70, y: .32, w: .26 },
    backSwap: 0.08,           // share of a return during which the travelling picture takes over from the one of the screen
    backFade: 0.2,            // share of a return during which the rest of the screen fades away
    backShow: [0.62, 0.92],   // the next screen appears between these shares of a return (earlier it would be hugely enlarged)
    backLand: 0.66,           // from this share on the picture has landed and melts into its place
    reveal: 0.28,             // before a dive: what is inside appears during this long (the brain in the head)
    revealHold: 0.14,         // and is left to be seen this long before the dive starts
    zoomBig: 3.2,             // how large a panel grows when we dive into it
    // Pull back from the synapses to the middle of the projection map.
    focus: { circuit: { within: '.guide__map', at: [0.3926, 0.5623] } },
    zoomSmall: 0.32,          // how small the next panel starts
    zoomInto: 0.07,           // stepping back: how small the panel we leave becomes, at the focus of the next one
    minWidth: 0.6,            // a part may be narrowed to this share of the window before it is scaled
    minScale: 0.74,           // and never scaled below this
    takeOff: 0.05,            // the mouse leaves its screen at this share of the slide
    landing: 0.97,            // and lands on the next one at this share
    hops: 3,                  // hops of the little guide during one slide
    hopHeight: 0.035,         // height of a hop, in window heights
    // The railway engine carries its driver through the last transition.
  };

  const $ = (selector, scope) => (scope || document).querySelector(selector);
  const $$ = (selector, scope) => Array.from((scope || document).querySelectorAll(selector));
  const live = [];            // the reels that are running

  // ====================================================================================
  // 2. FITTING A PART IN ONE SCREEN
  // ====================================================================================

  /**
   * Give a part the widest width at which it is not taller than the room it has; if even the
   * narrowest width is too tall, scale it down a little.
   */
  function fit(box, roomW, roomH) {
    const set = (width, scale) => {
      box.style.setProperty('--fit-w', `${Math.round(width)}px`);
      box.style.setProperty('--fit-s', String(scale));
    };
    set(roomW, 1);
    if (box.offsetHeight <= roomH) return;
    let low = roomW * CONFIG.minWidth;
    let high = roomW;
    set(low, 1);
    if (box.offsetHeight > roomH) {               // too tall even when narrow: scale
      const best = { width: low, height: box.offsetHeight };
      [0.72, 0.86, 1].forEach((share) => {         // a wider part is often shorter: keep the best scale
        set(roomW * share, 1);
        const h = box.offsetHeight;
        if (roomH / h * (roomW * share) > roomH / best.height * best.width) { best.width = roomW * share; best.height = h; }
      });
      set(best.width, Math.max(CONFIG.minScale, Math.min(1, roomH / best.height, roomW / best.width)));
      return;
    }
    for (let i = 0; i < 7; i += 1) {              // the widest width that fits
      const mid = (low + high) / 2;
      set(mid, 1);
      if (box.offsetHeight <= roomH) low = mid; else high = mid;
    }
    set(low, 1);
  }

  // ====================================================================================
  // A single continuous shot between signal experiments. Its clock belongs
  // to the scroll timeline, so reversing or interrupting a swipe is safe.
  function platformHops(track,traveller,size,jumps,labels,timeline) {
    const {up,leap,mount}=window.NightMouse;
    const {ink,paper,gold,rect,line,path,at,group,forest,arch,count,star,glyph,mouse,dot,skyDots}=window.NightLine;
    const stations=jumps.map(j=>j.from).concat(jumps.at(-1).to);
    const trials=stations.map(el=>window.__signals[$('[data-signal]',el).dataset.signal]);
    const start=labels[labels.length-stations.length];
    const pass=document.createElement('div');
    pass.className='nl-pass';
    pass.setAttribute('aria-hidden','true');
    const chalet=path('M-28 0V-29L0-51L28-29V0','#9c5767',ink,4)
      +line('M-35-27L0-55L35-27',paper,5)+rect(-17,-24,11,14,gold)+rect(5,-24,11,14,gold);
    const peaks=path('M-260 498L-60 270L60 386L246 176L360 297L448 230L600 371L813 122L930 246L1002 215L1230 457V650H-260Z','#574977')
      +path('M137 299L246 176L356 294L265 234L281 277L222 235ZM710 242L813 122L930 246L831 182L851 235L786 174Z','#c78e9c')
      +path('M360 297L448 230L556 330L468 275L487 313L437 262L420 281L425 267Z','#e7a5a0')
      +path('M448 230L405 330L289 431L324 353Z','#413e66')
      +path('M-260 320Q-70 287 148 415L370 315L480 402L633 344L766 409L1030 281L1230 382V650H-260Z','#352f58');
    const lake=rect(-270,455,1540,170,'#36516b')+count(47,i=>
      rect(-212+(i*279)%1450,463+(i*103)%129,13+i%6*7,3,i%4?'#6c8c9c':'#eea472',2));
    const village=forest(-222,461,55,.91,'#201e3c')+at(435,459,chalet,.88)
      +at(506,457,chalet,1.22)+at(573,461,chalet,.74)+at(836,460,chalet,.96);
    const viaduct=count(16,i=>at(i*116-350,546,arch))+rect(-360,535,1860,17,ink)
      +line('M-360 535H1500',gold,4);
    const train=rect(21,0,208,37,ink,8)+count(3,i=>at(26+i*66,4,
      rect(0,0,61,26,'#d36f56',4)+count(3,j=>rect(5+18*j,6,13,13,paper,1))))
      +path('M226 2H253L294 25V34H225Z','#ef8963',ink,5)+path('M237 7H251L272 20H237Z',paper)
      +path('M294 24L399 10V40L294 31Z','#ffde9147');
    pass.innerHTML=`<svg viewBox="0 0 1000 610" preserveAspectRatio="xMidYMax slice">`
      +skyDots(1000,236)+dot(568,304,139,'#ffd9780f')+dot(568,304,107,'#ffd97822')
      +dot(568,304,81,'#ffe6b4')+group('nl-ridges',peaks)+group('nl-shore',lake+village)+group('nl-aqueduct',viaduct)
      +group('nl-express',train)+'</svg>';
    traveller.before(pass);
    // A few sparks follow the scarf. The glyphs change from a star
    // to a petal, then a spark, as on the preceding three synapses.
    const trails=[0,1].map(k=>group('nl-trail',count(13,i=>{
      const x=215-39*i, y=225+i*11+23*Math.sin(i*.65);
      return at(x,y,i%3?star:glyph(k+Number(i>5)),1.18-i*.052,i*13);
    }))).join('');
    traveller.innerHTML='<svg class="nl-jumper" viewBox="0 0 600 414">'
      +trails+group('nl-rider',mouse(0,0,600,false,false))+'</svg>';
    const jumper=mount($('.nl-rider',traveller));
    const sparks=$$('.nl-trail',traveller);
    const ridge=$('.nl-ridges',pass),lakeSide=$('.nl-shore',pass);
    const arches=$('.nl-aqueduct',pass),express=$('.nl-express',pass);
    const anchors=stations.map(s=>$('[data-mouse-anchor]',s));
    const place=(elem,x,y=0)=>elem.setAttribute('transform',`translate(${x} ${y})`);
    let active=-1,previous=-1,layout;
    const change=k=>{
      if(k===active)return;
      active=k;
      trials.forEach((v,i)=>v.arrive(k===i));
    };
    function update(){
      const time=timeline.time();
      const index=jumps.findIndex(j=>time>j.start&&time<j.start+CONFIG.slide);
      if(index===-1){
        if(previous!==-1) {
          stations.forEach(s=>s.classList.remove('nl-in-air'));
          traveller.style.visibility='hidden';
          pass.style.visibility='hidden';
          track.style.opacity='';
          previous=-1;
        }
        change(time<start-.025?-1:jumps.filter(j=>time>=j.start+CONFIG.slide).length);
        return;
      }
      change(-1);
      const jump=jumps[index];
      const p=(time-jump.start)/CONFIG.slide;
      if(index!==previous){
        previous=index;
        traveller.style.visibility='visible';
        pass.style.visibility='visible';
        stations.forEach((s,i)=>s.classList.toggle('nl-in-air',i===index||i===index+1));
        sparks.forEach((s,i)=>s.style.display=i===index?'':'none');
      }
      // Read the fixed image bounds once per jump. Only the vertical
      // return of an oversize panel can still move a foot after that.
      if(layout?.jump!==jump){
        const frame=track.getBoundingClientRect();
        const bounds=[0,1].map(i=>{
          const el=stations[index+i];
          const box=anchors[index+i].getBoundingClientRect();
          return {x:box.left-frame.left-size.w*(jump.column+i),width:box.width,
            floor:box.bottom-frame.top-(Number(gsap.getProperty(el,'y'))||0)};
        });
        layout={jump,bounds};
      }
      const [a,b]=layout.bounds;
      const bottom=a.floor+(Number(gsap.getProperty(stations[index],'y'))||0);
      const t=Math.max(0,Math.min(1,(p-.155)/.655));
      const arc=4*t*(1-t),pan=up(t,0,1);
      const dissolve=up(t,0,.32)*(1-up(t,.69,1));
      const base=a.width+(b.width-a.width)*pan;
      const floor=bottom+(b.floor-bottom)*pan;
      // Leave space for the ears, then tip the mouse around his centre
      // of mass rather than the top corner of the drawing.
      const room=Math.max(0,floor-Math.max(70,size.h*.095));
      const width=base*(1-.055*arc);
      const height=width*.69;
      const lift=Math.max(0,Math.min(size.h*.18,room-height-width*.115));
      const x=a.x+(b.x-a.x)*pan+base*.5
        -Math.min(size.w*.126,base*.34)*Math.sin(t*2*Math.PI)*arc;
      const y=floor-height*.5-lift*arc;
      track.style.opacity=String((1-dissolve)**2);
      pass.style.opacity=String(dissolve);
      sparks[index].style.opacity=String(dissolve);
      place(ridge,35-70*pan);
      place(lakeSide,154-308*pan);
      place(arches,228-456*pan);
      place(express,650-575*pan,498);
      jumper.pose(leap(trials[index].actor.current,trials[index+1].actor.current,p));
      traveller.style.transform=`translate3d(${x}px,${y}px,0) rotate(${-10*Math.sin(t*2*Math.PI)}deg) scale(${width/600}) translate(-300px,-207px)`;
    }
    timeline.eventCallback('onUpdate',update);
    return {
      refresh(){layout=null;update();},
      kill(){
        change(-1);
        pass.remove();
        stations.forEach(s=>s.classList.remove('nl-in-air'));
        traveller.replaceChildren();
      }
    };
  }


  // 3. ONE REEL
  // ====================================================================================

  /**
   * Build the timeline of one reel.
   * @param {HTMLElement} reel
   * @param {{setPinned: function(boolean)}} api   helpers of js/main.js
   */
  function makeReel(reel, api, compact) {
    const gsap = window.gsap;
    const pin = $('.reel__pin', reel);
    const track = $('.reel__track', reel);
    const panels = $$('.reel__panel', track);
    const traveller = $('.reel__mouse', reel);
    const guide = $('.reel__guide', reel);
    const dots = $$('.reel__dot', reel);
    const size = { w: 0, h: 0 };
    /** Scroll, in pixels, for one unit of the timeline. */
    const perUnit = () => (compact ? Math.max(size.w, size.h * CONFIG.compactUnit) : size.w) * CONFIG.screens;

    // ---- the screens ("stops"): a panel is one, or several when it spans more than one screen ----
    const stops = [];
    panels.forEach((panel) => {
      const span = Math.max(1, Number(panel.dataset.span || 1));
      const parts = span > 1 && panel.dataset.parts ? $$(panel.dataset.parts, panel) : [];
      if (span > 1) panel.style.setProperty('--span', String(span));
      for (let k = 0; k < span; k += 1) {
        stops.push({
          panel, scope: parts[k] || panel, name: span > 1 ? `${panel.dataset.panel}-${k + 1}` : panel.dataset.panel,
          leave: k < span - 1 ? (panel.dataset.innerLeave || 'slide') : (panel.dataset.leave || 'slide'),
          steps: span === 1 ? Number(panel.dataset.steps || 0) : 0,
          column: k,          // which screen of its panel it is
          over: 0,            // pixels of this screen that do not fit in the window (read by scrolling down inside it)
        });
      }
    });

    /** Measure the window and fit every part. Runs before ScrollTrigger measures the page. */
    function layout() {
      size.w = pin.clientWidth;
      size.h = pin.clientHeight;
      // A mobile track already has a 100vw fallback. Only override it
      // when scrollbars or a constrained layout change the available width.
      if (size.w === innerWidth) reel.style.removeProperty('--reel-w');
      else reel.style.setProperty('--reel-w', `${size.w}px`);
      const style = getComputedStyle(panels[0]);
      const roomW = size.w - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const roomH = size.h - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const slack = 1;  // Round-off only. Oversized content must start below the bar.
      // Set all widths before reading heights. On a phone every panel is
      // full width, so this needs only one layout pass for the entire reel.
      const columns = panels.map(panel => {
        const box = $('.reel__fit', panel);
        const mine = stops.filter(stop => stop.panel === panel);
        if (mine.length > 1) box.style.setProperty('--room-h', `${Math.round(roomH)}px`);
        else if (!compact && !panel.hasAttribute('data-read-through')) fit(box, roomW, roomH);
        return {panel, box, mine};
      });
      columns.forEach(({box, mine}) => {
        const scale = Number(box.style.getPropertyValue('--fit-s') || 1);
        const heights = mine.length > 1 ? columnHeights(box, mine.length) : [box.offsetHeight * scale];
        mine.forEach((stop, k) => { stop.over = Math.max(0, Math.round(heights[k] - roomH)); });
      });
      columns.forEach(({panel, mine}) => {
        const tall = mine.some(stop => stop.over > slack);
        panel.classList.toggle('is-tall', tall);
        if (!tall) mine.forEach(stop => { stop.over = 0; });
      });
    }

    /**
     * A panel of several screens is one grid whose columns are one window wide: the height of each
     * column, from the top of the grid. Offsets are used: they ignore the transforms of the reel.
     */
    function columnHeights(box, count) {
      const items = [];
      const collect = (parent) => Array.from(parent.children).forEach((child) => {
        if (getComputedStyle(child).display === 'contents') collect(child); else items.push(child);
      });
      collect(box.firstElementChild || box);
      if (!items.length) return new Array(count).fill(0);
      const left = Math.min(...items.map((item) => item.offsetLeft));
      const top = Math.min(...items.map((item) => item.offsetTop));
      const heights = new Array(count).fill(0);
      items.forEach((item) => {
        const k = Math.max(0, Math.min(count - 1, Math.floor((item.offsetLeft - left + 2) / size.w)));
        heights[k] = Math.max(heights[k], item.offsetTop + item.offsetHeight - top);
      });
      return heights;
    }
    layout();

    /**
     * Where the mouse of a screen is drawn, measured from the left and top of the track:
     * { x, y, w, h }, or null if the scene has not drawn it yet. The element found is tagged so
     * that the stylesheet can hide it during a leap.
     */
    function anchorOf(scope,boarding=false) {
      const frame = track.getBoundingClientRect();
      const mine = (boarding && $('.nl-driver image',scope)) || $('[data-mouse-anchor]',scope);
      if(!mine) return null;
      mine.classList.add('reel-plinth-mouse');
      const box=mine.getBoundingClientRect();
      if(!box.width) return null;
      return { x:box.left-frame.left, y:box.top-frame.top, w:box.width, h:box.height,
        train:mine.dataset.mouseAnchor==='train', element:mine };
    }

    /** Focus of a zoom: the middle of [data-focus] inside the panel, as a transform origin. */
    function focusOf(panel) {
      const named = CONFIG.focus[panel.dataset.panel];
      const target = named ? $(named.within, panel) : $('[data-focus]', panel);
      if (!target) return '50% 50%';
      const [fx, fy] = named ? named.at : [0.5, 0.5];
      const box = target.getBoundingClientRect();
      const frame = panel.getBoundingClientRect();
      return `${((box.left + box.width * fx - frame.left) / frame.width * 100).toFixed(1)}% ${((box.top + box.height * fy - frame.top) / frame.height * 100).toFixed(1)}%`;
    }

    const carried = $('.reel__brain', reel);         // the picture that travels during a "return"

    /** The box of an element inside its panel, whatever scale the panel has at this moment. */
    function boxIn(element, panel) {
      const box = element.getBoundingClientRect();
      const frame = panel.getBoundingClientRect();
      const scale = frame.width / panel.offsetWidth || 1;
      return { x: (box.left - frame.left) / scale, y: (box.top - frame.top) / scale, w: box.width / scale, h: box.height / scale };
    }

    /** One step of a "return" (see the timeline): p from 0 (this screen) to 1 (the next one). */
    function comeBack(stop, next, source, p) {
      const settle = (panel, alpha) => gsap.set(panel, { scale: 1, autoAlpha: alpha, force3D: 'auto' });
      const mouse=$('[data-mouse-anchor]',next.scope);
      const head=CONFIG.head;
      if (p <= 0 || p >= 1 || !source || !mouse) {         // before, after, or nothing to carry: plain screens
        settle(stop.panel, p >= 1 ? 0 : 1);
        settle(next.panel, p >= 1 ? 1 : 0);
        gsap.set(carried, { autoAlpha: 0 });
        if (source) source.style.opacity = '';
        return;
      }
      // where the picture is now (this panel may have been moved up on a phone), and where it must land
      const from = boxIn(source, stop.panel);
      from.y += Number(gsap.getProperty(stop.panel, 'y')) || 0;
      const body = boxIn(mouse, next.panel);
      const land = { x: body.x + body.w * head.x, y: body.y + body.h * head.y };
      const small = Math.min(0.9, body.w * head.w / from.w);                   // the picture ends this many times smaller
      const centre = { x: from.x + from.w / 2, y: from.y + from.h / 2 };
      // the fixed point of the pull-back: the point from which `centre`, brought `small` times closer, falls on `land`
      const pole = { x: (land.x - small * centre.x) / (1 - small), y: (land.y - small * centre.y) / (1 - small) };
      const ease = p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p);
      const scale = 1 + (small - 1) * ease;                                    // of the picture; the next screen has scale / small
      const between = (a, b) => Math.max(0, Math.min(1, (p - a) / (b - a)));
      source.style.opacity = String(1 - between(0, CONFIG.backSwap));          // the travelling copy takes its place
      gsap.set(stop.panel, { scale: 1, autoAlpha: 1 - between(0, CONFIG.backFade) });
      // force3D off: the browser draws the enlarged screen afresh instead of stretching a cached picture of it
      gsap.set(next.panel, { scale: scale / small, transformOrigin: `${pole.x.toFixed(1)}px ${pole.y.toFixed(1)}px`, autoAlpha: between(CONFIG.backShow[0], CONFIG.backShow[1]), force3D: false });
      const width = from.w * scale;
      gsap.set(carried, {
        x: pole.x + (centre.x - pole.x) * scale - width / 2, y: pole.y + (centre.y - pole.y) * scale - width * from.h / from.w / 2,
        // it sinks into the head: it starts to melt before it arrives, and is gone when the screen is whole
        width, height: width * from.h / from.w, scaleX: 1, autoAlpha: 1 - between(CONFIG.backLand, 0.98),
      });
    }

    const labels = [];
    let shown = 0;                 // the screen the reader is on
    const steps = [];
    const jumps = [];
    const hops = [];
    // A passing viaduct keeps the wheels on rails between two panels.
    function crossing(){
      const {engine,arch,at,count,rect,ink,gold}=window.NightLine;
      const arches=count(40,i=>at(i*116,25,arch));
      return '<svg viewBox="-34 -5 389 245">'+engine()+'</svg>'
        +'<svg class="nl-viaduct" viewBox="0 0 3890 108"><g>'+arches
        +rect(0,0,4640,29,ink)+rect(0,1,4640,6,gold)
        +count(78,i=>rect(60*i,13,39,9,'#b57663',3))+'</g></svg>';
    }
    const timeline = gsap.timeline({ defaults: { ease: 'none' } });
    const shift = (index) => () => -index * size.w;           // read again at every refresh

    stops.forEach((stop, index) => {
      labels.push(timeline.duration());
      timeline.addLabel(`stop-${index}`);
      if (stop.steps) steps.push({ count: stop.steps, start: timeline.duration(), controls: $$(stop.panel.dataset.stepControls, stop.panel), current: -1 });
      timeline.to({}, { duration: stop.steps ? stop.steps * CONFIG.stepHold : CONFIG.hold });    // the screen stays still for a while
      stop.built = stop.over;
      if (stop.over > 0) {
        // too tall for the window (a phone, a low window): the reader scrolls down inside it, at the speed of
        // the scroll, before it leaves sideways
        timeline.to(stop.panel, { y: () => -stop.over, duration: stop.over / perUnit() });
        timeline.to({}, { duration: CONFIG.tallRest });
      }
      const next = stops[index + 1];
      if (!next) return;
      if (stop.leave === 'return' && next.panel !== stop.panel && carried) {
        // One pull-back of the camera: the picture of this screen (the brain) shrinks to the place it has in
        // the next screen (the head of the mouse) while that screen appears around it, enlarged by the very
        // same factor about the very same point. The picture therefore stays ON its place all the way.
        const at = timeline.duration();
        const state = { p: 0 };
        const source = $(stop.panel.dataset.returnFrom, stop.panel);
        timeline.set(next.panel, { x: () => -size.w, autoAlpha: 0 }, at);
        timeline.fromTo(state, { p: 0 }, {
          p: 1, duration: CONFIG.back, ease: 'none',
          onUpdate() { comeBack(stop, next, source, state.p); },
        }, at);
        timeline.set(track, { x: shift(index + 1) }).set(next.panel, { x: 0, autoAlpha: 1 });
        return;
      }
      const zooming = (stop.leave === 'zoom-in' || stop.leave === 'zoom-out') && next.panel !== stop.panel;
      if (zooming) {
        // The next panel is laid over this one for the time of the zoom, so that the two are seen
        // together: one grows and fades while the other arrives. When it is over, the track takes
        // one step and the panel goes back to its own place: nothing moves on screen.
        const diving = stop.leave === 'zoom-in';
        const at = timeline.duration();
        const reveal = $('[data-reveal-on-zoom]', stop.panel);  // something that appears as we dive (the brain in the head)
        if (reveal) timeline.fromTo(reveal, { autoAlpha: 0 }, { autoAlpha: 1, duration: CONFIG.reveal, ease: 'power1.inOut' }, at);
        const from = at + (reveal ? CONFIG.reveal + CONFIG.revealHold : 0);
        timeline
          .set(next.panel, { x: () => -size.w, autoAlpha: 0 }, from)
          .set(next.panel, { transformOrigin: () => focusOf(next.panel) }, from);     // measured when the zoom starts, not when the page is built
        if (diving) {
          timeline.to(stop.panel, { scale: CONFIG.zoomBig, autoAlpha: 0, transformOrigin: () => focusOf(stop.panel), duration: CONFIG.zoom, ease: 'power2.in' }, from);
        } else {
          // Stepping back: the panel we leave shrinks INTO the focus of the next one (the three synapses into the
          // midbrain of the map). It is steered at every frame towards where that focus is on screen at that
          // moment, because the next panel is itself still settling; it only fades at the end.
          const state = { p: 0 };
          const place = () => {
            const named = CONFIG.focus[next.panel.dataset.panel];
            const target = named ? $(named.within, next.panel) : $('[data-focus]', next.panel);
            gsap.set(stop.panel, { x: 0, y: 0, scale: 1, transformOrigin: '50% 50%' });
            if (!target || state.p === 0) return;
            const [fx, fy] = named ? named.at : [0.5, 0.5];
            const box = target.getBoundingClientRect();
            const frame = stop.panel.getBoundingClientRect();
            const k = gsap.parseEase('power2.inOut')(state.p);
            gsap.set(stop.panel, {
              x: (box.left + box.width * fx - (frame.left + frame.width / 2)) * k,
              y: (box.top + box.height * fy - (frame.top + frame.height / 2)) * k,
              scale: 1 + (CONFIG.zoomInto - 1) * k,
            });
          };
          timeline
            .to(state, { p: 1, duration: CONFIG.zoom, ease: 'none', onUpdate: place }, from)
            .to(stop.panel, { autoAlpha: 0, duration: CONFIG.zoom * 0.35, ease: 'power1.in' }, from + CONFIG.zoom * 0.65);
        }
        timeline
          .fromTo(next.panel, { scale: diving ? CONFIG.zoomSmall : CONFIG.zoomBig, autoAlpha: 0 },
            { scale: 1, autoAlpha: 1, duration: CONFIG.zoom * 0.7, ease: 'power2.out', immediateRender: false }, from + CONFIG.zoom * 0.42)
          .set(track, { x: shift(index + 1) })
          .set(next.panel, { x: 0, autoAlpha: 1 });
        return;
      }
      const at = timeline.duration();
      if (stop.leave==='jump' && reel.dataset.reel==='brain') {
        // Make space for a crouch before panning, then pause for the landing.
        hops.push({from:stop.scope,to:next.scope,start:at,column:index});
        timeline.to({}, {duration:CONFIG.slide},at);
        if(stop.over)timeline.to(stop.panel,{y:0,duration:CONFIG.slide*.16,ease:'sine.inOut'},at);
        timeline.to(track,{x:shift(index+1),duration:CONFIG.slide*.655,ease:'sine.inOut'},at+CONFIG.slide*.155);
        return;
      }
      timeline.to(track, { x: shift(index + 1), duration: CONFIG.slide });
      // Distant scenery lags behind the page. Signed distances are percentages
      // of each illustrated layer, scrubbed on the same clock as the track.
      if (stop.panel !== next.panel) {
        for (const panel of [stop.panel, next.panel]) {
          const entering = panel === next.panel;
          $$('[data-reel-depth]', panel).forEach(layer => {
            const depth = Number(layer.dataset.reelDepth);
            timeline.fromTo(layer, { '--drift': entering ? -depth + '%' : '0%' },
              { '--drift': entering ? '0%' : depth + '%', duration: CONFIG.slide, immediateRender: false }, at);
          });
        }
      }
      // two screens of ONE panel: the next one is read from its top again
      if (next.panel === stop.panel && stop.over > 0) timeline.to(stop.panel, { y: 0, duration: CONFIG.slide }, at);
      if (stop.leave === 'jump' && traveller) jumps.push({ from: stop.scope, to: next.scope, start: at, a: null, b: null });
      else if (guide) {
        // the little guide walks with the reader: it hops on the spot while the parts go by
        const walk = { p: 0 };
        timeline.fromTo(walk, { p: 0 }, {
          p: 1, duration: CONFIG.slide, ease: 'none',
          onUpdate() {
            const hop = Math.abs(Math.sin(Math.PI * CONFIG.hops * walk.p));
            gsap.set(guide, { y: -hop * size.h * CONFIG.hopHeight, rotation: -7 * hop });
          },
        }, at);
      }
    });

    // ---- the leap of the black mouse between two screens ----
    jumps.forEach((jump) => {
      const state = { p: 0 };
      timeline.fromTo(state, { p: 0 }, {
        p: 1, duration: CONFIG.slide, ease: 'none',
        onUpdate() {
          jump.a = anchorOf(jump.from) || jump.a;               // the scenes draw their mouse when they wake up; a tall screen moves
          jump.b = anchorOf(jump.to,!jump.a?.train) || jump.b;                 // the place of landing may move (the cart on the ring)
          // ONE mouse: once it has taken off, the screen it left has no mouse any more, and the screen
          // it is going to has none until it lands there
          const known = Boolean(jump.a && jump.b);
          const gone = known && state.p > CONFIG.takeOff;
          const landed = state.p >= CONFIG.landing;
          const flying = gone && !landed;
          jump.from.classList.toggle('is-flying',gone);
          const waiting=known && state.p>0 && !landed;
          const boarding=known && jump.b.element.closest('.nl-driver');
          jump.to.classList.toggle('is-boarding',!!boarding && waiting);
          jump.to.classList.toggle('is-flying',!boarding && waiting);
          if(!flying){
            track.style.opacity='';
            traveller.style.visibility='hidden';
            if(guide) guide.style.visibility='visible';
            return;
          }
          if(guide)guide.style.visibility='hidden';
          traveller.style.visibility='visible';
          const b=jump.b;
          if(jump.a.train!==traveller.classList.contains('nl-rolling')){
            traveller.classList.toggle('nl-rolling',jump.a.train);
            traveller.innerHTML=jump.a.train
              ? crossing()
              : '<img src="./assets/img/night-mouse.svg" alt="">';
          }
          const x = Number(gsap.getProperty(track, 'x'));
          const t = Math.min(1, (state.p - CONFIG.takeOff) / (CONFIG.landing - CONFIG.takeOff));   // the leap itself, 0 to 1
          const ease = t * t * (3 - 2 * t);                                         // leaves and lands softly, exactly on the two mice
          // Let the rider come forward as the pages turn. Measure in
          // viewport coordinates so the apex clears the bar on short phones.
          const stage=Math.sin(t*Math.PI);
          const closeup=stage*stage;
          track.style.opacity=Math.pow(1-closeup,2.4);
          const base=jump.a.w+(b.w-jump.a.w)*ease;
          const hero=Math.min(size.w*.59,size.h*.49);
          const width=base+(hero-base)*closeup;
          const centre=jump.a.x+(b.x-jump.a.x)*ease+x+base/2;
          const left=centre+(size.w*.5-centre)*closeup-width/2;
          const start=jump.a.y+(b.y-jump.a.y)*ease;
          const high=(size.h-width*.69)*(jump.a.train ? .55 : .41);
          const top=start+(high-start)*closeup;
          if(jump.a.train) {
            window.NightLine.turn(traveller,t*680);
            const bridge=$('.nl-viaduct',traveller);
            bridge.style.opacity=Math.min(1,closeup*3);
            $('g',bridge).setAttribute('transform',`translate(${-t*680} 0)`);
          }
          else {
            const url='./assets/img/night-mouse.svg'+(jump.a.element.getAttribute('href')?.includes('#captain')||t>.5&&jump.b.element.getAttribute('href')?.includes('#captain')?'#captain':'');
            const face=$('img',traveller);
            if(face.getAttribute('src')!==url)face.src=url;
          }
          gsap.set(traveller, { x: left, y: top, width, rotation: (jump.a.train?5:-12) * Math.cos(Math.PI * t) * Math.sin(Math.PI * t) * 2 });
        },
      }, jump.start);
    });

    const flight=hops.length?platformHops(track,traveller,size,hops,labels,timeline):null;
    const trigger = window.ScrollTrigger.create({
      animation: timeline,
      trigger: pin,
      start: 'top top',
      end: () => `+=${Math.round(timeline.duration() * perUnit())}`,
      pin: true,
      scrub: CONFIG.scrub,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onRefreshInit: layout,
      onRefresh: () => {
        jumps.forEach((jump) => { jump.a = null; jump.b = null; });
        flight?.refresh();
      },   // measured again at the next leap
      onToggle: (self) => { if (api && api.setPinned) api.setPinned(self.isActive); },
      onUpdate: (self) => {
        const time = self.progress * timeline.duration();
        let current = 0;
        labels.forEach((label, index) => { if (time >= label - 0.25) current = index; });
        shown = current;
        dots.forEach((dot, index) => dot.classList.toggle('is-on', index === current));
        const active = dots[current];
        if (active) {
          const rail = active.parentElement;
          rail.scrollLeft = active.offsetLeft - (rail.clientWidth - active.offsetWidth) / 2;
        }
        // a panel with steps: press the button of the step the scroll has reached
        steps.forEach((item) => {
          if (time < item.start - 0.05 || time > item.start + item.count * CONFIG.stepHold + 0.05) { item.current = -1; return; }
          const now = Math.max(0, Math.min(item.count - 1, Math.floor((time - item.start) / CONFIG.stepHold)));
          if (now === item.current) return;
          item.current = now;
          if (item.controls[now]) item.controls[now].click();
        });
      },
    });

    /** Scroll the page to one screen of this reel. */
    function goTo(index, immediate, target) {
      const label = labels[Math.max(0, Math.min(labels.length - 1, index))];
      const stop = stops[index];
      let offset = CONFIG.hold * .4;
      if (target?.hasAttribute('data-reel-focus') && stop.over) {
        // After the opening hold the panel travels one pixel per scroll pixel.
        const box = $('.reel__fit', stop.panel);
        const top = target.getBoundingClientRect().top - box.getBoundingClientRect().top;
        offset = CONFIG.hold + Math.min(stop.over, Math.max(0, top)) / perUnit();
      }
      const y = trigger.start + (label + offset) / timeline.duration() * (trigger.end - trigger.start);
      // A dot press or swipe between stations gives the whole leap time
      // to play. Wheel and touch scrolling remain directly scrubbable.
      const hop=flight&&index>=hops[0].column&&shown>=hops[0].column&&Math.abs(shown-index)===1;
      const pacing=hop?{duration:compact?1.72:1.42,easing:t=>t-.055*Math.sin(t*2*Math.PI)}:{};
      if (window.__lenis) window.__lenis.scrollTo(y, { immediate: immediate !== false, force: true, ...pacing });
      else window.scrollTo({ top: y, behavior: immediate === false ? 'smooth' : 'auto' });
      return y;
    }
    const chooseDot = event => goTo(dots.indexOf(event.currentTarget),false);
    dots.forEach(dot => dot.addEventListener('click', chooseDot));

    // ---- a finger that swipes sideways goes to the next or the previous screen (a tap stays a tap) ----
    const touch = { x: 0, y: 0, on: false };
    /** True if the finger is on something that itself moves sideways (a picture that scrolls, a slider). */
    const sideways = (target) => {
      for (let node = target; node && node !== pin; node = node.parentElement) {
        if (node.matches && node.matches('input, select, textarea')) return true;
        if (node.scrollWidth > node.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(node).overflowX)) return true;
      }
      return false;
    };
    const onTouchStart = (event) => {
      touch.on = event.touches.length === 1 && !sideways(event.target);
      if (touch.on) { touch.x = event.touches[0].clientX; touch.y = event.touches[0].clientY; }
    };
    const onTouchEnd = (event) => {
      if (!touch.on || !event.changedTouches.length) return;
      touch.on = false;
      const dx = event.changedTouches[0].clientX - touch.x;
      const dy = event.changedTouches[0].clientY - touch.y;
      if (Math.abs(dx) < CONFIG.swipe || Math.abs(dx) < 1.6 * Math.abs(dy)) return;
      const target = shown + (dx < 0 ? 1 : -1);
      if (target >= 0 && target < stops.length && trigger.isActive) goTo(target, false);
    };
    pin.addEventListener('touchstart', onTouchStart, { passive: true });
    pin.addEventListener('touchend', onTouchEnd, { passive: true });

    return {
      id: reel.dataset.reel, reel, panels, stops, names: stops.map((stop) => stop.name), timeline, trigger, labels, goTo, layout,
      /** The screen that holds an element, or -1. */
      stopOf(element) {
        let found = stops.findIndex((stop) => stop.scope !== stop.panel && stop.scope.contains(element));
        if (found < 0) found = stops.findIndex((stop) => stop.panel.contains(element));
        return found;
      },
      /** True when a screen is no longer as tall as when the timeline was built (rotation, resized window). */
      stale() {
        return stops.some((stop) => Math.abs(stop.over - stop.built) > size.h * CONFIG.rebuild || (stop.over > 0) !== (stop.built > 0));
      },
      kill() {
        dots.forEach(dot => dot.removeEventListener('click', chooseDot));
        pin.removeEventListener('touchstart', onTouchStart);
        pin.removeEventListener('touchend', onTouchEnd);
        flight?.kill();
        trigger.kill(true);
        timeline.kill();
        gsap.set([track, traveller, guide, carried, ...panels].filter(Boolean), { clearProps: 'all' });
        stops.forEach((stop) => stop.scope.classList.remove('is-flying','is-boarding'));
        panels.forEach((panel) => {
          panel.classList.remove('is-tall');
          panel.style.removeProperty('--span');
          const box = $('.reel__fit', panel);
          ['--fit-w', '--fit-s', '--room-h'].forEach((name) => box.style.removeProperty(name));
          $$('[data-reel-depth]', panel).forEach(layer => layer.style.removeProperty('--drift'));
          $$('[data-reveal-on-zoom]', panel).forEach((el) => gsap.set(el, { clearProps: 'all' }));
          if (panel.dataset.returnFrom) $$(panel.dataset.returnFrom, panel).forEach((el) => { el.style.opacity = ''; });
        });
        reel.style.removeProperty('--reel-w');
      },
    };
  }

  // ====================================================================================
  // 4. ALL THE REELS
  // ====================================================================================

  /** A link to a part that lives in a reel must scroll to its screen, not to where the part happens to be. */
  function onLink(event) {
    const link = event.target.closest && event.target.closest('a[href^="#"]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (link.matches('[data-station], [data-factor]')) return;      // controls of a scene, not links to follow
    const target = document.getElementById(link.getAttribute('href').slice(1));
    if (!target || (link.closest('.reel__panel') && link.closest('.reel__panel') === target.closest('.reel__panel'))) return;
    if (!goTo(target, false)) return;
    event.preventDefault();
    event.stopPropagation();
    if (location.hash !== link.getAttribute('href')) history.pushState(null, '', link.getAttribute('href'));
  }

  /**
   * Scroll to the screen that holds an element (or to "reel/screen" names such as 'brain/dopamine').
   * @returns {boolean} true if the target is in a live reel
   */
  function goTo(target, immediate) {
    if (typeof target === 'string') {
      const [reelId, name] = target.split('/');
      const owner = live.find((item) => item.id === reelId);
      const index = owner ? owner.names.indexOf(name) : -1;
      if (index < 0) return false;
      owner.goTo(index, immediate);
      return true;
    }
    if (!target || !target.closest || !target.closest('.reel__panel')) return false;
    for (const owner of live) {
      const index = owner.stopOf(target);
      if (index >= 0) { owner.goTo(index, immediate, target); return true; }
    }
    return false;
  }

  /**
   * Called by js/guide.js at the start of its own build, inside the ordered build of js/main.js.
   * @param {boolean} isDesktop   false on a phone or in a narrow window: full-width screens that scroll inside themselves
   * @param {object} api          helpers of js/main.js ({ setPinned })
   * @returns {function|undefined} cleanup, called when the layout changes
   */
  function build(isDesktop, api) {
    const guide = $('#guide');
    const gsap = window.gsap;
    const ScrollTrigger = window.ScrollTrigger;
    if (!guide || !gsap || !ScrollTrigger) return undefined;
    const reels = $$('.reel[data-reel]', guide).filter(reel => !reel.closest('[hidden]'));
    if (!reels.length) return undefined;
    const compact = !isDesktop;                                       // a phone or a narrow window
    guide.classList.add('has-reels');
    guide.classList.toggle('reels-compact', compact);
    if (compact) ScrollTrigger.config({ ignoreMobileResize: true });  // the address bar that comes and goes must not rebuild the page
    reels.forEach((reel) => live.push(makeReel(reel, api, compact)));

    // A rotated phone or a resized window can make a screen much taller or shorter than when its
    // timeline was built: the reels are then built again, in the order of the page.
    let again = 0;
    const onRefresh = () => {
      if (again || !live.some((item) => item.stale())) return;
      again = window.setTimeout(() => {
        // js/main.js creates every ScrollTrigger of the page in a chosen order (a chapter's colour change
        // comes AFTER the pinned scenes it holds, so that it counts their length). The new reels take the
        // exact places of the old ones in that order: sorting by position would put them after their chapter.
        const order = new Map();
        ScrollTrigger.getAll().forEach((item, index) => order.set(item, index));
        const places = live.map((item) => order.get(item.trigger));
        live.splice(0).forEach((item) => item.kill());
        reels.forEach((reel) => live.push(makeReel(reel, api, compact)));
        live.forEach((item, index) => order.set(item.trigger, places[index]));
        ScrollTrigger.sort((one, two) => (order.has(one) ? order.get(one) : 1e9) - (order.has(two) ? order.get(two) : 1e9));
        ScrollTrigger.refresh();
        again = 0;
        window.__reelsRebuilt = (window.__reelsRebuilt || 0) + 1;      // for the tests
      }, 60);
    };
    ScrollTrigger.addEventListener('refresh', onRefresh);

    document.addEventListener('click', onLink, true);
    window.__reels = live;
    return () => {
      ScrollTrigger.removeEventListener('refresh', onRefresh);
      window.clearTimeout(again);
      document.removeEventListener('click', onLink, true);
      live.splice(0).forEach((item) => item.kill());
      guide.classList.remove('has-reels', 'reels-compact');
    };
  }

  window.GuideReels = { build, goTo, CONFIG };
}());
