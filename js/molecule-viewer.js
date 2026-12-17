/* A tabletop for six PubChem conformers and five PDB backbone traces.
   Each model turns independently until the reader brings the pair together.
   Motion and ligand placement are illustrations, not a binding calculation. */
(function () {
  'use strict';

  const CONFIG = {
    elements: {
      C: { name: 'carbon', shade: '#2c2346', colour: '#544970', radius: .42 },
      H: { name: 'hydrogen', shade: '#d7b698', colour: '#f6efe2', radius: .26 },
      O: { name: 'oxygen', shade: '#ad3748', colour: '#ff5436', radius: .4 },
      N: { name: 'nitrogen', shade: '#292062', colour: '#4a5cf0', radius: .41 },
    },
    bondRadius: .1, doubleGap: .2, bondColour: '#f6efe2', ink: '#15102e',
  };
  const targets = {
    dopamine:   ['d2',   [.12,.66,.65], 'The receptor can now send a signal inside the cell.'],
    serotonin:  ['5ht',  [.34,.52,.86], 'The receptor can now send a signal inside the cell.'],
    ethanol:    ['adh',  [.32,.58,.68], 'Here, zinc helps the enzyme turn alcohol into acetaldehyde.'],
    cocaine:    ['dat',  [.38,.44,.77], 'Cocaine blocks the route dopamine usually takes back into the cell.'],
    mdma:       ['sert', [.24,.58,.64], 'The transporter can carry MDMA in and release serotonin out.'],
    mephedrone: ['dat',  [.38,.44,.77], 'The transporter can carry mephedrone in and release dopamine out.'],
  };
  const parts = [
    'A loop connects folded sections of the protein chain.',
    'A helix is a stretch of the chain wound like a spring.',
    'This strand lies alongside others to form a folded sheet.',
  ];
  const clamp = n => Math.max(0,Math.min(1,n));
  const ease = n => clamp(n)**2*(3-2*clamp(n));
  const mix = (a,b,t) => a+(b-a)*t;
  const angle = n => Math.atan2(Math.sin(n),Math.cos(n));
  function rotation(yaw,pitch) {
    const c=Math.cos(yaw), s=Math.sin(yaw), u=Math.cos(pitch), v=Math.sin(pitch);
    return [c,s*v,-s*u, 0,u,v, s,-c*v,c*u];
  }
  function turn(m,x,y,z) {
    return [m[0]*x+m[3]*y+m[6]*z,m[1]*x+m[4]*y+m[7]*z,m[2]*x+m[5]*y+m[8]*z];
  }

  class MoleculeViewer {
    constructor(wrapper, {still=false}={}) {
      const panel = wrapper.closest('.panel');
      panel.classList.add('is-interactive');
      const find = selector => panel.querySelector(selector);
      this.canvas = find('[data-live-canvas]');
      this.protein = find('.molecules__protein');
      this.context = this.canvas.getContext('2d');
      this.count = find('[data-molecule-count]');
      this.targetName = find('[data-target-name]');
      this.ligandName = find('[data-ligand-name]');
      const copy = find('.panel__body');
      // Keep extended text reachable in very short desktop windows.
      new ResizeObserver(() => {
        const overflow = copy.scrollHeight > copy.clientHeight + 1;
        copy.toggleAttribute('data-lenis-prevent',overflow);
        if (overflow) copy.tabIndex = 0;
        else copy.removeAttribute('tabindex');
      }).observe(copy);
      this.join = find('[data-join]');
      this.lens = find('[data-lens]');
      this.pause = find('[data-pause]');
      this.reduced = still;
      this.paused = still;
      this.active = false;
      this.time = 0;
      this.cache = new Map();
      this.data = Object.fromEntries(window.MOLECULES.map(m => [m.id,m]));
      this.items = Array.from(panel.querySelectorAll('[data-molecule]'));
      this.tick = this.tick.bind(this);
      this.buildTabs(find('.molecules__tabs'));
      this.join.addEventListener('click',() => this.moveTo(this.goal ? 0 : 1));
      this.lens.addEventListener('click',() => this.moveTo(this.goal===2 ? 1 : 2));
      this.pause.addEventListener('click',() => this.setPaused(!this.paused));
      find('[data-reset]').addEventListener('click',() => this.show(this.currentId));
      this.bindPointer();
      const selected = new URLSearchParams(location.search).get('molecule');
      this.show(this.items.some(t => t.dataset.molecule===selected) ? selected : this.items[0].dataset.molecule);
      new ResizeObserver(() => this.resize()).observe(this.canvas);
      // Static mode skips the site's ticker and visibility controller.
      if (still) {
        const observer = new IntersectionObserver(entries => {
          if (!entries.some(entry => entry.isIntersecting)) return;
          observer.disconnect();
          this.begin();
        },{rootMargin:'300px'});
        observer.observe(wrapper);
      }
    }

    buildTabs(tabs) {
      this.buttons = this.items.map((item,index) => {
        const button = document.createElement('button');
        const id = item.dataset.molecule;
        item.id = 'about-'+id;
        button.id = 'choose-'+id;
        item.setAttribute('role','tabpanel');
        item.setAttribute('aria-labelledby',button.id);
        button.type = 'button';
        button.className = 'molecules__tab';
        button.setAttribute('role','tab');
        button.setAttribute('aria-controls',item.id);
        button.textContent = item.dataset.label;
        button.addEventListener('click',() => this.show(id));
        button.addEventListener('keydown',event => {
          const n = this.items.length;
          const next = {ArrowLeft:(index+n-1)%n, ArrowRight:(index+1)%n, Home:0, End:n-1}[event.key];
          if (next === undefined) return;
          event.preventDefault();
          this.buttons[next].focus({preventScroll:true});
          this.show(this.items[next].dataset.molecule);
        });
        tabs.appendChild(button);
        return button;
      });
    }

    resize() {
      if (!this.started) return;
      this.ratio = Math.min(window.devicePixelRatio || 1,2);
      const width = Math.round(this.canvas.clientWidth*this.ratio);
      const height = Math.round(this.canvas.clientHeight*this.ratio);
      if (!width || !height || (this.width===width && this.height===height)) return;
      this.narrow = width/this.ratio < 480;
      this.width = this.canvas.width = this.protein.width = width;
      this.height = this.canvas.height = this.protein.height = height;
      this.draw();
    }

    begin() {
      if (this.started) return;
      this.started = true;
      this.resize();
      this.loadTarget();
    }

    setActive(active) {
      if (this.active===active || this.reduced) return;
      this.active = active;
      if (active) {
        this.begin();
        window.gsap.ticker.add(this.tick);
      } else window.gsap.ticker.remove(this.tick);
    }

    async loadTarget() {
      const id = this.currentId;
      this.count.textContent = 'Loading the protein…';
      const [key,tint] = targets[id];
      try {
        if (!this.cache.has(key)) {
          this.cache.set(key,fetch('/assets/binding/'+key+'.json').then(r => {
            if (!r.ok) throw Error(r.status);
            return r.json();
          }));
        }
        const [{Ribbon},model] = await Promise.all([import('./protein-ribbon.js?v=fold-2'),this.cache.get(key)]);
        if (this.currentId!==id) return;
        this.ribbon ??= new Ribbon(this.protein,() => this.draw());
        if (this.ribbon.model!==model) this.ribbon.setModel(model,tint);
        this.ready = true;
        this.protein.hidden = false;
        this.join.disabled = this.lens.disabled = false;
        this.describe();
        this.draw();
      } catch (error) {
        this.cache.delete(key);
        if (id!==this.currentId) return;
        console.warn('Protein view unavailable',error);
        this.count.textContent = 'Protein unavailable. Reset the view to retry. You can still turn the molecule.';
      }
    }

    show(id) {
      if (!this.data[id]) return;
      if (this.currentId) window.shareChapter('molecules', {molecule: id});
      this.currentId = id;
      this.molecule = this.data[id];
      this.extent = Math.max(...this.molecule.atoms.map(([symbol,x,y,z]) => Math.hypot(x,y,z)+CONFIG.elements[symbol].radius));
      this.items.forEach((item,i) => {
        const selected = id===item.dataset.molecule;
        item.classList.toggle('is-current',selected);
        this.buttons[i].classList.toggle('is-on',selected);
        this.buttons[i].setAttribute('aria-selected',selected);
        this.buttons[i].tabIndex = selected ? 0 : -1;
        if (selected) {
          this.ligandName.textContent = item.querySelector('.molecule__name').textContent;
          this.targetName.textContent = item.querySelector('.molecule__tag').textContent;
        }
      });
      this.canvas.setAttribute('aria-label',this.ligandName.textContent+' and '+this.targetName.textContent+', interactive 3D models');
      this.ready = false;
      this.protein.hidden = true;
      this.join.disabled = this.lens.disabled = true;
      this.ligand = {yaw:0,pitch:.42};
      this.target = {yaw:0,pitch:0};
      this.hover = this.selectedAtom = -1;
      this.time = this.progress = this.goal = 0;
      this.appear = this.active ? 0 : 1;
      this.setPaused(this.reduced);
      this.moveTo(0);
      if (this.started) this.loadTarget();
    }

    setPaused(value) {
      this.paused = value;
      this.pause.title = value ? 'Start rotation' : 'Pause rotation';
      this.pause.setAttribute('aria-label',this.pause.title);
      this.pause.querySelector('path').setAttribute('d',value ? 'M7 5L19 12L7 19Z' : 'M8 5v14M16 5v14');
      this.pause.style.display = this.reduced ? 'none' : '';
    }

    moveTo(goal) {
      this.goal = goal;
      if (this.reduced || !this.active) this.progress = goal;
      this.lit = this.part = this.preview = null;
      this.hover = -1;
      this.join.querySelector('span').textContent = goal ? 'Separate' : 'Bring together';
      this.lens.setAttribute('aria-pressed',goal===2);
      this.lens.querySelector('span').textContent = goal===2 ? 'Zoom out' : 'Pocket view';
      this.describe();
      this.draw();
    }

    describe() {
      let text;
      if (this.part) text = parts[this.part.kind];
      else if (this.lit) {
        const n = this.molecule.atoms.filter(atom => atom[0]===this.lit.element).length;
        text = n+' '+CONFIG.elements[this.lit.element].name+' atom'+(n>1?'s':'')+' highlighted. Tap again to clear.';
      } else if (this.goal===2) text = 'The pocket is the space where the molecule fits. Its size and position here are illustrative.';
      else if (this.goal) text = targets[this.currentId][2];
      else if (this.ready) text = this.molecule.atoms.length+' atoms. Pull the molecule towards the gold ring or tap the ring.';
      else text = 'Opening the protein model…';
      this.count.textContent = text;
    }

    light(index) {
      this.part = this.preview = null;
      const element = this.molecule.atoms[index]?.[0];
      this.lit = !element || this.lit?.element===element ? null : {element};
      this.describe();
      this.draw();
    }

    atomAt(x,y) {
      let result = -1, front = -Infinity;
      for (const atom of this.projected || []) {
        if (atom.z>front && (x-atom.x)**2+(y-atom.y)**2 < (atom.r+4*this.ratio)**2) {
          front = atom.z;
          result = atom.index;
        }
      }
      return result;
    }

    bindPointer() {
      const canvas = this.canvas;
      const locate = event => {
        const rect = canvas.getBoundingClientRect();
        const x = (event.clientX-rect.left)*this.width/rect.width;
        const y = (event.clientY-rect.top)*this.height/rect.height;
        const atom = this.atomAt(x,y);
        const ring = this.ready && !this.goal && Math.hypot(x-this.camera.x,y-this.camera.y)<this.ring+5*this.ratio;
        return {x,y,atom,ring};
      };
      canvas.addEventListener('pointerdown',event => {
        if (!event.isPrimary || event.button!==0) return;
        this.begin();
        const {x,y,atom,ring} = locate(event);
        const body = this.ready && (this.goal || (atom<0 && x>this.width*.41)) ? this.target : this.ligand;
        this.drag = {x,y,atom,ring,body,yaw:body.yaw,pitch:body.pitch, wasPaused:this.paused,
          canPull:body===this.ligand && this.ready && this.progress===0 && x<this.width*.4};
        canvas.setPointerCapture(event.pointerId);
        canvas.classList.add('is-grabbing');
      });
      canvas.addEventListener('pointermove',event => {
        if (!event.isPrimary || !this.started) return;
        const {x,y,atom,ring} = locate(event);
        const d = this.drag;
        if (d) {
          const dx = x-d.x, dy = y-d.y;
          if (!d.moved && Math.hypot(dx,dy)<5*this.ratio) return;
          d.moved = true;
          // A short drag turns the molecule. Pulling past the gap scrubs
          // the approach directly, so a finger can stop or reverse it.
          if (d.canPull && (d.pulling || (x>this.width*.41 && dx>Math.abs(dy)))) {
            d.pulling = true;
            this.progress = clamp((x/this.width-.41)/.29);
            this.draw();
            return;
          }
          const speed = 5/this.height;
          d.body.yaw = d.yaw+speed*dx;
          d.body.pitch = d.pitch+speed*dy;
          this.hover = -1;
          this.preview = null;
          this.setPaused(true);
          this.draw();
        } else if (event.pointerType!=='touch') {
          const piece = this.ready && atom<0 && !ring ? this.pickFold(x,y,0) : null;
          canvas.classList.toggle('is-over',atom>=0 || ring || !!piece);
          if (this.hover===atom && piece===this.preview) return;
          this.preview = piece;
          this.hover = atom;
          this.draw();
        }
      });
      const stop = () => {
        const d = this.drag;
        this.drag = null;
        canvas.classList.remove('is-grabbing');
        if (d?.pulling) {
          this.setPaused(d.wasPaused);
          this.moveTo(this.progress>.5 ? 1 : 0);
        }
      };
      canvas.addEventListener('pointerup',event => {
        const d = this.drag;
        if (!d || !event.isPrimary) return;
        stop();
        if (d.moved) return;
        if (d.atom>=0) this.light(d.atom);
        else if (d.ring) this.moveTo(1);
        else if (this.ready) {
          const part = this.pickFold(d.x,d.y,4*this.ratio);
          this.preview = null;
          this.part = part===this.part ? null : part;
          this.lit = null;
          this.describe();
          this.draw();
        }
      });
      canvas.addEventListener('lostpointercapture',stop);
      canvas.addEventListener('pointerleave',() => {
        this.preview = null;
        this.hover = -1;
        if (!this.drag) this.draw();
      });
      canvas.addEventListener('keydown',event => {
        const body = event.shiftKey || this.goal ? this.target : this.ligand;
        if (event.key.startsWith('Arrow')) {
          this.setPaused(true);
          body.yaw += ({ArrowLeft:-.24,ArrowRight:.24}[event.key] || 0);
          body.pitch += ({ArrowUp:-.24,ArrowDown:.24}[event.key] || 0);
        } else if (event.key==='Enter' && event.shiftKey && this.ready) {
          const pieces = this.ribbon.shape.pieces;
          this.part = pieces[(this.part?.id || 0)%pieces.length];
          this.lit = this.preview = null;
          this.hover = -1;
          this.describe();
        } else if (event.key==='Enter') {
          this.selectedAtom = (this.selectedAtom+1)%this.molecule.atoms.length;
          this.hover = this.selectedAtom;
          this.lit = null;
          this.light(this.hover);
        } else if (event.key==='Escape') this.moveTo(0);
        else return;
        event.preventDefault();
        this.draw();
      });
    }

    tick(_,delta) {
      if (this.drag?.pulling) return;
      const turning = !this.paused && !this.drag && this.hover<0 && !this.preview;
      if (!turning && this.progress===this.goal && this.appear===1) return;
      const dt = Math.min(delta/1000,.065);
      this.appear = clamp(this.appear+dt*1.7);
      this.progress += Math.sign(this.goal-this.progress)*Math.min(dt*1.12,Math.abs(this.goal-this.progress));
      if (turning) {
        // Oscillation lets the reader explore the pocket without losing it
        // around the far side. Dragging takes over at the exact current angle.
        const wave = speed => Math.sin((this.time+dt)*speed)-Math.sin(this.time*speed);
        this.target.yaw += .52*wave(.53);
        this.target.pitch += .19*wave(.87);
        if (!this.progress) {
          this.ligand.yaw += .79*wave(.55);
          this.ligand.pitch += .46*wave(.77);
        }
        this.time += dt;
      }
      this.draw();
    }

    pickFold(x,y,slop) {
      if (this.lensRadius && Math.hypot(x-this.width/2,y-this.height/2)>this.lensRadius) return null;
      return this.ribbon.pick(x,y,slop);
    }

    // The microscope iris closes over the edges as the view approaches
    // the site. Its divisions are ornamental, not a measurement scale.
    drawLens(zoom) {
      const c=this.context, w=this.width, h=this.height;
      if (!zoom) {
        if (this.lensRadius) this.protein.style.clipPath = '';
        this.lensRadius = 0;
        return;
      }
      const r = mix(Math.hypot(w,h)*.51,h*.466,1-(1-zoom)**3);
      if (r!==this.lensRadius) {
        this.lensRadius = r;
        this.protein.style.clipPath = 'circle('+r/this.ratio+'px at center)';
      }
      c.save();
      c.globalAlpha = zoom;
      c.translate(w/2,h/2);
      c.beginPath(); c.arc(0,0,r,0,Math.PI*2);
      c.strokeStyle = CONFIG.ink; c.lineWidth = h*.034; c.stroke();
      c.strokeStyle = '#ffcb65'; c.lineWidth = h*.023; c.stroke();
      c.strokeStyle = CONFIG.ink; c.lineWidth = h*.002;
      c.beginPath();
      for (let i=0;i<120;i++) {
        c.moveTo(r-h*(i%5===0 ? .010 : .002),0);
        c.lineTo(r+h*.010,0);
        c.rotate(Math.PI/60);
      }
      c.stroke();
      c.restore();
    }

    // Fit the projected chain to its side of the table. The deposited pocket
    // remains at the origin of the trace through both camera movements.
    frame(m,meet,zoom) {
      let left=Infinity,top=-Infinity,right=-Infinity,bottom=Infinity;
      for (const run of this.ribbon.model.runs) {
        for (const p of run) {
          const [x,y] = turn(m,p[0],p[1],p[2]);
          left=Math.min(x,left); right=Math.max(x,right);
          top=Math.max(y,top); bottom=Math.min(y,bottom);
        }
      }
      const w=this.width, h=this.height;
      const scale = Math.min(w*mix(.56,.94,meet)/(right-left+5), h*.96/(top-bottom+5));
      const x = mix(w*mix(.71,.5,meet)-(left+right)*scale/2,w*.5,zoom);
      const base = this.narrow ? Math.min(h*.60,h*.97-(top-bottom+5)*scale/2) : h*.5;
      const y = mix(mix(base,h*.5,meet)+(top+bottom)*scale/2,h*.5,zoom);
      return {x,y,m,scale:mix(scale,h/23,zoom)};
    }

    // A dotted route and a warm, breathing marker share the exact screen
    // coordinates of the binding site. The route vanishes as the pair meets.
    route(x,y,meet) {
      const c=this.context, {x:tx,y:ty} = this.camera;
      const r = this.ring = Math.max(15*this.ratio,this.height*.06);
      c.save();
      c.globalAlpha = 1-meet;
      c.beginPath();
      c.moveTo(x,y);
      c.quadraticCurveTo((x+tx)*.5,Math.min(y,ty)-this.height*.23,tx,ty);
      c.lineWidth = Math.max(1.7*this.ratio,this.width*.0026);
      c.setLineDash([1,3*c.lineWidth]);
      c.lineDashOffset = -this.time*this.ratio*14;
      c.lineCap = 'round';
      c.strokeStyle = '#282340a8';
      c.stroke();
      c.setLineDash([]);
      c.beginPath();
      c.arc(tx,ty,r*(1.18+.1*Math.sin(this.time*3)),0,2*Math.PI);
      c.fillStyle = '#ffdb655a'; c.fill();
      c.strokeStyle = '#fff6db'; c.lineWidth = 1.4*this.ratio; c.stroke();
      c.beginPath(); c.arc(tx,ty,r*.75,0,2*Math.PI);
      c.strokeStyle = CONFIG.ink; c.lineWidth = .23*r; c.stroke();
      c.strokeStyle = '#ffd05a'; c.lineWidth = .13*r; c.stroke();
      c.beginPath(); c.arc(tx,ty,r*.17,0,2*Math.PI);
      c.fillStyle = '#fff1be'; c.fill();
      c.restore();
    }

    draw() {
      if (!this.width || !this.started) return;
      const c=this.context, size=this.width, h=this.height, molecule=this.molecule;
      c.clearRect(0,0,size,h);
      const meet=ease(this.progress), zoom=ease(this.progress-1);
      const m = rotation(this.target.yaw,this.target.pitch);
      const startX = size*(this.ready ? .211 : .5), startY = h*(this.narrow ? .37 : .54);
      let centreX=startX, centreY=startY;
      if (this.ready) {
        this.camera = this.frame(m,meet,zoom);
        this.ribbon.draw(this.camera,this.preview?.id || this.part?.id || -1);
        this.drawLens(zoom);
        const {x,y} = this.camera;
        centreX=mix(startX,x,meet);
        centreY=mix(startY,y,meet)-h*.145*Math.sin(meet*Math.PI);
        if (meet<1) this.route(centreX,centreY,meet);
        if (meet>0) {
          // A translucent pool makes the ligand visible even when the
          // viewer has turned the back of the protein towards the camera.
          const radius = h*(.24+.19*zoom);
          const glow=c.createRadialGradient(x,y,0,x,y,radius);
          glow.addColorStop(0,'#fff7dbee'); glow.addColorStop(1,'#ffecb000');
          c.globalAlpha=meet; c.fillStyle=glow; c.fillRect(x-radius,y-radius,radius*2,radius*2);
          c.globalAlpha=1;
        }
      }
      const radius=mix(Math.min(size*.203,h*.4),h*mix(.14,.34,zoom),meet);
      const unit=radius/this.extent;
      const free=rotation(this.ligand.yaw,this.ligand.pitch);
      // The molecule remains rigid. Ease back to the facing view while
      // approaching, then share the protein rotation from that point on.
      const surface=rotation(angle(this.target.yaw)*meet,angle(this.target.pitch)*meet);
      const roll=.45;
      const local = meet ? rotation(angle(this.ligand.yaw)*(1-meet),mix(angle(this.ligand.pitch),roll,meet)) : free;
      const count = molecule.atoms.length;
      this.projected = molecule.atoms.map(([symbol,ax,ay,az],index) => {
        const [x,y,z] = turn(surface,...turn(local,ax,ay,az));
        const k = 21/(21-z);
        const element = CONFIG.elements[symbol];
        const growth = ease(this.appear*1.35-index/count*.35);
        return {x:centreX+x*unit*k,y:centreY-y*unit*k,z,k,r:element.radius*unit*k*growth,element,symbol,index};
      });
      // atoms and bonds in one list, the farthest first
      const items = this.projected.map((p) => ({ z: p.z, atom: p }));
      molecule.bonds.forEach((bond) => {
        const a = this.projected[bond[0]];
        const b = this.projected[bond[1]];
        items.push({ z: (a.z + b.z) / 2 - 0.01, bond: [a, b, bond[2]] });
      });
      items.sort((p, q) => p.z - q.z);

      c.lineCap = 'round';
      const visible = Math.min(1, this.appear * 2);
      items.forEach((item) => {
        if (item.bond) {
          const [a, b, order] = item.bond;
          if (a.r < 0.5 || b.r < 0.5) return;
          const width = CONFIG.bondRadius * 2 * unit * ((a.k + b.k) / 2);
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const length = Math.hypot(dx, dy) || 1;
          const nx = (-dy / length) * CONFIG.doubleGap * unit * 0.5;
          const ny = (dx / length) * CONFIG.doubleGap * unit * 0.5;
          const offsets = order === 2 ? [-1, 1] : [0];
          c.globalAlpha = visible;
          offsets.forEach((side) => {
            [[width + Math.min(width, 2.7*this.ratio), CONFIG.ink], [width, CONFIG.bondColour]].forEach(([w, colour]) => {
              c.strokeStyle = colour;
              c.lineWidth = order === 2 ? w * 0.72 : w;
              c.beginPath();
              c.moveTo(a.x + nx * side, a.y + ny * side);
              c.lineTo(b.x + nx * side, b.y + ny * side);
              c.stroke();
            });
          });
          c.globalAlpha = 1;
          return;
        }
        const p = item.atom;
        if (p.r < 0.5) return;
        const lit = this.lit && this.lit.element === p.symbol;
        const pulse = lit && !this.reduced ? 1 + 0.08 * Math.sin((this.time * 9) + p.index) : 1;
        const r = p.r * pulse;
        if (lit) {                                                       // halo around the atoms of the chosen element
          c.globalAlpha = 0.35;
          c.fillStyle = '#ffffff';
          c.beginPath();
          c.arc(p.x, p.y, r * 1.5, 0, Math.PI * 2);
          c.fill();
          c.globalAlpha = 1;
        }
        // A single hard-edged shadow on the projected sphere.
        c.beginPath();
        c.arc(p.x, p.y, r, 0, Math.PI * 2);
        c.fillStyle = p.element.colour;
        c.fill();
        c.strokeStyle = CONFIG.ink;
        c.lineWidth = Math.min(r * .23, 2.4 * this.ratio);
        c.stroke();
        c.beginPath();
        c.arc(p.x, p.y, r * .93, -.28, 1.86);
        c.quadraticCurveTo(p.x + r * .54, p.y + r * .45, p.x + r * .89, p.y - r * .26);
        c.fillStyle = p.element.shade;
        c.fill();
        if (p.index === this.hover) {
          c.strokeStyle = '#ffffff';
          c.lineWidth = 2.5 * this.ratio;
          c.beginPath();
          c.arc(p.x, p.y, r + 3 * this.ratio, 0, Math.PI * 2);
          c.stroke();
        }
      });

      // name of the atom under the pointer
      if (this.hover >= 0 && this.projected[this.hover]) {
        const p = this.projected[this.hover];
        const label = p.element.name;
        c.font = `600 ${13 * this.ratio}px "JetBrains Mono", ui-monospace, monospace`;
        const w = c.measureText(label).width + 16 * this.ratio;
        const h = 24 * this.ratio;
        const x = Math.max(4, Math.min(size - w - 4, p.x - w / 2));
        const y = Math.max(4, p.y - p.r - h - 8 * this.ratio);
        c.fillStyle = CONFIG.ink;
        c.beginPath();
        if (c.roundRect) c.roundRect(x, y, w, h, h / 2); else c.rect(x, y, w, h);
        c.fill();
        c.fillStyle = '#f6efe2';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(label, x + w / 2, y + h / 2 + this.ratio);
      }
    }
  }

  window.MoleculeViewer = MoleculeViewer;
}());
