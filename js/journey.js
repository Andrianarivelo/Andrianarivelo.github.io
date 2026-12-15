/* One trip from the alpine railway to the Seine. The illustrations are
   independent of the measurements and of the existing guided scroll pins. */
(() => {
  'use strict';
  const $ = (s, scope = document) => scope.querySelector(s);
  const all = (s, scope = document) => Array.from(scope.querySelectorAll(s));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const ink = '#191634', night = '#15102e', cream = '#fff1cf', gold = '#ffcb65',
    coral = '#f47959', berry = '#9b485b', pine = '#216463', mint = '#a8ddc6', blue = '#54547e';
  const times = (n, fn) => Array.from({length:n}, (_,i) => fn(i)).join('');
  const path = (d,fill,stroke='none',w=3) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  const line = (d,c=ink,w=3) => path(d,'none',c,w);
  const box = (x,y,w,h,c,r=0,s='none',v=3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${s}" stroke-width="${v}"/>`;
  const dot = (x,y,r,c,s='none',v=3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${s}" stroke-width="${v}"/>`;
  const oval = (x,y,rx,ry,c) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`;
  const at = (x,y,art,k=1,a=0) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${art}</g>`;
  const group = (name,art) => `<g class="${name}">${art}</g>`;
  const veil = (opacity,art) => `<g opacity="${opacity}">${art}</g>`;
  const frame = (w,h,art,style='') => `<svg class="${style}" viewBox="0 0 ${w} ${h}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${art}</svg>`;
  const clamp = x => Math.max(0,Math.min(1,x));
  const mount = (parent, classes, art, placement='beforeend') => {
    const node = document.createElement('div');
    node.className = 'vista '+classes;
    node.setAttribute('aria-hidden','true');
    node.innerHTML = art;
    parent.insertAdjacentElement(placement,node);
    return node;
  };
  const backdrop = (parent,classes,art) => mount(parent, 'vista--back '+classes,art,'afterbegin');
  // Sample geometry only on scroll, entry and resize. When a chapter goes
  // off screen both its CSS animation clocks and its scroll callbacks rest.
  const scenes = new Map(), active = new Set();
  let pending = 0;
  function paint() {
    pending = 0;
    const quiet = motion.matches || document.body.classList.contains('paused');
    for (const host of active) {
      const update = scenes.get(host);
      if (!update) continue;
      const {top,height} = host.getBoundingClientRect();
      const p = quiet ? .35 : clamp((innerHeight-top)/(height+innerHeight));
      const pin = quiet ? 0 : clamp(-top / Math.max(1,height-innerHeight));
      update(p,pin);
    }
  }
  function schedule() {
    if (!pending) pending = requestAnimationFrame(paint);
  }
  const watcher = new IntersectionObserver(entries=>{
    for(const entry of entries){
      const on = entry.isIntersecting;
      const host = entry.target;
      if (host.id!=='entry') host.classList.toggle('vista-awake',on);
      if (on) active.add(host); else active.delete(host);
    }
    schedule();
  });
  function follow(host,update) {
    scenes.set(host,update);
    watcher.observe(host);
  }
  const shift = (node,x,y=0) => node.setAttribute('transform',`translate(${x.toFixed(2)} ${y.toFixed(2)})`);
  const peaks = (c,snow) => path('M-100 176L58 132 143 149 280 45 329 87 377 61 492 146 613 100 700 133 880 8 977 89 1012 70 1110 135 1267 44 1312 86 1374 49 1518 141 1700 107V300H-100Z',c)
    +path('M201 105L280 45 329 87 377 61 436 105 373 80 385 97 350 83 331 99 279 60 290 90 266 71ZM774 82L880 8 977 89 1012 70 1080 114 1010 83 989 105 925 65 947 109 880 37 859 66 864 37ZM1173 99L1267 44 1312 86 1374 49 1463 106 1372 68 1384 92 1359 74 1319 102 1264 60 1250 87 1249 66Z',snow);
  const fir = c => path('M-2 0V-14L-28-10 -12-34 -21-31 -8-56 -14-53 0-90 14-52 8-55 22-29 12-33 27-9 3-14V0Z',c);
  function grove(x,y,n,c,scale=1) {
    const tree = fir(c);
    return at(x,y,times(n,i=>at(i*24,3*Math.sin(i),tree,.42+(i*31%49)/57)),scale);
  }
  const cloud = c => path('M0 0C0-16 12-24 32-19C42-55 97-61 111-26C139-39 153-24 156-14Q184-17 193 0Z',c)
    +line('M-16 8h64m9 0h8M113 12h92',c,4);
  const birds = c => times(3,i=>at(i*40,[26,0,13][i],line('M-18-8Q-4-7 0 3Q4-8 16-11',c,3.8),[.78,1,.6][i],i*8-11));
  function stars(w,h,n) {
    return times(n,i=>{
      const x = (113*i+37*i*i+56)%w, y = (73*i+i*i*13+37)%h;
      return i%7 ? dot(x,y,1+(i%5)*.33,cream) :
        at(x,y,path('M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12Z',cream),.5+i%4*.2);
    });
  }
  const disc = (x,y,r,c) => dot(x,y,r,c)+veil(.12,dot(x,y,r*1.27,c))+veil(.08,dot(x,y,r*1.62,c));
  const glints = (x,y,w,c,n) => times(n,i=>box(x+(i*157)%w,y+i*9%48,14+(i*11)%47,2+i%3,c,2));
  function train() {
    const coach = box(1,-42,92,36,coral,6,ink,4)+box(5,-17,84,5,berry)
      +times(4,i=>box(8+i*21,-35,14,13,cream,2))+box(2,-7,91,5,ink);
    return times(2,i=>at(94*i,0,coach))
      +at(188,0,path('M0-4V-42H48Q62-42 74-32L101-11V-4Z',coral,ink,4)
        +path('M10-35H44V-21H10ZM51-35L63-32 81-20H51Z',cream)
        +path('M93-13L200-33V-4L93-9Z','#ffedac52')+dot(92,-12,3,cream))
      +line('M5-3H282',ink,5);
  }
  const folded = (c=cream) => path('M-56-32L-25-24L-1-54L20-25L56-32L30 0H-33Z',c,ink,3)
    +path('M-27-23L-1-54L20-25L-3-16Z',gold,ink,3)
    +path('M-56-32L-3-16L30 0H-33Z',coral,ink,3)+line('M-3-16L56-32',ink,3);
  const swift = (mail=false) => group('j-wing',path('M4-11Q-29-64-79-72Q-61-27-24-9Z',pine,ink,4)
    +line('M-60-59L-19-24M-45-53L-10-24',mint,4))
    +path('M-29-13L-89-30L-65-5L-97 13L-34 8Q0 35 33 0L45-2L33-7Q16-33-4-17Z',ink,ink)
    +path('M-22 6Q10 10 16-9L28 1Q3 26-22 6Z',cream)
    +path('M32-7L49-2L32 1Z',coral)+dot(20,-9,3,cream)
    +(mail ? at(23,36,line('M-10-12L4-30L9-13',ink)
      +box(-25,-14,50,31,cream,2,ink)+line('M-24-12L0 5 24-12',ink)+dot(0,4,4,coral),1.1,-13):'');
  function firstLight() {
    const hero=$('#top');
    const bridge=box(-1,196,1602,12,ink)
      +times(22,i=>at(i*77,208,path('M0 60V0H77V60H70V40A31 31 0 0 0 7 40V60Z',ink)))
      +line('M0 197H1600','#edac79',3);
    const morning = veil(.64,peaks('#70b2a1','#fff9da'))
      +path('M0 107Q189 119 302 188Q550 102 832 179T1600 147V270H0Z','#348b82')
      +grove(0,192,24,pine,.78)+grove(990,204,36,pine)
      +path('M0 177Q595 180 1092 222T1600 171V300H0Z','#264962')
      +group('j-train',at(0,196,train(),.78))+bridge
      +path('M0 247Q332 205 584 242T1066 225T1600 201V270H0Z',night)
      +grove(1370,226,11,night)+grove(0,235,6,night);
    const layer=backdrop(hero,'j-dawn',frame(1600,260,morning,'j-pan')
      +frame(600,150,group('j-drift',at(6,89,cloud(cream),.68)+at(410,49,cloud(cream),.86))
        +at(252,59,birds(pine),.87),'j-wind'));
    const engine=$('.j-train',layer);
    follow(hero,()=>{
      const progress=motion.matches ? 0 : clamp(-hero.getBoundingClientRect().top/hero.clientHeight);
      shift(engine,420+progress*1060);
    });
    const model=$('#model');
    const shore=veil(.5,peaks('#98b5ad','#fff5dc'))+grove(1020,150,23,'#557e77',1.22)
      +grove(32,158,20,'#557e77',.78)
      +path('M0 140Q366 119 739 151Q1290 175 1600 113V263H0Z','#68b9b1')
      +group('j-glints',glints(0,160,1510,'#c7e4c8',51))
      +group('j-vessel',at(0,199,group('j-bob',folded()),1.04))
      +path('M0 152Q129 159 323 230T789 240Q1140 235 1275 192Q1415 142 1600 166V265H0Z','#a75b40')
      +grove(0,220,16,'#7c3e36')+grove(1266,204,16,'#7c3e36',1.1)
      +path('M0 183Q386 201 732 243T1600 184V264H0Z','#632f2b');
    const bank=backdrop(model,'j-river',frame(1600,260,shore,'j-pan')+
      frame(1600,315,at(928,92,cloud('#fff9ec'),1.8)+at(1419,151,birds(pine),1.05)+at(125,115,cloud('#fff9ec'),1.5),'j-sky'));
    const boat=$('.j-vessel',bank);
    const weather=()=>{
      const stress=$('#model-stress');
      bank.style.setProperty('--storm',stress.valueAsNumber/stress.max);
      bank.classList.toggle('j-still',$('.model__pause').classList.contains('paused'));
    };
    model.addEventListener('input',weather);
    model.addEventListener('click',weather);
    weather();
    follow(model,p=>shift(boat,552+p*405));
  }
  function woodland() {
    const section=$('#factors');
    const trunk = (color) => path('M0 0Q19-154-7-231L14-218L10-253L19-250L30-175L68-217L54-172L29-145L24-61L38-14L67 0Z',color)
      +line('M18-121L-35-172L-59-226M-33-171L-66-177M18-109L71-160L102-164M44-186L42-244',color,9);
    const woods = times(10,i=>at(i*165,230,trunk('#984c36'),.53+(i%4)*.078));
    const fern = color=>line('M0 0Q-4-65-63-108',color,4)+times(5,i=>at(-1.85*i*i,-7-20*i,
      path('M0 0Q-30 2-36-26Q-11-25 0 0M0 0Q-8-30 17-44Q24-19 0 0',color),1-i*.1,-7*i));
    const fox=group('j-tail',path('M8-7Q-64 8-94-48L-113-96Q-82-87-50-55L9-44Z','#eb7548',ink,4)
      +path('M-109-91Q-84-83-67-68L-80-64L-71-54L-95-55Z',cream))
      +path('M-36 0L-32-37Q-30-63 2-62L45-72L40-1H26L19-33L14-10L-6-4L-9-24L-18 0Z',ink,ink)
      +path('M-32-19Q-54-78 3-70L50-81Q50-38 28-29L13-41L-8-21Z','#f5824d',ink,4)
      +group('j-listen',path('M21-74L5-122L40-101L69-126L70-91L94-72L71-70Q53-43 35-45Z',coral,ink,4)
        +path('M30-78L57-71L91-74Q55-39 35-47Z',cream)+dot(59,-86,4,ink)+dot(92,-74,5,ink)
        +path('M16-110L34-96L23-89Z',berry));
    const slope=veil(.43,woods)+path('M0 113Q296 102 641 202T1600 140V260H0Z','#b85b3f')
      +path('M0 204Q303 106 732 187Q1020 230 1600 170V266H0Z','#e99056')
      +at(790,220,fox,.92)+times(18,i=>at(22+i*94,258,fern(i%3?'#443136':'#844236'),.43+(i*29%38)*.01,-20+i*13%65))
      +path('M0 201Q95 255 451 238T1176 234T1600 185V262H0Z','#283138');
    const leaf = path('M0 0Q-8-24 22-38Q36-9 0 0Z',gold)+line('M-5 5L17-28','#ac5639',2);
    const art=backdrop(section,'j-woods',frame(1600,260,slope,'j-pan')
      +frame(420,220,at(234,46,trunk('#412332'),1.8,94)+times(15,i=>at(50+(i*81)%380,12+i*59%108,leaf,.48+(i%3)*.26,95+i*21)),'j-canopy')
      +frame(1600,260,times(11,i=>at(i*144+40,i*79%105,group('j-fall',leaf),.32+(i%5)*.092,i*63%40-20)),'j-pan'));
    const leaves=all('.j-fall',art);
    leaves.forEach((g,i)=>g.style.animationDelay=-i*1.8+'s');
    section.addEventListener('click',e=>{
      if(!e.target.closest('[data-factor], [data-factors-next], [data-factors-prev]') || motion.matches) return;
      $('.j-listen',art).animate([{rotate:'0deg'},{rotate:'-16deg',offset:.2},{rotate:'0deg'}],{duration:860});
    });
    follow(section);
  }


  // A glass slide from the trees. The arc of the microscope follows the
  // path from the leaf to a cell. Three little objectives move as a unit.
  const sprout = (a,b) => line('M0 0Q-7-84-50-148M-8-50Q25-88 45-137',ink,5)
    +times(6,i=>at([-8,-20,-35,-6,16,31][i],[-47,-86,-124,-44,-88,-114][i],
      path('M0 0Q-45-1-56-53Q-9-53 0 0Z',i%2?a:b,ink,3)+line('M-42-40L-1-2',ink,2.4),.84,i>2?88:0));
  const pot = box(-50,-6,100,18,coral,3,ink,4)+path('M-43 12L-34 75H35L43 12Z',coral,ink,4)
    +path('M-40 15L-33 73H-5L-9 16Z',berry)+line('M15 22L12 50',cream,5);
  const books = (tints) => tints.map((color,i)=>at(i%2?-20:0,-26*i,
    box(0,-26,180,25,color,7,ink,4)+path('M15-21H181Q174-12 181-5H15Z',cream,ink,2)
    +line('M31-13h56m12 0h46',berry,2)+box(142,-21,16,38,i===1?coral:pine,1,ink,2))).join('');
  function microscope(){
    const optics=at(252,147,group('j-lens',
      box(-41,-122,82,30,ink,8)+box(-28,-94,56,86,mint,4,ink,5)
      +box(-15,-92,8,74,cream)+box(-45,-41,90,35,pine,8,ink,5)
      +times(3,i=>at(0,0,box(-14,-4,28,i===1?87:69,gold,5,ink,4)
        +box(-10,i===1?72:54,20,19,ink,3)+line('M-4 9v35',cream,4),1,(i-1)*36))
      +oval(0,0,46,16,ink)+dot(0,0,9,coral)),1,19);
    return frame(620,486,
      disc(304,234,184,'#ffdea0')+at(53,150,cloud('#ffedbf'),.7)
      +at(389,296,cloud('#ffebc5'),1.08)+oval(302,439,294,19,'#388682')
      +at(511,347,group('j-plant',sprout('#70b2a1',pine))+pot,.99)
      +at(27,443,books([pine,coral,blue]),.82,-2)
      +path('M247 121C450 87 504 336 363 403H259C416 342 386 163 247 170Z',pine,ink,7)
      +line('M354 157Q464 252 371 363',mint,6)+optics
      +path('M187 237L153 287H252L217 237Z','#fffbe9')
      +box(113,290,224,22,ink,7)+box(151,278,123,12,cream,2,ink)
      +path('M216 276Q165 281 153 239Q213 235 216 276Z','#599a6f',ink)
      +line('M171 249l61 34',ink)+at(233,373,line('M0 0L-24-36',ink,14)+box(-64,-14,128,45,pine,16,ink,4)
        +at(-27,-39,box(-46,0,92,17,blue,6,ink,5)+oval(0,1,46,8,cream),1,-16))
      +dot(370,230,41,gold,ink,6)+group('j-wheel',times(10,i=>at(370,230,line('M0-22v-11',ink,4),1,i*36))
        +dot(370,230,14,coral,ink,4))
      +path('M126 436Q135 388 219 388H368Q431 388 447 436Z',pine,ink,6)
      +box(122,426,327,16,ink,8)+line('M180 411Q221 397 275 402',mint,5)
      +at(86,194,group('j-bob',dot(0,0,67,'#fff6dc',ink,5)
        +times(5,i=>at(0,0,path('M-9-12Q-48-59 5-54Q32-42 9-11Z',i%2?mint:coral,ink),1,72*i))
        +dot(0,0,16,gold,ink)))+line('M102 261L144 274',ink,2));
  }
  function navigation(parent,labels,open) {
    const row=document.createElement('div');
    row.className='j-jumps';
    labels.forEach((text,i)=>{
      const key=document.createElement('button');
      key.type='button';
      key.textContent=text;
      key.addEventListener('click',()=>open(i));
      row.append(key);
    });
    parent.append(row);
    return row;
  }
  // Keep the keyboard in the chapter it just opened. The scroll engine
  // handles the actual move, including sideways and pinned sections.
  function focusHeading(target) {
    const title=$('h2,h3,.guide__name',target);
    if (!title) return;
    if (!title.hasAttribute('tabindex')) title.tabIndex=-1;
    title.focus({preventScroll:true});
    return title;
  }
  function jump(y) {
    if(window.__lenis) window.__lenis.scrollTo(y,{duration: .95});
    else window.scrollTo({top:y,behavior:motion.matches?'instant':'smooth'});
  }
  function experiments(){
    const section=$('#approach'), head=$('.panel--intro'), pin=$('.scales__pin');
    const panels=all('.scales .panel').slice(1);
    const art=mount(head,'j-scope',microscope());
    const row=navigation(head,panels.map(el=>$('.panel__title',el).textContent.trim()),i=>{
      const target=panels[i];
      focusHeading(target);
      const track=window.ScrollTrigger?.getAll().find(entry=>entry.trigger===pin);
      jump(track?track.start+target.offsetLeft:target.getBoundingClientRect().top+scrollY);
    });
    $('.panel__go',head).before(row);
    // Faint processes in the margins travel more slowly than the instruments.
    const axon=path('M-206-60Q-48 38-37-23L-83-99Q-29-40-7-52L6-137Q8-48 29-46L134-109Q40-24 47-5Q66 17 248 7L232 20Q63 16 31 34L58 121Q11 36-8 39L-110 133Q-34 47-44 24Z',pine)
      +dot(0,0,27,mint)+dot(6,0,12,pine)
      +line('M-70-81L-143-103M-70-81L-98-158M73-61L129-69M-74 90L-173 130M-82 89L-112 191M177 13Q332 7 387 39T558 23',pine,7)
      +times(6,i=>at(144+i*58,13+25*Math.sin(i*.72)**2,box(0,-9,45,19,pine,10),1,12*Math.sin(i*1.6)));
    const tissue=backdrop(pin,'j-tissue',frame(1900,900,group('j-fibres',
      at(410,20,axon,1.18,7)+at(1320,673,axon,1.4,-12)+at(252,731,axon,.93,-36)
      +at(1611,106,axon,1.52,129)+times(54,i=>dot((43+i*431)%1900,(29+i*i*103)%900,4+i%8,pine))),'j-plate')
      +frame(1600,130,line('M-20 89H259L283 84L293 91L304 32L314 109L329 85L361 89H649Q692 89 710 73T774 89H1000L1014 73L1030 91L1044 18L1061 115L1081 85L1122 89H1640',pine,4)
        +group('j-signal',dot(0,0,15,cream,pine,3)+dot(0,0,8,coral)),'j-trace'));
    $('.j-trace',tissue).setAttribute('preserveAspectRatio','none');
    const process=$('.j-fibres',tissue), spark=$('.j-signal',tissue);
    const trace=$('.j-trace path',tissue), length=trace.getTotalLength();
    follow(section,(p,u)=>{
      shift(process,100-211*u,22-44*p);
      const point=trace.getPointAtLength(length*(.09+.84*u));
      shift(spark,point.x,point.y);
    });
    follow(art);
  }
  function observatory() {
    const page='M309 254Q190 200 68 244L23 340Q150 322 309 375Z';
    const dome=path('M-75-45V-107Q0-157 75-107V-45Z',mint,ink,5)
      +path('M-85-104Q-82-187 0-189Q82-185 83-104Z',coral,ink,5)
      +path('M-44-104Q-39-181 6-188Q-5-150 9-104Z',berry,ink)
      +at(26,-146,group('j-lens',box(-18,-21,155,42,blue,4,ink,5)
        +box(96,-31,51,62,gold,3,ink,4)+box(141,-37,15,74,cream,2,ink,5)+line('M0-9h72',mint,6)),1,-27)
      +box(-90,-111,180,15,ink,6)+times(4,i=>box(-57+i*32,-87,17,32,ink,6));
    return frame(620,410,veil(.8,stars(610,220,37))
      +disc(196,133,81,'#f9c678')+at(240,159,cloud('#ffd791'),.85)
      +at(84,83,birds(ink),.76)+path('M8 350L64 253L539 242L612 348L601 366Q417 355 308 393Q155 353 22 367Z',coral,ink,5)
      +path(page,cream,ink,4)+`<g transform="translate(618 0) scale(-1 1)">${path(page,cream,ink,4)}</g>`
      +path('M70 264L205 126L278 196L341 150L560 271L314 329Z','#777ca2',ink,4)
      +path('M142 191L205 126L274 193L228 167L235 197L201 151L170 185L177 167Z',cream)
      +at(393,265,dome,.95)+path('M72 278Q182 190 326 236T544 268L306 328Z',pine,ink,4)
      +grove(159,268,7,ink,.76)+grove(443,269,5,ink,.78)
      +path('M279 229Q355 269 267 278Q234 295 309 330L354 310Q239 288 307 282Q388 261 279 229Z',mint)
      +line('M48 322Q192 300 288 351M571 320Q433 305 332 349',berry,3)
      +path('M117 260L98 368L124 351L139 374L145 258Z',coral,ink,4)
      +at(189,244,group('j-bob',folded()),.46));
  }
  // Four stops along the valley, from the first cabin to the observatory.
  function skyline(i) {
    const shore='#13102c', windowLight='#ffc37c';
    const hill=path('M0 168Q281 221 562 211T960 209T1600 162V266H0Z',shore);
    const water=box(0,218,1600,50,'#24213f')+veil(.57,glints(0,220,1576,'#656083',60));
    const lanterns=(n)=>times(n,k=>box(k*23,0,10,17,k%3?windowLight:blue,2));
    if(i===0) {
      const cottage=path('M-62 0V-49L0-85L63-49V0Z',shore)+box(28,-95,16,45,shore)
        +line('M-72-45L0-87L72-46','#70678e',8)+at(-39,-42,lanterns(4))
        +group('j-steam',line('M39-100q24-18 0-28t-3-31','#beb3c8',6));
      return hill+grove(0,206,14,shore)+at(368,209,cottage,.94)+grove(1230,200,18,shore,1.05);
    }
    if(i===1) {
      const lighthouse=path('M-28 0L-16-114H16L28 0Z',shore)+box(-15,-142,30,27,windowLight)
        +path('M-27-141L0-165L27-141Z',shore)+line('M-24-114H24M0-164V-174',shore,7)
        +box(-4,-64,8,13,windowLight,3)
        +group('j-glints',path('M-15-139L-378-220V-63L-15-118Z','#ffde9929'));
      return hill+at(1298,197,lighthouse)+water+group('j-glints',glints(1250,220,68,'#b67b6e',7));
    }
    if(i===2) {
      return at(178,213,tower(shore),.73)+hill+water
        +times(11,k=>at(k*156,203,path('M0 56V0H156V56H142Q111-14 14 56Z',shore)
          +line('M0 0V-20',shore,6)+dot(0,-22,5,windowLight)));
    }
    const dome=path('M-91 0V-68H-64A64 64 0 0 1 64-68H91V0Z',shore)
      +at(12,-112,box(0,-9,95,20,shore)+box(82,-17,13,37,shore),1,-30)
      +line('M-76-68H76M-30-68Q-29-119 0-131',blue,6)+at(-64,-49,lanterns(6));
    return hill+at(1185,211,dome)+grove(1320,200,16,shore,.8)+grove(14,206,18,shore);
  }
  function guide() {
    const head=$('.guide__head');
    const book=mount(head,'j-book',observatory());
    const reels=all('[data-reel]');
    navigation(head,['Brain signals','Addiction','Schizophrenia','Treatment research'],i=>{
      const first=$('.reel__panel',reels[i]);
      const title=focusHeading(first);
      if(window.GuideReels?.goTo(first,false)) return;
      if(title) title.scrollIntoView({block:'center'});
    });
    follow(book);
    const constellations=[
      'M30 79L80 50 130 62 181 29 221 66 302 74 271 106 164 129 80 119 30 79',
      'M10 98L62 92 96 47 142 122 173 17 206 106 237 78 312 77',
      'M25 121L46 42 122 84 167 133 225 91 276 31 299 128',
      'M25 132L118 122 156 59 203 116 275 95 298 42 211 21 156 59'
    ];
    // The four settings follow the same horizon. Change scale and move
    // the moon as we pass from the laboratory to the city and the clinic.
    reels.forEach((reel,i)=>{
      const colors=['#34365e','#5c344f','#3c365c','#224359'];
      const city=i>=2;
      const land=city?at(-100,0,street(0,216,21,colors[i]),1.08):at(-100,55,peaks(colors[i],'#585679'),1.16);
      const sky=backdrop($('.reel__pin',reel),'j-night j-night--'+i,
        frame(1600,880,veil(.45,stars(1600,780,105))+group('j-pattern',
          at(1184,8,line(constellations[i],cream,1.5)
            +constellations[i].match(/\d+ \d+/g).map(pair=>dot(...pair.split(' '),4,cream)).join(''),.82)),'j-stars')
        +frame(1600,260,group('j-crossing',disc(1316,153,49,i===1?'#e98778':'#f3c488'))
          +group('j-ranges',land)+skyline(i),'j-pan'));
      $('.j-pan',sky).setAttribute('preserveAspectRatio','none');
      const moon=$('.j-crossing',sky), ranges=$('.j-ranges',sky), starsGroup=$('.j-pattern',sky);
      follow(reel,(_,u)=>{
        shift(moon,-990*u,-58*Math.sin(Math.PI*u));
        shift(ranges,54-136*u);
        shift(starsGroup,-860*u);
      });
    });
  }


  // Paris and Geneva, seen through the train window.
  function tower(c){
    return path('M-80 0Q-25-61-12-197H-18V-211H-7L0-250L7-211H18V-197H12Q25-61 80 0H44C36-50-36-50-44 0ZM-16-69H16L0-156Z',c)
      +line('M-50-53H50M-30-102H30',c,10)+line('M0-231V-259',c,4)+dot(0,-259,3,gold);
  }
  function street(x,y,count,c){
    return times(count,i=>{
      const h=47+i*19%59;
      return at(x+i*88,y,box(-2,-h,90,h+4,i%2?c:ink)
        +path(`M-7 ${-h}l13-26h60l25 26Z`,i%3?blue:c)
        +box(47,-h-38,10,19,c)+box(10,-h-16,15,12,ink,3)
        +times(6,j=>box(9+(j%3)*26,-h+6+24*Math.floor(j/3),11,16,(j+i*3)%4?c:gold,2)));
    });
  }
  const boatHouse = box(-72,-55,142,54,'#ec9376',3,ink)
    +path('M-82-54L-45-83H60L83-54Z',ink)+box(-28,-89,28,37,cream,2,ink)
    +times(5,i=>box(-60+i*26,-42,18,24,ink,3))
    +path('M-104-9H106L86 13H-77Z',coral,ink)+line('M-80 1H88',cream,3);
  function railway() {
    const section=$('#path'), head=$('.path__head',section);
    const city=street(-18,238,5,'#4e406b')+at(145,234,tower(ink),.8)
      +path('M-10 220Q233 188 384 222L455 242H-10Z',ink);
    const lake=path('M310 237L487 122L529 166L618 78L771 206V245Z','#716c9a')
      +path('M443 151L487 122L529 166L618 78L718 162L650 126L660 151L614 96L604 126L589 118L533 188L488 137Z','#ffdebe')
      +path('M264 233Q391 180 494 214T762 173V261H257Z',blue)
      +grove(534,228,16,'#3f345e',.69)
      +path('M376 223Q549 248 763 216V296H313Z','#6898aa')
      +glints(390,227,320,'#a8c9cd',18)
      +group('j-jet',path('M504 229Q501 114 489 71Q517 80 527 223Q516 174 512 162L515 229Z',cream)
        +line('M536 208Q535 138 513 85M487 117Q496 169 494 189',cream,2));
    const arches=times(8,i=>at(i*94-6,275,path('M0 74V0H94V74H82V48A35 35 0 0 0 12 48V74Z',ink)))
      +line('M-10 273H760',ink,13)+line('M0 270H760',gold,2);
    const trip = frame(740,336,
      veil(.74,stars(732,134,40))+disc(334,142,89,gold)+at(216,122,cloud('#f79779'),1.05)
      +at(555,38,birds(cream),.9)+lake+city
      +at(389,246,group('j-bob',folded()),.42)
      +group('j-express',at(0,273,train(),.81))+arches
      +path('M0 286Q152 310 308 309T740 279V340H0Z','#35204e')
      +grove(547,335,11,ink,.91)+grove(0,341,6,ink,.8));
    const art=mount(head,'j-rail',trip);
    const trainGroup=$('.j-express',art);
    backdrop(section,'j-path-sky',frame(1600,420,veil(.47,stars(1600,420,70)),'j-sky')
      +frame(1600,260,veil(.51,peaks('#674e80','#bb7991'))+grove(902,220,35,'#382955',1.33)
        +path('M0 125Q413 235 905 221T1600 162V264H0Z','#241e42')
        +path('M0 169Q400 264 875 245T1600 202V264H0Z','#f6efe2'),'j-pan'));
    const stops = all('.stop',section);
    const stations = navigation(head,stops.map(s=>$('.stop__when',s).textContent.slice(0,4)),i=>{
      const stop=stops[i];
      focusHeading(stop);
      jump(scrollY+stop.getBoundingClientRect().top-innerHeight*.28);
    });
    stations.setAttribute('role','group');
    stations.setAttribute('aria-label','Go to a stage of my research');
    const buttons=all('button',stations);
    let last=-1;
    follow(section,(p)=>{
      const positions=stops.map(stop=>stop.getBoundingClientRect().top/innerHeight);
      const n=positions.reduce((best,y,i)=>y<=.33?i:best,0);
      if (last!==n){
        stops.forEach((s,i)=>{
          s.classList.toggle('j-here',i===n);
          if(i===n) buttons[i].setAttribute('aria-current','step');
          else buttons[i].removeAttribute('aria-current');
        });
        last=n;
      }
      shift(trainGroup,-144+970*p);
    });
  }
  const lamp=at(505,220,
    path('M-6 7L42-110L-42-193', 'none', ink,16)
    +line('M-6 7L42-110L-42-193',mint,6)+dot(42,-110,13,coral,ink,4)
    +box(-42,-6,82,17,pine,7,ink,4)
    +at(-40,-194,group('j-shade',path('M-44 74L-90 200H91L46 74Z','#ffea965f')+dot(0,65,21,cream,ink)
      +box(-15,-12,30,31,coral,7,ink)+path('M-54 70L-34 25Q-26 6 0 7Q28 4 35 25L54 70Z',pine,ink,4)
      +line('M-28 48L-20 30',mint,6)+box(-59,65,119,12,coral,4,ink)),1,29));
  const coffee = at(84,224,
    group('j-steam',line('M-14-79C-44-117-6-117-18-149M9-83C-15-117 25-128 8-171',cream,6))
    +dot(-42,-43,26,'none',ink,13)+dot(-42,-43,26,'none',gold,6)
    +path('M-45-70H44L37-14Q31 9-22 0Q-37-4-38-18Z',gold,ink,4)
    +oval(0,-68,44,8,ink)+oval(0,-66,36,4,berry)+line('M-29-53L-26-30',cream,6));
  function typewriter(){
    const carriage=box(-133,-35,266,25,ink,9)
      +box(-108,-46,216,40,pine,10,ink,5)
      +line('M100-27H127L138-69',ink,6)+box(115,-77,43,12,coral,6,ink)
      +group('j-page',path('M-82 1L-94-138H92L79 1Z',cream,ink,4)
        +box(-73,-119,79,8,ink)+times(4,i=>box(-70,-95+i*12,i===3?54:88,4,blue))
        +line('M-63-33L-33-46L-20-32L-1-42L13-37L38-57L57-42',berry,4)
        +`<text class="j-total" x="48" y="-80" text-anchor="middle" fill="${pine}" font-family="var(--f-display)" font-weight="650" font-size="46"></text>`)
      +box(-112,-12,224,18,ink,5);
    return frame(600,288,disc(263,133,98,'#ffdb95')+oval(311,238,275,17,'#e1ba91')
      +at(24,22,lamp)+at(3,10,coffee)+at(413,239,books([berry,pine,blue]),.86)
      +at(255,154,group('j-carriage',carriage)
        +path('M-115-16H114L140 62Q148 89 116 89H-120Q-147 89-141 62Z',coral,ink,5)
        +path('M-96 12H97L115 54H-111Z',ink)+dot(0,-5,13,ink)+dot(0,-5,6,gold)
        +times(21,i=>dot(-83+i%7*27+Math.floor(i/7)*3,16+Math.floor(i/7)*17,6,i===13?gold:cream))
        +box(-66,60,134,15,ink,5)+line('M-53 64H42',berry,3))
      +at(364,266,path('M0 0L28-9H177V9H28Z',gold,ink)+box(159,-9,24,18,coral,2,ink)+line('M12 0H0M33-3H151',ink,2),.84,-5));
  }
  function display(){
    const scope = box(-159,-111,319,222,pine,24,ink,6)
      +box(-155,-107,289,204,mint,21,ink,4)+box(-136,-90,213,167,ink,17,ink,4)
      +times(7,i=>line(`M-122 ${-73+i*21}h184`,blue,1))
      +times(9,i=>line(`M${-114+i*21}-78V65`,blue,1))
      +dot(106,-59,18,gold,ink,4)+line('M106-59l8-8',ink,4)
      +dot(106,-12,16,coral,ink,4)+line('M106-12v-8',ink,4)
      +times(5,i=>line(`M92 ${19+i*9}h25`,ink,4))
      +times(3,i=>box(-119+15*i,83,9,7,[pine,berry,gold][i],2))
      +path('M-129-63Q-129-81-111-82H-66L-119 60Q-129 59-129 47Z','#92d7ee1a')
      +`<g class="j-output"></g>`+group('j-scan',line('M-123-71h185',cream,2));
    return frame(600,305,
      disc(338,145,116,'#ffdd9f')+oval(294,263,280,18,'#de8f94')
      +line('M199 231C148 269 4 307 57 173S93 161 108 208M388 202C610 237 468 296 411 278S296 248 347 226',ink,6)
      +at(93,187,group('j-plant',sprout('#70b2a1',pine))+pot,.96)
      +at(296,131,scope)
      +path('M148 221H400L372 274H87Z',cream,ink,5)+path('M88 275H372L401 223V240L373 288H87Z',pine,ink,4)
      +times(28,i=>box(151+i%10*23-Math.floor(i/10)*15,229+Math.floor(i/10)*14,18,9,i%9===1?coral:blue,2,ink,2))
      +at(465,260,path('M-37 0Q-34-47 8-45Q36-42 38 0Z',cream,ink,4)+line('M-34-15L34-17M-3-42L-5-17',ink))
      +at(525,253,box(-24,-152,15,114,coral,1,ink)+at(21,-102,box(0,-72,13,125,gold,2,ink),1,12)
        +path('M-42-92H40L31 11H-33Z',blue,ink,4)+line('M-25-79L-20-18',mint,5)));
  }
  function studio(){
    const papers=$('#papers'), tools=$('#tools');
    const press=mount($('.papers__head'),'j-press',typewriter());
    const total=$('.j-total',press);
    function print() {
      total.textContent=all('.paper:not([hidden])',papers).length;
      if(!motion.matches) $('.j-page',press).animate([{transform:'translateY(38px)'},{transform:'translateY(0)'}],{duration:420,easing:'steps(6)'});
    }
    $('.filters').addEventListener('click',()=>queueMicrotask(print));
    total.textContent=all('.paper',papers).length;
    follow(press);
    const computer=mount($('.tools__head'),'j-desk',display());
    const wave=$('.j-output',computer);
    const outputs=[
      line('M-123 33q13-20 18-9t9-6q7-94 17-44q8 45 14 29t11 9q7 3 12-24t10-4q10 43 21 33t15 8q5 1 11-71q8-30 13 19T48 7L61 5',mint,4),
      times(4,i=>at(-124,-55+32*i,line(`M0 4h${20+i*24}l6 10 5-28 6 23 7-5h${136-i*24}`,i===1?coral:gold,3))),
      times(2,i=>at(i?-77:11,i?-30:18,line('M-37 14Q-24 47-8 9',i?mint:gold)+oval(0,0,31,17,i?mint:gold)+dot(26,-9,13,i?mint:gold)+dot(23,-22,7,coral)+dot(32,-12,3,ink)+box(-40,-34,86,67,'none',4,cream,2),.92,i?-11:13))
    ];
    const row=navigation($('.tools__head'),['Signal','Spikes','Tracking'],show);
    row.setAttribute('role','group');
    row.setAttribute('aria-label','Show an illustrative recording on the monitor');
    function show(i){
      wave.innerHTML=outputs[i];
      all('button',row).forEach((el,j)=>el.setAttribute('aria-pressed',j===i));
    }
    show(0);
    all('.card a',tools).slice(0,3).forEach((el,i)=>{
      el.addEventListener('pointerenter',()=>show(i));
      el.addEventListener('focus',()=>show(i));
    });
    follow(computer);
    const rowOfBooks = times(56,i=>{
      const h=40+(57*i)%62;
      return at(i*29,159,box(0,-h,28,h,[pine,berry,blue,coral,'#e1a46b'][i%5],4,ink,3)
        +line(`M6 ${-h+12}h15M6 -11h15`,cream,3)
        +(i%3?line(`M13 ${-h+22}v${h-40}`,ink,3):dot(14,-h*.5,6,gold)),1,i%12===2?-6:0);
    });
    backdrop(papers,'j-library',frame(1600,170,rowOfBooks+box(0,158,1600,12,ink),'j-pan'));
    backdrop(tools,'j-plugs',frame(1600,150,
      times(4,i=>at(0,i*16,line('M-20 8C403 13 454 173 901 71S1223 150 1625 42',[berry,pine,blue,coral][i],7)))
      +at(865,104,box(-60,-14,116,29,ink,5)+box(-42,-10,28,21,mint,2)+line('M-3-10V10M8-10V10M19-10V10',gold,4),1,-11),'j-pan'));
  }


  function destination(){
    const about=$('#about');
    const lights=frame(1600,260,at(18,96,cloud('#ffd8b3'),1.6)+disc(1052,166,91,'#ffc4a0')
      +at(1146,113,birds(ink),1.2)+at(150,238,tower('#625380'),.83)
      +at(-35,34,street(0,218,23,'#4e406b'),.89)
      +path('M0 208Q425 197 726 225T1600 183V268H0Z',night)
      +group('j-post',at(0,112,swift(),.89)),'j-pan');
    const rooftops=backdrop(about,'j-roofs',lights);
    backdrop($('.about__portrait'),'j-studio',frame(560,560,
      disc(262,227,190,'#f8cb90')+at(461,305,group('j-plant',sprout('#509889',pine)),1.24,13)
      +at(81,372,sprout('#609c8c',pine),1.4,-12)+at(453,413,books([berry,pine,coral]),.59,-8)));
    const post=$('.j-post',rooftops);
    follow(about,p=>shift(post,330+730*p,-45*Math.sin(Math.PI*p)));
    const paris=$('#paris');
    const place=backdrop($('.place__stage'),'j-seine',
      frame(1600,420,veil(.56,stars(1600,420,77)),'j-sky')
      +frame(1600,292,disc(701,128,56,'#ffa568')
        +at(513,205,tower('#7c6989'),.74)+at(-3,100,street(0,190,36,'#41375d'),.56)
        +box(0,207,1600,97,'#2c365a')+group('j-glints',glints(0,223,1600,'#616693',70)
          +glints(649,214,106,'#edac83',14))
        +group('j-launch',at(0,260,boatHouse,.78))
        +path('M0 236Q342 299 739 280T1600 240V294H0Z','#10102b'),'j-pan'));
    const ferry=$('.j-launch',place);
    follow(paris,(_,u)=>{
      shift(ferry,581+431*u);
      if(!document.documentElement.classList.contains('motion')) return;
      const map=u>.54 ? 1 : 0;
      nav.children[map].setAttribute('aria-current','step');
      nav.children[1-map].removeAttribute('aria-current');
    });
    const nav=navigation($('.place__text'),['Paris','The neighbourhood'],i=>{
      const pin=window.ScrollTrigger?.getAll().find(entry=>entry.trigger===$('.place__stage'));
      if (pin) jump(pin.start+(i ? .98 : .37)*(pin.end-pin.start));
      else all('.place__map')[i].scrollIntoView({block:'center'});
    });
    nav.setAttribute('aria-label','View a map');
    nav.setAttribute('role','group');
    const faculty=$('#faculty');
    const sky=backdrop(faculty,'j-campus',
      frame(1600,520,group('j-drift',at(1294,134,cloud(cream),1.35)+at(92,443,cloud(cream),1.68)
        +at(892,346,cloud(cream),1.2))+at(1106,292,birds(ink),1.65)
        +group('j-post',at(32,219,swift(true),.9)),'j-sky')
      +frame(1600,254,times(23,i=>at(4+75*i,267,group('j-plant',
        sprout('#5a9582','#2a715b')+at(-47,-151,times(5,j=>at(0,0,oval(0,15,12,16,[cream,coral,gold][i%3]),1,j*72))
          +dot(0,0,9,ink))),.44+(i%7)*.105,i*27%62-18))
        +path('M0 122Q607 295 1020 206T1600 171V260H0Z','#ff9970'),'j-pan'));
    const bird=$('.j-post',sky);
    follow(faculty,p=>shift(bird,916+481*p,-117*p));
    const contact=$('#contact');
    const goodbye=mount(contact,'j-goodbye',frame(1600,388,
      disc(1047,200,119,'#ffde8a')+at(72,134,cloud('#ffbc82'),1.5)
      +at(1283,136,cloud('#ffce8b'),1.78)+at(1167,100,birds(ink),1.18)
      +at(0,140,peaks('#ad5366','#ffb881'))
      +at(0,103,street(-44,211,20,'#534066'))+at(474,318,tower(ink),1.02)
      +path('M0 283Q328 314 631 298T1600 289V400H0Z',pine)
      +group('j-glints',glints(71,314,1414,'#67ad99',42)+glints(981,309,122,'#fdd796',15))
      +group('j-arrival',at(0,350,group('j-bob',folded()),1.2))
      +path('M0 301Q262 398 740 370T1600 294V400H0Z',ink)
      +`<path d="M78 104C251 45 259 208 493 159S776 18 928 94" stroke="${cream}" stroke-width="4" stroke-dasharray="6 14" fill="none"/>`
      +at(966,107,group('j-bob',swift(true)),1.48,-9),'j-pan'));
    $('.foot',contact).before(goodbye);
    const littleBoat=$('.j-arrival',goodbye);
    follow(contact,p=>shift(littleBoat,530+602*p));
  }

  // One stop per existing contents link. Each leg uses its own length so
  // a long section with many figures has the same space on the route.
  function readingRoute() {
    const menu=$('#entry > nav');
    if (!menu) return;
    const links=all('a[href^="#"]',menu).filter(a=>document.getElementById(a.hash.slice(1)));
    if (!links.length) return;
    const stops=links.map(a=>document.getElementById(a.hash.slice(1)));
    const rail=document.createElement('details');
    rail.className='reading-route';
    rail.hidden=true;
    rail.innerHTML=`<summary><span class="reading-route__title"></span>
      <span class="reading-route__rail" aria-hidden="true">${times(links.length,i=>`<i style="left:${100*i/links.length}%"></i>`)}
        <span class="reading-route__car">${frame(300,60,at(2,54,train()))}</span>
      </span><span class="reading-route__toggle">Sections</span></summary>`;
    const nav=document.createElement('nav');
    nav.setAttribute('aria-label','Jump to an article section');
    const options=links.map(link=>nav.appendChild(link.cloneNode(true)));
    rail.append(nav);
    menu.after(rail);
    const title=$('.reading-route__title',rail), car=$('.reading-route__car',rail);
    let last=-1;
    follow($('#entry'),()=>{
      const y=menu.getBoundingClientRect().bottom;
      if (y>0) {
        if (!rail.hidden) rail.hidden=true;
        if (rail.open) rail.open=false;
        return;
      }
      if (rail.hidden) rail.hidden=false;
      const top=stops.map(el=>el.getBoundingClientRect().top);
      top.push($('.j-close').getBoundingClientRect().top);
      const mark=innerHeight*.21;
      const i=options.reduce((n,_,index)=>top[index]<=mark ? index : n,0);
      if (i!==last) {
        title.textContent=links[i].textContent;
        options[last]?.removeAttribute('aria-current');
        options[i].setAttribute('aria-current','location');
        last=i;
      }
      const traveled=motion.matches || document.body.classList.contains('paused') ? 0
        : clamp((mark-top[i])/Math.max(1,top[i+1]-top[i]));
      car.style.left=(100*(i+traveled)/links.length)+'%';
    });
    rail.addEventListener('keydown',e=>{
      if(e.key==='Escape'){
        rail.open=false;
        $('summary',rail).focus();
      }
    });
    nav.addEventListener('click',e=>{
      if(e.target.closest('a')) rail.open=false;
    });
    document.addEventListener('pointerdown',e=>{
      if(rail.open && !rail.contains(e.target)) rail.open=false;
    });
    rail.addEventListener('focusout',e=>{
      if(e.relatedTarget && !rail.contains(e.relatedTarget)) rail.open=false;
    });
    $('#pause')?.addEventListener('click',schedule);
  }


  // Each cover opens on its own panorama, which returns at dusk.
  function notebooks(){
    const library=$('.library');
    const hero=library?$('main > header'):$('.opening');
    if (!hero) return;
    const mode=['company','desire','alcohol','smarter'].find(s=>document.body.classList.contains(s))||'empathy';
    const banners = {
      company:()=>street(-12,176,20,'#494369')+times(7,i=>at(37+i*277,174,
        path('M-65 0V-45H65V0Z',gold,ink)+path('M-77-43L-60-77H60L77-43Z',cream,ink)
        +times(5,j=>path(`M${-70+j*29}-44l${15-j*6}-32h11l${-12+j*6} 32Z`,coral))
        +box(-14,-42,27,42,pine)+line('M-44-31v20M41-31v20',ink,3))),
      desire:()=>times(5,i=>line(`M0 ${40+i*18}q210-69 395 0t405 0t405 0t405 0`,berry,2))
        +times(18,i=>at(i*92+18,90+38*Math.sin(i*.72),group('j-bob',oval(0,0,13,9,ink)+line('M12 0V-54L48-61V-11',ink,6)+oval(36,-10,13,9,ink)),.65+i%3*.18,-14)),
      alcohol:()=>times(13,i=>at(75+i*125,191,
        path('M-10 0L-5-69L-40-95L-30-102L4-81L28-120L40-107L8-58L14 0Z',ink)
        +dot(-25,-99,47,pine)+dot(19,-103,54,pine)+dot(0,-131,49,'#497d62')
        +times(7,j=>dot(-49+j*15,-110+38*Math.sin(i+j*3.6),9,j%2?coral:gold,ink,2)),.65+(i%3)*.17)),
      smarter:()=>at(0,20,peaks('#727194',cream)) +box(0,151,1600,56,pine)+glints(47,159,1530,mint,26)
        +at(604,161,box(-27,-89,54,92,cream,2,ink)+box(-28,-57,56,22,coral)
          +box(-36,-108,72,22,gold,5,ink)+path('M-38-107L0-138L38-107Z',ink)),
      empathy:()=>times(8,i=>at(100+205*i,200,box(-32,-135,64,146,'#414461',5,ink)
        +line('M0-133V-191M-37-164H38',ink,5)
        +line('M0-162Q105-56 205-162',ink,3)
        +times(4,j=>box(-21+j%2*26,-111+Math.floor(j/2)*45,15,26,gold,2)))),
    };
    const scene=library?at(0,152,street(-15,45,20,blue))+at(594,164,tower(ink),.59):banners[mode]();
    const art=frame(1600,216,disc(950,119,72,gold)+at(195,75,cloud(cream),1.3)+at(1205,69,cloud(cream))
      +scene+path('M0 168Q485 127 813 175T1600 146V225H0Z',ink)
      +group('j-post',at(0,70,swift(true),.84)),'j-pan');
    const start=mount(hero,'j-cover',art,'afterend');
    const bird=$('.j-post',start);
    follow(start,p=>shift(bird,588+p*448,-16*Math.sin(p*7)));
    const end=$('.end');
    if(end){
      const dusk=mount(end,'j-close',frame(1600,220,veil(.65,stars(1600,164,50))
        +disc(820,129,68,'#ffdc9c')+veil(.84,scene)
        +path('M0 152Q387 216 723 173T1600 166V222H0Z','#323457')
        +group('j-return',at(0,165,train(),.68))+line('M0 167H1600',gold,4),'j-pan'),'beforebegin');
      const engine=$('.j-return',dusk);
      follow(dusk,p=>shift(engine,471+530*p));
      readingRoute();
    }
  }

  // A cut edge borrows its ink from the spread above it. This keeps the
  // silhouettes continuous at a pin boundary, including in reverse.
  function edges(){
    const shapes=[
      ['.j-river',night,'M0 0H1600V45Q1377 4 1202 39T706 27T125 60L0 41Z'],
      ['.j-tissue','#283138','M0 0H1600V12L1411 22 1376 12 1033 40 968 21 849 49 676 19 494 27 367 16 153 38 0 17Z'],
      ['.j-campus','#10102b','M0 0H1600V21Q1543 6 1490 22T1380 22T1270 22T1160 22T1050 22T940 22T830 22T720 22T610 22T500 22T390 22T280 22T170 22T60 22T-50 22Z']
    ];
    for(const [selector,c,d] of shapes){
      $(selector).insertAdjacentHTML('beforeend',frame(1600,88,path(d,c),'j-edge'));
    }
  }

  if ($('#main > .chapter')) {
    document.documentElement.classList.add('journey');
    firstLight();
    woodland();
    experiments();
    guide();
    railway();
    studio();
    destination();
    edges();
  } else notebooks();
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule);
  motion.addEventListener('change',schedule);
})();
