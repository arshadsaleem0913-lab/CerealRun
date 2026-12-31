// Shared state, noise, geometry helpers and the material system every surface goes through.
// Scanned surfaces (bark, moss, rock, sandstone, planks, forest floor) are CC0, from Poly Haven and ambientCG. Everything else is made for this game.
import * as THREE from '../lib/three.module.min.js';
import { mergeGeometries, mergeVertices } from '../lib/BufferGeometryUtils.js';
export { THREE, mergeGeometries, mergeVertices };

export const L = 3.6;      // depth of one lane, metres
export const C = 2.4;      // width of one cell
export const COLS = 5;     // columns of cells run -COLS..COLS
export const W = 13;       // half width of the path you can walk

// ---------- uniforms shared by every material
export const U = {
  uTime: { value: 0 }, uLaserZ: { value: 1e4 }, uClipY: { value: -1e4 },
  uFogColor: { value: new THREE.Color() }, uFogSun: { value: new THREE.Color() },
  uFog: { value: new THREE.Vector4(0.01, 0.1, 0, 1) },      // density, height falloff, base height, max
  uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color(1, 1, 1) },
  uGobo: { value: new THREE.Vector3(0, 0.05, 0.01) },       // dappled light: strength, scale, drift. 2 and up: light through water
  uEcl: { value: new THREE.Vector4(0, 0, 0, 0) },           // the shadow of something passing overhead: x, z, heading, size
  uWind: { value: new THREE.Vector2(1, 0.3) }, uWet: { value: -100 },
  uNoise: { value: null }, uSkyCube: { value: null }, uFill: { value: new THREE.Color() },   // uFill: faint light that travels with you
};

// ---------- random and noise
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f(); f.int = (a, b) => Math.floor(f.range(a, b + 1)); f.pick = a => a[Math.floor(f() * a.length)];
  f.sign = () => f() < .5 ? -1 : 1;
  return f;
}
const PERM = new Uint8Array(512); { const r = rng(99), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1));[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; }
const fade = t => t * t * t * (t * (t * 6 - 15) + 10), lerp = (a, b, t) => a + (b - a) * t;
const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
export function noise(x, y = 0, z = 0) {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255; x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
  const u = fade(x), v = fade(y), w = fade(z), A = PERM[X] + Y, AA = PERM[A] + Z, AB = PERM[A + 1] + Z, B = PERM[X + 1] + Y, BA = PERM[B] + Z, BB = PERM[B + 1] + Z;
  return lerp(lerp(lerp(grad(PERM[AA], x, y, z), grad(PERM[BA], x - 1, y, z), u), lerp(grad(PERM[AB], x, y - 1, z), grad(PERM[BB], x - 1, y - 1, z), u), v),
    lerp(lerp(grad(PERM[AA + 1], x, y, z - 1), grad(PERM[BA + 1], x - 1, y, z - 1), u), lerp(grad(PERM[AB + 1], x, y - 1, z - 1), grad(PERM[BB + 1], x - 1, y - 1, z - 1), u), v), w);
}
export function fbm(x, y, z = 0, o = 4) { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * noise(x * f, y * f, z * f + i * 7.3); a *= .5; f *= 2.03; } return s; }
export function ridge(x, y, z = 0, o = 4) { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * (1 - Math.abs(noise(x * f, y * f, z * f + i * 3.1)) * 2); a *= .5; f *= 2.1; } return s; }
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export { lerp };

// ---------- ocean surface, identical on CPU and GPU so rafts sit exactly on the waves
export const WAVES = [[.10, .17, 1.05, .46], [-.21, .13, 1.35, .30], [.33, .29, 1.9, .16], [-.12, .52, 2.4, .10], [.71, -.35, 3.0, .055]];
export function waveH(x, z, t) {
  const far = 1 + smooth(16, 60, Math.abs(x)) * 1.6; let h = 0;
  for (const [kx, kz, w, a] of WAVES) h += a * (Math.exp(Math.sin(kx * x + kz * z + w * t) - 1) - .45) * 1.9;
  return h * far;
}
export const waveGLSL = `
vec3 waveHN(vec2 p,float t){ float far=1.+smoothstep(16.,60.,abs(p.x))*1.6; float h=0.; vec2 g=vec2(0.);
${WAVES.map(([kx, kz, w, a]) => `{float s=${kx.toFixed(3)}*p.x+${kz.toFixed(3)}*p.y+${w.toFixed(3)}*t; float e=exp(sin(s)-1.); h+=${a.toFixed(3)}*(e-.45)*1.9; g+=${a.toFixed(3)}*1.9*e*cos(s)*vec2(${kx.toFixed(3)},${kz.toFixed(3)});}`).join('\n')}
vec3 o=vec3(h,g)*far; float m=smoothstep(34.,190.,abs(p.x)); float s1=.0217*p.x+.0123*p.y+.19*t, s2=-.0131*p.x+.0262*p.y+.23*t, s3=.041*p.x-.022*p.y+.33*t; o.x+=m*(15.*(exp(sin(s1)-1.)-.4)+11.*(exp(sin(s2)-1.)-.4)+3.5*sin(s3)); o.yz+=m*(15.*exp(sin(s1)-1.)*cos(s1)*vec2(.0217,.0123)+11.*exp(sin(s2)-1.)*cos(s2)*vec2(-.0131,.0262)+3.5*cos(s3)*vec2(.041,-.022)); return o; }`;

// ---------- GLSL shared by all surfaces
export const COMMON = `
uniform float uTime,uLaserZ,uClipY,uWet; uniform vec3 uFill,uFogColor,uFogSun,uSunDir,uSunColor,uGobo; uniform vec4 uFog; uniform vec2 uWind; uniform sampler2D uNoise;
vec3 airFog(vec3 col,vec3 w){
  vec3 d=w-cameraPosition; float l=length(d); vec3 r=d/max(l,.001);
  float k=clamp(r.y*uFog.y*l,-30.,30.); float f=uFog.x*exp(-uFog.y*max(cameraPosition.y-uFog.z,-3.))*l*(abs(k)>.001?(1.-exp(-k))/k:1.);
  f=min(1.-exp(-f),uFog.w); float s=max(dot(r,uSunDir),0.);
  return mix(col,mix(uFogColor,uFogSun,pow(s,5.)*.9),f); }
vec3 airColor(vec3 r){ return mix(uFogColor,uFogSun,pow(max(dot(r,uSunDir),0.),5.)*.9); }
float laserGap(vec3 w){ return uLaserZ-w.z+(texture2D(uNoise,vec2(w.x*.09+w.z*.05,w.y*.09-w.z*.03)).g-.5)*3.2; }
vec3 laserBurn(vec3 col,vec3 w){
  float g=laserGap(w); if(g>40.) return col;
  float e=exp(-max(g,0.)*1.7); vec2 q=abs(fract(w.xy/2.2+vec2(uTime*.07,-uTime*.11))-.5)*2.2;
  float line=(exp(-q.x*22.)+exp(-q.y*22.))*exp(-max(g,0.)*.2);
  return mix(col,vec3(.01),e*.8)+vec3(9.,.75,.22)*e*e+vec3(5.,.25,.12)*line*.55; }
`;
const FRAG_HEAD = `varying vec3 vW; ${COMMON}
uniform vec4 uEcl;
float gobo(vec3 w){ if(uGobo.x<=0.) return 1.; vec2 p=w.xz-uSunDir.xz/max(uSunDir.y,.12)*w.y; if(uGobo.x>1.5){ float t=uTime*uGobo.z, sh=1.; if(uEcl.w>0.){ vec2 d=p-uEcl.xy; float c=cos(uEcl.z),s=sin(uEcl.z); d=vec2(c*d.x+s*d.y,c*d.y-s*d.x)/uEcl.w; sh=1.-.86*smoothstep(1.25,.75,length(d*vec2(.030,.17-.10*smoothstep(10.,-34.,d.x))))*step(-45.,d.x); }
    vec2 q=p*uGobo.y; q+=.0085*vec2(sin(q.y*74.+t*24.),cos(q.x*66.-t*21.)); float a=smoothstep(.21,.0,texture2D(uNoise,q+t*vec2(1.,.6)).b),b=smoothstep(.21,.0,texture2D(uNoise,q*1.27+vec2(.37,.11)-t*vec2(.8,1.1)).b); float e=(a+b)*.5; return mix(1.,.30+2.9*e*e*e+.55*e,uGobo.x-2.)*sh; }
  vec2 q=p*uGobo.y+uTime*uGobo.z*vec2(1.,.4);
  float n=texture2D(uNoise,q).g*.62+texture2D(uNoise,q*3.1+uTime*uGobo.z).r*.38; return mix(1.,smoothstep(.42,.60,n)*1.35,uGobo.x); }
`;

const bundled = globalThis.OBLIVION_ASSETS;
const loader = new THREE.TextureLoader(); export const TEX = {}; let maxAniso = 4, texCap = 0, rend = null;
export async function loadTextures(renderer, onProgress, cap = 0) { // cap: largest side in pixels, to spare phones
  maxAniso = Math.min(cap ? 4 : 8, renderer.capabilities.getMaxAnisotropy()); texCap = cap; rend = renderer;
  const names = ['litter', 'moss', 'rock', 'sandstone', 'bark', 'planks', 'grass', 'sand', 'regolith'].flatMap(n => [n + '_c.jpg', n + '_n.jpg']).concat('water_n.jpg', 'noise.png', 'fern.webp', 'broad.webp', 'palm.webp', 'canopy.webp', 'vine.webp', 'shrub.webp', 'lily.webp');
  await getTex(names, onProgress); U.uNoise.value = TEX.noise; TEX.glyph = glyphs();
}
async function getTex(names, onProgress = () => { }) {
  let done = 0; const cap = texCap;
  await Promise.all(names.map(async n => {
    const t = await loader.loadAsync(bundled ? bundled.textures[n] : 'tex/' + n); if (cap && t.image.width > cap && !/noise|water/.test(n)) { const c = document.createElement('canvas'), k = cap / Math.max(t.image.width, t.image.height); c.width = Math.round(t.image.width * k); c.height = Math.round(t.image.height * k); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(t.image, 0, 0, c.width, c.height); t.image = c; } t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso;
    if (/_c|webp|_e/.test(n)) t.colorSpace = THREE.SRGBColorSpace;
    if (/webp/.test(n)) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    TEX[n.replace(/\..*/, '')] = t; onProgress(++done / names.length);
  }));
}
// sixty-four letters of an alphabet nobody uses, brushed on at start-up
function glyphs() {
  const N = 512, q = N / 8, c = document.createElement('canvas'), x = c.getContext('2d'), r = rng(20261), g = x; c.width = c.height = N; x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.fillStyle = '#fff';
  const stroke = (ax, ay, bx, by, w0, w1, bow) => { const n = 26; for (let i = 0; i <= n; i++) { const t = i / n, px = ax + (bx - ax) * t + (by - ay) * bow * Math.sin(t * 3.14), py = ay + (by - ay) * t - (bx - ax) * bow * Math.sin(t * 3.14), w = (w0 + (w1 - w0) * t) * (.8 + .35 * Math.sin(t * 9 + ax)); g.beginPath(); g.ellipse(px, py, w, w * .72, .7, 0, 6.3); g.fill(); } };
  for (let k = 0; k < 64; k++) { const X = (k % 8) * q, Y = (k >> 3) * q, u = v => X + q * v, w = v => Y + q * v, f = (a, b) => r.range(a, b), s = q * .050; const n = r.int(2, 4); for (let i = 0; i < n; i++) { const y = .20 + .60 * (i + f(.0, .5)) / n, a = f(.14, .30), b = f(.66, .86); stroke(u(a), w(y + .02), u(b), w(y - .03), s * f(.8, 1.2), s * f(.6, 1.1), f(-.05, .05)); } if (r() < .85) { const px = f(.38, .62); stroke(u(px), w(f(.10, .20)), u(px + f(-.03, .03)), w(f(.74, .90)), s * 1.15, s * .55, f(-.03, .03)); } if (r() < .7) { const px = f(.42, .56), py = f(.42, .56); stroke(u(px), w(py), u(f(.12, .22)), w(f(.78, .90)), s * 1.0, s * .18, f(.05, .18)); stroke(u(px), w(py + .02), u(f(.80, .90)), w(f(.76, .88)), s * .5, s * 1.35, f(-.18, -.05)); } if (r() < .5) { const px = f(.18, .30), h = f(.22, .40); stroke(u(px), w(.46), u(px), w(.46 + h), s * .9, s * .8, 0); stroke(u(px + .02), w(.46), u(.74), w(.44), s * .8, s, 0); stroke(u(.74), w(.44), u(.72), w(.46 + h), s, s * .8, 0); } for (let i = 0; i < r.int(0, 2); i++) stroke(u(f(.2, .8)), w(f(.10, .2)), u(f(.2, .8)), w(f(.16, .3)), s * .4, s * 1.1, 0); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; return t;
}

// ---------- sculpted models: positions, normals, and baked occlusion + edge wear in aK
export const MDL = {}, FAR = {}, DATA = {};   // FAR: lighter copies for distance
const b64 = (s, T) => new T(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
function unpack(o) {
  const q = b64(o.p, Uint16Array), P = new Float32Array(o.n * 3); for (let i = 0; i < P.length; i++) { const k = i % 3; P[i] = o.lo[k] + q[i] / 65535 * (o.hi[k] - o.lo[k]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b64(o.q, Int8Array), 3, true)); g.setAttribute('aK', new THREE.BufferAttribute(b64(o.a, Uint8Array), 2, true)); g.setIndex(new THREE.BufferAttribute(b64(o.i, o.n < 65536 ? Uint16Array : Uint32Array), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
export async function loadModels(onProgress) {
  const names = ['mourner', 'choirA', 'choirB', 'choirC', 'handReach', 'handSlam', 'handGrip', 'skull', 'rib', 'ribB', 'vert', 'trunkA', 'trunkB', 'archA', 'archB', 'rootgod', 'gate', 'spireA', 'spireB', 'cathedral', 'strider', 'ray', 'wheel', 'coffin', 'anchor', 'slab0', 'slab1', 'slab2', 'glove', 'steel', 'sleeve', 'column', 'pillar', 'graveA', 'graveB', 'graveC', 'barrel', 'crate', 'raftbox', 'boat', 'stump', 'bollard', 'rope', 'axe', 'bridgeA', 'bridgeB', 'bridgeC', 'croc', 'altar', 'far', 'rootgod_eyes']; let done = 0;
  await Promise.all(names.map(n => getMdl(n).then(() => onProgress(++done / names.length))));
}
async function getMdl(n) {
  let o = bundled?.models[n];
  if (!bundled) {
    const r = await fetch('mdl/' + n + '.json');
    if (!r.ok) throw new Error(n);
    o = await r.json();
  }
  if (n.startsWith('far')) for (const k in o) FAR[k] = unpack(o[k]); else if (n === 'rootgod_eyes') DATA.eyes = o; else MDL[n] = unpack(o); }
export const PACK = {}, ready = new Set(), asked = {};   // PACK[world] = {mdl: [...], tex: [...]}
export function need(k, onProgress = () => { }) { // everything one world needs beyond the common stock
  if (!PACK[k] || ready.has(k)) return Promise.resolve(); if (asked[k]) return asked[k]; const p = PACK[k], n = p.mdl.length + (p.tex?.length ? 1 : 0) + 1; let d = 0; const up = () => onProgress(++d / n);
  return asked[k] = Promise.all([...p.mdl.map(m => getMdl(m).then(up)), p.mdl.length ? getMdl('far_' + k).then(up) : up(), p.tex?.length ? getTex(p.tex.flatMap(t => [t + '_c.jpg', t + '_n.jpg'])).then(() => { for (const t of p.tex) for (const q of ['_c', '_n']) rend.initTexture(TEX[t + q]); up(); }) : 0]).then(() => { pairLight(); ready.add(k); }).catch(e => { delete asked[k]; throw e; }); }

// ---------- the material system
// tri: triplanar projection {wall, top, top2, s: metres per tile, ts, obj: use object space, lo, hi: slope range for the top layer}
// vao: the mesh carries baked occlusion and edge wear; wind: metres of sway at the tips; trans: light through leaves; pk: uv-mapped packed normal+roughness; flow: scroll speed
export function M(params, o = {}) {
  const m = new THREE.MeshStandardMaterial(params), T = o.tri, un = { ...U };
  // materials whose shader code comes out the same share one program; the numbers travel as uniforms
  const id = [T ? ['top', 'top2', 'obj', 'wet', 'strata', 'flow'].map(k => T[k] ? 1 : 0).join('') + (T.mask || '') : '', ...['pk', 'vao', 'keep', 'wind', 'windY', 'flutter', 'trans', 'vhead', 'vert', 'head', 'color', 'emit'].map(k => o[k] ?? ''), params.side ?? 0].join('|');
  if (T) { for (const [k, n] of [['A', T.wall], ['B', T.top || T.wall], ['C', T.top2 || T.top || T.wall]]) { un['t' + k + 'c'] = { value: TEX[n + '_c'] }; un['t' + k + 'n'] = { value: TEX[n + '_n'] }; }
    un.uTA = { value: new THREE.Color(T.tint ?? 0xffffff) }; un.uTB = { value: new THREE.Color(T.topTint ?? 0xffffff) }; un.uTC = { value: new THREE.Color(T.top2Tint ?? 0xffffff) };
    un.uTS = { value: new THREE.Vector3(1 / (T.s || 3), 1 / (T.ts || T.s || 3), 1 / (T.ts2 || T.ts || 3)) }; un.uTP = { value: new THREE.Vector4(T.lo ?? .55, T.hi ?? .8, T.bump ?? 1, T.strata || 0) }; un.uTF = { value: T.flow || 0 }; }
  if (o.uniforms) Object.assign(un, o.uniforms);
  m.userData.un = un;
  m.customProgramCacheKey = () => id;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, un);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform float uTime,uLaserZ; uniform vec2 uWind; ${T ? 'varying vec3 vWN,vOP,vON; varying mat3 vR;' : ''} ${o.vao ? 'attribute vec2 aK; varying vec2 vK;' : ''} ${o.vhead || ''}`)
      .replace('#include <project_vertex>', `
      vec4 lp=vec4(transformed,1.); mat4 iM=modelMatrix;
      #ifdef USE_INSTANCING
        iM=modelMatrix*instanceMatrix;
      #endif
      vec4 wP=iM*lp;
      ${o.wind ? `{ float hh=${o.windY ? 'uv.y' : 'max(lp.y,0.)'}; float ph=iM[3].x*.35+iM[3].z*.27; float gust=.6+.4*sin(uTime*.7+wP.x*.05);
        wP.xz+=uWind*${o.wind.toFixed(3)}*hh*gust*(sin(uTime*1.3+ph)+.35*sin(uTime*3.7+ph*2.+wP.y*2.)); ${o.flutter ? `wP.xyz+=${o.flutter.toFixed(3)}*sin(uTime*vec3(4.1,5.3,4.7)+wP.xyz*2.3);` : ''} }` : ''}
      { float g=uLaserZ-wP.z; float k=smoothstep(4.5,0.,g); wP.y+=k*k*1.2*fract(sin(dot(floor(wP.xz*1.7),vec2(12.98,78.2)))*43758.5); }
      ${o.vert || ''} vW=wP.xyz; ${o.vao ? 'vK=aK;' : ''} ${T ? `mat3 r3=mat3(iM); vR=mat3(normalize(r3[0]),normalize(r3[1]),normalize(r3[2])); vWN=normalize(r3*(objectNormal/vec3(dot(r3[0],r3[0]),dot(r3[1],r3[1]),dot(r3[2],r3[2])))); vON=objectNormal; vOP=transformed*vec3(length(r3[0]),length(r3[1]),length(r3[2]));` : ''}
      vec4 mvPosition=viewMatrix*wP; gl_Position=projectionMatrix*mvPosition;`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_HEAD} ${T ? `varying vec3 vWN,vOP,vON; varying mat3 vR; uniform sampler2D tAc,tAn,tBc,tBn,tCc,tCn; uniform vec3 uTA,uTB,uTC,uTS; uniform vec4 uTP; uniform float uTF;` : ''} ${o.vao ? 'varying vec2 vK;' : ''} ${o.head || ''}`)
      .replace('#include <clipping_planes_fragment>', `if(vW.y<uClipY) discard; ${o.keep ? '' : 'if(laserGap(vW)<0.) discard;'}`)
      .replace('#include <fog_fragment>', `gl_FragColor.rgb=airFog(gl_FragColor.rgb,vW); ${o.keep ? '' : 'gl_FragColor.rgb=laserBurn(gl_FragColor.rgb,vW);'}`);
    if (T) {
      const s1 = 'uTS.x', s2 = 'uTS.y', s3 = 'uTS.z', P = T.obj ? 'vOP' : 'vW', N = T.obj ? 'vON' : 'vWN';
      f = f.replace('#include <map_fragment>', `
        vec3 Pp=${P}${T.flow ? `+vec3(-uTime*uTF,0.,0.)+vec3(0.,0.,sin(vW.x*.35+uTime*.6)*.25)` : ''}; vec3 Nn=normalize(${N}); vec3 bw=pow(abs(Nn),vec3(5.)); bw/=bw.x+bw.y+bw.z;
        vec3 Wp=${T.obj ? 'vR*vOP' : 'vW'}; vec3 nz=texture2D(uNoise,Wp.xz*.021+Wp.y*.013).rgb, nd=texture2D(uNoise,Wp.xz*.13+Wp.yy*.09).rgb;
        vec3 ac=texture2D(tAc,Pp.zy*${s1}).rgb*bw.x+texture2D(tAc,Pp.xz*${s1}).rgb*bw.y+texture2D(tAc,Pp.xy*${s1}).rgb*bw.z; ac*=uTA;
        vec3 nx=texture2D(tAn,Pp.zy*${s1}).rgb, ny=texture2D(tAn,Pp.xz*${s1}).rgb, nw=texture2D(tAn,Pp.xy*${s1}).rgb;
        vec3 off=vec3(0.,nx.y*2.-1.,nx.x*2.-1.)*bw.x+vec3(ny.x*2.-1.,0.,ny.y*2.-1.)*bw.y+vec3(nw.x*2.-1.,nw.y*2.-1.,0.)*bw.z; float tr=nx.b*bw.x+ny.b*bw.y+nw.b*bw.z;
        ${T.strata ? `ac*=mix(vec3(1.),mix(vec3(.62,.42,.34),vec3(1.22,1.08,.92),smoothstep(.35,.65,texture2D(uNoise,vec2(vW.y*.055+nz.r*.06,.37)).r)),uTP.w);` : ''}
        ${T.obj ? 'off=vR*off;' : ''}
        ${T.top ? `{ float up=smoothstep(uTP.x,uTP.y,vWN.y+(nd.g-.5)*.5);
          vec2 tp=${T.obj ? 'Wp.xz' : 'Pp.xz'}; vec3 bc=texture2D(tBc,tp*${s2}).rgb*uTB, bn=texture2D(tBn,tp*${s2}).rgb;
          ${T.top2 ? `float mk=smoothstep(.40,.60,nz.g*.7+nd.r*.3${T.mask ? `+(${T.mask})` : ''}); vec3 cc=texture2D(tCc,tp*${s3}).rgb*uTC, cn=texture2D(tCn,tp*${s3}).rgb; bc=mix(bc,cc,mk); bn=mix(bn,cn,mk);` : ''}
          ac=mix(ac,bc,up); off=mix(off,vec3(bn.x*2.-1.,0.,bn.y*2.-1.),up); tr=mix(tr,bn.b,up); }` : ''}
        ac*=.82+.36*nz.r;
        ${T.wet ? `{ float we=smoothstep(uWet+.75,uWet+.05,vW.y+(nd.g-.5)*.4); ac*=1.-we*.55; tr=mix(tr,.16,we*.85); off*=1.-we*.4; }` : ''}
        ${o.vao ? 'ac*=(.34+.66*vK.x)*(.62+.76*vK.y); tr*=1.18-.36*vK.y;' : ''}
        diffuseColor.rgb*=ac;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness*tr,.04,1.);')
        .replace('#include <normal_fragment_maps>', `normal=normalize((viewMatrix*vec4(normalize(vWN+off*uTP.z),0.)).xyz); ${params.side === THREE.DoubleSide ? 'if(!gl_FrontFacing) normal=-normal;' : ''}`);
    } else if (o.pk) {
      f = f.replace('#include <normal_fragment_maps>', `vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz; mapN.xy=(mapN.xy*2.-1.)*normalScale; mapN.z=sqrt(max(0.,1.-dot(mapN.xy,mapN.xy))); normal=normalize(tbn*mapN);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*texture2D(normalMap,vNormalMapUv).b;');
    }
    let lb = THREE.ShaderChunk.lights_fragment_begin, cut = lb.indexOf('NUM_DIR_LIGHTS > 0'), head = lb.slice(0, cut), tail = lb.slice(cut);
    tail = tail.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=gobo(vW);');
    if (o.trans) tail = tail.replace('RE_Direct(', `reflectedLight.directDiffuse+=directLight.color*BRDF_Lambert(material.diffuseColor)*(${o.trans.toFixed(2)}*(.25+1.6*pow(max(dot(-geometryViewDir,directLight.direction),0.),3.)));\n RE_Direct(`);
    f = f.replace('#include <lights_fragment_begin>', head + tail).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=uFill*BRDF_Lambert(material.diffuseColor)*exp(-length(vViewPosition)*.055)*(.30+.70*max(dot(normal,geometryViewDir),0.));');
    if (o.vao) f = f.replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vK.x*vK.x; reflectedLight.indirectSpecular*=vK.x*vK.x; reflectedLight.directSpecular*=smoothstep(.1,.6,vK.x);');
    if (o.emit) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.emit}`);
    if (o.color) f = f.replace('#include <color_fragment>', `#include <color_fragment>\n${o.color}`);
    s.fragmentShader = f;
  };
  return m;
}
// uv-mapped scan (bark on trunks and so on)
export const scan = (n, p = {}, o = {}) => M({ map: TEX[n + '_c'], normalMap: TEX[n + '_n'], roughness: 1, ...p }, { pk: 1, ...o });

// glow material for anything additive or unlit
export function Glow(frag, o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, ...(o.uniforms || {}) }, transparent: true, depthWrite: false, blending: o.blending ?? THREE.AdditiveBlending, side: o.side ?? THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; varying vec3 vW,vL; varying vec3 vN; attribute vec4 aI; varying vec4 vI; uniform float uTime; void main(){ vUv=uv; vL=position; vI=aI; mat4 im=modelMatrix;
      #ifdef USE_INSTANCING
      im=modelMatrix*instanceMatrix;
      #endif
      vec4 w=im*vec4(position,1.); ${o.vert || ''} vW=w.xyz; vN=normalize(mat3(im)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vW,vL,vN; varying vec4 vI; ${COMMON} ${o.head || ''} void main(){ if(vW.y<uClipY||laserGap(vW)<0.) discard; vec4 c=vec4(1.); ${frag} gl_FragColor=c; }`,
  });
}

// ---------- geometry helpers
export const m4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));
export const at = (g, ...a) => g.applyMatrix4(m4(...a));
export function merge(list) {
  const gs = list.map(g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); if (!g.attributes.normal) g.computeVertexNormals(); return g; });
  const g = mergeGeometries(gs); return mergeVertices(g, 1e-4);
}
export function neutral(g) { if (!g.attributes.aK) { const a = new Uint8Array(g.attributes.position.count * 2); for (let i = 0; i < a.length; i += 2) { a[i] = 255; a[i + 1] = 128; } g.setAttribute('aK', new THREE.BufferAttribute(a, 2, true)); } return g; }
export function displace(g, fn, smoothN = true) {
  const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v, i); p.setXYZ(i, v.x, v.y, v.z); } p.needsUpdate = true; if (smoothN) g.computeVertexNormals(); return g;
}
// tube along a path; rad(t, angle) -> radius or [rx, ry]
export function loft(path, rad, nu, nv, { cap = true, uvS = [1, 1], up = null } = {}) {
  if (!up) { const a = new THREE.Vector3(), b = new THREE.Vector3(); path(0, a); path(1, b); b.sub(a).normalize(); up = Math.abs(b.y) > .75 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0); }
  const P = [], uv = [], I = [], p = new THREE.Vector3(), q = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(); let len = 0, prev = null;
  for (let i = 0; i <= nu; i++) {
    const t = i / nu; path(t, p); path(Math.min(1, t + .004), q); T.copy(q); path(Math.max(0, t - .004), q); T.sub(q).normalize();
    N.copy(up).addScaledVector(T, -up.dot(T)); if (N.lengthSq() < 1e-4) N.set(1, 0, 0).addScaledVector(T, -T.x); N.normalize(); B.crossVectors(T, N); if (prev) len += p.distanceTo(prev); prev = p.clone();
    for (let j = 0; j <= nv; j++) { const a = j / nv * Math.PI * 2, r = rad(t, a), rx = r.length ? r[0] : r, ry = r.length ? r[1] : r; const c = Math.cos(a) * ry, s = Math.sin(a) * rx; P.push(p.x + N.x * c + B.x * s, p.y + N.y * c + B.y * s, p.z + N.z * c + B.z * s); uv.push(j / nv * uvS[0], len * uvS[1]); }
  }
  const w = nv + 1; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * w + j, b = a + w; I.push(a, a + 1, b, b, a + 1, b + 1); }
  if (cap) for (const e of [0, nu]) { const c = P.length / 3; path(e / nu, p); P.push(p.x, p.y, p.z); uv.push(.5, .5); for (let j = 0; j < nv; j++) { const a = e * w + j; e ? I.push(c, a, a + 1) : I.push(c, a + 1, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I); g.computeVertexNormals();
  const n = g.attributes.normal; for (let i = 0; i <= nu; i++) { const a = i * w, b = a + nv, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
  return g;
}
// box with chamfered edges
export function cbox(w, h, d, x = 0, y = 0, z = 0, b = .04) {
  const sh = new THREE.Shape(), a = w / 2 - b, c = h / 2 - b; b = Math.min(b, w / 3, h / 3, d / 3);
  sh.moveTo(-a, -c); sh.lineTo(a, -c); sh.lineTo(a, c); sh.lineTo(-a, c); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 1, steps: 1 }); g.translate(x, y, z - d / 2 + b); return g;
}
export function rockGeo(seed, detail = 4, o = {}) {
  const r = rng(seed), g = mergeVertices((() => { const g = new THREE.IcosahedronGeometry(1, detail * 4); g.deleteAttribute('uv'); g.deleteAttribute('normal'); return g; })()), cuts = [];
  for (let i = 0; i < (o.cuts ?? 9); i++) cuts.push([new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize(), r.range(.62, .95)]);
  const s = seed * 3.7;
  displace(g, v => {
    const n = v.clone(); v.multiplyScalar(1 + (o.lump ?? .35) * fbm(n.x * 1.3 + s, n.y * 1.3, n.z * 1.3, 3));
    for (const [d, c] of cuts) { const k = v.dot(d) - c; if (k > 0) v.addScaledVector(d, -k * .88); }
    v.addScaledVector(n, (o.rough ?? .10) * (ridge(n.x * 3 + s, n.y * 3, n.z * 3, 3) - .5));
    if (o.scale) v.multiply(o.scale); if (o.flat !== undefined && v.y > o.flat) v.y = o.flat + (v.y - o.flat) * .06;
  });
  return g;
}
// grid with custom spacing, used for terrain and water
export function gridGeo(xs, zs, hf, extra) {
  const n = xs.length, m = zs.length, P = new Float32Array(n * m * 3), E = extra ? new Float32Array(n * m) : null, I = new Uint32Array((n - 1) * (m - 1) * 6);
  for (let j = 0, k = 0; j < m; j++) for (let i = 0; i < n; i++, k++) { P[k * 3] = xs[i]; P[k * 3 + 1] = hf(xs[i], zs[j]); P[k * 3 + 2] = zs[j]; if (E) E[k] = extra(xs[i], zs[j]); }
  let q = 0; for (let j = 0; j < m - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; I[q++] = a; I[q++] = a + 1; I[q++] = a + n; I[q++] = a + n; I[q++] = a + 1; I[q++] = a + n + 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); if (E) g.setAttribute('aD', new THREE.BufferAttribute(E, 1)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
export function spaced(max, step, grow) { const a = [0]; let s = step; while (a[a.length - 1] < max) { a.push(a[a.length - 1] + s); if (a[a.length - 1] > 16) s *= grow; } return [...a.slice(1).reverse().map(v => -v), ...a]; }

// ---------- instanced scenery, batched in strips so off-screen strips are skipped
export class Scatter {
  constructor(parent) { this.parent = parent; this.b = new Map(); this.meshes = []; }
  add(asset, matrix, color) { const z = matrix.elements[14], key = asset.id + '|' + Math.floor(z / 30); let e = this.b.get(key); if (!e) this.b.set(key, e = { asset, m: [], c: [] }); e.m.push(matrix); e.c.push(color); }
  flush() {
    for (const { asset, m, c } of this.b.values()) for (const [parts, far] of asset.far ? [[asset.parts, 0], [asset.far, 1]] : [[asset.parts, -1]]) for (const part of parts) {
      const im = new THREE.InstancedMesh(part.geo, part.mat, m.length); m.forEach((x, i) => im.setMatrixAt(i, x));
      if (c.some(Boolean)) c.forEach((x, i) => im.setColorAt(i, x || WHITE));
      im.castShadow = part.cast ?? asset.cast ?? true; im.receiveShadow = true; im.computeBoundingSphere(); Object.assign(im.userData, { cast: im.castShadow, maxDist: asset.maxDist || 1e4, far, at: asset.at || 30 }); if (asset.noReflect) im.layers.set(1);
      this.parent.add(im); this.meshes.push(im);
    }
    this.b.clear();
  }
}
const WHITE = new THREE.Color(1, 1, 1); let assetId = 0;
export const asset = (parts, o = {}) => { // sculpted parts pick up their lighter copy by themselves
  if (!o.far && parts.some(p => LIGHT.has(p.geo))) o.far = parts.map(p => ({ ...p, geo: LIGHT.get(p.geo) || p.geo })); return { id: assetId++, parts, ...o }; };
export function fuse(list) { // several sculpts as one mesh, [name, matrix]; their lighter copies are fused the same way
  const go = src => mergeGeometries(list.map(([n, m]) => src(n).clone().applyMatrix4(m))), a = go(n => MDL[n]), b = go(n => FAR[n] || MDL[n]); a.computeBoundingSphere(); b.computeBoundingSphere(); LIGHT.set(a, b); return a; }
export const LIGHT = new Map(); export function pairLight() { for (const k in FAR) if (MDL[k]) LIGHT.set(MDL[k], FAR[k]); }
