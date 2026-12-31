// Particles: bursts (splashes, dust, embers), weather around the camera, mist and light shafts.
import { THREE, U, COMMON, Glow, rng, m4 } from './core.js';
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
class Pool {
  constructor(n, additive) {
    this.n = n; this.i = 0; const g = quad(); this.a = ['aP', 'aV', 'aC', 'aK'].map(k => { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(k === 'aP' ? -99 : 0), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; }); g.instanceCount = n;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec4 aP,aV,aC,aK; varying vec2 vUv; varying vec4 vC; varying vec3 vW; uniform float uTime; void main(){ vUv=uv; float t=uTime-aP.w, k=t/max(aV.w,.001); if(k<0.||k>1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
        float dr=max(aK.y,.001); vec3 p=aP.xyz+aV.xyz*(1.-exp(-dr*t))/dr; p.y+=.5*aK.x*t*t; vec3 vel=aV.xyz*exp(-dr*t)+vec3(0.,aK.x*t,0.); vec4 m=viewMatrix*vec4(p,1.); vec3 vv=(viewMatrix*vec4(vel,0.)).xyz; float s=aC.w*mix(1.,aK.w,k);
        vec2 dir=length(vv.xy)>.01?normalize(vv.xy):vec2(0.,1.); vec2 q=position.xy*s; q=vec2(q.x,q.y*(1.+aK.z*length(vv.xy))); m.xy+=vec2(dir.y,-dir.x)*q.x+dir*q.y; vW=p; vC=vec4(aC.rgb,smoothstep(0.,.08,k)*(1.-k)*smoothstep(.15,.9,-m.z)); gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying vec2 vUv; varying vec4 vC; varying vec3 vW; ${COMMON} void main(){ float d=length(vUv-.5)*2.; float a=smoothstep(1.,0.,d); ${additive ? 'a*=a; gl_FragColor=vec4(vC.rgb*a*vC.a,1.);' : 'a*=.45+.8*texture2D(uNoise,vUv*.35+vW.xz*.07).g; vec3 c=airFog(vC.rgb*(uFogColor*.9+uSunColor*.11),vW); gl_FragColor=vec4(c,clamp(a*vC.a,0.,1.));'} }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.layers.set(1);
  }
  emit(n, o) { const [P, V, K, Q] = this.a, R = Math.random, now = U.uTime.value; for (let j = 0; j < n; j++) { const i = this.i = (this.i + 1) % this.n, s = o.spread || [0, 0, 0], v = o.vel || [0, 0, 0], w = o.vs || [1, 1, 1], c = o.col;
      P.setXYZW(i, o.p[0] + (R() - .5) * 2 * s[0], o.p[1] + (R() - .5) * 2 * s[1], o.p[2] + (R() - .5) * 2 * s[2], now + (o.delay || 0) * R()); V.setXYZW(i, v[0] + (R() - .5) * 2 * w[0], v[1] + (R() - .5) * 2 * w[1], v[2] + (R() - .5) * 2 * w[2], (o.life || 1) * (.6 + R() * .7)); K.setXYZW(i, c[0], c[1], c[2], (o.size || .1) * (.5 + R())); Q.setXYZW(i, o.g ?? -9, o.drag ?? .5, o.stretch || 0, o.grow ?? 1); }
    this.a.forEach(b => b.needsUpdate = true); }
}
export const fx = {};
export function initFX(scene) { fx.add = new Pool(1600, true); fx.soft = new Pool(1100, false); scene.add(fx.add.mesh, fx.soft.mesh); fx.weather = weather(); scene.add(fx.weather); }
export const splash = (x, y, z, k = 1) => { fx.soft.emit(34 * k, { p: [x, y, z], spread: [.6, .05, .5], vel: [0, 4.2, 0], vs: [2.2, 2.4, 2.2], life: .9, size: .16, col: [2.2, 2.4, 2.5], g: -11, stretch: .12, grow: 2 }); fx.soft.emit(12 * k, { p: [x, y + .1, z], spread: [.5, .1, .5], vel: [0, 1.2, 0], vs: [1.4, .6, 1.4], life: 1.1, size: .9, col: [1.6, 1.8, 1.9], g: -1, grow: 2.2 }); };
export const dust = (x, y, z, col, k = 1) => fx.soft.emit(16 * k, { p: [x, y + .1, z], spread: [.5, .05, .4], vel: [0, .8, 0], vs: [1.8, .7, 1.8], life: 1.1, size: .5, col, g: -.3, drag: 2, grow: 3 });

// drifting specks, blown sand, rain or stardust in a box that follows the camera
export const WX = { jungle: { v: [.12, -.05, .1], size: .028, st: 0, col: [2.2, 1.7, .7, .9], n: 700, mode: 0 }, desert: { v: [9, -.35, 3.5], size: .020, st: 5, col: [2.4, 1.5, .85, .55], n: 1100, mode: 0 }, ocean: { v: [4, -21, 5], size: .013, st: 52, col: [.85, 1.0, 1.1, .40], n: 1500, mode: 1 }, space: { v: [.05, .02, .1], size: .018, st: 0, col: [1.1, 1.4, 2.0, .8], n: 500, mode: 0 } };
function weather() {
  const g = quad(), n = 1500, s = new Float32Array(n * 4), r = rng(4); for (let i = 0; i < n * 4; i++) s[i] = r(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, vel: { value: new THREE.Vector3() }, sz: { value: .02 }, st: { value: 0 }, col: { value: new THREE.Vector4() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aS; uniform vec3 vel; uniform float uTime,sz,st; varying vec2 vUv; varying float vA; varying vec3 vW; void main(){ vUv=uv; vec3 B=vec3(34.,20.,34.); vec3 p=aS.xyz*B+vel*uTime*(.7+.6*aS.w)+(st<.1?.7:.15)*sin(uTime*vec3(.5,.7,.6)*(1.+aS.w)+aS.zxy*40.); p=mod(p-cameraPosition,B)-B*.5+cameraPosition; vW=p;
      vec4 m=viewMatrix*vec4(p,1.); vec2 vv=(viewMatrix*vec4(vel,0.)).xy; vec2 d=length(vv)>.2?normalize(vv):vec2(0.,1.); float s=sz*(.5+aS.w*1.2); vec2 q=vec2(position.x*s,position.y*s*(1.+st*(length(vv)/max(length(vel),.01)))); m.xy+=vec2(d.y,-d.x)*q.x+d*q.y; vA=smoothstep(.6,2.5,-m.z)*smoothstep(17.,9.,-m.z)*(st<.1?.35+.65*sin(uTime*(1.+aS.w*2.)+aS.x*50.):1.); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying vec2 vUv; varying float vA; uniform vec4 col; varying vec3 vW; ${COMMON} void main(){ if(laserGap(vW)<0.) discard; float a=smoothstep(1.,0.,length(vUv-.5)*2.); vec3 r=normalize(vW-cameraPosition); gl_FragColor=vec4(col.rgb*col.a*a*max(vA,0.)*(.35+1.6*pow(max(dot(r,uSunDir),0.),4.)),1.); }` }));
  m.frustumCulled = false; m.renderOrder = 7; m.layers.set(1);
  m.set = k => { const w = WX[k], u = m.material.uniforms; u.vel.value.set(...w.v); u.sz.value = w.size; u.st.value = w.st; u.col.value.set(...w.col); g.instanceCount = w.n; }; return m;
}
let mistMat, shaftMat;
export function mist(items) { // [x,y,z,size,alpha]
  mistMat ??= Glow(`float d=length(vUv-.5)*2.; float n=texture2D(uNoise,vUv*.32+vI.xy+uTime*.006).r*.6+texture2D(uNoise,vUv*.9-vI.yx+uTime*.011).g*.4; float a=smoothstep(1.,.15,d)*smoothstep(.34,.72,n)*vI.z; vec3 r=normalize(vW-cameraPosition); c=vec4(mix(uFogColor*1.25,uFogSun,pow(max(dot(r,uSunDir),0.),4.)*.85),a*vI.w);`,
    { blending: THREE.NormalBlending, vert: `vec4 c0=im*vec4(0.,0.,0.,1.); float sz=length(im[0].xyz); vec4 mv=viewMatrix*c0; vI.w=smoothstep(2.5,11.,-mv.z); w=c0+vec4((vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*position.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*position.y*.5)*sz,0.);` });
  return inst(mistMat, items.map(([x, y, z, s]) => m4(x, y, z, 0, 0, 0, s)), items.map((i, k) => [k * .37 % 1, k * .61 % 1, i[4], 1]), 4);
}
export function shafts(items) { // [x,y,z,width,length,alpha]
  shaftMat ??= Glow(`float e=smoothstep(0.,.5,vUv.x)*smoothstep(1.,.5,vUv.x); float a=e*e*smoothstep(0.,.35,vUv.y)*smoothstep(1.,.6,vUv.y)*(.55+.45*sin(uTime*.35+vI.x*9.))*(.6+.6*texture2D(uNoise,vec2(vUv.x*.25+vI.x,uTime*.01)).r); c=vec4(uSunColor*.055*a*vI.z*vI.w,1.);`,
    { vert: `vec3 c0=im[3].xyz; vec3 ax=uSunDirV; vec3 sd=normalize(cross(ax,c0-cameraPosition)); vI.w=smoothstep(3.,12.,distance(c0.xz,cameraPosition.xz)); w=vec4(c0+sd*position.x*length(im[0].xyz)+ax*position.y*length(im[1].xyz),1.);`, uniforms: { uSunDirV: U.uSunDir } });
  if (!shaftMat.userData.p) { shaftMat.vertexShader = 'uniform vec3 uSunDirV;' + shaftMat.vertexShader; shaftMat.userData.p = 1; }
  return inst(shaftMat, items.map(([x, y, z, w, l]) => m4(x, y, z, 0, 0, 0, w, l, 1)), items.map((i, k) => [k * .37 % 1, 0, i[5], 1]), 5);
}
function inst(mat, ms, ai, order) { const g = new THREE.PlaneGeometry(1, 1), im = new THREE.InstancedMesh(g, mat, ms.length); ms.forEach((m, i) => im.setMatrixAt(i, m)); g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(ai.flat()), 4)); im.frustumCulled = false; im.renderOrder = order; im.layers.set(1); return im; }

let bloomMat; export function blooms(items) { // light that hangs in the air around a lamp: [x,y,z,size, r,g,b]
  bloomMat ??= Glow(`float d=length(vUv-.5)*2.; c=vec4(vI.rgb*(exp(-d*d*9.)*.55+exp(-d*3.2)*.10)*smoothstep(1.,.6,d)*(.9+.1*sin(uTime*2.+vI.w)),1.);`, { vert: 'vec3 c0=im[3].xyz; float sz=length(im[0].xyz); w=vec4(c0+(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*position.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*position.y)*sz,1.); w.xyz+=normalize(cameraPosition-c0)*sz*.10;' });
  return inst(bloomMat, items.map(([x, y, z, s]) => m4(x, y, z, 0, 0, 0, s)), items.map((i, k) => [i[4], i[5], i[6], k * 2.4]), 6);
}
// long thin lights: threads, wires, beams. Ribbons that always face you and never fall below a pixel
let lineMat; export class Lines {
  constructor(n, o = {}) {
    lineMat ??= new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aA,aB,aC; varying vec2 vUv; varying vec4 vC; varying vec3 vW; varying float vK; void main(){ vUv=uv; vC=aC; vec3 d=aB.xyz-aA.xyz; float u=uv.y; vec3 p=aA.xyz+d*u; p.y-=aB.w*4.*u*(1.-u); vec3 t=d; t.y-=aB.w*4.*(1.-2.*u); vec3 e=p-cameraPosition; float l=length(e); float w=aA.w, m=l*.0016; vK=min(1.,w/m); w=max(w,m); vec3 s=normalize(cross(t,e)+vec3(1e-6)); p+=s*position.x*w*2.; vW=p; vUv.y=u*length(d); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `varying vec2 vUv; varying vec4 vC; varying vec3 vW; varying float vK; ${COMMON} void main(){ if(laserGap(vW)<0.) discard; float x=abs(vUv.x-.5)*2.; float a=smoothstep(1.,.25,x)*vK; float pu=pow(.5+.5*sin(vUv.y*.35-uTime*2.2+vC.w*6.28),12.); float l=distance(vW,cameraPosition); gl_FragColor=vec4(vC.rgb*a*(.55+1.6*pu)*exp(-l*uFog.x*.7),1.); }` });
    const b = new THREE.PlaneGeometry(1, 1, 1, o.seg || 1), g = this.g = new THREE.InstancedBufferGeometry(); g.index = b.index; g.attributes.position = b.attributes.position; g.attributes.uv = b.attributes.uv; this.n = 0; this.max = n; this.a = ['aA', 'aB', 'aC'].map(k => { const q = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); return q; }); g.instanceCount = 0; this.mesh = new THREE.Mesh(g, o.mat || lineMat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.layers.set(1);
  }
  set(i, a, b, w, c, ph = 0, sag = 0) { const [A, B, C] = this.a; A.setXYZW(i, a[0] ?? a.x, a[1] ?? a.y, a[2] ?? a.z, w); B.setXYZW(i, b[0] ?? b.x, b[1] ?? b.y, b[2] ?? b.z, sag); C.setXYZW(i, c[0], c[1], c[2], ph); if (i >= this.n) this.g.instanceCount = this.n = i + 1; }
  add(a, b, w, c, ph, sag) { if (this.n < this.max) this.set(this.n, a, b, w, c, ph, sag); return this.n - 1; }
  flush() { for (const q of this.a) q.needsUpdate = true; }
}
