// Each plate represents a single experiment or circuit hypothesis. The drawings
// use the same visual language throughout. Numbers of marks encode direction only.
(() => {
  const root = document.querySelector('#mechanisms');
  const nav = root.querySelector('.target-nav');
  const select = nav.querySelector('select');
  const stage = root.querySelector('.target-stage');
  const canvas = stage.querySelector('svg');
  const compare = root.querySelector('.compare');
  const freeze = root.querySelector('.target-pause');
  freeze.addEventListener('click',()=>{
    const frozen = stage.classList.toggle('still-frame');
    freeze.setAttribute('aria-label',(frozen ? 'Resume' : 'Pause')+' this illustration');
  });
  const panels = [...root.querySelectorAll('[data-target]')];
  let index = 0, exposed = true;

  const cream = '#fff4d4', gold = '#ffdb69', mint = '#79e0bd', pink = '#ff967b', purple = '#c9abfc';
  const repeat = (n, fn) => Array.from({length:n}, (_,i) => fn(i)).join('');
  const place = (x,y,art,transform='') => `<g transform="translate(${x} ${y}) ${transform}">${art}</g>`;
  const label = (x,y,text,anchor='middle',cls='') =>
    `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${text}</text>`;
  const line = (d,stroke=cream,width=3) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`;
  const dot = (x,y,r,fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const animate = (kind,art,delay=0,x=0,y=0) => `<g class="ms-${kind}" style="--x:${x}px;--y:${y}px;animation-delay:${delay}s">${art}</g>`;
  const peptide = `<path d="M-19 0l11-10L4 3l12-10" fill="none" stroke="${pink}" stroke-width="10"/>
    ${dot(-19,0,8,pink)}${dot(-7,-10,8,'#ffc386')}${dot(4,3,8,pink)}${dot(17,-7,8,'#ffc386')}`;
  const hex = `<path d="M-15-9L0-17L15-9V9L0 17L-15 9Z" fill="${pink}"/>${line('M-7 -5l7-4',cream,3)}`;
  const tracer = `<path d="M0-17L17 0L0 17L-17 0Z" fill="${mint}"/>${dot(0,0,5,cream)}`;
  const ion = charge => dot(0,0,17,gold)+line('M-7 0H7'+(charge==='−'?'':'M0-7V7'),'#37213c',4);
  const texture = `<g stroke-width="0"><path d="M-5 60Q82 91 152 34M491 60Q589 24 668 84M-10 83Q81 116 168 42M487 82Q593 45 665 105" stroke="#3a2f56" fill="none" stroke-width="2"/>
    ${repeat(17,i=>dot((31+i*131)%640,20+(19+i*67)%360,2+i%3,'#3b305c'))}</g>`;

  // A cutaway through a lipid bilayer. Leader lines distinguish the activating
  // messenger from the charged particles that actually cross the membrane.
  function membrane() {
    const row = `<path d="M0 7l-4 14 4 9m7-23-4 13 5 10" stroke="#285258" fill="none" stroke-width="3"/>
      ${dot(2,0,10,'#8fe0bc')}${line('M-2-3l3-1','#e1ffdc',3)}`;
    return `<rect y="234" width="640" height="180" fill="#204853" stroke="none"/>
      <rect y="220" width="640" height="57" fill="#57ab9c"/>
      ${repeat(26,i=>place(i*26,220,row)+place(i*26,277,row,'scale(1 -1)'))}`;
  }
  // Stimulus, example ion, direction of change, channel family.
  const channels = {
    gaba:['GABA','Chloride',1,'loop'], nmda:['Glutamate','Calcium',-1,'glutamate'],
    glycine:['Glycine','Chloride',1,'loop'], ampa:['Glutamate','Sodium',-1,'glutamate'],
    kainate:['Glutamate','Sodium',-1,'glutamate'], serotonin:['Serotonin','Sodium',1,'loop'],
    ach4:['Acetylcholine','Sodium',1,'loop'], ach7:['Acetylcholine','Calcium',-1,'loop'],
    atp:['ATP','Sodium',-1,'purine'], calcium:['Voltage','Calcium',-1,'voltage'],
    girk:['GIRK','Potassium',1,'potassium'], bk:['BK','Potassium',1,'potassium'],
    'm-current':['M current','Potassium',-1,'potassium'], hcn:['Voltage','Charge',1,'voltage'],
    sk:['SK','Potassium',-1,'potassium'], steroids:['GABA','Chloride',1,'loop']
  };
  function channel(key) {
    const [signal,particle,change,family] = channels[key];
    const out = particle==='Potassium';
    const num = 3+(exposed ? change*2 : 0);
    const color = {loop:particle==='Chloride'?purple:'#ff9b88',glutamate:'#fc9568',
      purine:mint,voltage:'#8ebdff',potassium:'#82d4fb'}[family];
    const top = {
      loop:'M-92 221Q-90 208-111 198C-138 186-148 138-108 112Q-100 101-80 104Q-66 132-49 101C-29 104-15 119-22 146Q-35 171-32 216',
      glutamate:'M-92 221Q-103 179-125 169C-144 143-108 99-81 101Q-68 127-47 99C-15 93-4 132-30 156Q-6 186-32 216',
      purine:'M-92 221Q-160 147-84 100Q-65 129-47 101Q-20 67-17 91Q-38 135-21 169L-32 216',
      voltage:'M-92 221Q-116 226-112 174Q-90 149-78 181Q-95 121-58 123Q-13 125-32 216',
      potassium:'M-92 221Q-107 138-75 151Q-65 183-46 141Q-13 132-32 216'
    }[family];
    const bottom = out ? 'L-24 289Q-2 359-72 350Q-154 343-94 292Z' :
      'Q-22 236-28 273L-24 298Q-35 328-55 305Q-69 327-80 307Q-100 323-94 286L-92 221Z';
    const binding = !out && family!=='voltage';
    const half = `<path d="${top}${bottom}" fill="${color}" stroke-width="6"/>
      <path d="M-88 208Q-49 172-26 144Q-36 199-32 220L-29 289Q-53 315-86 297Z" fill="#39235b" stroke="none" opacity=".23"/>
      ${line('M-77 223l-2 63m20-75 1 77m15-58 1 40',cream,5)}
      ${binding ? line('M-108 157Q-110 137-91 128',cream,6)+line('M-115 180Q-98 186-83 163L-53 122M-86 192Q-51 167-43 142','#38214e88',5) : line('M-53 165L-49 193',cream,5)}`;
    const stimulus = out ? line('M67 189h98l74 15')+label(37,176,signal,'start') :
      family==='voltage' ? label(32,59,signal,'start')+`<path d="M191 24L158 58H184L169 81L211 45H183Z" fill="${gold}"/>` :
      label(27,61,signal,'start')+line('M59 77h127l46 17')+place(255,97,animate('dock',hex))+place(385,97,animate('dock',hex));
    const sign = particle==='Chloride'?'−':'+';
    const ethanol = !exposed || key==='sk' ? '' : place(out ? 99 : 96, out ? 60 : 146,
      animate('drift',line('M-38 0L-10-17L20 0L40-12',cream,6)+
        dot(-38,0,13,'#867ca6')+dot(-10,-17,13,'#867ca6')+dot(20,0,13,'#ff746d')+dot(40,-12,8,cream)))+
      label(98,out ? 111 : 197,'Ethanol','middle','ms-note');
    const flow = repeat(num,i=>{
      const offset = (i+.5)*330/num;
      return place(320,out ? 368-offset : 36+offset,
        animate(out?'out':'in',ion(sign),-(i+.5)*2/num,0,out ? offset : -offset));
    });
    const steroid = key==='steroids' ? label(30,376,'Steroid','start')+line('M133 365l61-35 22-69')+
      place(216,247,tracer)+(exposed?place(426,247,tracer)+place(429,284,tracer):'') : '';
    const pore = '<rect x="270" y="207" width="100" height="84" fill="#221b41" stroke="none"/>';
    const halves = place(320,0,half)+place(320,0,half,'scale(-1 1)');
    return [membrane()+pore+halves+stimulus+ethanol+
      place(421,51,ion(sign))+label(450,61,particle,'start')+
      line(out?'M502 333V158m-17 18 17-18 17 18':'M544 155V339m-17-18 17 18 17-18',gold,6)+
      label(out?502:544,380,out?'Out':'In')+(!steroid && !out ? label(26,378,'Inside the cell','start','ms-note') : '')+flow+steroid,
      exposed ? (change>0?'More ':'Less ')+particle.toLowerCase()+(out?' leaves the cell':' enters the cell') :
        particle+(out?' leaves the cell':' enters the cell')];
  }

  function opioids() {
    // PET measures tracer binding. Peptide identities and counts are unknown.
    const socket = `<path d="M-51-77Q-43-91-22-77Q-23-44 0-44Q24-44 22-77Q40-92 51-77L46 58Q31 86 13 61Q-5 80-23 60Q-54 76-51 36Z" fill="#c3a0eb"/>
      ${line('M-34-58Q-41-22-34 40M-9-24L-7 43M16-21L15 34M34-60L33 48','#8156a8',7)}${line('M-34-58L-36-35M35-57L33-24',cream,5)}`;
    const occupancy = repeat(4,i=>{
      const occupied = i===0 || (exposed && i<3);
      return place(91+152*i,250,socket+place(0,-62,animate('bind',occupied ? peptide : tracer,-.2*i))+
        place(0,-142,animate('unbound',occupied ? tracer : peptide,-i*.2)));
    });
    return [membrane()+occupancy+place(51,42,tracer)+label(81,52,'PET tracer','start')+
      place(312,44,peptide)+label(347,52,'Opioid peptide','start')+
      label(320,377,'μ-opioid receptors')+line('M221 345L237 318'),
      exposed ? 'Less tracer binds after drinking' : 'Tracer and peptides compete for sites'];
  }

  const neuron = (fill,shade) => `<g fill="none" stroke="${fill}" stroke-width="9">
      <path d="M-10-19L-37-64L-87-71M-37-64L-43-99M-32-3L-69 7L-101-17M-69 7L-92 32M-21 25L-48 61L-82 60M-48 61L-42 94M6 22L5 77L34 97M5 77L-17 97M29 9L55 52L91 61M55 52L61 83M22-12L62-44L98-36M62-44L73-87M0-32L-2-75L25-92"/>
    </g><path fill="${fill}" d="M-25-24L-36-59Q-7-15-1-51Q5-20 23-25L56-40Q26-5 48-5L72 4Q27 8 37 29L46 46Q8 10 5 54Q-7 19-30 43L-43 54Q-14 3-60 6Q-19-4-25-24Z" stroke="none"/>
    ${dot(0,0,20,shade)}${dot(-4,-5,9,cream)}`;
  const axon = (x,y,color) => place(x,y,`<path d="M0-8H168Q206-8 221-33Q248-54 249 0Q248 54 221 33Q206 8 168 8H0Z" fill="${color}"/>
    ${line('M214-10l13-10',cream,5)}`);
  function pulses(x,y,n,length=180) {
    return repeat(n,i=>{
      const offset = length*(i+.5)/n;
      return place(x+offset,y,animate(length===180?'pulse':'short',dot(0,0,10,cream),-(i+.5)*1.6/n,-offset));
    });
  }
  function dopamine() {
    const n = exposed ? 4 : 2;
    const firing = repeat(n,i=>place(51+i*48,0,line('M0 0h9l5 -31 8 40 6-9h19',gold,4)));
    return [label(144,48,'VTA')+label(460,48,'Nucleus accumbens')+
      line('M281 79V299','#6c6388',3)+
      `<path d="M646 86Q525 85 519 162Q464 215 524 279Q532 324 645 329" fill="#307674"/>
       <path d="M624 123Q559 123 552 151M609 286L565 272" fill="none" stroke="#8fdcc0" stroke-width="6"/>`+
      axon(142,195,gold)+place(142,195,neuron(gold,'#e57457'))+pulses(196,195,n)+
      repeat(2*n,i=>place(405+17*(i%4),154+34*(i%3),animate('diffuse',dot(0,0,10,gold),-i*.31,-17*(i%4))))+
      line('M422 258l30 56h46')+label(462,358,'Dopamine')+
      line('M42 352h205','#79678a',3)+place(0,352,firing),
      exposed ? 'Faster firing can boost dopamine release' : 'Spikes travel from the VTA to nerve endings'];
  }

  function disinhibition() {
    const n = exposed ? 1 : 4;
    const terminal = `<path d="M0-7H91Q109-7 120-22Q137-37 137 0Q137 37 120 22Q109 7 91 7H0Z" fill="${purple}"/>`;
    return [label(156,53,'Opioid peptide')+place(132,exposed?115:81,exposed ? animate('dock',peptide) : peptide)+
      line('M160 136L287 84h33')+label(426,91,'μ receptor')+
      place(135,224,terminal)+place(135,224,neuron(purple,'#9b69bf'), 'scale(.84)')+
      `<path d="M113 159V114Q135 142 154 114V159Z" fill="${pink}"/>` +
      pulses(160,224,n,96)+
      repeat(n,i=>place(289+12*(i%2),199+18*i,animate('cross',dot(0,0,9,purple),-i*.36,-12*(i%2))))+
      place(427,224,`<path d="M5-8H174V8H5Z" fill="${gold}"/>`)+
      place(427,224,neuron(gold,'#e57457'),'scale(.92)')+
      pulses(480,224,5-n,96)+
      label(137,364,'GABA cell')+label(454,364,'Dopamine cell'),
      exposed ? 'Less GABA can free a dopamine cell to fire' : 'GABA holds the dopamine cell back'];
  }

  // The upper terminal releases packets. A receptor on its left can change how
  // frequently packets arrive, even when the lower cell has not changed.
  const synapses = {
    'gaba-release':['GABA','Vesicle',1],
    crf:['GABA','CRF',1,'CRF1'],
    cb1:['Glutamate','Endocannabinoid',-1,'CB1'],
    delta:['GABA','Opioid peptide',-1,'Delta receptor'],
    kappa:['Dopamine','Dynorphin',-1,'Kappa receptor'],
    adenosine:['Dopamine','Adenosine',-1,'A1 receptor'],
    rebound:['Glutamate','Vesicle',1]
  };
  function synapse(key) {
    const [transmitter,modulator,change,receptor] = synapses[key];
    const color = {Dopamine:gold,Glutamate:pink,GABA:purple}[transmitter];
    const n = 3+(exposed?2*change:0);
    const vesicle = dot(0,0,31,'#645a87')+dot(-11,-9,9,color)+dot(10,-6,9,color)+dot(0,12,9,color);
    const terminal = `<path d="M296-10V22Q201 39 230 111Q233 163 339 160Q434 156 457 168C566 192 630 42 498 20L498-10" fill="#9988ba"/>
      ${line('M261 67Q272 53 302 51M525 51l17 16','#d7c5f4',6)}
      <path d="M372 159Q390 100 429 160" fill="#221b41"/>`;
    const receiving = `<path d="M-5 338Q132 273 284 309T651 302V413H-5Z" fill="#387a77"/>
      ${line('M14 349Q135 292 289 325T640 323','#82ddbc',8)}`+
      repeat(3,i=>place(318+i*90,319+(i?10:0),`<path d="M-21 17L-24-31Q-3-7 0-23Q13-4 23-32L18 17Z" fill="${color}"/>`));
    const sensor = `<path d="M251 84L203 76Q220 104 194 114L240 136Z" fill="#84dabe"/>`;
    const lipid = line('M-16 9l8-15 12 7 11-13',mint,7)+dot(-16,9,8,mint);
    const molecule = key==='adenosine' ? tracer : key==='cb1' ? lipid : peptide;
    const trigger = exposed && key!=='kappa' ? 3 : 1;
    let feedback = label(26,52,modulator,'start')+line('M118 70V90L155 99');
    if (!receptor) feedback += place(220,109,vesicle);
    else {
      feedback +=sensor+label(242,211,receptor,'middle','ms-note')+line('M235 178L226 125')+
        place(184,95,molecule);
      if (key==='cb1') {
        feedback += line('M108 280Q148 215 145 146l-13 18m13-18 17 14',mint,4)+
          repeat(trigger,i=>place(92+i*12,269-i*52,animate('return',molecule,-i*.78,-12*i,52*i)));
      } else if (key==='adenosine') {
        feedback += `<path fill="#6886ad" d="M-8 128Q67 132 55 193T103 264L-8 281Z"/>
          <path fill="${mint}" d="M29 166h56v40H29Z"/>`+label(66,247,'ENT1','middle','ms-note')+
          repeat(exposed?1:3,i=>place(142-i*46,187,animate('uptake',molecule,-i*.66,i*46)))+
          (exposed ? place(114,143,tracer)+place(137,227,tracer) : '');
      } else feedback +=repeat(trigger,i=>place(47+i*33,141+i*44,animate('drift',molecule,-i*.6)));
    }
    const burst = repeat(n,i=>{
      const offset = 120*(i+.5)/n;
      return place(380+(i*29)%54,158+offset,animate('fall',dot(0,0,12,color),-(i+.5)*2/n,0,-offset));
    });
    const desc = key==='kappa' && exposed?'Stronger kappa brake · less dopamine':
      (exposed ? (change>0?'More ':'Less ')+(transmitter==='GABA'?transmitter:transmitter.toLowerCase())+' reaches the cell' : transmitter+' crosses the gap');
    if (key==='kappa' && exposed) feedback += line('M249 90l22-8m-19 25 25 2m-30 11 19 13',gold,5);
    return [receiving+terminal+place(330,89,vesicle)+place(482,83,vesicle)+place(402,97,animate('fuse',vesicle))+
      feedback+burst+label(618,245,transmitter,'end')+line('M560 259H485L454 235')+
      label(320,384,'Receiving cell'),desc];
  }

  function plasticity() {
    // Identical test stimuli before and after the conditioning burst.
    const trace = (x,h) => place(x,314,line(`M0 0H43Q52 0 57 -${h}Q76 -${h} 94 -${h*.47}Q119 0 164 0`,mint,7));
    return [label(124,53,'Test pulse')+label(502,53,'Test again')+
      line('M55 139h59v-41h13v41h72M428 139h59v-41h13v41h72',gold,5)+
      `<rect x="231" y="24" width="172" height="305" rx="26" fill="#463567" stroke="none"/>`+
      label(317,68,'Burst')+repeat(5,i=>place(257+i*26,139,animate('flash',line('M0 0V-40H10V0',gold,5),-.12*i)))+
      line('M263 230H373l-17-17m17 17-17 17',cream,5)+
      label(320,294,'Later','middle','ms-note')+animate('record',trace(40,51))+animate('record',trace(415,exposed?55:122),1.2)+
      label(316,382,'Response to the same test pulse'),
      exposed?'Less lasting change after the burst':'The second response grows'];
  }

  const custom = {opioids,dopamine,mu:disinhibition,'learning-signal':plasticity};
  const related = {
    opioids:'mu',dopamine:'mu',mu:'adenosine',adenosine:'dopamine',
    hcn:'m-current','m-current':'dopamine',delta:'kappa',kappa:'opioids',gaba:'gaba-release','gaba-release':'crf',crf:'delta',
    cb1:'nmda',nmda:'learning-signal','learning-signal':'steroids',steroids:'gaba',
    glycine:'gaba',ampa:'nmda',kainate:'ampa',serotonin:'ach4',ach4:'ach7',ach7:'ach4',
    atp:'calcium',calcium:'bk',girk:'sk',bk:'sk',sk:'rebound',rebound:'ampa'
  };
  const follow = root.querySelector('.target-follow');
  const detail = root.querySelector('.target-detail');
  detail.addEventListener('click',()=>jumpTo('hcn'));
  follow.addEventListener('click',()=>jumpTo(related[panels[index].dataset.target]));
  function jumpTo(key) {
    show(locate(key));
    if (stage.getBoundingClientRect().top<0) root.scrollIntoView({behavior:'instant'});
    stage.querySelector('button').focus({preventScroll:true});
  }
  function render() {
    const current = panels[index];
    const {target,name} = current.dataset;
    const [art,caption] = channels[target] ? channel(target) : custom[target] ? custom[target]() : synapse(target);
    const after = ['kappa','sk','rebound'].includes(target);
    const condition = after ? 'Withdrawal' : 'With ethanol';
    stage.querySelector('small').textContent = String(index+1).padStart(2,'0')+' / '+panels.length;
    stage.querySelector('strong').textContent = name;
    canvas.setAttribute('aria-label',name+' · '+(exposed ? condition : 'Baseline')+'. '+caption+'.');
    canvas.innerHTML = texture+art;
    stage.querySelector('.target-caption').textContent = caption;
    detail.hidden = target!=='dopamine';
    follow.textContent = 'Explore '+panels[locate(related[target])].dataset.name+' →';
    select.value = target;
    current.querySelector('h3').hidden = !exposed;
    stage.classList.remove('still-frame');
    freeze.setAttribute('aria-label','Pause this illustration');
    for (const button of nav.querySelectorAll('button')) button.setAttribute('aria-pressed',button.dataset.jump===target);
    compare.lastElementChild.textContent = condition;
    for (const button of compare.children) button.setAttribute('aria-pressed',exposed===(button.dataset.state==='ethanol'));
    panels.forEach(panel => panel.hidden = panel!==current);
    current.querySelectorAll('p:not(.small)').forEach((p,i) => p.hidden = i!==Number(exposed));
  }
  function show(i) {
    index = (i+panels.length)%panels.length;
    exposed = true;
    render();
  }
  const groups = {0:'Four starting points',4:'Reward circuits',8:'Chemical messengers',12:'Receptors and channels',24:'Lasting changes'};
  let group;
  panels.forEach(({dataset},i) => {
    if (groups[i]) {
      group = document.createElement('optgroup');
      group.label = groups[i];
      select.append(group);
    }
    group.append(new Option((i+1)+' · '+dataset.name,dataset.target));
  });
  const locate = key => panels.findIndex(panel => panel.dataset.target===key);
  select.addEventListener('change',()=>show(locate(select.value)));
  nav.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>show(locate(button.dataset.jump))));
  stage.querySelectorAll('.target-step button').forEach((button,i)=>button.addEventListener('click',()=>show(index+(i?1:-1))));
  for (const button of compare.children) button.addEventListener('click',()=>{
    exposed = button.dataset.state==='ethanol';
    render();
  });
  const requested = locate(new URLSearchParams(location.search).get('target'));
  show(requested<0 ? 0 : requested);
  stage.hidden = nav.hidden = compare.hidden = follow.parentElement.hidden = false;
})();
