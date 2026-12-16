/* A folded strip through the deposited C-alpha positions. The fourth value
   is the PDB secondary structure annotation (loop, helix or sheet). The
   viewer supplies a camera centred on the deposited ligand or zinc. */
const sub = (a,b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
function unit(v) {
  const size = Math.hypot(...v) || 1;
  return v.map(d => d / size);
}

function sample(run, step) {
  const points = [];
  const at = i => run[Math.max(0, Math.min(i,run.length-1))];
  for (let i=0; i<run.length-1; i++) {
    const a=at(i-1), b=at(i), c=at(i+1), d=at(i+2);
    for (let j=0; j<step; j++) {
      const t = j/step, u = 1-t;
      // A cubic B-spline follows the winding backbone, smoothing out the
      // zigzag of the individual residues without bridging gaps in a chain.
      const weights = [u*u*u, 4-6*t*t+3*t*t*t, 4-6*u*u+3*u*u*u, t*t*t];
      const p = [0,1,2].map(k => (weights[0]*a[k]+weights[1]*b[k]+weights[2]*c[k]+weights[3]*d[k])/6);
      const width = [a,b,c,d].reduce((r,v,k) => r + weights[k]*[.66,1.98,1.67][v[3]], 0)/6;
      points.push({ p, width, kind: t < .5 ? b[3] : c[3] });
    }
  }
  return points;
}

const SIDES = 12;
function mesh(runs) {
  const vertices = [], indices = [], pieces = [];
  for (const run of runs) {
    const step = 4;
    const points = sample(run, step);
    const at = i => points[Math.max(0,Math.min(i,points.length-1))].p;
    let previous;
    points.forEach(({p, width, kind}, i) => {
      if (!i || kind !== points[i-1].kind) pieces.push({kind, id:pieces.length + 1});
      const piece = pieces[pieces.length-1];
      const tangent = unit(sub(at(i+1),at(i-1)));
      const axis = sub(at(i+3*step),at(i-3*step));
      let side = sub(axis,tangent.map(d => d * dot(tangent,axis)));
      if (Math.hypot(...side)<.15) side = cross(tangent,[.2,.9,.13]);
      side = unit(side);
      if (previous && dot(previous,side)<0) side = side.map(d => -d);
      previous = side;
      const normal = unit(cross(tangent,side));
      const thick = width < .9 ? .58 : .39;
      const start = vertices.length/7;
      points[i].piece = piece;
      for (let s=0; s<SIDES; s++) {
        const c = Math.cos(s*2*Math.PI/SIDES), h = Math.sin(s*2*Math.PI/SIDES);
        const xyz = p.map((d,k) => d + c*width*side[k] + h*thick*normal[k]);
        const n = unit(side.map((d,k) => c*d/width + h*normal[k]/thick));
        vertices.push(...xyz,...n,piece.id);
        if (!i) continue;
        const a = start+s, b = start+(s+1)%SIDES;
        indices.push(a,b,a-SIDES, b,b-SIDES,a-SIDES);
      }
    });
    run.samples = points;
  }
  return {vertices: new Float32Array(vertices), indices: new Uint16Array(indices), pieces};
}

// The same rotation and projection are used by the hit test, WebGL and
// the Canvas fallback. One drawing buffer is reused across all six tabs.
const vertex = `
  attribute vec3 position, normal;
  attribute float part;
  uniform mat3 rotate;
  uniform vec4 camera;
  uniform float selected;
  varying vec3 n;
  varying float depth, radius, lit;
  void main(){
    vec3 p = rotate*position;
    gl_Position = vec4(camera.xy + camera.zw*p.xy, -p.z/120., 1.);
    n = rotate*normal;
    radius = length(position);
    lit = abs(part-selected) < .3 ? 1. : 0.;
    depth = p.z;
  }`;
const fragment = `
  precision mediump float;
  uniform vec3 tint;
  varying vec3 n;
  varying float depth, radius, lit;
  void main(){
    vec3 v = normalize(n);
    float diffuse = .5+.5*dot(v,normalize(vec3(-.6,.85,.58)));
    float shine = pow(max(dot(v,normalize(vec3(-.34,.4,.89))),0.),18.);
    float edge = smoothstep(.68,1.,1.-abs(v.z));
    float pocket = 1.-smoothstep(7.,11.,radius);
    vec3 pigment = mix(tint,vec3(1.,.51,.19),pocket);
    pigment = mix(pigment,vec3(1.,.74,.19),lit);
    vec3 ink = vec3(.085,.075,.19);
    vec3 colour = mix(ink,pigment,.13+.95*diffuse);
    colour = mix(colour,vec3(1.,.96,.79),.47*pow(diffuse,3.)+.56*shine);
    colour = mix(colour,ink,.52*edge+.34*(1.-smoothstep(-26.,16.,depth)));
    gl_FragColor = vec4(colour,1.);
  }`;

function program(gl) {
  const prog = gl.createProgram();
  for (const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(prog,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  for (const [attr,size,offset] of [['position',3,0],['normal',3,12],['part',1,24]]) {
    const index = gl.getAttribLocation(prog,attr);
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index,size,gl.FLOAT,false,28,offset);
  }
  gl.enable(gl.DEPTH_TEST);
  return Object.fromEntries(['rotate','camera','tint','selected'].map(key => [key,gl.getUniformLocation(prog,key)]));
}

export class Ribbon {
  constructor(canvas, repaint) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { alpha:true, antialias:true, powerPreference:'low-power' });
    if (gl) {
      this.gl = gl;
      this.uniforms = program(gl);
      canvas.addEventListener('webglcontextlost',event => event.preventDefault());
      canvas.addEventListener('webglcontextrestored',() => {
        this.uniforms = program(gl);
        this.upload();
        repaint();
      });
    } else this.ctx = canvas.getContext('2d');
  }

  setModel(model,tint) {
    this.tint = tint;
    this.model = model;
    this.shape = mesh(model.runs);
    this.upload();
  }

  upload() {
    if (!this.gl || !this.shape) return;
    const gl = this.gl;
    gl.bufferData(gl.ARRAY_BUFFER,this.shape.vertices,gl.STATIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,this.shape.indices,gl.STATIC_DRAW);
  }

  draw(camera,selected) {
    this.camera = camera;
    const {x,y,scale,m} = camera;
    const {width:w,height:h} = this.canvas;
    const gl = this.gl, u = this.uniforms;
    if (!gl) return this.fallback(selected);
    gl.viewport(0,0,w,h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix3fv(u.rotate,false,m);
    gl.uniform4f(u.camera,2*x/w-1,1-2*y/h,2*scale/w,2*scale/h);
    gl.uniform3fv(u.tint,this.tint);
    gl.uniform1f(u.selected,selected);
    gl.drawElements(gl.TRIANGLES,this.shape.indices.length,gl.UNSIGNED_SHORT,0);
  }

  project(p) {
    const {x,y,scale,m} = this.camera;
    return [x+scale*(m[0]*p[0]+m[3]*p[1]+m[6]*p[2]),
            y-scale*(m[1]*p[0]+m[4]*p[1]+m[7]*p[2]),
            m[2]*p[0]+m[5]*p[1]+m[8]*p[2]];
  }

  pick(x,y,slop) {
    let hit, front = -Infinity;
    for (const {samples} of this.model.runs) {
      for (const sample of samples) {
        const [px,py,z] = this.project(sample.p);
        if (z > front && (px-x)**2+(py-y)**2 < (this.camera.scale*sample.width+slop)**2) {
          hit = sample.piece;
          front = z;
        }
      }
    }
    return hit;
  }

  // With hardware acceleration disabled the same 3D trace stays draggable.
  fallback(selected) {
    const c = this.ctx;
    c.clearRect(0,0,c.canvas.width,c.canvas.height);
    const lines = [];
    for (const {samples} of this.model.runs) {
      let a;
      samples.forEach(({p,width,piece},i) => {
        if (i%2) return;
        const b = this.project(p);
        if (a) lines.push({a,b,width,lit:piece.id===selected, pocket:dot(p,p)<70});
        a = b;
      });
    }
    lines.sort((u,v) => (u.a[2]+u.b[2])-(v.a[2]+v.b[2]));
    c.lineCap = 'round';
    for (const {a,b,width,lit,pocket} of lines) {
      const k = .8+.22*Math.sin(b[2]*.16);
      const colour = this.tint.map(t => Math.round(245*t*k));
      c.strokeStyle = lit ? '#ffd65e' : pocket ? '#f08c44' : 'rgb('+colour.join(',')+')';
      c.lineWidth = Math.max(1,width*1.6*this.camera.scale);
      c.beginPath(); c.moveTo(a[0],a[1]); c.lineTo(b[0],b[1]); c.stroke();
    }
  }
}
