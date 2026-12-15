/* Original scenery for the field guide. Co-ordinates are local to each
 * scene. Isolate paint names so all the pictures can share one document. */
(() => {
  'use strict';
  const ink='#141129', gold='#ffc35b', paper='#fff0c8', coral='#fb7054', mint='#7ad4c1', teal='#227377';
  const path=(d,c='none',s='none',w=3)=>`<path d="${d}" fill="${c}" stroke="${s}" stroke-width="${w}"/>`;
  const line=(d,s=ink,w=3)=>path(d,'none',s,w);
  const rect=(x,y,w,h,c,r=0,s='none',b=3)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${s}" stroke-width="${b}"/>`;
  const dot=(x,y,r,c,s='none',b=3)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${s}" stroke-width="${b}"/>`;
  const oval=(x,y,w,h,c)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}"/>`;
  const at=(x,y,art,k=1,a=0)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${art}</g>`;
  const group=(cls,art)=>`<g class="${cls}">${art}</g>`;
  const count=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
  const word=(x,y,t,c=paper,size=23,anchor='middle')=>`<text x="${x}" y="${y}" fill="${c}" text-anchor="${anchor}" font-size="${size}" font-weight="680">${t}</text>`;
  const grad=(id,...stops)=>`<linearGradient id="${id}" x2="0" y2="1">${stops.map((c,i)=>`<stop offset="${i/(stops.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const paint=id=>'url(#'+id+')';
  const mouse=(x,y,w,cap=false,anchor=true)=>`<image ${anchor?'data-mouse-anchor=""':''} x="${x}" y="${y}" width="${w}" height="${w*.69}" href="./assets/img/night-mouse.svg?v=2${cap?'#captain':''}"/>`;
  const star=path('M0-15Q2-2 12 0Q2 2 0 15Q-2 2-12 0Q-2-2 0-15Z',paper);
  const skyDots=(w,h)=>count(55,i=>at((67+173*i)%w,(13+137*i*i+56*i)%h,i%9===1?star:dot(0,0,2.1,paper),.35+i%8*.1));
  const lamp=(x,y,r,c)=>dot(x,y,r*2.7,c+'18')+dot(x,y,1.58*r,c+'33')+dot(x,y,r,c);
  const pine=c=>path('M0-114L19-68L11-72L28-40L17-44L37-9H5V0H-5V-9H-37L-17-44L-28-40L-11-72L-19-68Z',c);
  const forest=(x,y,n,k,c)=>at(x,y,count(n,i=>at(i*33,0,pine(c),.41+(i*19%41)/46)),k);
  // A common valley, in different light at each stop.
  function valley(name,phase=0){
    const dusk=['#ed996e','#e66c85','#44afa8','#b16280'][phase];
    return `<defs>${grad(name+'sky','#26204a','#494479',dusk)}<clipPath id="${name}clip"><rect x="2" y="2" width="796" height="418" rx="68"/></clipPath></defs>
    <g clip-path="${paint(name+'clip')}">`+rect(0,0,800,420,paint(name+'sky'))+skyDots(800,262)
      +group('nl-moon',lamp(505,141,80,'#ffd484')+dot(505,141,76,paper))
      +path('M-16 327L128 156L208 228L356 95L414 169L457 143L547 240L679 97L835 294V428H-16Z','#62598a')
      +path('M65 226L128 156L187 209L147 194L126 220L111 195ZM237 202L356 95L414 169L457 143L503 192L459 169L427 195L357 138L371 180L331 153L320 181L305 169ZM589 195L679 97L784 230L677 142L672 170L649 151Z','#efb2ab')
      +path('M-2 259Q133 203 255 281L391 191L453 243L609 215L807 151V430H0Z','#373460')
      +forest(10,321,32,.82,'#272448')+rect(0,309,800,119,'#386077')
      +count(22,i=>rect(23+i*101%760,318+i*13%81,12+45*(i%4)/4,3,i%4?'#69a0ab':'#ffce87',2))
      +forest(0,413,6,1.46,ink)+forest(649,412,6,1.34,ink)+'</g>';
  }
  const clock=dot(0,0,54,ink,gold,5)+dot(0,0,44,paper)
    +count(12,i=>at(0,0,line('M0-39v6',ink,3),1,i*30))+line('M-19-13L0 0L21-21',ink,5)+dot(0,0,5,coral);
  const arch=path('M0 0V70H15V49C15 1 101 1 101 49V70H116V0Z','#324158',ink,3)
    +line('M5 64V48Q9 11 56 10Q105 10 110 50V64','#648285',4);
  function platform(){
    return count(7,i=>at(i*112,395,arch,.98))+rect(0,377,800,27,'#633947',7,ink,4)
      +rect(1,370,798,15,'#dc875d',5,ink,3)+line('M5 374H793',paper,3)
      +count(18,i=>dot(i*44+22,395,3,gold))+line('M0 466H800',ink,9)+line('M2 464H798',gold,2);
  }
  function bell(x,y,s){
    return at(x,y,group('nl-bell',
      dot(0,54,10,'#b95537',ink,3)+dot(0,0,8,'#945048',ink)
      +path('M-32 48C-18 40-30 4 0 4S18 40 32 48Z',gold,ink,4)
      +path('M1 7C22 23 3 35 17 47H30Q24 38 22 22Q20 9 1 7','#d47630')
      +line('M-11 28Q-11 19-4 15',paper,6)+rect(-34,44,68,9,gold,5,ink)
      +group('nl-ringing',line('M-43 21l-17-11m15 25h-22M43 21l17-11M45 35h22',paper,6))),s);
  }
  function station(id) {
    const meet=id==='meet',na=id==='lc';
    const signal=at(710,373,rect(-8,-316,16,317,teal,4,ink,4)
      +rect(-18,-110,36,110,teal,5,ink,4)+rect(-29,-18,58,18,gold,4,ink)
      +path('M-7-240Q-27-282-84-290H-7Z','none',ink,8)+line('M0-300H-125',ink,13)
      +line('M0-300H-125',gold,4)+line('M-102-300v22',ink,7)
      +at(0,-306,clock,.75)+bell(-102,-278,1.27)
      +(!meet&&!na?line('M-8-182H-145Q-158-182-164-168',ink,22)
        +line('M-8-182H-145Q-158-182-164-168','#bb805e',14)
        +line('M-8-186H-144',gold,3)+at(-165,-168,rect(-15,-8,30,16,gold,5,ink),1,22):''));
    const lampPost=line('M83 360V136M43 136H123',ink,12)+lamp(83,100,34,gold)
      +path('M52 78L83 50L114 78L103 134H63Z',paper,ink,6)+path('M42 77L83 39L124 77Z',teal,ink,5)
      +line('M68 79l6 52M98 79l-6 52',ink,4)+rect(70,324,26,52,teal,3,ink);
    const bellTower=meet?at(-8,0,signal):signal;
    const visitor=at(602,281,group('nl-visitor',
      line('M-6 10v5h5m8-6v6h6',gold,3)
      +path('M-6 11Q-39 21-60-8L-26-5Q-44-31-15-30Q12-53 21-26L39-19L20-10Q11 20-6 11Z',coral,ink,4)
      +path('M-21-3Q-6-4 9-22L19-10Q9 15-6 11Z',paper)
      +path('M20-26L39-19L20-10Z',gold,ink,2)
      +group('nl-wing',path('M-7-8Q-15-46-50-47Q-39-5-7-8Z',gold,ink,3)
        +line('M-20-18L-38-37M-26-17L-37-28','#cc6139',2))
      +dot(8,-26,5,ink)+dot(10,-27,1.8,paper)),1.20);
    const perch=line('M563 299H705',ink,13)+line('M563 296H705',gold,4)
      +line('M624 306L696 354',ink,10);
    return valley(id,({meet:0,rpe:0,value:1,lc:2})[id])+lampPost+bellTower+platform()
      +group('nl-shadow',oval(343,368,211,12,'#161329a0'))
      +group('nl-actor',mouse(meet?53:139,meet?7:87,meet?541:415,na,!meet))
      +group('nl-air',line('M550 214q-37-15-48 2t-21-3M558 229q-29 1-47 20m34-15-12 22',paper,5))
      +group('nl-drop',path('M0-19Q-20 1-10 11Q0 22 10 11Q20 0 0-19Z','#ffa136',ink,3)+dot(-4,3,4,paper))
      +(na?perch+visitor:'')+group('nl-missing',
        `<path d="M0-22Q-27 4-11 16Q0 25 11 16Q27 4 0-22Z" fill="${ink}" stroke="${paper}" stroke-width="3" stroke-dasharray="4 5"/>`
        +line('M-17 18L18-15',coral,5))
      +group('nl-feast',count(5,i=>group('nl-mote',i%2?star:
        path('M0 13C-31-5-9-24 0-10C9-24 31-5 0 13Z','#ff737a',ink,2))));
  }
  // Four station façades share a platform at y=0. Their drawings and
  // name boards are children of the same link, so both are tappable.
  function depot(i){
    const trim=['#ffd072','#d9bdff','#91e4cc','#ff9678'][i];
    const stone=['#ba6045','#6a578f','#297879','#b54f52'][i];
    const shade=['#733c49','#493e73','#22475b','#71374e'][i];
    const glass=['#ffac4f','#b7c8ff','#81d8df','#ffa66d'][i];
    const lit='nlGlass'+i;
    const light=paint(lit);
    const edge=(d,c=trim)=>path(d,c,ink,5);
    const wall=(x,y,w,h,c=stone)=>rect(x,y,w,h,c,3,ink,5);
    const lampPost=(x,y)=>at(x,y,line('M0 0V-72',ink,10)+line('M0 0V-72',trim,4)
      +rect(-9,-17,18,18,shade,2,ink)+group('nl-lantern',lamp(0,-81,14,gold))
      +edge('M-13-93H13L8-67H-8Z',paper)+edge('M-17-93L0-108L17-93Z'));
    const windowAt=(x,y,w=30,h=42)=>at(x,y,
      rect(-w/2,-h,w,h,light,4,ink,5)+line(`M0 0V${-h}M${-w/2} ${-h*.58}h${w}`,shade,3)
      +line(`M${-w/2-3} 2h${w+6}`,trim,4));
    const door=x=>at(x,0,wall(-20,-59,40,59,shade)
      +rect(-14,-52,28,30,light,2,ink,3)+line('M0-51V-22',ink,3)+dot(11,-12,3,trim));
    const seat=at(0,-1,line('M-24 0v-22m48 22v-22',ink,6)
      +rect(-34,-30,68,10,'#da8562',3,ink,3)+rect(-36,-17,72,8,trim,2,ink,3));
    const canopy=(x,y,w)=>at(x,y,edge(`M0 0L13-24H${w-13}L${w} 0Z`,shade)
      +line(`M11-17H${w-11}`,trim,4)+rect(0,-4,w,10,trim,3,ink));
    const platform=path('M-204 0H204L184 18H-178Z',shade,ink,4)
      +rect(-202,-5,404,13,trim,5,ink,4)+line('M-196-1H196',paper,3)
      +count(6,k=>line(`M${-149+k*59} 12h28`,ink,3));
    const trees=forest(-182,0,7,.83,'#2d294e')+forest(54,0,7,.81,'#2d294e');
    let building;
    if(i===0){
      // A fanlight in gilded ribs, with the same star as the dopamine drawing.
      const fan=edge('M-85-67A85 85 0 0 1 85-67Z',shade)
        +path('M-73-68A73 73 0 0 1 73-68Z',light,trim,4)
        +count(7,k=>at(0,-68,line('M0-23V-72',shade,4),1,k*22.5-67.5))
        +path('M-40-68A40 40 0 0 1 40-68',shade,ink,4)
        +group('nl-beacon',at(0,-89,glyph(0),1.37))
        +line('M-87-75A87 87 0 0 1 87-75',trim,5);
      const wing=wall(-37,-83,74,83)+edge('M-45-84L-26-112H25L45-84Z',shade)
        +line('M-39-85H39',trim,6)+windowAt(0,-17,39,45);
      building=lampPost(-179,0)+lampPost(179,0)+at(-106,0,wing)+at(106,0,wing)
        +wall(-82,-72,164,72)+fan+door(-48)+door(0)+door(48)
        +rect(-96,-74,192,21,shade,6,ink,5)+count(9,k=>
          `<circle class="nl-bulb" cx="${k*21-84}" cy="-64" r="5.5" fill="#fff3bc" style="animation-delay:${k*.1}s"/>`)
        +line('M0-154v-17',trim,5)+group('nl-beacon',lamp(0,-171,8,gold)+at(0,-171,star,1.3));
    }else if(i===1){
      // Rain under the eaves. One warm waiting room stays lit.
      const rain=count(6,k=>`<path class="nl-rain" d="M${42+22*k} ${-127+8*(k%2)}l-6 15" stroke="#90d5ff" stroke-width="5" style="animation-delay:-${.13*k}s"/>`);
      const cloud=edge('M27-141Q11-154 25-164Q31-172 53-167Q72-205 101-179Q130-193 139-167Q179-171 172-142Z','#9488bd')
        +line('M38-158Q49-164 63-158Q77-187 94-176','#e9d8fa',5);
      building=rain+cloud+wall(-120,-78,244,78,shade)
        +windowAt(59,-27,46,32)+windowAt(103,-27,23,32)
        +canopy(-37,-66,188)+line('M136-60V-6M6-60H136L116-43',ink,6)
        +wall(-128,-91,128,91)+edge('M-131-88L-66-158L4-88Z')
        +wall(-119,-146,22,44,shade)
        +edge('M-151-85L-67-174L18-86L4-75L-67-145L-136-75Z',shade)
        +line('M-149-85L-67-172L18-86',trim,6)
        +dot(-67,-105,18,ink)+group('nl-hearth',dot(-67,-105,12,gold))
        +line('M-67-118V-92M-80-105H-54',shade,4)
        +door(-65)+windowAt(-108,-22,19,33)+windowAt(-24,-22,19,33)
        +at(78,0,seat)+lampPost(-172,0);
    }else if(i===2){
      const dial=dot(0,0,39,ink,trim,4)+dot(0,0,31,paper)
        +count(12,k=>at(0,0,line('M0-27v4',ink,3),1,k*30))
        +line('M-14-9L0 0',ink,6)+group('nl-hand',line('M0 4V-24',ink,4))+dot(0,0,5,coral);
      building=wall(-132,-66,264,66,shade)+windowAt(-92,-12,45,46)+windowAt(90,-12,45,46)
        +canopy(-160,-65,320)+line('M-145-58V-3M145-58V-3M-145-40L-124-60M145-40L124-60',trim,6)
        +wall(-47,-145,94,145)+door(0)+at(0,-106,dial)
        +edge('M-61-147L-36-168L0-187L36-168L61-147Z',shade)
        +line('M-56-146H56M-35-146l35-39 35 39',trim,5)+dot(0,-188,6,trim)
        +line('M-45-64H45',trim,6)+lampPost(182,0)+at(-96,-1,seat,.93);
    }else{
      // The semaphore rises at the junction with the route home.
      const signal=line('M0 0V-139',ink,15)+line('M0 0V-139',paper,6)
        +rect(-16,-152,32,63,ink,13,trim,4)+dot(0,-135,9,coral)+dot(0,-106,8,'#39736e')
        +group('nl-arm',rect(-8,-130,77,18,coral,3,ink,5)+rect(42,-129,12,16,paper)+dot(0,-121,5,ink));
      building=at(-165,0,signal)+wall(-60,-85,192,85)+door(36)
        +windowAt(-22,-17)+windowAt(97,-17)+wall(-81,-128,231,69,shade)
        +count(6,k=>windowAt(-54+k*36,-78,27,34))
        +line('M-87-61H156',trim,7)+wall(96,-163,23,40,shade)
        +edge('M-103-125L-66-161H130L165-125Z',stone)
        +line('M-95-124H160M-69-157H129',trim,5)
        +line('M-114-2L-64-58M-100-2L-50-58',ink,6)
        +count(5,k=>line(`M${-118+k*10} ${-6-k*11}h22`,trim,4))
        +group('nl-beacon',lamp(37,-165,9,coral)+dot(37,-165,5,paper));
    }
    return `<svg class="nl-depot" viewBox="-212 -205 424 226" aria-hidden="true" focusable="false">
      <defs>${grad(lit,paper,glass)}</defs>${trees+building+platform}</svg>`;
  }

  // The mountains and their reflection share the inner edge of the track.
  function lake(loop){
    const ridge=path('M15 338L164 229L211 268L343 169L430 264L477 232L510 266L649 175L797 301L860 257L940 331V380H15Z','#705d87')
      +path('M248 240L343 169L414 246L338 197L357 236L316 204L299 226L296 211ZM549 241L649 175L736 250L657 207L668 238L631 206L616 229L607 216Z','#ffd4b1')
      +path('M15 295L194 310L296 256L430 303L479 283L559 304L701 248L802 285L940 246V382H15Z','#403763');
    const water=rect(0,329,960,230,paint('nlLake'))
      +path('M144 334L340 444L461 329ZM535 329L639 410L766 330Z','#7f6b8a55')
      +count(36,k=>rect(106+k*101%740,345+k*11%135,11+k%4*9,3,'#99c9d28c',2))
      +group('nl-glimmer',count(10,k=>{
        const w=104-7*k;
        return rect(484-w/2+17*Math.sin(2*k),335+12*k,w,5,k%3?'#ffc294':'#fff0c8',3);
      }));
    const island=path('M0 344Q143 318 345 358Q332 386 0 410Z','#22213e')
      +path('M625 375Q785 327 960 353V441Q829 419 625 375Z','#292447')
      +forest(76,353,9,.93,'#221f3e')+forest(667,361,8,1.02,'#27233f');
    return `<defs>${grad('nlAlps','#312b59','#956c83','#f39773')}${grad('nlLake','#568692','#35536f','#2b294d')}
      <clipPath id="nlLakeEdge"><path d="${loop}"/></clipPath></defs>`
      +`<g clip-path="url(#nlLakeEdge)">`+rect(0,130,960,214,paint('nlAlps'))+skyDots(960,292)
      +lamp(485,249,61,'#ffb869')+dot(485,249,56,paper)
      +ridge+water+island+'</g>';
  }


  // The locomotive has three coupled wheels. The link pin moves on
  // the same circle on all three, keeping the connecting rod level.
  function engine(){
    const wheel=dot(0,0,34,ink,paper,4)+dot(0,0,26,coral,ink,4)
      +count(8,i=>at(0,0,line('M0-7V-24','#87283b',5),1,i*45))+dot(0,0,10,gold,ink);
    return group('nl-steam',count(4,i=>dot(267-i*17,65-i*10,8+4*i,'#ffecdb')))
      +path('M27 105H147V206H27Z','#0a4149',ink,5)
      +group('nl-driver',mouse(-30,-4,210,true,false))
      +rect(136,102,167,84,teal,29,ink,6)+rect(156,115,123,9,mint,4)
      +path('M181 103V86Q201 60 221 86V103ZM253 104L242 58H289L279 104Z',coral,ink,5)
      +rect(237,49,56,16,gold,4,ink,5)
      +rect(21,124,132,62,teal,8,ink,5)+rect(12,117,148,15,gold,6,ink,5)
      +path('M22 135H145V169H22Z','#246071')+line('M39 142h89v21H39Z',gold,4)
      +line('M164 109v65m63-69v69',gold,8)+rect(277,101,32,79,'#854043',12,ink,6)
      +lamp(311,129,15,gold)+dot(311,129,10,paper)
      +path('M276 178H314L343 220H291Z',coral,ink,6)+line('M304 192l14 23M291 192l12 23',ink,5)
      +rect(4,173,316,22,coral,5,ink,6)+line('M9 177H310',gold,4)
      +count(3,i=>at(58+i*95,200,group('nl-wheel',wheel)))
      +group('nl-rod',line('M58 200H248',ink,16)+line('M58 200H248',gold,9)
        +count(3,i=>dot(58+i*95,200,7,paper,ink,3)));
  }
  function rail(){
    return count(7,i=>at(i*118,339,arch,1.03))+rect(-10,319,820,25,'#613344',4,ink,4)
      +count(25,i=>rect(i*33,305,23,22,'#bb6a4e',3,ink,3))+line('M-6 304H810',ink,12)+line('M-6 302H810',gold,5);
  }
  function descent(){
    return valley('brake',3)+at(11,10,forest(0,308,7,1.1,ink))
      +at(402,243,at(-402,-304,rail()),1,9)
      +at(523,258,line('M0 0V-211',ink,15)+rect(-30,-216,60,130,ink,28,gold,4)
        +group('nl-red',lamp(0,-181,19,'#ff7369'))+group('nl-green',lamp(0,-120,19,mint)))
      +at(523,222,rect(-59,-11,118,35,ink,8,gold)+word(0,14,'5-HT',paper,24))
      +group('nl-engine',`<g data-mouse-anchor="train">${engine()}</g>`);
  }
  function turn(node,distance) {
    const theta=distance/34;
    node.querySelectorAll('.nl-wheel').forEach(w=>w.setAttribute('transform',`rotate(${theta*180/Math.PI})`));
    node.querySelector('.nl-rod').setAttribute('transform',`translate(${15*Math.cos(theta)} ${15*Math.sin(theta)})`);
  }

  // The left side shows vesicle fusion. The right side changes with the
  // selected condition. The repeating paths describe flux, not affinity.
  function glyph(i){
    const c=[gold,'#ff9bba',mint][i];
    return [
      path('M0-12L4-4L12 0L4 4L0 12L-4 4L-12 0L-4-4Z',c,ink,2),
      path('M0 0C-22-9 5-23 0 0C12-22 24 6 0 0C23 13-9 23 0 0C-9 20-23-8 0 0Z',c,c,1)+dot(0,0,3,ink),
      path('M5-13L-11 2H-1L-5 13L11-2H2Z',c,ink,2)
    ][i];
  }
  function synapse(i,mode){
    const c=[gold,'#ff9bba',mint][i], dark=['#70434b','#65406b','#1c545d'][i];
    const label=['DAT','SERT','NET'][i],id='nl-'+label;
    const symbol=glyph(i);
    const mark=(x,y,k=1)=>at(x,y,symbol,k);
    const block=mode==='block', outward=['out','weak','mobilise'].includes(mode);
    const end=path('M-3-3H423V120Q404 163 295 155L167 164Q148 166 144 153C172 82 48 78 79 149Q79 169-2 137Z',paint(id),c,5);
    const receptor=path('M-13 22L-14 3Q-34-27-17-24Q0 3 17-24Q32-26 14 3L13 22Z',dark,c,4);
    const machine=path('M-6-12Q-28-39-34-14L-25 12L-35 24Q-17 42-7 14ZM6-12Q28-39 34-14L25 12L35 24Q17 42 7 14Z',c,ink,3)
      +line('M-23-8L-18 7M23-8L18 7',paper,3);
    const release='M111 115C127 165 80 182 92 214';
    const retrieval='M232 208Q297 223 297 155Q297 95 242 80Q217 72 192 73';
    const reverse=mode==='mobilise'?'M182 72C236 70 297 85 297 155Q297 223 232 208':'M248 113Q296 102 297 155Q297 223 232 208';
    // CSS offset-path uses absolute viewBox units for these SVG groups.
    function stream(d,n=2){
      return `<path d="${d}" fill="none" stroke="${c}" stroke-dasharray="3 7" opacity=".66" stroke-width="2.5"/>`
        +count(n,j=>`<g class="nl-particle" style="offset-path:path('${d}');offset-distance:${(j+.4)*100/n}%;animation-delay:-${(j+.4)*3.2/n}s">${symbol}</g>`);
    }
    return `<defs>${grad(id,dark,'#342b52',dark)}</defs>`+rect(0,0,420,300,'#18132e')+end
      +path('M0 251Q60 222 170 249T421 230V310H0Z',paint(id),c,5)
      +at(94,242,receptor,.85)+at(191,252,receptor,.86)+at(362,243,receptor,.86)
      +dot(185,72,48,ink,c,4)+dot(185,72,41,dark)
      +at(231,75,machine,.57,90)
      +mark(170,51,.7)+mark(197,51,.66)+mark(157,74,.64)
      +mark(172,94,.66)+mark(199,95,.68)
      +mark(94,131,.68)+mark(128,142,.75)+mark(103,155,.63)
      +at(297,155,machine)+stream(release)
      +(block?group('nl-bob',rect(266,169,61,24,coral,8,ink)+line('M281 181h31',paper,5)
        +mark(216,218)+mark(282,228)+mark(337,208)+mark(383,189)+mark(146,194))
        :stream(outward?reverse:retrieval,mode==='weak'?1:3)
          +path(outward?'M288 195l-9 15 18-3Z':'M287 113l-10-15 17 3Z',c))
      +word(17,34,'Vesicle',paper,22,'start')+line('M88 40L142 57',paper,2)
      +word(335,37,'VMAT2',paper,21)+line('M307 42L249 68',paper,2)
      +word(366,120,label,paper,24)+line('M357 126L331 144',paper,2)
      +word(43,201,'Gap',paper,21)+word(195,289,'Receiving cell',paper,21);
  }
  // Twin brass water towers. Both scales are identical. A moving
  // meniscus and bubbles are clipped to the glass, never to the page.
  function tower(i){
    const id='glass'+i, c=i?'#ff8b67':'#70dbff';
    const shell=rect(-112,105,224,251,'#211832',23,gold,6);
    return at(220+363*i,0,
      `<defs>${grad(id,c,i?'#c23650':'#256ca5')}<clipPath id="${id}mask">${rect(-104,110,208,238,'white',16)}</clipPath></defs>`
      +rect(-133,351,266,25,ink,6,gold,4)+shell
      +`<g clip-path="${paint(id+'mask')}" class="nl-water"><path fill="${paint(id)}"/><path fill="none" stroke="${paper}" stroke-width="4"/>`
      +count(6,j=>dot(-72+j*27,1,j%3+3,'#ffffffaa'))+'</g>'
      +`<path d="M-107 224H107" stroke="${paper}" fill="none" stroke-width="3" stroke-dasharray="10 9"/>`
      +count(11,n=>line(`M72 ${123+20*n}h${n%5?13:24}`,paper,3))
      +line('M-87 140V246M-87 265V281','#ffffff80',9)
      +rect(-127,95,254,22,teal,7,ink,5)+rect(-108,99,215,5,mint,3)
      +path('M-118 93L0 38L118 93Z',i?coral:teal,ink,5)+line('M-100 87L0 45L95 87',gold,4)
      +rect(-120,383,240,54,ink,12,gold,3)+word(0,418,i?'Drug':'Juice',paper,31));
  }
  function tanks(){
    return valley('nl-tanks',1)+platform()+tower(0)+tower(1)
      +at(401,224,line('M-76 0H76',paper,3)+rect(-70,-34,140,68,ink,14,gold,3)
        +word(0,-4,'Reward',paper,22)+word(0,21,'value',paper,22))
      +group('nl-pilot',mouse(-79,-114,144,true)
        +path('M-80-32L-39-21L-2-42L38-19L80-32L50 2H-48Z',gold,ink,4)
        +path('M-78-30L4-12L78-30L50 2H-48Z',coral,ink,4)+line('M-3-12L74-29',paper,3))
      +rect(241,456,318,59,ink,27,gold)
      +`<text class="nl-round" x="400" y="494" fill="${paper}" text-anchor="middle" font-weight="650" font-size="27"></text>`;
  }
  window.NightLine={ink,gold,paper,coral,mint,teal,path,line,rect,dot,oval,at,group,count,word,grad,paint,mouse,star,skyDots,lamp,forest,clock,arch,valley,platform,station,depot,lake,engine,descent,glyph,synapse,tanks,turn};
})();
