/* The view from inside a pipe: a fisheye camera with a ring of lights, driving through straight runs, couplings,
   T-joints and elbows. Drawn from scratch in a WebGL shader. An illustration, not lab footage. */
(function () {
  // One pipe section, in units of the pipe's radius. The next section starts where this one's elbow ends.
  const LEN = 15, COUPLING = 4.2, TEE = 9, BEND = 2.3, ARC = (BEND * Math.PI) / 2, TOTAL = LEN + ARC;
  const ROLLS = [Math.PI / 2, -Math.PI / 2, Math.PI, 0, Math.PI / 2, Math.PI, -Math.PI / 2, 0];

  const VERT = 'attribute vec2 a;varying vec2 uv;void main(){uv=a;gl_Position=vec4(a,0.,1.);}';
  const FRAG = `
precision highp float;
varying vec2 uv;
uniform vec3 pos; uniform mat3 cam; uniform float roll, seed, px;
const float LEN=${LEN.toFixed(1)}, CPL=${COUPLING.toFixed(2)}, TEE=${TEE.toFixed(1)}, BEND=${BEND.toFixed(2)};

float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+7.1;a*=.5;}return s;}

// Distance to the inside wall of one section (negative inside the pipe).
float section(vec3 p){
  float bump=.075*smoothstep(.46,.40,abs(p.z-CPL));
  float run=length(vec3(p.xy,p.z-clamp(p.z,-3.,LEN)))-1.-bump;
  float tee=length(vec3(p.x-clamp(p.x,-9.,0.),p.y,p.z-TEE))-1.;
  vec3 q=p-vec3(BEND,0.,LEN);
  float a=clamp(atan(q.z,-q.x),0.,1.5708);
  float bend=length(q-BEND*vec3(-cos(a),0.,sin(a)))-1.;
  return min(min(run,tee),bend);
}
// The same point, seen from the next section.
vec3 next(vec3 p){
  vec3 q=p-vec3(BEND,0.,LEN+BEND);
  vec3 r=vec3(-q.z,q.y,q.x);
  float c=cos(roll),s=sin(roll);
  return vec3(c*r.x+s*r.y,-s*r.x+c*r.y,r.z);
}
float map(vec3 p){return min(section(p),section(next(p)));}

void main(){
  float rho=length(uv);
  if(rho>1.){gl_FragColor=vec4(0.);return;}
  float th=rho*1.46; vec2 d2=rho>1e-4?uv/rho:vec2(0.);
  vec3 rd=cam*vec3(d2*sin(th),cos(th));
  float t=.02,d;
  for(int i=0;i<72;i++){d=-map(pos+rd*t);if(d<.0025||t>30.)break;t+=d;}
  vec3 p=pos+rd*t;
  vec2 e=vec2(.004,-.004);
  vec3 n=-normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));

  // Rust and seams stay with the section they belong to.
  vec3 q=next(p); bool far=section(q)<section(p); vec3 l=far?q:p; float id=seed+(far?1.:0.);
  vec3 o=l+vec3(0.,0.,id*23.7);
  float big=fbm(o*1.25), fine=fbm(o*vec3(9.,9.,5.)), grit=noise(o*46.);
  n=normalize(n+.22*(vec3(noise(o*13.),noise(o*13.+9.),noise(o*13.+21.))-.5)+.10*(vec3(grit,noise(o*46.+5.),noise(o*46.+11.))-.5));
  float rust=smoothstep(.40,.66,big*.72+fine*.34);
  vec3 col=mix(vec3(.43,.42,.41),vec3(.27,.145,.085),rust);
  col=mix(col,vec3(.46,.25,.12),smoothstep(.58,.80,fine)*rust*.7);
  col*=.42+.92*fine; col*=.80+.34*grit;
  float seam=smoothstep(.10,.02,abs(l.z+fbm(o*7.)*.05))+smoothstep(.10,.02,abs(l.z-LEN+fbm(o*7.)*.05));
  float side=abs(l.z-TEE); seam+=smoothstep(.10,.02,abs(-l.x-side)*.7+fbm(o*7.)*.05)*step(side,1.03)*smoothstep(0.,.25,-l.x)*.9;
  col=mix(col,vec3(.70,.67,.63)*(.7+.6*grit),clamp(seam,0.,1.)*.75);
  float gap=smoothstep(.05,.015,abs(abs(l.z-CPL)-.43)); col*=1.-.75*gap*step(abs(length(l.xy)-1.04),.09);

  float ndl=max(dot(n,-rd),0.);
  float fall=1./(1.+.10*t+.12*t*t);
  vec3 lit=col*(ndl+.04)*fall*3.1;
  lit+=pow(ndl,22.)*fall*(1.-rust*.8)*.22;
  lit=1.-exp(-lit*1.15);
  lit*=mix(vec3(1.),vec3(1.05,1.0,.93),.8);
  lit=pow(lit,vec3(.92));
  lit*=1.-.55*smoothstep(.72,1.,rho);
  float a=smoothstep(1.,1.-3.*px,rho);
  gl_FragColor=vec4(lit*a,a);
}`;

  const sub = (a, b) => a.map((x, i) => x - b[i]);

  function pose(s) {
    // Position and heading on the centerline, a distance s into the section.
    if (s <= LEN) return { pos: [0, 0, s], fwd: [0, 0, 1], right: [1, 0, 0] };
    const a = (s - LEN) / BEND;
    return { pos: [BEND - BEND * Math.cos(a), 0, LEN + BEND * Math.sin(a)], fwd: [Math.sin(a), 0, Math.cos(a)], right: [Math.cos(a), 0, -Math.sin(a)] };
  }

  function start(canvas) {
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return null;
    const make = (type, src) => { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(sh)); return null; } return sh; };
    const v = make(gl.VERTEX_SHADER, VERT), f = make(gl.FRAGMENT_SHADER, FRAG);
    if (!v || !f) return null;
    const p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = Object.fromEntries(['pos', 'cam', 'roll', 'seed', 'px'].map((k) => [k, gl.getUniformLocation(p, k)]));
    return { gl, u };
  }

  window.Sims.add('pipe', {
    ratio: 1,
    gl: true,
    maxDpr: 1.25,
    init({ el }) {
      const tag = document.createElement('p'); tag.className = 'sim-tag'; tag.setAttribute('aria-hidden', 'true');
      (el.querySelector('.sim-stage') || el).append(tag);
      return { s: 2.2, n: 0, spin: 0, want: 0, t: 0, tag, v: 0 };
    },
    step(st, dt) {
      st.t += dt;
      const s = st.s;
      const slow = s > LEN - 1.6 ? 0.62 : Math.abs(s - TEE) < 1.6 ? 0.7 : 1;
      st.v += (1.75 * slow - st.v) * Math.min(1, dt * 2.5);
      st.s += st.v * dt;
      // The robot rolls slowly to line itself up again after each elbow.
      st.spin += (0 - st.spin) * Math.min(1, dt * 0.55);
      if (st.s >= TOTAL) { st.s -= TOTAL; const r = ROLLS[st.n % ROLLS.length]; st.n++; st.spin = Math.atan2(Math.sin(st.spin - r), Math.cos(st.spin - r)); }
      const joints = [['Coupling', COUPLING], ['T-joint', TEE], ['Elbow', LEN + 0.6], ['Coupling', TOTAL + COUPLING]];
      const [name, at] = joints.find(([, z]) => z > st.s - 0.2);
      const gap = at - st.s;
      const text = gap > 4.2 ? 'Straight pipe' : gap > 0.5 ? `${name} ahead` : name;
      if (text !== st.text) { st.text = text; st.tag.textContent = text; }
    },
    draw(canvas, w, h, c, st) {
      if (st.gl === undefined) st.gl = start(canvas);
      if (!st.gl) { canvas.style.background = 'radial-gradient(circle, #000 20%, #5b4636 68%, transparent 69%)'; return; }
      const { gl, u } = st.gl;
      gl.viewport(0, 0, canvas.width, canvas.height);
      const { pos, fwd, right } = pose(st.s);
      const up = [0, 1, 0], sway = 0.05 * Math.sin(st.t * 1.7), k = st.spin + sway;
      const ck = Math.cos(k), sk = Math.sin(k);
      const X = right.map((r, i) => r * ck + up[i] * sk), Y = up.map((v, i) => v * ck - right[i] * sk);
      gl.uniform3fv(u.pos, pos.map((v, i) => v + 0.02 * Math.sin(st.t * 2.3 + i)));
      gl.uniformMatrix3fv(u.cam, false, new Float32Array([...X, ...Y, ...fwd]));
      gl.uniform1f(u.roll, ROLLS[st.n % ROLLS.length]);
      gl.uniform1f(u.seed, st.n % 40);
      gl.uniform1f(u.px, 2 / canvas.width);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  });
})();
