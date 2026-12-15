/* Moving illustrations for the branches of vulnerability.
 * A plate is built once. Its named groups move with p (the reader's position)
 * and t (seconds in view). Quantities always label discrete study comparisons.
 */
(function () {
  'use strict';
  const ink = '#24213c', cream = '#fff1cb', gold = '#ffc465', red = '#f37456';
  const teal = '#287674', mint = '#9bdbc2', lilac = '#b3a5dc', pink = '#ffae89';
  const pine = '#174653', blue = '#568aa4', prune = '#674065', bark = '#923e42';
  const { sin, cos, PI } = Math;
  const repeat = (n, fn) => Array.from({length: n}, (_, i) => fn(i)).join('');
  const P = (d, fill, line = 'none', w = 3) => `<path d="${d}" fill="${fill}" stroke="${line}" stroke-width="${w}"/>`;
  const L = (d, c = ink, w = 3) => P(d, 'none', c, w);
  const E = (x, y, rx, ry, c, line='none', w=3) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" stroke="${line}" stroke-width="${w}"/>`;
  const C = (x, y, r, ...args) => E(x,y,r,r,...args);
  const R = (x,y,w,h,c,r=0,line='none',sw=3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${line}" stroke-width="${sw}"/>`;
  const label = (x,y,text,size=32,c=ink) => `<text x="${x}" y="${y}" fill="${c}" text-anchor="middle" font-family="var(--f-display)" font-weight="600" font-size="${size}">${text}</text>`;
  const at = (x,y,art,scale=1,angle=0) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${art}</g>`;
  const part = (id,art) => `<g data-part="${id}">${art}</g>`;
  const layer = (i,art) => `<g data-step="${i}">${art}</g>`;
  const fade = (alpha,art) => `<g opacity="${alpha}">${art}</g>`;
  const flip = (art) => `<g transform="scale(-1 1)">${art}</g>`;
  const gradient = (id,a,b) => `<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const backdrop = (a,b) => gradient('leaf-sky',a,b)+R(0,0,640,380,'url(#leaf-sky)');
  const sparkle = (x,y,s,c=cream) => at(x,y,P('M0-15Q1-2 11 0Q1 1 0 15Q-2 1-11 0Q-1-2 0-15',c),s);
  const stars = repeat(58,i => C(i*137%640,i*i*23%297,1+i%3*.45,cream))
    +part('stars',repeat(11,i => sparkle(40+i*173%561,15+i*i*31%235,.4+i%4*.19)));
  const sky = () => gradient('leaf-night','#222343','#825079')+R(0,0,640,380,'url(#leaf-night)')+stars;
  const daylight = () => backdrop('#6ebebf','#ffdda3');
  const sun = (x,y,r) => fade(.22,C(x,y,r*1.35,cream)+C(x,y,r*1.16,cream))+C(x,y,r,cream);
  const cloud = P('M-67 0Q-65-17-40-14C-41-55 18-61 25-26Q51-28 53-12Q77-12 78 0Z',cream)
    +L('M-51 8h63m10 0h19',cream,4);
  const clouds = part('clouds',at(95,99,cloud,.78)+at(521,72,cloud,.58)+at(360,46,cloud,.32));
  const gulls = part('gulls',L('M-24-6Q-8-7 0 5Q8-7 24-6M21-28Q30-28 35-20Q42-28 51-28M48 13q10-2 16 6q6-8 16-6',ink,4));
  const peaks = P('M-10 237L139 91L238 178L331 111L397 163L501 59L665 207V303H-10Z','#74789c')
    +P('M63 166L139 91L212 156L154 131L146 144L126 124L111 148L102 141ZM294 139L331 111L379 151L337 136L332 147L320 132ZM427 133L501 59L599 147L535 113L539 127L505 96L478 126L488 101Z',cream)
    +P('M0 204L103 172L216 219L336 168L466 204L640 134V284H0Z',teal)
    +P('M0 185Q169 217 253 273Q454 184 640 191V356H0Z',pine);
  const water = (y) => gradient('leaf-water','#91d7ca','#3e8497')+R(0,y,640,380-y,'url(#leaf-water)')
    +part('ripples',repeat(44,i => R(i*171%655-20,y+4+(i*29)%(377-y),13+i%6*7,2+i%2,i%3?cream:teal,2)));
  const fir = (x,y,s=1,c=pine) => at(x,y,P('M-4 0V-21H-33L-14-51L-28-47L-12-75H-22L0-127L22-75H12L28-47L14-51L33-21H4V0Z',c)
    +P('M0-120L-19-78L0-88L-23-54L0-67L-27-26L0-42Z',teal),s);
  const forest = (x,y,n,s) => repeat(n,i => fir(x+i*29*s,y+sin(i)*10,s*(.63+.37*cos(i*4))));
  const petal = (x,y,s,a,c) => at(x,y,P('M0 0Q-29-26 0-65Q26-27 0 0Z',c,ink,2.4)+L('M0 0V-46M0-20L-8-31M0-31L7-41',ink,2),s,a);
  const sprig = (x,y,s,a=0) => at(x,y,L('M0 0Q-4-70 25-150',ink,4)
    +repeat(7,i => petal(i*i*.51,-12-i*21,1-i*.06,i%2 ? 62 : -41,[mint,teal,gold][i%3])),s,a);
  const meadow = P('M-10 327Q143 271 341 323T657 290V400H-10Z',teal)
    +P('M-10 344Q123 319 315 346T650 319V400H-10Z',pine)
    +repeat(29,i => at(i*71%642,353+i%5*7,L('M0 18V0',mint,2)+C(0,0,3+i%3,i%2?gold:red),.8,-23+7*(i%7)));
  const house = (x,y,s,c,roof=bark) => at(x,y,R(-38,-81,76,81,c,0,ink)
    +P('M-48-77L-17-119H23L48-77Z',roof,ink)+P('M-47-77L-17-120L13-77Z',c,ink)
    +R(16,-128,12,25,ink)+R(-26,-94,15,16,ink)+R(-27,-58,17,26,ink)+R(9,-58,17,26,ink)
    +L('M-18-56v17m35-17v17',gold,5)+R(-10,-23,20,23,roof,3,ink),s);
  const town = (x,y,s) => at(x,y,repeat(6,i=>house(52*i,0,[.72,1.22,.84,1.32,.93,1.03][i],[cream,gold,red,mint][i%4],i%2?prune:bark)),s);
  const clock = (x,y,r) => at(x,y,C(0,0,50,cream,ink,5)+repeat(12,i=>at(0,0,L('M0-44v6',ink,3),1,i*30))
    +part('hands',L('M0-31V0L19 9',ink,5))+C(0,0,5,red),r/50);
  // A cut-paper profile. The eye, collar and back of the hair remain separate
  // from the face so both mirrored portraits and little crowds read clearly.
  function person(x,y,s,shirt=red,skin=pink,hair=ink,mirror=false) {
    const portrait = C(-7,-77,32,hair,ink)+C(-29,-98,17,hair,ink)
      +P('M-20-64Q-19-94 19-93L24-74L34-58L25-56Q27-33 10-36L9-20L-21-26Z',skin,ink)
      +P('M-23-63L-34-86Q-8-127 26-95Q23-82-9-74L-14-59Z',hair,ink)
      +C(-13,-61,8,skin)+L('M-17-63l6 4M8-76l10-1M16-46l7-1',ink,2.6)+C(15,-68,2.9,ink)
      +E(7,-56,6,3,red)+C(-15,-52,4,gold,ink,1.5)
      +P('M-56 0Q-54-29-22-35L10-28Q38-26 45 0Z',shirt,ink)
      +L('M-21-36Q-12-17 10-29M-29-24Q-24-12-12-10',cream,4);
    return at(x,y,mirror?flip(portrait):portrait,s);
  }
  // Repeat a strip on the rain's diagonal so looping has no visible seam.
  const showers = repeat(30,i=>L(`M${i*71%1024-80} ${i*59%150}l-9 22`,cream,2.5));
  const rain = part('rain',repeat(5,i=>at(60-i*60,-150+i*150,showers)));
  const palette = [red,gold,mint,lilac,pink,blue];
  const print = (description,labels,notes,art,paint) => ({
    description, labels, notes, art: `<g stroke-linejoin="round" stroke-linecap="round">${art}</g>`, paint
  });

  // Cache handles once, then update only the parts that actually move.
  window.renderFactor = function (svg,scene,player) {
    const parts = {};
    svg.querySelectorAll('[data-part]').forEach(node => { parts[node.dataset.part] = node; });
    const steps = Array.from(svg.querySelectorAll('[data-step]'));
    const draw = {
      move(id,x=0,y=0,a=0,s=1) {
        parts[id].setAttribute('transform',`translate(${x} ${y}) rotate(${a}) scale(${s})`);
      },
      fade(id,v) { parts[id].setAttribute('opacity', Math.min(1,Math.max(0,v))); },
      set(id,key,v) { parts[id].setAttribute(key,v); }
    };
    let previous = 0;
    let distance = 0;
    return () => {
      const t = player.time;
      distance += (t - previous) * player.position;
      previous = t;
      const p = player.position;
      // Don't blend two printed measurements while scrubbing between them.
      steps.forEach(node => {
        const distance = Math.abs(p - Number(node.dataset.step));
        node.setAttribute('opacity', Math.max(0, Math.min(1, (0.53 - distance) * 5)));
      });
      if (parts.stars) draw.fade('stars',.72+.28*sin(2*t));
      if (parts.clouds) draw.move('clouds',26*sin(t*.27));
      if (parts.gulls) draw.move('gulls',12*sin(t*.7),6*cos(t*1.5));
      if (parts.ripples) draw.move('ripples',7*sin(t*1.6),2*sin(t*1.3));
      if (parts.hands) draw.move('hands',0,0,130*p+4*t);
      if (parts.rain) draw.move('rain',-60*(t%1),150*(t%1));
      scene.paint(draw,p,t,distance);
    };
  };

  const scenes = window.FACTOR_SCENES = {};

  scenes.vulnerability = () => {
    const tree = P('M-110 8Q-12-19-24-87L-69-140L-24-111L-44-202L-9-124L17-223L14-135L82-198L26-113L110-136L22-82Q4-20 102 6L23-2L42 18L-21 7L-42 22L-39 4Z',bark,ink,5)
      +L('M-62 1Q0-18-9-87L-23-154M-6-94L28-133M-9-87L-52-124',pink,4);
    const crown = repeat(14,i => {
      const x = cos(i*2.4)*Math.sqrt(i)*33;
      const y = -178+sin(i*2.4)*Math.sqrt(i)*22;
      return at(x,y,E(0,0,45,38,[gold,red,pink,'#cc5347'][i%4],ink,3)
        +repeat(5,j=>petal(-22+j*11,14-j%2*17,.32,-24+j*12,[red,gold,cream][(i+j)%3])));
    });
    return print('A tree in the mountains bends into a rainstorm. A sheltering stand of trees grows beside it.',
      ['Calm','Storm','Shelter'],[
        'A tree’s shape records years of growing in one place. What happens when the wind changes?',
        'A new strain meets a history that was already there.',
        'Shelter can change the impact of the same storm. What might play that role in a person’s life?'
      ], daylight()+sun(485,94,53)+clouds+peaks+part('weather',fade(.44,R(0,0,640,380,ink)))
      +at(319,314,part('tree',crown+tree))+part('shelter',forest(-9,333,5,1.58))
      +part('shower',rain)+meadow+sprig(566,402,1,29)+sprig(40,405,.67,-12),
      ({move,fade},p,t) => {
        const wind = 1-Math.abs(1-p);
        move('tree',0,0,wind*13+(1+wind*3)*sin(2*t));
        fade('weather',Math.min(p,1));
        fade('shower',Math.min(p,.95));
        move('shelter',0,224*(2-p));
      });
  };

  // Genetics. Use the same strand motif at three scales.
  const strand = (x,y,s) => at(x,y,repeat(25,i=>{
    const v=sin(i*PI/6)*45;
    return L(`M${i*20} ${-v}v${v*2}`,i%2?mint:pink,6);
  })+L('M0 0q60-90 120 0t120 0t120 0t120 0',cream,12)
    +L('M0 0q60 90 120 0t120 0t120 0t120 0',red,12),s);

  scenes.genetics = () => print('A DNA helix lights up at scattered points, then one larger segment comes under the lens.',
    ['Common variants','Copy changes'],[
      'Many differences in single DNA letters can each make a very small contribution.',
      'A whole stretch of DNA can be missing or repeated. Explore the next leaves to look closer.'
    ],sky()+part('helix',at(32,236,strand(0,0,1.21)
      +part('points',repeat(6,i=>{
        const j=[2,5,8,13,16,21][i];
        const h=sin(j*PI/6)*54;
        return C(j*24.2,h,22,'none',gold,3)+C(j*24.2,h,12,gold,ink);
      })),1,-9))
      +part('lens',L('M55 58L138 140',ink,31)+L('M68 73L126 130',red,15)
        +C(0,0,93,prune,ink,9)+C(0,0,85,'none',gold,7)
        +repeat(5,i=>R(i*28-67,-35,23,70,[mint,gold,red,red,lilac][i],8,ink))
        +L('M-58-45Q-32-82 14-71',cream,5))
      +at(335,302,repeat(3,i=>sparkle(i*45,25*sin(i),.86))),
    ({move,fade},p,t)=>{
      move('helix',0,7*sin(t));
      fade('points',(1-p)*(.84+.16*cos(t*3)));
      move('lens',140+p*203,57+p*112+6*sin(1.7*t),-12*p,.23+.77*p);
      fade('lens',p);
    });

  scenes.heredity = () => {
    const twins = repeat(2,i=>at(169+298*i,168, C(0,0,124,prune,ink,4)+C(0,0,115,'none',gold,4)
      +repeat(32,j=>at(0,0,C(0,-106,3.7,cream),1,j*11.25))
      +part('face'+i,person(0,76,1.44,i?mint:red,pink,ink,!!i))));
    return print('Identical twins in two lockets give way to a ring showing the population estimate.',
      ['Twins','Population'],[
        'Researchers compare how often identical and fraternal twins share a diagnosis.',
        '81% describes variation in susceptibility across these populations. It gives no individual a diagnosis or probability.'
      ],sky()+part('lockets',twins+at(274,166,strand(0,0,.2)))
        +part('ring',C(320,173,136,ink,cream,6)
          +`<circle cx="320" cy="173" r="115" pathLength="100" stroke="${mint}" stroke-width="23" fill="none"/>
          <circle cx="320" cy="173" r="115" pathLength="100" stroke="${red}" stroke-dasharray="81 19" stroke-width="23" stroke-linecap="butt" transform="rotate(-90 320 173)" fill="none"/>`
          +label(320,194,'81%',79,cream))
        +sprig(40,410,.83,18)+sprig(600,411,.97,-31)
        +layer(0,label(320,346,'12 twin studies',30,cream))+layer(1,label(320,350,'Estimated heritability',28,cream)),
      ({move,fade},p,t)=>{
        fade('lockets',1-p); fade('ring',p);
        move('face0',0,2*sin(t*2),3*sin(t*.9));
        move('face1',0,2*sin(t*2+.6),-3*sin(t*.9));
      });
  };

  scenes.mutations = () => {
    const block = (i) => R(-38,-51,76,102,palette[i],19,ink,5)+L('M-27-23v-6q0-10 12-10H8',cream,4)
      +label(0,17,'ABCDE'[i],43);
    return print('Five lettered pieces sit on a DNA strand. Remove C or make a second copy.',
      ['Original','Deletion','Duplication'],[
        'Each letter stands for a stretch of DNA. Follow the green C.',
        'One copy is missing. Its neighbours come together.',
        'An extra copy sits beside the first. The effects depend on which stretch changed.'
      ],sky()+strand(40,79,1.16)+L('M-10 226H650',cream,9)
        +repeat(6,i=>part('piece'+i,block(i===5?2:i)))
        +repeat(3,i=>layer(i,label(320,343,['One C','No C','Two copies of C'][i],32,cream))),
      ({move,fade},p,t)=>{
        const missing = 1-Math.abs(p-1), extra = Math.max(0,p-1);
        for (let i=0;i<5;i++) {
          const side = Math.sign(i-2);
          move('piece'+i,320+(i-2)*94+47*((side||-1)*extra-side*missing),226-(i===2?135*missing:0)+4*sin(t*2+i));
        }
        fade('piece2',1-missing);
        move('piece5',367,226-141*(1-extra)+4*sin(t*2)); fade('piece5',extra);
      });
  };

  scenes.epigenetics = () => print('Small tags attach to DNA. A timeline asks when those marks appeared.',
    ['DNA','Methyl marks','Timing'],[
      'Chemical groups can attach to DNA while the sequence of letters stays the same.',
      'The yellow flags represent methyl groups. Their effect depends in part on their location.',
      'A sample taken after diagnosis leaves a gap. Were the differences already there?'
    ],sky()+at(0,0,repeat(4,i=>at(104+144*i,192,
      C(0,0,58,teal,ink,4)+repeat(4,j=>C(j%2*40-20,Math.floor(j/2)*40-20,23,mint,ink))
      +E(0,0,65,41,'none',pink,10)+L('M-62 11Q-46 93 65 7L80-8',gold,8),1,i%2?21:-21)))
      +repeat(3,i=>part('flag'+i,L('M0 0V-65',cream,4)+C(0,0,7,gold,ink)+R(-33,-91,66,50,gold,16,ink)+label(0,-57,'Me',27)))
      +layer(0,label(320,331,'DNA wraps around proteins',31,cream))
      +layer(1,label(320,331,'Same sequence, different marks',29,cream))
      +layer(2,L('M56 293H588l-15-10m15 10-15 10',cream)+label(128,344,'Before?',29,cream)
        +label(320,344,'Diagnosis',29,pink)+label(516,344,'Sample',29,cream)+C(320,293,8,red)+C(516,293,8,mint)),
    ({move,fade},p,t)=>{
      for(let i=0;i<3;i++) {
        move('flag'+i,[104,248,536][i],150-63*Math.max(0,1-p),9*sin(t+i));
        fade('flag'+i,p);
      }
    });

  // Environment. The train from the night journey reappears in daylight.
  const carriage = R(-85,-50,89,49,red,8,ink,4)+P('M7-1V-50H57Q78-49 90-14V-1Z',red,ink,4)
    +R(-83,-48,85,7,cream,2)+P('M8-48H57L68-41H8Z',cream)
    +repeat(5,i=>R(-76+i*26+(i>=3?13:0),-35,19,21,ink,4))
    +P('M63-35L75-16H64Z',gold)+L('M-80-8H84',gold,4)
    +repeat(4,i=>C([-66,-13,22,68][i],0,9,ink)+C([-66,-13,22,68][i],0,4,lilac))
    +C(86,-13,5,cream,ink,2);
  const viaduct = repeat(6,i=>at(i*116-29,232,
    P('M0 113V0H116V111H100V67C100 9 16 9 16 67V113Z',pink,ink,3)
    +P('M16 111H29V71Q29 36 66 25Q23 19 16 66Z',bark)
    +L('M7 64V60A51 49 0 0 1 109 60V65M0 85H16M100 78H116M58 25V10M15 25L24 36M95 25L87 34',bark,3)))
    +R(0,227,640,12,gold,1,ink)+L('M0 219H640',ink,4)+repeat(44,i=>R(i*15,219,3,7,ink));
  const boat = P('M-37 0H44L23 14H-23Z',red,ink,3)+P('M-29-7L5-54V-7ZM12-42L35-7H12Z',cream,ink);
  const lamp = (x,y) => at(x,y,L('M0 0V-116q0-26 26-26h16',ink,7)
    +P('M26-116L29-134H57L60-116Z',ink)+C(43,-115,8,gold));
  const shop = R(0,0,186,211,pink,2,ink)+R(14,86,158,125,prune,1,ink)
    +R(27,98,78,79,teal,2,ink)+L('M65 98V174M27 137H105',ink)
    +R(119,98,41,113,gold,0,ink)+C(150,160,4,ink)
    +R(18,14,150,39,bark,5,ink)+label(92,43,'CAFÉ',29,cream)
    +repeat(9,i=>at(i*22-6,57,P('M0 0h22v28q-11 19-22 0Z',i%2?red:cream,ink,2.4)));
  scenes.environment = () => print('A street of homes, a café and two neighbours. Move the pool of sunlight between them.',
    ['Housing','Income','Social ties'],[
      'Where could you rest if you needed quiet tonight?',
      'A lost shift can affect what someone can afford at home.',
      'Who would notice if a regular stopped coming by? All three parts of the street are connected.'
    ],daylight()+sun(452,80,40)+clouds+at(244,84,gulls)+town(5,238,1.17)+town(410,242,1.08)
      +R(0,281,640,99,prune)+R(0,282,640,52,pink,0,ink)+L('M0 318H640',cream,5)
      +house(109,297,1.98,gold)+at(219,69,shop)+lamp(436,299)
      +person(506,302,.85,mint)+person(585,302,.91,red,'#ad6245',ink,true)
      +sprig(14,405,.67)+sprig(600,411,.65,-15)+part('glow',E(0,0,90,104,'none',cream,5)
        +sparkle(76,-63,1.5,gold)+sparkle(-89,21,1.5,gold)),
    ({move},p,t)=>move('glow',109+216*p,179+26*Math.max(0,1-p)+53*Math.max(0,p-1)+3*sin(t),0,1+.03*sin(3*t)));

  scenes.people = () => {
    const heights = [129,94,152,113,184];
    const city = repeat(5,i=>at(67*i,0,R(0,-heights[i],66,200,[blue,prune,teal,lilac,blue][i],0,ink)
      +repeat(12,j=>R(11+j%3*17,-heights[i]+12+Math.floor(j/3)*24,10,16,(j+i)%3?cream:ink))));
    return print('A train crosses an arched viaduct between a mountain village and a city. Compare populations in a migration study.',
      ['Local group','First generation','Second generation'],[
        'Local comparison groups provide the reference for each study of schizophrenia risk.',
        'For people who migrated, the pooled relative risk was 2.7. What changed after the move?',
        'For children of migrants the estimate was 4.5, with greater uncertainty. These were separate comparisons with local groups.'
      ],daylight()+sun(186,65,41)+clouds+peaks+at(361,207,city,.85)
        +forest(14,224,6,.86)+town(0,214,.77)+town(433,214,.66)+at(214,77,gulls,.78)
        +water(250)+viaduct+part('train',carriage)
        +part('sail',boat)+P('M0 293L59 313L110 329L148 380H0ZM640 278L572 321L510 331L489 380H640Z',teal)
        +forest(1,370,4,.83)+forest(551,374,4,.98)
        +sprig(29,413,.55,32)+sprig(600,422,.71,-30)
        +repeat(3,i=>layer(i,at(327,59,R(-85,-34,170,67,ink,32,cream)
          +label(0,14,['1×','2.7×','4.5×'][i],46,cream)))),
      ({move},p,t)=>{
        move('train',100+p*215+6*sin(.7*t),209+sin(9*t)*.7);
        move('sail',395-72*p+22*sin(t*.4),341+3*sin(t*2),3*sin(1.7*t),.83);
      });
  };

  scenes.socioeconomic = () => print('A café shutter descends as earnings fall. Follow the arrows in either direction.',
    ['At work','Income loss','Illness'],[
      'A café owner depends on regular work. Which came first, the missing income or the low mood?',
      'A fall in earnings can make it harder to meet basic needs and can worsen distress.',
      'Depression and anxiety can also make it harder to keep working. Both directions can operate together.'
    ],backdrop('#c48b93',gold)+town(60,321,1.47)+R(0,316,640,64,teal)
      +at(21,27,shop,1.39)
      +at(41,147,`<svg width="220" height="173" viewBox="0 0 220 173" overflow="hidden">${part('slats',
        R(0,0,220,172,blue,1,ink)+repeat(12,i=>L('M0 '+i*14+'H220',ink,2)))} </svg>`)
      +E(454,179,124,145,cream,ink,4)+part('owner',person(457,292,1.93,red,'#c7815e',ink,true))
      +R(297,291,343,34,bark,4,ink)+part('coins',repeat(6,i=>E(348,278-i*13,36,13,gold,ink)))
      +R(457,245,88,45,teal,16,ink)+L('M543 252q46-14 3 28',ink,8)+part('steam',L('M482 232q-11-14 3-28t0-27m22 51q-10-11 1-28',cream,6))
      +layer(1,L('M239 117Q324 61 378 109l-2-26m2 26-28 1',ink,9))
      +layer(2,L('M377 116Q323 63 240 110l25 6m-25-6 10-26',ink,9))
      +sprig(628,412,.99,-30)+sprig(8,418,.64),
    ({move,fade,set},p,t)=>{
      move('slats',0,-169+158*Math.min(p,1)+13*Math.max(0,p-1));
      move('steam',0,7*sin(t*2)); fade('steam',.72+.24*sin(t*2));
      move('owner',0,3*sin(t*1.6)+7*p);
      set('coins','transform',`translate(0 ${222*Math.min(1,p)}) scale(1 ${1-.78*Math.min(1,p)})`);
    });

  scenes.pollution = () => print('Traffic moves past a school. A haze appears over the street and a lens follows particles.',
    ['Street','Higher exposure','Study result'],[
      'The study estimated exposure around places where teenagers spent time.',
      'The haze makes an exposure visible. You can’t measure nitrogen dioxide by looking at a street.',
      'The comparison was the highest quarter of exposure versus the rest. The outcome was self-reported experiences.'
    ],daylight()+sun(487,81,52)+clouds+town(0,256,1.6)+town(436,251,1.5)
      +R(0,247,640,145,ink)+R(0,237,640,33,cream)
      +repeat(10,i=>R(i*70,341,50,5,gold))+lamp(47,253)+lamp(541,253)
      +part('traffic',repeat(3,i=>at(-878+i*718,306,carriage,1.82)))
      +part('smog',fade(.53,R(0,0,640,380,'#b68272'))
        +repeat(35,i=>C(i*91%692-20,i*71%300,3+i%6,prune)))
      +part('glass',L('M58 64l106 99',ink,29)+L('M66 74l89 84',gold,14)+C(0,0,112,cream,ink,6)
        +C(0,0,101,'none',teal,4)
        +part('gas',C(-46,7,26,red,ink)+C(46,7,26,red,ink)+C(0,-23,34,blue,ink)+label(0,-11,'N',31,cream)
          +label(-46,17,'O',25)+label(46,17,'O',25)+label(0,68,'NO₂',31))
        +layer(2,label(0,4,'1.71×',55)+label(0,41,'odds',31))),
    ({move,fade},p,t)=>{
      move('smog',0,5*sin(t),0,1.04); fade('smog',Math.min(p,1));
      move('traffic',(t*84)%718);
      move('glass',137+91*p,163+6*sin(t),0,.72+.22*p);
      fade('gas',2-p);
    });

  scenes['life-events'] = () => print('A calendar turns between two sisters. A storm marks the month of a stressful event.',
    ['Before','Event month','Twin comparison'],[
      'Imagine looking at the months leading up to a stressful event.',
      'Depression was more likely to begin in the month of the event.',
      'The association shrank when researchers compared identical twins. What did the sisters share?'
    ],backdrop('#6993ae',pink)+clouds+town(0,351,1.18)+town(411,348,1.15)
      +R(184,75,272,216,cream,15,ink,5)+R(184,75,272,54,red,13,ink)
      +repeat(5,i=>R(209+i*50,51,17,47,gold,9,ink))
      +repeat(28,i=>R(202+i%7*35,149+Math.floor(i/7)*32,24,21,i===11?red:lilac,4))
      +part('event',C(354,191,24,'none',bark,5)+P('M355 159L388 94L366 99L388 43L336 110L355 106Z',gold,ink))
      +part('storm',at(103,93,cloud,1.38)+fade(.65,rain))
      +part('sister',person(105,367,1.65,teal))+part('other',person(539,367,1.65,red,pink,ink,true))
      +sprig(6,418,.61)+sprig(632,411,.53,-24),
    ({move,fade},p,t)=>{
      move('storm',9*sin(t),-116*Math.max(0,1-p)); fade('storm',p);
      fade('event',p); move('event',0,4*sin(2*t));
      move('sister',0,3*cos(2*t)); move('other',0,212*Math.min(1,2-p)+4*sin(t));
    });

  // Development. Follow changing seasons, different routes and ages at onset.
  const kite = P('M0-51L43-6L0 59L-43-6Z',red,ink,4)+P('M0-51L-43-6H0L43-6L0 59Z',gold,ink)
    +L('M0 59q-4 40 37 37t25 40',ink)+P('M23 79L48 109L19 109L52 84Z',mint,ink);
  const blossom = repeat(6,i=>at(0,0,E(0,-14,8,14,cream,ink,2),1,i*60))+C(0,0,9,gold,ink,2);
  scenes.development = () => print('A young kite flyer grows taller as the seasons change on a mountain slope.',
    ['Childhood','Adolescence','Adulthood'],[
      'How early could the experiences behind a later difficulty begin?',
      'For many disorders, first symptoms cluster in the teenage years.',
      'A peak in adolescence still leaves room for many later beginnings.'
    ],daylight()+sun(485,94,55)+peaks+clouds
      +P('M0 225Q226 310 640 191V385H0Z',mint)+part('autumn',P('M0 225Q226 310 640 191V385H0Z',gold))
      +L('M103 302V66M91 83h30M91 167h30M91 247h30',ink,6)
      +repeat(9,i=>L('M103 '+(96+i*23)+'h13',ink))
      +part('child',person(0,0,1.7,teal,'#c7815e'))+part('thread',L('M0 0q83 12 194-114',ink))
      +part('kite',kite)+meadow+sprig(563,409,.98,19)+sprig(45,421,.67,-13)
      +part('flowers',repeat(4,i=>at(546+i*22,312-45*sin(i),blossom,.5+i*.07))),
    ({move,fade},p,t)=>{
      move('child',235,322,0,.61+.33*p);
      move('kite',447,164-42*p+7*sin(t*1.7),19+9*sin(t*1.4),.83);
      move('thread',267,307-43*p,3*sin(t*.9));
      fade('autumn',p*.5); move('flowers',0,49*p+sin(t)*4);
    });

  scenes['early-life'] = () => {
    const paper = P('M-100-34L-40-26L-8-85L40-34L100-41L49 6H-54Z',cream,ink,5)
      +P('M-100-34L-7-10L100-41L49 6H-54Z',pink,ink)
      +P('M-39-22L-8-85L-6-10Z',gold,ink);
    const wave = (c) => P('M-80 0'+repeat(9,()=> 'q34 33 90 0')+'V139H-80Z',c,ink)
      +repeat(9,i=>L('M'+(-62+i*90)+' 29q21 13 52 2',cream,3));
    return print('A little paper boat meets a swell beneath a lighthouse. Explore what changes around it.',
      ['Launch','Rough water','A different shore'],[
        'Imagine following a child’s journey from its beginning.',
        'Adversity was linked to higher odds of psychosis across studies. One boat cannot show what happens to a whole population.',
        'Which kinds of support might change the journey? The lighthouse represents an open research question.'
      ],backdrop('#4b4d83','#f9a886')+stars+sun(113,102,46)+at(233,94,gulls)
        +part('beam',P('M520 82L58 23L61 196Z',cream))+P('M460 254L478 202L559 192L638 143L660 312Z',prune,ink)
        +P('M478 223L501 93H536L554 208Z',cream,ink,5)
        +P('M496 118L540 111L545 138L490 147ZM486 175L549 163L553 185L482 199Z',red)
        +R(495,57,47,37,gold,3,ink)+P('M484 56L519 24L552 57Z',red,ink)+L('M514 59V93M486 94H551',ink,5)
        +forest(587,228,3,.75)+part('badWeather',rain)
        +at(0,243,wave(blue))+part('swell',wave(teal))+part('ship',paper)
        +part('foam',wave(pine)),
      ({move,fade},p,t)=>{
        const high=1-Math.abs(1-p);
        move('ship',118+132*p,300+sin(2*t)*(5+21*high)-54*high,(4+14*high)*sin(t*2+.8),.9);
        move('swell',17*cos(t*2),271-high*59+10*sin(t*2));
        move('foam',-18*cos(t*2),312-high*32+4*sin(t*2));
        fade('badWeather',high*.8); fade('beam',.1+.5*Math.max(0,p-1)+.07*sin(2*t));
      });
  };

  scenes.prenatal = () => {
    const mother = P('M0 379V225Q77 230 82 122C80 23 189 24 187 107L142 227L190 376Z',ink)
      +P('M129 117Q158 118 177 81L201 128L187 130Q189 155 164 147L162 173L126 179Z',pink,ink,4)
      +C(132,124,10,pink)+L('M171 111l9 3M131 121l4 4',ink,3)
      +P('M124 154Q156 165 166 157C180 208 246 217 217 251Q316 305 238 397H49L73 213Q82 176 124 154Z',teal,ink,5)
      +P('M94 199Q136 175 147 236L143 270L222 314Q264 315 258 334Q223 347 191 331L96 296Q79 270 94 199Z',pink,ink,4)
      +P('M89 262Q61 202 103 186Q146 180 153 261Z',mint,ink,4)
      +at(119,228,blossom,.63)+C(130,137,6,gold);
    return print('A pregnant woman beside a constellation. A line of stars opens a question about the years before follow-up.',
      ['Pregnancy','Possible pathway','Years later'],[
        'Some studies recorded infections during pregnancy and followed the children years later.',
        'Could a maternal immune response influence developing brain circuits? The stars stand for an untested link in this story.',
        'What else happened between pregnancy and follow-up? An association leaves the intervening years unexplained.'
      ],sky()+sun(165,114,83)+mother+sprig(51,412,.99,-20)
        +at(440,181,part('orbit',C(0,0,126,'none',pink,2)+C(0,0,141,'none',gold,2)
          +repeat(10,i=>at(0,0,sparkle(0,-126,i%2?1:.63),1,i*36))))
        +layer(0,at(440,183,repeat(11,i=>at(0,0,L('M0-68v17',mint,6)+C(0,-74,9,gold,ink),1,i*360/11))
          +C(0,0,53,red,ink)+C(-16,-11,11,bark)+C(12,21,9,bark)+C(20,-19,7,bark)))
        +layer(1,label(440,225,'?',139,cream))
        +layer(2,person(442,264,1.43,gold,pink,ink,true))+sprig(572,419,.86,23),
      ({move},p,t)=>move('orbit',0,0,9*t+75*p,.96+.03*sin(2*t)));

  };

  scenes.teens = () => {
    const rim = C(0,0,144,'none',cream,7)+C(0,0,125,'none',gold,3)
      +repeat(12,i=>at(0,0,L('M0 0L-34-139L34-139Z',lilac,2),1,i*30))+C(0,0,24,gold,ink);
    const seats = repeat(12,i=>part('seat'+i,L('M0 0L-17 19H17Z',ink)
      +R(-22,16,44,28,palette[i%6],9,ink)+C(0,0,5,cream,ink,2)));
    return print('A Ferris wheel turns at three ages. The ticket gives the estimated share of cases that had already begun.',
      ['By 14','By 18','By 25'],[
        'An estimated 34.6% of people who ever developed a mental disorder had a first onset by age 14.',
        'By 18, the share reached 48.4% among those who ever developed a disorder.',
        'By 25, the share reached 62.5%. These percentages describe timing among cases.'
      ],sky()+sun(490,76,41)+town(1,370,1.15)+town(372,370,.96)
        +at(188,166,part('wheel',rim)+L('M-93 214L0 0L93 214',ink,22)+L('M-93 214L0 0L93 214',red,11)+C(0,0,19,gold,ink)+seats)
        +at(490,196,R(-117,-83,234,166,cream,17,ink,5)+L('M-115-23H115',bark)
          +repeat(3,i=>layer(i,label(0,-42,'By age '+[14,18,25][i],30)+label(0,45,[34.6,48.4,62.5][i]+'%',55,bark))),1,-5)
        +sprig(22,400,.61)+sprig(568,428,.68,29),
      ({move},p,t)=>{
        const a=p*72+t*4;
        move('wheel',0,0,a);
        for(let i=0;i<12;i++){
          const b=(a+i*30)*PI/180;
          move('seat'+i,144*sin(b),-144*cos(b),4*sin(2*t+i));
        }
      });
  };

  const windowView = R(-12,-11,278,253,bark,14,ink,5)+R(0,0,254,228,blue)
    +sun(184,75,32)+at(2,223,forest(0,0,8,1.3))+town(29,222,.71)
    +L('M127 0V230M0 122H254',cream,10)+R(-26,223,308,21,gold,5,ink);
  const cat = E(0,0,60,31,gold,ink)+P('M-50-14L-57-52L-30-39L-10-55L-4-20Q-21 6-50-14Z',gold,ink)
    +L('M-46-27l9 3m10 0 8-4M-20 1Q38-28 43 2Q42 22 5 12',bark,5);
  scenes.aging = () => print('An older reader by a window. An armchair, a photograph and a visitor tell three different stories.',
    ['Health','Loss','Company'],[
      'Pain or difficulty moving can change the shape of an ordinary day.',
      'The empty chair can mean something different after a bereavement.',
      'What would help this person most? A picture alone can’t tell us what someone needs.'
    ],backdrop('#e99476','#fec582')+at(36,24,windowView,.87)
      +R(353,41,134,144,cream,4,ink)+R(363,51,114,124,lilac)+person(418,174,.85,red)
      +R(0,299,640,85,prune)+R(94,206,140,151,teal,37,ink,5)
      +part('guest',person(169,283,1.38,red))+R(63,272,205,74,teal,23,ink,5)
      +R(397,194,163,164,bark,39,ink,5)+person(448,319,1.72,mint,'#bb7254',cream,true)
      +C(422,201,15,'none',ink,4)+L('M433 195l40-5',ink,4)
      +part('book',P('M278 227L341 252L403 230L419 290L352 312L301 290Z',gold,ink,5)+L('M341 255L352 310',bark,4))
      +R(423,291,157,62,bark,19,ink)+part('pet',cat)+sprig(614,355,1.34,-15)
      +part('photo',sparkle(359,54,1.6)+sparkle(482,130,1.5)),
    ({move,fade},p,t)=>{
      fade('photo',(1-Math.abs(1-p))*(.8+.2*sin(t*2)));
      move('guest',0,260*(1-Math.max(0,p-1))); fade('guest',p-1);
      move('book',0,3*sin(t*1.8)); move('pet',202-37*p,317+1.6*sin(t*2));
    });

  // Everyday life. The same day can be viewed through several different lenses.
  const bike = () => {
    const wheel = C(0,0,66,'none',ink,9)+C(0,0,58,'none',cream,4)
      +repeat(10,i=>at(0,0,L('M0 0V-56',ink,2),1,i*36));
    return at(-98,0,part('back',wheel))+at(98,0,part('front',wheel))
      +L('M-98 0L-35-87L0 0H-98M0 0L70-96L-35-87L-44-107M98 0L62-122L91-129',ink,15)
      +L('M-98 0L-35-87L0 0H-98M0 0L70-96L-35-87L-44-107M98 0L62-122L91-129',red,8)
      +L('M-64-109H-23M81-126L99-132',ink,12)+C(0,0,22,cream,ink,4)
      +part('crank',L('M0 0L0 29',ink,6))
      +part('rider',at(-57,-116,
        P('M-7 14L-12-38Q23-91 74-73L98-29L53-19L22 15Z',gold,ink,5)
        +at(75,-59,person(0,0,.7,gold,'#a85b48'),1,22)
        +P('M63-124Q87-152 108-124L110-110Z',red,ink,4)
        +L('M81-53L115-7L147-13',ink,22)+L('M81-53L115-7L147-13',pink,14)
        +L('M-5-45L-59-59L-97-48',red,13)+L('M-5-45L-60-33',red,8)))
      +`<path data-part="leg" fill="none" stroke="${ink}" stroke-width="24"/>`
      +part('shoe',L('M-6 0H20',cream,11));
  };
  function pedal({move,set},a) {
    move('back',0,0,a*1.6); move('front',0,0,a*1.6);
    move('rider',0,2*sin(a*PI/90)); move('crank',0,0,a);
    const x=-29*sin(a*PI/180), y=29*cos(a*PI/180);
    const d=Math.hypot(x+48,y+101);
    const r=Math.sqrt(Math.max(0,76*76-d*d/4))/d;
    set('leg','d',`M-48-101L${(x-48)/2+(y+101)*r} ${(y-101)/2-(x+48)*r}L${x} ${y}`);
    move('shoe',x,y);
  }
  scenes.lifestyle = () => print('The sun sets over a cyclist and a home. A clock marks three moments of the day.',
    ['Morning','Evening','Night'],[
      'How much opportunity for movement does someone have on the way to work?',
      'Work, income and company can all shape what ends up on the table.',
      'What keeps the lights on at night? One habit can be hard to separate from the rest of a day.'
    ],daylight()+part('dusk',sky())+part('daystar',sun(0,0,48))+part('vapour',clouds)
      +peaks+forest(0,300,9,.87)+house(491,300,1.63,pink)+house(599,299,.9,gold)
      +clock(319,107,74)+R(0,285,640,95,prune)+repeat(10,i=>R(i*71,351,43,4,cream))
      +part('cycling',bike())+sprig(14,439,.76)+sprig(601,444,.62,-29),
    (draw,p,t)=>{
      draw.fade('dusk',p/2); draw.fade('vapour',1-p*.5);
      draw.move('daystar',92+219*p,128-68*sin(p*PI/2));
      draw.move('cycling',122+p*146+6*sin(t),294,0,.63);
      pedal(draw,t*101+p*210);
    });

  const tomato = (x,y,s) => at(x,y,C(0,0,43,red,ink,4)
    +P('M0-29L18-36L12-23L31-9L5-17L-8-3L-9-19L-30-14L-12-28L-14-42Z',teal,ink,2)
    +L('M-31-5q-5 13 4 22',cream,5),s);
  const loaf = at(0,0,R(-104,-39,208,78,gold,39,ink,5)
    +repeat(4,i=>L('M'+(-45+36*i)+'-34l-22 44',bark,9)),1,-23);
  const fish = P('M99 2L134-41L145 39L99 12Q-15 93-113 0Q-25-91 99 2Z',mint,ink,5)
    +L('M-53-37Q-30-3-54 34M-29-24q34 25-2 43M-4-31q40 27 0 57M23-29q38 26 0 52M53-18q30 16 0 33',teal,5)
    +C(-75,-7,8,ink)+C(-73,-9,3,cream);
  const cloth = R(0,0,640,380,cream)+fade(.31,repeat(11,i=>R(i*64,0,28,380,red)+R(0,i*64,640,28,red)));
  scenes.nutrition = () => print('A still life on a checked tablecloth. Fill a plate with vegetables, bread and fish.',
    ['Vegetables','Add bread','Add fish'],[
      'Tomatoes and olive oil are two details in a whole pattern of eating.',
      'Food studies try to capture a pattern over time. One slice of bread tells us very little.',
      'How much of the association reflects diet, and how much reflects other differences in daily life?'
    ],cloth+E(333,209,211,154,bark)+E(320,187,209,159,cream,ink,5)+E(320,187,190,141,'none',blue,8)
      +E(320,187,174,128,'none',blue,2)+at(75,135,
        P('M-35-40Q-35-59-16-66V-105H16V-66Q35-59 35-40V98Q35 118 0 118T-35 98Z',teal,ink,5)
        +R(-19,-121,38,26,bark,3,ink)+R(-33,-26,66,79,gold,2,ink)+petal(0,39,.84,3,teal),1,-16)
      +sprig(24,407,.92,25)+at(205,186,sprig(0,0,.81,-7))
      +tomato(213,190,1.03)+tomato(248,126,.81)+tomato(279,183,.71)
      +part('bread',loaf)+part('fish',fish)+part('shine',sparkle(108,186,1.2)+sparkle(203,213,1.1))
      +at(582,185,L('M0-98V145M-17-103V-36H17V-103',ink,13)+L('M0-96V140M-17-101V-36H17V-101',cream,5),1,7),
    ({move,fade},p,t)=>{
      move('bread',402+345*Math.max(0,1-p),115-70*Math.max(0,1-p),-10*(1-p),.78);
      move('fish',322,252+208*Math.min(1,2-p),6*sin(t*.9),.91);
      fade('shine',.58+.42*cos(2*t));
    });

  scenes.sleep = () => print('A reader lies awake under a quilt. The moon moves across the window while the clock turns.',
    ['Bedtime','Still awake','Morning'],[
      'The studies followed people who were free of depression at the start.',
      'Insomnia involves more than an occasional late night. What could be keeping someone awake?',
      'The studies looked for depression later on. A single night can’t predict that outcome.'
    ],sky()+part('light',backdrop('#87bebb','#fbc792'))+part('moon',sun(0,0,48))
      +town(300,215,.81)+R(0,0,236,227,prune)+R(539,0,103,238,prune)
      +L('M236 0V209H540V0M392 0V206M235 121H535',cream,10)
      +clock(117,93,61)+R(0,205,640,175,bark,22,ink)
      +at(163,282,R(-126,-58,261,116,cream,40,ink,6),1,9)
      +at(170,262,C(-5,-6,57,ink)+E(13,2,47,44,pink,ink)+L('M-32-14Q-7-10 5-44',ink,14)
        +part('eye',E(18,-6,12,8,cream,ink)+C(22,-6,6,ink))+L('M6-6q11 6 24 0M34 14h10',ink,3),1,-23)
      +part('quilt',P('M164 394Q181 199 351 225T650 231V400Z',teal,ink,5)
        +repeat(20,i=>at(262+i%7*63,271+Math.floor(i/7)*50,P('M0-16L16 0L0 16L-16 0Z',i%2?mint:gold),.85))
        +at(492,246,cat,.98))+sprig(30,409,.65),
    ({move,fade},p,t)=>{
      fade('light',Math.max(0,p-1)); fade('eye',p);
      move('moon',297+88*p,83-36*sin(p*PI/2),0,.68);
      move('quilt',0,4*sin(1.7*t)-5*p);
    });

  scenes.activity = () => print('A cyclist pedals along an alpine road. Move the rider between the two comparison groups.',
    ['Least active','Most active'],[
      'The least active participants provided the comparison group. Studies measured activity in different ways.',
      'The most active group had 17% lower odds of developing depression. A bike ride illustrates movement, without specifying a dose.'
    ],daylight()+sun(485,94,58)+clouds+peaks+at(152,74,gulls)
      +part('passing',repeat(4,i=>at(i*348,0,forest(0,309,12,1))))+R(0,293,640,87,prune)+L('M0 300H640',gold,5)
      +part('road',repeat(11,i=>R(i*80-84,358,43,6,cream)))
      +part('riderBike',bike())+sprig(33,433,.77,7)+sprig(586,460,.8,17),
    (draw,p,t,distance)=>{
      draw.move('passing',-238*p-(distance*66)%348);
      draw.move('road',-(distance*185)%80);
      draw.move('riderBike',198+210*p,270);
      pedal(draw,(p*210+distance*185)*180/(PI*66*1.6));
    });

  scenes['substance-use'] = () => {
    const leaflet = P('M0 0L-11-23L-6-21L-19-51L-12-48L-24-77L-17-72L-23-111L-17-106L-16-131L-12-126L0-192L12-126L16-131L17-106L23-111L17-72L24-77L12-48L19-51L6-21L11-23Z',mint,ink,3)
      +L('M0 0V-157M0-35L-11-50M0-63L13-78M0-89L-13-106M0-115L9-129',teal,3);
    return print('A botanical print of a cannabis leaf beside two bars comparing odds of psychosis.',
      ['No use','Heaviest use'],[
        'People reporting no cannabis use were the reference group. The line marks one unit of relative odds.',
        'The heaviest-use group had 3.9 times the odds of psychosis. Odds and probability are different measures.'
      ],backdrop('#454064','#81526b')+stars+sun(149,158,103)+part('botany',L('M0 0Q-47 60-29 153',mint,8)
        +repeat(7,i=>at(0,0,leaflet,1-Math.abs(3-i)*.205,(i-3)*34)))
        +R(304,20,302,326,cream,17,ink,5)+label(455,58,'Relative odds',26)
        +R(363,251,68,50,teal,0,ink)
        +part('bar',R(482,106,68,195,red,0,ink))
        +L('M338 302H575M338 251H575',ink,3)
        +label(396,235,'1×',31)+part('ratio',label(516,94,'3.9×',29))
        +label(396,330,'None',23)+label(516,330,'Heaviest',23),
      ({move,fade},p,t)=>{
        move('botany',153,242,-6+4*sin(t*1.3)+p*7,.95);
        fade('bar',.18+.82*p); fade('ratio',p);
      });
  };
}());
