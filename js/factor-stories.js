'use strict';
/* Illustrated human stories. The scenes use the same SVG primitives, playback clock
   and reduced-motion controls as the other leaves. All characters are fictional. */
window.createFactorStories = function ({
  print: makePrint, P, L, C, R, E, at, part, fade, flip, repeat, backdrop, label, sparkle, sprig,
  ink, cream, gold, red, teal, mint, lilac, pine, blue, prune, bark
}) {
  const scenes = {};
  const { sin, cos, abs, max, min } = Math;
  const clamp = v => max(0, min(1, v));
  const paper = '#fff5dd', rose = '#dc5860', sage = '#71b9a2', indigo = '#41466f';
  const honey = '#d98b59', amber = '#af6449', peach = '#ffc097', brown = '#804238';
  // Blend the selected situations directly. Jumping straight to safety, for
  // example, should never flash the anger-recognition task on the way there.
  function print(description,labels,notes,art,paint) {
    const weights = labels.map((_,i)=>i===0?1:0);
    let last = 0;
    return makePrint(description,labels,notes,art,(draw,p,t,distance,choice)=>{
      const progress = t===0 ? p : choice;
      const ease = t===0 ? 1 : 1-Math.exp(-9*(t-last));
      last = t;
      for(let i=0;i<weights.length;i++){
        const target = clamp(1-abs(progress-i));
        weights[i] += (target-weights[i])*ease;
        if(abs(weights[i]-target)<.001) weights[i]=target;
      }
      paint(draw,p,t,weights,Math.round(progress));
    });
  }

  const solid = (d,c,w=3.5) => P(d,c,ink,w);
  const type = (x,y,text,size=26,c=ink,anchor='middle') =>
    `<text x="${x}" y="${y}" fill="${c}" font-family="var(--f-body)" font-weight="680" font-size="${size}" text-anchor="${anchor}">${text}</text>`;
  const moveableLine = (id,d,width=3) => `<path data-part="${id}" d="${d}" fill="none" stroke="${ink}" stroke-width="${width}"/>`;
  const dash = (x,y,s=1) => at(x,y,L('M0 0L-8-19M10 1l8-24M20 6l16-10',gold,5),s);
  const heart = solid('M0 25C-7 18-34 2-23-14Q-14-26 0-12Q15-26 24-13C34 2 7 19 0 25Z',rose);
  const mug = (x,y,c,s=1) => at(x,y,E(0,4,43,7,'#613447')+C(28,-26,13,'none',ink,12)
    +C(28,-26,13,'none',c,6)+solid('M-28-46H29L25-10Q24 1 11 1H-13Q-25 1-26-11Z',c)
    +E(0,-46,28,5,brown,ink)+L('M-16-33l1 18',cream,4),s);
  const steam = L('M-5-7Q-17-20-4-31T-5-54M10 0Q1-12 10-19T13-33',cream,4);
  const lamp = (x,y,s) => at(x,y,L('M0-200V-31',ink,5)+C(0,0,20,cream,ink)
    +solid('M-67 1L-33-52H33L67 1Z',gold)+L('M-45-11L-28-41',paper,5)
    +L('M-11 30l-6 14M12 30l6 14M-45 19l-15 12M45 19l15 12',gold,5),s);

  // The head pivots at the neck. Each face has its own gaze, eyebrows and
  // mouth so the same person can listen, look away or speak during a choice.
  function hair(style,c) {
    const glint = c===cream ? '#a68886' : '#90677a';
    const bun = C(-43,-58,30,c,ink,4)+L('M-64-54q0-17 16-23',glint,3);
    const curls = solid('M-42 14Q-66 10-57-14C-73-26-59-46-50-47Q-53-71-32-66Q-20-90-2-75Q14-91 27-69Q54-74 55-51Q77-32 52-17Q36-9 24-29Q22-6 4-10L-2-26Q-11-8-25-14L-32 8Z',c)
      +L('M-50-31q0-13 12-14m5-6q1-11 11-11m7 23q0-11 12-11m11-8q10-4 14 6m6 12q5-4 9 2',glint,3);
    const sweep = solid('M-47 13Q-68-29-44-53C-17-83 28-68 43-49L55-49Q47-30 20-30L27-44Q10-24-14-20L-26-6L-32 14Z',c)
      +L('M-41-22Q-42-41-12-54M-21-26Q-1-32 9-45',glint,3);
    if (style==='curls') return curls;
    if (style==='cap') return curls+solid('M-60-30Q-73-72-38-81Q15-99 39-66L53-42Z',teal)
      +at(-5,-44,R(-59,-12,120,27,red,8,ink,4)+repeat(8,i=>L('M'+(-48+i*12)+'-5v12',bark,2))
        +R(28,-7,22,17,cream,3,ink),1,-7);
    if (style==='bun') return bun+sweep+L('M-49-43l14-14',gold,7);
    if (style==='bob') return solid('M-38 15L-50 37Q-86-27-41-60C12-94 54-57 50-16Q27-13 14-35L15-20L3-21L-1-34L-6-19L-29-15Z',c)
      +L('M-48-14Q-46-47-21-55M-38-26q0-14 14-21',glint,3);
    if (style==='twists') return sweep+repeat(4,i=>L(`M${-32-i*6} -32q-18 25 -4 73`,i%2?c:glint,5));
    return sweep;
  }

  function actor(id,{skin=peach,shirt=red,style='curls',color=ink,outfit='knit',left=false,glasses=false,kid=false}={}) {
    const back = (style==='bob'||style==='twists') ? solid('M-51-28Q-23-69 35-41L64 53Q23 77-69 51Z',color) : '';
    const ear = solid('M-34-4Q-56-20-53 1Q-51 17-34 16',skin,3)+L('M-46 0l6 5',ink,2.4);
    const eye = x=>at(x,0,E(0,0,10,7,paper,ink,2.4)+part(id+'look'+x,C(1,0,5.7,ink)+C(3,-2,1.8,paper)));
    const head = solid('M-43-11Q-46-61 7-56C43-52 45-16 45 4L46 21Q43 51 18 54Q-12 57-31 34L-41 10Z',skin)
      +fade(.22,P('M-37-23Q-32 38 18 53Q-20 58-38 23Z',bark))
      +hair(style,color)+ear
      +part(id+'eyes',eye(-6)+eye(31))
      +at(-7,-12,part(id+'browL',L('M-9 0Q-1-4 9-1',ink,4)))
      +at(32,-12,part(id+'browR',L('M-7 0Q-1-4 7 0',ink,4)))
      +L('M16 4L21 15L14 17',ink,2.5)
      +fade(.56,E(-11,18,11,5,rose)+E(38,17,6,4,rose))
      +repeat(3,i=>C(-14+i*5,14+i%2*4,1.25,brown))
      +moveableLine(id+'mouth','M4 31Q15 36 26 30',3.3)
      +(glasses?C(-6,1,16,'none',ink,4)+C(32,1,15,'none',ink,4)+L('M11 0h5M-25-3l-12-3',ink,4):'')
      +(style==='bun'||style==='twists'?C(-43,20,7,'none',gold,4):'');
    const torso = solid('M-103 226L-93 129Q-89 84-59 73L-25 62L18 60L59 73Q89 83 92 126L104 226Z',shirt,4)
      +fade(.3,P('M-91 126L-52 88L-50 226H-102ZM68 122L99 226H58Z',prune))
      +L('M-63 121l8 83M60 129l-4 76',ink,3)
      +solid('M-22 33L-25 65Q-2 89 21 65L21 40Z',skin)
      +fade(.32,P('M-21 34L20 41L20 64L-18 49Z',bark));
    const details = {
      knit: L('M-35 65Q-6 106 31 66M-45 72Q-8 128 41 72',cream,5)
        +repeat(8,i=>at(-46+i*13,116+cos(i*1.78)*3,L('M-4-3l4 5 4-5',cream,3))),
      hoodie: solid('M-4 96Q-42 36-79 71Q-75 102-14 112L-7 103Q44 112 77 69Q44 43-4 96Z',shirt)
        +L('M-18 102v43M14 101l5 34',paper,4)+L('M-18 141v9M20 134v9',ink,6)
        +P('M40 107L44 117L54 118L47 124L49 134L40 129L30 134L32 124L25 118L36 117Z',cream),
      jacket: solid('M-42 69L4 105L-26 122L-64 77ZM39 68L4 105L30 119L60 75Z',cream)
        +L('M4 105v95',ink)+repeat(3,i=>C(13,131+i*21,4,cream,ink,2)),
      stripes: repeat(4,i=>L('M-57 '+(102+i*24)+'l114 4',cream,8))+L('M-26 66Q-4 101 26 66',ink,5)
    };
    const body = at(0,-57,back+torso+details[outfit])+part(id+'head',at(0,-57,head,kid?1.1:1));
    const pieces = at(0,57,part(id+'pose',body));
    return left?flip(pieces):pieces;
  }

  function express(draw,id,t,smile=0,tilt=0,look=1,phase=0) {
    const time=t+phase;
    const blink=1-.93*Math.pow(max(0,cos(time*1.57+1)),180);
    draw.move(id+'pose',0,1.65*sin(2*time));
    draw.move(id+'head',0,0,tilt+1.6*sin(time*1.9));
    draw.set(id+'eyes','transform',`scale(1 ${blink})`);
    draw.move(id+'look-6',look*3);
    draw.move(id+'look31',look*3);
    draw.move(id+'browL',0,0,-6+smile*14);
    draw.move(id+'browR',0,0,6-smile*14);
    draw.set(id+'mouth','d',`M4 31Q15 ${31+smile*12} 26 30`);
  }

  // A hand resting on the table, with a cuff and thumb on the near side.
  const arm = (shirt,skin) => solid('M-21 25Q-26-16 3-17L76-15L78 25Z',shirt)
    +solid('M69-16H90V25H69Z',shirt)+L('M76-10V16M83-10V16',cream,2.5)
    +solid('M90-9L105-12Q119-23 125-14L119-9Q142-10 143 7L139 15H90Z',skin)
    +L('M120-8h-12M135 1l1 11M126 3l1 8',ink,2);
  const chair = R(-79,-32,158,168,prune,27,ink,5)+L('M-52-16h102',lilac,5);
  const chat = solid('M-35-23Q-60-15-50 9Q-44 24-23 21L-33 42L-1 22Q46 27 53 4Q64-34-35-23Z',cream)
    +repeat(3,i=>C(-21+i*20,0,5.5,ink));
  const table = y=>R(-4,y,648,387-y,'#bf6852',0,ink,5)
    +L(`M-4 ${y+9}H645M50 ${y+34}h82m199 15h65m16 0h31`,'#ed9a65',4);

  // One difficult evening. Presence and availability can change independently.
  scenes.people = () => {
    const skyline = R(64,22,512,238,indigo,18,ink,6)+C(476,80,37,cream)+C(491,67,34,indigo)
      +repeat(9,i=>sparkle(94+53*i,47+(57*i)%62,.43+i%3*.13))
      +repeat(13,i=>at(66+39*i,254,R(0,-85-i%4*13,40,142,ink)+repeat(4,j=>R(9+j%2*16,-65-i%4*13+23*Math.floor(j/2),8,13,(i+j)%3?gold:indigo))))
      +L('M202 25V260M438 25V260M66 127H570',ink,9);
    const phone = R(-20,-57,45,91,ink,9,ink)+R(-14,-49,33,66,blue,4)+C(1,26,4,cream)
      +solid('M-25 43L-31 6Q-27-5-17 3L-9 10L0 6Q15 6 16 24L7 48Z',honey);
    const room = backdrop('#665280','#b56870')+skyline+at(111,245,chair)+at(530,245,chair)
      +part('warm',fade(.27,P('M231 0H411L630 324H0Z',gold)))+lamp(318,38,.78)
      +sprig(14,290,1.18,-4)+sprig(592,291,.97,2);
    const heroine = part('lea',actor('l',{style:'bob',shirt:red,skin:honey}));
    const friends = part('friends',at(110,174,actor('f',{style:'curls',skin:amber,shirt:mint,outfit:'jacket'}))
      +at(531,168,actor('g',{style:'twists',skin:peach,color:brown,shirt:gold,left:true,outfit:'stripes'}))
      +part('phones',at(166,267,phone,.94,-9)+at(463,267,flip(phone),.94,12)));
    const family = part('family',at(129,166,actor('a',{style:'bun',color:cream,skin:honey,shirt:teal,glasses:true}))
      +at(519,183,actor('b',{style:'curls',skin:honey,shirt:lilac,outfit:'hoodie',left:true}),.94)
      +at(180,269,arm(teal,honey),.84,-17));
    return print('Léa sits at the same table alone, among people looking at phones, with friends who listen, or with family.',
      ['Isolated','Unheard','Friends','Family'],[
        'Léa has just lost her job. She wants to talk, but tonight she has nobody to call.',
        'Three people at dinner. Two are scrolling. Léa is surrounded by people and still feels alone.',
        'Her friends put their phones away and ask, “What happened?” The number of people at the table hasn’t changed.',
        'Her mother offers to look after the children during interviews. Practical help changes what Léa can do tomorrow.'
      ],room+heroine+friends+family+table(294)
        +part('sleeves',at(246,293,arm(red,honey),.7)+at(392,295,flip(arm(red,honey)),.69))
        +part('extraCups',mug(116,340,mint)+mug(518,341,gold))
        +mug(325,338,paper)+part('tea',steam)
        +part('ask',chat)+part('love',at(210,79,heart,1,-12)+dash(233,66,.68)),
      (draw,p,t,weights)=>{
        const company=1-weights[0],listen=weights[2]+weights[3],family=weights[3];
        draw.fade('warm',.25+.75*listen);
        draw.move('lea',318,168-12*listen,0,1.12);
        express(draw,'l',t,-.7+1.25*listen,12-16*listen,-.5-.5*listen);
        draw.move('friends',0,134*(1-company+family));
        draw.fade('friends',weights[1]+weights[2]);
        draw.move('family',0,111*(1-family)); draw.fade('family',family);
        draw.move('phones',0,85*listen); draw.fade('phones',weights[1]);
        draw.move('extraCups',0,109*(1-company));
        draw.move('sleeves',0,2*sin(t*2));
        draw.move('ask',188,71+4*sin(2*t),-8,.85); draw.fade('ask',listen-family);
        draw.fade('love',family); draw.move('love',0,3*sin(t*3));
        draw.move('tea',328,286+6*cos(1.7*t)); draw.fade('tea',.6+.3*sin(t*2));
        express(draw,'f',t,.35*listen,22-27*listen,1,1);
        express(draw,'g',t,.4*listen,23-27*listen,1,2.1);
        express(draw,'a',t,.51,3,1,2.3);
        express(draw,'b',t,.44,-2,1,1.4);
      });
  };

  // Illustrative arithmetic only. This is a household budget, never a score
  // for depression. All amounts update as one snapshot.
  scenes.socioeconomic = () => {
    const budgets = [
      {pay:1500,help:0}, {pay:1200,help:0}, {pay:1200,help:200}
    ];
    const receipt = R(0,0,290,325,paper,8,ink,5)+P('M4 325'+repeat(14,()=> 'l10 9 10-9'),paper)
      +R(10,10,270,53,teal,4)+type(145,46,'This month',31,paper)
      +type(20,103,'Pay',27,ink,'start')+type(20,141,'Support',27,ink,'start')
      +type(20,179,'Rent',27,ink,'start')+type(269,179,'−€800',27,ink,'end')
      +type(20,217,'Essentials',27,ink,'start')+type(269,217,'−€550',27,ink,'end')
      +L('M19 240H271',ink,3)
      +budgets.map(({pay,help},i)=>{
        const net=pay+help-1350;
        return part('sum'+i,type(269,103,'€'+pay.toLocaleString('en-US'),27,ink,'end')
          +type(269,141,help?'€'+help:'€0',27,ink,'end')
          +R(13,254,264,56,net<0?'#ffc6ae':'#b8e4cd',9)
          +type(23,292,net<0?'Short':'Left',29,ink,'start')
          +type(265,292,'€'+abs(net),32,net<0?bark:pine,'end'));
      }).join('');
    const calendar = R(0,0,220,133,paper,9,ink,4)+R(0,0,220,35,red,7,ink)
      +type(110,26,'Shifts',24)+repeat(10,i=>R(12+(i%5)*41,47+41*Math.floor(i/5),30,30,i%5===0?lilac:mint,4))
      +part('crosses',L('M16 51l22 22m-22 0 22-22M16 92l22 22m-22 0 22-22',bark,5));
    const apron = solid('M-49 90L-64 70L-76 81L-60 123L-68 191H68L58 119L68 78L54 75L43 101Z',teal)
      +L('M-35 134H28V159H-35Z',mint,4);
    const wallet = solid('M0 0L42-35L126-20L103 27Z',brown)
      +repeat(3,i=>part('cash'+i,at(28+i*26,-7,R(-15,-52,36,71,mint,3,ink)
        +C(3,-27,10,teal),1,i*7-9)))
      +R(-2,-6,124,58,bark,9,ink,4)+R(77,8,56,26,honey,7,ink)+C(90,21,6,gold,ink);
    return print('The same worker faces the same rent with regular pay, cancelled shifts and a cash transfer. A receipt shows the money left or missing.',
      ['Full shifts','Hours cut','Cash help'],[
        'An example budget. After rent, food, travel and bills, Sam has €150 left for the month.',
        'Two shifts disappear. Sam is €150 short. Which bill can wait, and how much sleep will that decision cost?',
        'A €200 payment covers the gap with €50 left. What would change if Sam also knew next month’s hours?'
      ],backdrop('#efb379','#fbe4b0')+at(20,18,calendar,.81,-2)+lamp(264,63,.68)
        +part('dim',fade(.35,R(0,0,640,380,indigo)))
        +part('worker',actor('sam',{shirt:gold,skin:amber,style:'sweep',outfit:'stripes',glasses:true})+apron)
        +table(291)+at(58,295,arm(teal,amber),.77)+at(189,300,wallet,.93,6)
        +mug(65,345,cream,.98)+part('receipt',receipt),
      (draw,p,t,weights,index)=>{
        const cut=1-weights[0],short=weights[1];
        draw.fade('dim',short); draw.fade('crosses',cut);
        draw.move('worker',153,182+9*short,0,1.15);
        express(draw,'sam',t,.32-short*1.21,6+12*short,1);
        draw.move('receipt',326,23+3*sin(t*1.4),1.2-.8*p);
        for(let i=0;i<3;i++){
          draw.fade('sum'+i,i===index?1:0);
          const loss=i===0?cut:i===1?short:0;
          draw.move('cash'+i,0,46*loss); draw.fade('cash'+i,1-loss);
        }
      });
  };

  // Keep the speech fixed. Add evaluation first and then take control of
  // the timing away. The timer identifies a condition, not a cortisol value.
  scenes['life-events'] = () => {
    let deadline = null;
    const backdropArt = backdrop('#35365b','#917daf')
      +repeat(2,i=>at(i*640,0,i===0?curtain():flip(curtain())))
      +L('M0 315H640',ink,22);
    function curtain() {
      return solid('M0 0H142Q111 89 58 194Q124 282 113 355H0Z',bark)
        +P('M14 0L42 172L59 0M87 0L52 179L120 0M40 204L19 355H58Z',rose)
        +L('M0 182L62 195',gold,12);
    }
    const timer = R(-79,-51,158,102,ink,18,cream,4)+type(0,-14,'Time left',23,paper)
      +part('seconds',label(0,30,'0:10',41,gold));
    const audience = (x,y,s,hair,shirt) => at(x,y,
      solid('M-108 113Q-108 56-46 36L-25 29L25 29L48 36Q105 52 108 113Z',shirt)
      +R(-24,17,48,38,honey,10,ink)+C(0,0,49,hair,ink,5)
      +L('M-33 10Q-42-21-19-31',hair===cream?'#c29778':indigo,6)
      +L('M-36 37Q-4 69 36 37',paper,5),s);
    const clipboard = R(-55,-65,110,141,gold,7,ink,4)+R(-45,-55,90,120,paper,4,ink)
      +R(-24,-70,48,19,teal,7,ink)+repeat(3,i=>at(-33,-27+i*31,
        R(0,0,13,13,'none',1,ink,2)+L('M22 6h42',ink,3)))
      +part('mark',L('M-35-23l10 9 15-21M-35 8l10 9 15-21',bark,5));
    const stand = solid('M231 267H407L395 369H243Z',bark)+R(218,244,204,36,honey,6,ink,5)
      +L('M237 254h152',gold,4)+C(318,328,31,gold,ink,4)
      +L('M404 244Q426 207 399 189',ink,7)
      +at(393,183,R(-20,-10,46,22,prune,9,ink)+C(-16,0,12,ink),1,22);
    return print('A speaker rehearses alone. A judging panel appears, then the panel cuts the speaking time short.',
      ['Rehearsal','Being judged','No control'],[
        'You know the speech. Alone on stage, you can stop, take a breath and start over.',
        'Two judges start scoring you. The risk of a poor evaluation can trigger the body’s stress response.',
        'Ten seconds left. Across 208 lab studies, judgement plus little control led to the largest cortisol rises and slowest recovery.'
      ],backdropArt+part('beam',fade(.29,P('M231-8H409L535 318H93Z',cream)))
        +part('speaker',actor('s',{style:'bun',skin:peach,color:brown,shirt:mint,outfit:'jacket'}))
        +part('notes',at(296,226,R(-57,-35,115,73,paper,4,ink)
          +L('M-43-19h76m-77 12h52m-51 12h70',teal,3),1,-7))
        +stand+part('judges',audience(97,309,1.3,ink,teal)+audience(548,312,1.25,cream,indigo)
          +at(462,329,clipboard,.83,15)+part('pen',at(461,332,R(-4,-76,11,82,red,2,ink)+solid('M-4 6L1 20L7 6Z',gold),1,50)))
        +part('timer',timer)+part('marks',dash(405,136,.95)),
      (draw,p,t,weights)=>{
        const publicView=1-weights[0],clock=weights[2];
        draw.fade('beam',.28+.58*publicView);
        draw.move('speaker',317,120+6*p,0,1.32);
        express(draw,'s',t,.5-.59*p,-4+4*p,sin(t*1.6));
        draw.move('notes',3*sin(t*(3+5*p))*p,2*cos(3*t));
        draw.move('judges',0,175*(1-publicView));
        draw.move('pen',6*sin(5*t),4*sin(7*t)); draw.fade('mark',publicView);
        draw.move('timer',520,87-156*(1-clock),3*sin(2*t)*clock);
        draw.fade('marks',clock*(.74+.26*sin(t*3)));
        if(clock>.5 && deadline===null) deadline=t+10;
        if(clock<=.5) deadline=null;
        if(deadline!==null){
          const seconds=max(0,Math.ceil(deadline-t));
          draw.text('seconds',seconds ? '0:'+String(seconds).padStart(2,'0') : 'Stop');
        }
      });
  };

  // Two groups per age, side by side, just as in the study design. The
  // direction labels refer to the salivary cortisol response to the task.
  scenes.development = () => {
    function pair(x,helper,parent) {
      const adult = actor('coach'+x,{style:parent?'bun':'bob',color:parent?brown:ink,
        shirt:parent?teal:lilac,outfit:parent?'knit':'jacket',glasses:!parent,skin:parent?honey:peach});
      const pupil = (age,opts) => part(age+x,actor(age+x,{
        left:true,shirt:gold,skin:honey,...opts
      }));
      return at(x,0,`<svg width="320" height="380" overflow="hidden">`+R(0,0,320,380,parent?'#f6b77c':'#94b1c8')
        +R(10,12,300,224,parent?'#ffdab0':'#b9d1db',15,ink)
        +R(22,21,276,51,ink,25)+type(160,56,helper,27,paper)
        +at(78,157,adult,.89)
        +pupil('young',{style:'curls',kid:true,outfit:'stripes'})
        +pupil('older',{style:'sweep',outfit:'hoodie'})
        +R(0,266,320,114,prune,1,ink)+R(0,253,320,20,honey,1,ink)
        +part('script'+x,at(165,250,R(-39,-30,88,49,paper,3,ink)+L('M-26-17h57M-26-7H8m-34 10h52',blue,3),.86,-9))
        +at(25,243,arm(parent?teal:lilac,parent?honey:peach),.77)
        +type(160,299,'Cortisol',25,cream)
        +(parent?part('flat',type(160,329,'Little change',30,mint)): '')
        +part('rise'+x,type(160,329,'Rose',30,gold)+L('M218 329v-24m-9 10 9-10 9 10',gold,4))+'</svg>');
    }
    return print('Before a speech, one group practises with a parent and another with a stranger. Compare the cortisol response at two ages.',
      ['Ages 9–10','Ages 15–16'],[
        'At 9–10, cortisol rose in children who prepared with a stranger. In those who prepared with a parent, the rise largely disappeared.',
        'At 15–16, cortisol rose in both groups. A teenager could still feel supported. What else would you measure?'
      ],pair(0,'With a parent',true)+pair(320,'With a stranger',false)+L('M320 0V380',ink,6),
      (draw,p,t)=>{
        for(const x of [0,320]){
          express(draw,'coach'+x,t,.5,6,1,x/200);
          draw.move('young'+x,243,177-25*p,0,.78);
          draw.move('older'+x,234,167-30*p,0,.94);
          draw.fade('young'+x,1-p);draw.fade('older'+x,p);
          express(draw,'young'+x,t,.24,7,1,.6);
          express(draw,'older'+x,t,.24,7,1,.9);
          draw.move('script'+x,0,2*sin(2*t));
        }
        draw.fade('flat',1-p); draw.fade('rise0',p);
      });
  };

  scenes['early-life'] = () => {
    const bear = C(-40,-39,18,honey,ink,4)+C(40,-39,18,honey,ink,4)
      +C(0,0,50,honey,ink,4)+E(0,18,28,21,cream,ink)
      +C(-19,-8,5,ink)+C(19,-8,5,ink)+E(0,10,9,6,ink)
      +L('M0 16v8m-11 0q5 5 11 0q6 5 11 0',ink,2.4);
    // No act of violence is depicted. The second panel illustrates the
    // perception task separately, with the brows visible before the mouth.
    const door = R(40,-12,248,316,prune,1,ink,6)
      +P('M40 305H288L410 380H0Z','#7e5470')
      +P('M103 306Q65 229 94 166L129 142Q86 111 126 71Q178 41 202 103L222 119L200 127Q205 149 182 148L187 162Q250 192 221 306Z',ink)
      +P('M242 114L257 103L263 115L279 107L264 129L254 118Z',gold)
      +solid('M33-19L120 16V340L33 311Z',indigo,5)+L('M49 8L103 27V199L49 187Z',blue,5)
      +C(103,220,10,gold,ink);
    const cueFace = C(0,0,132,cream,ink,5)+E(0,0,99,112,honey,ink,4)
      +solid('M-97-15L-105-69Q-103-102-79-93C-64-125-39-135-19-119Q6-151 36-119Q75-130 79-97Q113-86 94-16L77-53Q37-32 19-61Q-5-42-34-63L-78-47Z',ink)
      +repeat(2,i=>at(i?43:-43,-5,E(0,0,23,13,paper,ink)+C(0,0,10,ink)+C(3,-2,3,paper)
        +L(i?'M-23-9L20-29':'M-20-29L23-9',ink,10)))
      +L('M-2-2L-10 33L6 36M-31 70Q0 45 31 70',ink,5)
      +part('mask',R(-133,0,266,120,indigo,12,ink,4)+repeat(18,i=>L('M'+(-118+i*13)+' 27l11-12',lilac,2))
        +type(0,79,'?',45,paper));
    const child = actor('small',{style:'curls',skin:peach,left:true,kid:true,shirt:gold,outfit:'stripes'});
    const caretaker = actor('safe',{style:'twists',skin:amber,color:ink,shirt:mint,outfit:'jacket'});
    const bedroom = backdrop('#7e719a','#ccb1c0')+R(0,302,640,78,indigo)+door
      +at(558,82,sparkle(0,0,1.3)+sparkle(40,-34,.84)+sparkle(-51,-32,.64))
      +R(304,266,368,122,teal,52,ink,5)+R(336,225,249,121,cream,50,ink,4)
      +R(301,321,384,100,sage,20,ink,5)+repeat(10,i=>at(320+i*36,354,sparkle(0,0,.68)));
    return print('A child holds a toy bear near a doorway. Explore an anger recognition task and a conversation with a trusted adult.',
      ['At home','The eyes','Full face','Safety'],[
        'When an adult hits a child at home, spotting the first sign of anger may help the child anticipate danger. The abuse is never the child’s fault.',
        'With the mouth hidden, what do the eyes and eyebrows tell you? Reveal the face to see if your first impression changes.',
        'In a lab task, children who had experienced physical abuse recognised anger from fewer visual clues than other children did.',
        'A trusted adult listens, believes the child and acts to keep them safe. What helps a child feel safe again when a voice rises?'
      ],bedroom+part('safeRoom',R(0,0,640,380,'#fbcd91')+sprig(14,329,1.19)+R(0,305,640,75,bark)
          +at(179,170,caretaker,1.6)+at(259,317,arm(mint,amber),1,-7)+at(296,76,heart,.85))
        +part('task',R(0,0,350,380,indigo)+at(176,155,cueFace)
          +type(174,335,'What do you see?',27,paper))
        +part('little',child)+part('toy',bear)
        +part('hug',at(533,327,flip(arm(gold,peach)),.82,5)+at(375,317,arm(gold,peach),.63,9)),
      (draw,p,t,weights)=>{
        const test=weights[1]+weights[2],safe=weights[3];
        draw.fade('safeRoom',safe);
        draw.move('task',-352*(1-test));
        draw.move('mask',0,23+94*weights[2]+1.5*sin(t));draw.fade('mask',1-weights[2]);
        draw.move('little',461,171-20*safe,0,1.4);
        express(draw,'small',t,-.7+.9*safe,6-10*safe,1);
        draw.move('toy',454,310+2*sin(2*t)-12*safe,-7,.99);
        draw.move('hug',0,15+2*sin(2*t)-12*safe);
        express(draw,'safe',t,.08,4,1,1);
      });
  };

  const locker = i=>at(i*107,0,R(0,0,107,380,[teal,blue,indigo][i%3],2,ink)
    +R(9,12,89,345,'none',5,ink,2)
    +repeat(3,j=>R(28,27+j*11,52,5,ink,3))
    +R(73,154,14,54,gold,2,ink)+C(80,189,4,ink));
  const straps = L('M-64 78Q-34 95-36 209M63 81Q49 94 50 209',ink,22)
    +L('M-64 78Q-34 95-36 209M63 81Q49 94 50 209',indigo,12)
    +R(-53,127,24,16,gold,3,ink);
  const headphones = L('M-53-4C-72-93 55-98 49-18',ink,12)
    +L('M-53-4C-72-93 55-98 49-18',lilac,6)
    +at(-48,3,R(-14,-21,28,46,lilac,12,ink,4)+R(-18,-16,16,35,cream,9,ink),1,-14)
    +L('M-47 25Q-50 72 8 117',ink,3);

  scenes.teens = () => {
    const teen = actor('pupil',{skin:honey,shirt:red,outfit:'hoodie',style:'sweep'})
      +straps+part('music',headphones)
      +at(-26,181,R(-41,-53,93,105,teal,4,ink,4)+L('M-31-51V47',cream,4)
        +R(-19,-38,55,26,paper,1,ink,2)+L('M-10-25H25',ink,3),1,-13)
      +at(-75,172,arm(red,honey),.78,-10);
    const classmates = at(382,164,actor('peer1',{style:'cap',shirt:gold,skin:peach,outfit:'jacket'})+straps,1.15)
      +at(553,145,actor('peer2',{style:'curls',skin:amber,shirt:mint,left:true,outfit:'hoodie'})+straps,1.21)
      +at(550,331,C(0,0,52,red,ink,4)+L('M-51 0H51M0-51V51M-31-41Q15 0-31 41M31-41Q-15 0 31 41',ink,3),1,-23);
    const notebook = R(0,0,341,338,paper,11,ink,5)
      +repeat(8,i=>R(18+i*41,-9,12,25,gold,4,ink))
      +type(170,59,'Depression at 18',31)
      +L('M20 78H320',ink,3)+type(170,111,'Bullying at 13',26,prune)
      +['None','Frequent'].map((name,i)=>{
        const value=[5.5,14.8][i];
        return at(25,149+i*87,type(0,0,name,26,ink,'start')+type(289,0,value+'%',27,ink,'end')
          +R(0,12,289,23,'#ebd9c4',5)+R(0,12,16*value,23,i?bark:teal,4));
      }).join('')
      +type(171,309,'UK cohort',24,prune);
    return print('Teenagers in a school corridor. See how exclusion can become bullying and compare depression at age 18 in two groups.',
      ['At school','Bullying','Five years later'],[
        'Alex is 13. The other two are planning the weekend. Alex wants to join in.',
        'Every Friday they mock Alex and shut him out. What might it feel like to walk into that corridor each morning?',
        'At 18, 14.8% of those frequently bullied at 13 had depression, compared with 5.5% of those reporting no bullying.'
      ],repeat(6,locker)+part('shadow',P('M0 0H368L247 380H0Z',ink))
        +part('class',classmates)+part('talk',chat)+part('whisper',at(471,45,solid('M-71-25H68Q89-25 89-6V8Q89 27 68 27H1L-29 46L-20 27H-71Q-90 27-90 8V-6Q-90-25-71-25Z',cream)
          +type(0,11,'Not you.',29,bark),.96,-3))
        +part('alex',teen)+part('results',notebook),
      (draw,p,t,weights)=>{
        const excluded=1-weights[0],later=weights[2];
        draw.fade('shadow',excluded*.48);
        draw.move('alex',183-55*excluded,156+16*excluded-29*later,0,1.36);
        express(draw,'pupil',t,.45-1.23*excluded+.83*later,13*excluded-15*later,1-1.54*excluded+1.4*later);
        draw.move('music',0,1.5*sin(2*t),12*excluded-14*later);
        draw.move('class',14*excluded+412*later,7*excluded);
        draw.move('talk',264+177*excluded,58+3*sin(2*t),0,.87);
        draw.fade('talk',1-excluded); draw.fade('whisper',excluded-later);draw.move('whisper',0,2*sin(2*t));
        express(draw,'peer1',t,.57,9*excluded,1,1);
        express(draw,'peer2',t,.66,6*excluded,1,2.3);
        draw.move('results',648-380*later,24,1.3*(1-later));
      });
  };

  // Four stories share one leaf. Keep the people and setting fixed within
  // each comparison, with the study population and outcome in the caption.
  const stories = {};
  scenes['substance-use'] = (name = 'cannabis') => stories[name]();

  const skyline = repeat(14,i => {
    const h = 47+(i*37)%86;
    return at(i*48,0,R(0,-h,49,h,i%2?pine:indigo,2,ink)
      +repeat(6,j=>R(8+j%3*13,-h+10+Math.floor(j/3)*17,7,10,(i+j)%3?gold:ink,1)));
  });
  const bulbs = L('M-16 7Q320 95 656 7',ink,4)+repeat(13,i=>{
    const x=19+i*50;
    return at(x,51-42*((x-320)/336)**2,
      L('M0 0v12',ink,4)+C(0,19,10,cream,ink)+fade(.19,C(0,19,19,gold)));
  });
  const chatter = (text,w) => R(-w/2,-27,w,54,paper,24,ink,4)
    +type(0,10,text,29)+C(-w*.36,37,8,paper,ink)+C(-w*.47,53,5,paper,ink);
  const attention = L('M0-19l23-14M4-4l35-5M4 13l26 7',gold,5);

  stories.cannabis = () => {
    const leaflet = solid('M0 0L-9-18L-5-16L-15-39L-10-37L-17-57L-11-55L0-101L11-55L17-57L10-37L15-39L5-16L9-18Z',teal,2.5)
      +L('M0 0V-77M0-30l-7-11M0-49l7-10',mint,2);
    const tin = E(0,0,89,13,prune)+R(-68,-112,136,111,mint,19,ink,5)
      +R(-70,-123,140,26,teal,8,ink,4)+repeat(11,i=>L('M'+(-58+11.5*i)+'-117v13',mint,2))
      +E(0,-51,55,43,cream,ink)
      +at(0,-28,L('M0-6V14',teal,6)+repeat(7,i=>at(0,0,leaflet,1-abs(i-3)*.17,33*(i-3))),.61);
    const art = backdrop('#414273','#e89180')+at(0,270,skyline)+bulbs
      +at(385,209,actor('nico',{skin:amber,shirt:gold,style:'curls',outfit:'stripes'}),.88)
      +at(551,204,actor('lou',{skin:peach,shirt:lilac,style:'bob',left:true,outfit:'jacket'}),.94)
      +part('laugh',at(472,106,solid('M-42-26Q-71-25-67 4Q-64 25-41 24L-46 43L-14 25H41Q67 24 68 0Q67-27 39-26Z',cream)
        +type(0,10,'Ha ha!',29),.9,-4))
      +part('unease',fade(.29,R(0,0,640,380,indigo)))
      +R(288,293,364,63,brown,1,ink)+L('M289 302H640',gold,5)
      +part('mara',actor('m',{skin:honey,shirt:red,style:'twists',outfit:'knit'}))
      +table(325)+at(70,327,arm(red,honey),1.2)+at(357,365,tin,.93)
      +at(586,345,mug(0,0,cream),.92)+part('doubt',chatter('About me?',195))
      +part('alarm',at(249,194,attention,.82,-24));
    return print('Mara is on a roof terrace. Two friends laugh. After THC, she wonders whether they are laughing at her.',
      ['At the party','After THC'],[
        'Two friends laugh across the terrace. Mara hasn’t heard the joke. She smiles anyway.',
        'Now Mara wonders if they’re laughing at her. THC, the main intoxicating compound in cannabis, can heighten suspicion in some people.'
      ],art,(draw,p,t)=>{
        draw.move('mara',158-12*p,174+9*p,0,1.53);
        express(draw,'m',t,.83-1.6*p,1+6*p,.9-.4*p*(1+sin(2.4*t)));
        for(const [i,id] of ['nico','lou'].entries()){
          express(draw,id,t,1,-5+4*sin(3*t+i),.96,2*i+.6);
          draw.set(id+'mouth','d',`M4 30Q15 ${40+6*sin(5*t+i)} 26 29`);
        }
        draw.move('laugh',60*p,4*sin(2*t)-12*p);
        draw.fade('unease',p); draw.fade('alarm',p);
        draw.move('doubt',338,82-37*(1-p)+3*sin(1.7*t),-4);
        draw.fade('doubt',p);
      });
  };

  stories.cocaine = () => {
    // The packet is a shorthand for a drug-related film. The experiment
    // used footage of people using cocaine, not a still image or a dose.
    const scenery = R(0,0,316,185,'#8dcfd8')+C(236,53,29,cream)
      +P('M0 112L76 49L111 86L184 23L316 128V185H0Z',indigo)
      +P('M124 75L184 23L240 68L197 54L205 69L181 46L163 68L162 55Z',paper)
      +P('M0 89Q124 146 316 98V185H0Z',teal)
      +P('M0 158Q127 90 316 144V185H0Z',mint)
      +part('birds',L('M0 0q8 0 15 9q6-10 15-10M29-13q7-2 12 6q5-7 11-7',ink,3.5))
      +repeat(5,i=>at(14+i*60,162+10*sin(3*i),
        solid('M-15 0L-7-18H-11L0-45L13-16H8L17 0Z',pine,2),1+i%3*.27));
    const film = R(0,0,316,185,prune)
      +repeat(3,i=>at(21+i*124,95,P('M-77-95L58-95L25 90L-5 90Z',i===1?indigo:'#7b536d')))
      +at(160,94,solid('M-71-72H71L60-45L73 68Q22 78-74 67L-62-44Z','#b5bbd7',4)
        +solid('M-59 58L-52 8L-26-12L0 3L39-17L51-4L60 57Z',paper,3)
        +L('M-61-55H63M-57-46H57',red,5)
        +L('M-40 28l7-8m39 12 10-10m23 7-5 8',lilac,4),.96,-8)
      +at(152,115,R(-88,-24,176,48,cream,8,ink,4)+type(0,10,'Cocaine',29),1,-7);
    const video = R(-10,-13,336,242,ink,16,ink,4)
      +`<svg width="316" height="185" overflow="hidden">${scenery}${part('film',film)}</svg>`
      +P('M7 194L7 215L23 205Z',cream)+L('M40 204H301',blue,6)
      +part('playhead',C(0,0,7,gold,ink,2));
    const art = backdrop('#7c789f','#d4b0ba')
      +repeat(10,i=>R(i*74,0,8,300,'#71688b'))
      +R(0,261,640,122,indigo,0,ink)+R(160,233,54,76,lilac,2,ink,5)
      +R(78,297,222,16,ink,7)+at(30,53,video)
      +part('glare',fade(.22,P('M334 54L632-3L634 368L334 241Z',cream)))
      +R(503,180,167,240,pine,52,ink,6)
      +part('noah',actor('n',{skin:peach,shirt:teal,style:'sweep',glasses:true,left:true,outfit:'jacket'}))
      +part('reach',at(0,0,flip(arm(teal,peach)),1.44))
      +part('pulse',at(398,163,flip(attention),.83,-5))
      +part('thought',at(398,62,flip(R(-73,-24,138,52,paper,23,ink,4)
        +C(-65,36,7,paper,ink)+C(-78,48,4,paper,ink))+type(5,11,'Again?',28),.95,-3));
    return print('Noah watches a nature film and then a film with cocaine cues. His expression changes as he notices an urge to use again.',
      ['Nature film','Cocaine cues'],[
        'Noah watches birds above the mountains. Researchers used a nature film for comparison. What happens when the film changes?',
        'The sight of the packet brings back Noah’s urge to use. In the actual study, the film showed people using cocaine.'
      ],art,(draw,p,t)=>{
        draw.move('noah',526-24*p,150+17*p,0,1.37);
        express(draw,'n',t,.18-.68*p,-1+7*p,.93);
        draw.move('reach',534-19*p,342-8*p,5*p);
        draw.move('birds',54+40*sin(t*.4),35+5*sin(2*t));
        draw.move('playhead',42+256*((t/12)%1),204);
        draw.move('film',0,-188*(1-p));
        draw.fade('glare',.78+.12*sin(2*t)); draw.fade('pulse',p*(.75+.25*sin(4*t)));
        draw.fade('thought',p); draw.move('thought',0,4*sin(2*t));
      });
  };

  // Flexible sleeve ending at the wrist. The near hand travels with the
  // object it holds. The other end of the forearm stays planted at the elbow.
  const sleeve = id => [ink,prune].map((c,i)=>
    `<path data-part="${id+i}" stroke="${c}" stroke-width="${i?48:56}" fill="none"/>`).join('');
  function bend(draw,id,x,y,u,v,c) {
    const path = `M${x} ${y}Q${(x+u)/2} ${(y+v)/2+7} ${u} ${v}`;
    draw.set(id+0,'d',path); draw.set(id+1,'d',path);
    draw.set(id+1,'stroke',c);
  }
  const grip = skin => solid('M-51-13Q-42-27-23-23L2-22Q21-18 7-5Q19 2 7 11Q12 23-3 25L-29 26Q-49 25-51 8Z',skin)
    +L('M-19-7H6M-20 9H8',ink,2.7);

  stories.alcohol = () => {
    const bottle = solid('M-23 0V-83Q-22-99-9-110V-147H9V-110Q22-99 23-83V0Z',teal)
      +R(-13,-152,26,12,gold,3,ink)+R(-22,-67,44,45,cream,1,ink)+C(0,-45,12,bark)
      +L('M-12-79v-11',mint,4);
    const glass = solid('M-39-65H39L32 35H-32Z','#ffe3bd',4)
      +`<clipPath id="drink-glass"><path d="M-36-62H36L29 32H-29Z"/></clipPath>
        <g clip-path="url(#drink-glass)">${part('drink',R(-95,-31,190,130,'#d67539')+R(-95,-38,190,12,cream))}</g>`
      +part('bubbles',C(16,-11,3,gold)+C(7,7,3,cream)+C(20,21,2.5,gold))
      +L('M-37-64H37M-32 28H32',ink,3.8)+L('M23-53l-4 44',paper,5)
      +grip(honey);
    const art = backdrop('#663c51','#e98362')
      +repeat(9,i=>at(28+i*76,147,bottle,.75+.1*(i%3)))
      +R(0,142,640,18,brown,1,ink,4)+L('M0 164H640',gold,5)
      +lamp(315,41,.93)
      +at(477,162,actor('mia',{left:true,shirt:mint,style:'bun',color:brown,skin:peach}),1.36)
      +at(137,153,actor('ben',{shirt:lilac,skin:honey,outfit:'jacket',style:'curls'}),1.26)
      +table(307)+part('miaArm',at(545,317,flip(arm(mint,peach)),.93,6))
      +at(381,344,L('M0-51V0m-23 0h46',ink,5)+solid('M-33-101Q-45-48 0-48Q45-48 33-101Z',cream)
        +P('M-31-85Q-34-53 0-51Q34-53 31-85Z',bark)+L('M22-90l-2 17',paper,4))
      +at(602,353,bottle,1.05)+E(226,346,75,12,prune)
      +sleeve('benArm')+part('pint',glass)
      +part('round',at(309,120,chatter('Another?',165),.91,-8))
      +part('buzz',at(211,144,attention,.59,-24));
    return print('Two friends have a drink. Ben takes a sip, then asks about another round. Mia is ready to leave.',
      ['First sip','Another round?'],[
        'Ben and Mia both like the drink. Ben also feels a burst of energy. Will they want a second round?',
        'Mia is ready to go home. Ben wants to stay for another. What could that first response tell us about the years ahead?'
      ],art,(draw,p,t)=>{
        const lift=(1-p)*(.5-.5*cos(1.48*t))**1.7;
        const x=225, y=308-98*lift, angle=-42*lift;
        bend(draw,'benArm',66,307,x-43+10*lift,y+13+lift*16,lilac);
        draw.move('pint',x,y,angle);
        draw.move('drink',0,12*p+13*lift,-angle);
        draw.move('bubbles',0,-5*sin(2*t));
        draw.move('round',0,3*sin(t*2)); draw.fade('round',p);
        draw.fade('buzz',p);
        draw.move('miaArm',38*p,4*p);
        express(draw,'ben',t,.37+.6*p- .46*lift,-4*lift+2*p,1);
        express(draw,'mia',t,.67-.53*p,3+6*p,.94-1.6*p,1.6);
      });
  };

  function curl(draw,id,t) {
    for(let i=0;i<2;i++){
      const drift=sin(1.8*t+2*i);
      const x=10*i, u=16*drift;
      draw.set(id+i,'d',`M${x} 0q${-24+u} -19 ${u} -40t${-u} -41t${u+4} -34`);
      draw.fade(id+i,.48+.19*drift);
    }
  }
  const smoke = id => repeat(2,i=>`<path data-part="${id+i}" fill="none" stroke="${paper}" stroke-width="${i?3:6}"/>`);

  stories.smoking = () => {
    const balcony = R(0,242,640,142,pine)+repeat(16,i=>R(i*42,243,9,115,ink))
      +R(0,230,640,22,teal,3,ink,4)+L('M0 235H640',mint,4);
    const watch = C(0,0,66,ink,ink,4)+C(0,0,56,paper,ink)
      +repeat(12,i=>at(0,0,R(-2,-50,4,9,teal,2),1,i*30))
      +part('minute',L('M0 0V-40',bark,5))+part('hour',L('M0 0V-27',ink,8))+C(0,0,6,gold,ink);
    const tobacco = R(-4,-21,94,12,paper,2,ink)+R(-4,-21,28,12,honey,2,ink)
      +R(84,-21,10,12,red,1,ink)+part('ember',C(89,-16,9,red));
    const hand = solid('M-45 24Q-43 8-34-8L-26-26Q-19-43-5-40L12-28Q20-17 8-10L24-1Q33 10 18 15Q30 26 15 31L-8 39Z',amber)
      +part('cigarette',tobacco)
      +solid('M-26-8L2-21Q20-27 21-14L16-6L-2 5Q-4 18-21 17',amber)
      +L('M4 13l15 2M0 25l14 3',ink);
    const art = backdrop('#574978','#ffa276')+part('dawn',R(0,0,640,249,'#8dcfc8'))
      +part('sunrise',C(0,0,51,cream)+fade(.22,C(0,0,70,gold)))
      +at(0,247,skyline)+balcony+at(543,96,watch,.97)
      +at(155,168,actor('eva',{shirt:gold,skin:amber,style:'bun',glasses:true,outfit:'knit'}),1.48)
      +part('tension',at(258,161,attention,1,-17))
      +table(319)+sleeve('evaArm')
      +part('holding',hand)+part('wisps',smoke('wisps'))
      +part('coffee',at(351,344,mug(0,0,teal),1.55)
        +at(346,262,smoke('steam')))+sprig(577,432,1.28,-4);
    return print('Eva smokes on her balcony, feels tense between cigarettes, and revisits the balcony over coffee weeks after quitting.',
      ['Smoke break','Later','After quitting'],[
        'Eva feels calmer during a cigarette break. Did the cigarette solve the stress, or did it ease nicotine withdrawal?',
        'The tension returns between cigarettes. When nicotine levels fall, withdrawal can feel like anxiety or irritability.',
        'Weeks after quitting, Eva still takes her morning break here. How might her mood change once withdrawal eases?'
      ],art,(draw,p,t,weights)=>{
        const [lit,tense,quit]=weights;
        const raise=lit*(.5-.5*cos(1.57*t))**1.8;
        const x=264+47*lit-60*raise,y=309-51*lit-27*raise+3*sin(t*2);
        draw.move('holding',x,y,-9*lit);
        bend(draw,'evaArm',82,321,x-30,y+22,gold);
        draw.fade('cigarette',lit); draw.fade('ember',.34+.23*sin(4*t));
        draw.move('wisps',x+83,y-33); draw.fade('wisps',lit);
        curl(draw,'wisps',t); curl(draw,'steam',t);
        draw.move('minute',0,0,260*tense+480*quit+10*t);
        draw.move('hour',0,0,66+47*tense+193*quit+.83*t);
        draw.fade('tension',tense);
        draw.move('sunrise',382+52*tense,136+48*tense-41*quit);
        draw.fade('dawn',quit); draw.move('coffee',0,150*(1-quit));
        draw.fade('coffee',quit);
        express(draw,'eva',t,.1-.86*tense+.41*quit,4+10*tense,1-.75*quit);
      });
  };

  return scenes;
};
