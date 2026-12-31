// Builds each world as one long section of lanes, and runs everything that moves in it.
// Every kind of lane registers: boxes you can stand on, posts and walls that stop you, up(t) to move, hit(x,y,z) to kill.
import { THREE, U, TEX, COMMON, waveGLSL, waveH, M, Glow, m4, at, merge, gridGeo, spaced, Scatter, asset, rng, noise, fbm, ridge, lerp, smooth, clamp, L, C, COLS, W, rockGeo, MDL, FAR, LIGHT, PACK, ready, loft } from './core.js';
import { A, MAT } from './assets.js';
import { mist, shafts, fx, splash, dust, WX, Lines } from './fx.js';
import { skyCube, ENV, bolt, addSky } from './sky.js';
import { SOUND } from './audio.js';
import { Tentacle, chain, flames } from './titans.js';
import { scenery } from './scenery.js';
import { insertCrossing } from './routes.js';
import { heaven } from './heaven.js';
import { sunken } from './sunken.js';
import { loom } from './loom.js';
import { grid } from './grid.js';

// The later worlds each live in a file of their own and plug in here. What a world does not define falls back to the common parts below.
export const DEF = { heaven, sunken, loom, grid };
export const ORDER = ['jungle', 'desert', 'ocean', 'space', ...Object.keys(DEF)];
export const NAMES = { jungle: 'The Drowned Wood', desert: 'The Bone Waste', ocean: 'The Black Tide', space: 'The Hollow Orbit' };
export const LINES = { jungle: 'It was listening long before the rain.', desert: 'Something this large should not have been able to die.', ocean: 'They stand closer each time the sky breaks.', space: 'You were told it was a moon.' };
export const SEC = 36, BACK = 4;       // lanes per world, lanes of visible ground behind the start
export const MED = { jungle: -.75, desert: -.5, ocean: -1.15, space: -40 };   // level of the thing you must not touch
const SOLID = new Set(['ground', 'hurdle', 'traffic', 'slam', 'volley', 'breach', 'pulse', 'roll']), DEEP = new Set(['bridge', 'crumble', 'gap', 'crossing']);
export const solid = l => SOLID.has(l.kind), deep = l => DEEP.has(l.kind);
export const mk = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
export const grp = (...c) => { const g = new THREE.Group(); g.add(...c); return g; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- water
let waterMat, foamMat, reflTex = { value: null }, reflMat = { value: new THREE.Matrix4() }, reflOn = { value: 0 }; export const reflection = { tex: reflTex, mat: reflMat, on: reflOn };
function water(ocean) {
  waterMat ??= {}; return waterMat[ocean] ??= new THREE.ShaderMaterial({
    uniforms: { ...U, uN: { value: TEX.water_n }, uR: reflTex, uRM: reflMat, uRO: reflOn, flash: { value: bolt } }, transparent: true, side: THREE.DoubleSide,
    vertexShader: `attribute float aD,aF; varying float vD,vF,vH; varying vec3 vW,vG; varying vec4 vP; uniform mat4 uRM; uniform float uTime; ${waveGLSL} void main(){ vec4 w=modelMatrix*vec4(position,1.); vD=aD; vF=aF; vG=vec3(0.); vH=0.; ${ocean ? 'vG=waveHN(w.xz,uTime); vH=vG.x; w.y+=vG.x;' : ''} vW=w.xyz; vP=uRM*w; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying float vD,vF,vH; varying vec3 vW,vG; varying vec4 vP; uniform sampler2D uN,uR; uniform samplerCube uSkyCube; uniform float uRO; uniform vec4 flash; ${COMMON}
    vec3 nm(vec2 p){ vec3 a=texture2D(uN,p*.085).xyz*2.-1., b=texture2D(uN,p.yx*.23+.3).xyz*2.-1., c=texture2D(uN,p*.71+.7).xyz*2.-1.; return vec3(a.xy*.55+b.xy*.42+c.xy*.35,a.z+b.z*.4); }
    void main(){ if(laserGap(vW)<0.) discard; float dist=distance(vW,cameraPosition); vec3 V=normalize(cameraPosition-vW);
      ${ocean ? 'vec3 n=nm(vW.xz+uTime*vec2(.9,.6))*.6+nm(vW.xz*1.7-uTime*vec2(.5,1.1))*.4;' : `const float T=5.; float p0=fract(uTime/T),p1=fract(uTime/T+.5); vec2 f=vec2(vF*.8,0.)*T; vec3 n=mix(nm(vW.xz-f*(p0-.5)),nm(vW.xz-f*(p1-.5)+17.3),abs(p0*2.-1.));`}
      float amp=${ocean ? '.62' : '.16'}/(1.+dist*.018); vec3 N=normalize(vec3(n.x*amp-vG.y,1.,n.y*amp-vG.z)); if(dot(N,V)<.02) N=normalize(N+V*.12);
      float nv=max(dot(N,V),0.), F=.025+.975*pow(1.-nv,5.); vec3 R=reflect(-V,N); R.y=abs(R.y)+.01; vec3 sky=textureLod(uSkyCube,R,${ocean ? '1.5' : '1.'}).rgb;
      ${ocean ? '' : 'if(uRO>.5){ vec2 u=vP.xy/vP.w+N.xz*vec2(.10,.16)*min(1.,4./dist+.25); vec4 r=texture2D(uR,clamp(u,.002,.998)); sky=mix(sky*.55+uFogColor*.25,r.rgb,r.a); } else sky=mix(sky,uFogColor,.45);'}
      ${ocean ? 'vec3 deep=vec3(.003,.012,.016), shal=vec3(.020,.105,.095);' : 'vec3 deep=vec3(.007,.013,.008), shal=vec3(.060,.070,.030);'}
      vec3 li=uSunColor*max(uSunDir.y,.15)*.22+uFogColor*1.6; vec3 body=mix(shal,deep,1.-exp(-max(vD,0.)*${ocean ? '.35' : '1.5'}))*li;
      ${ocean ? 'float near=smoothstep(70.,25.,abs(vW.x)); float hh=mix(vH*.10+.1,vH,near); float sss=pow(max(dot(-V,uSunDir)*.5+.5,0.),4.)*smoothstep(-.1,1.1,hh)*.8+smoothstep(.2,1.5,hh)*.14; body+=vec3(.012,.115,.095)*sss*(uSunColor*.35+.35);' : ''}
      vec3 col=mix(body,sky,F); vec3 H=normalize(V+uSunDir); col+=uSunColor*(pow(max(dot(N,H),0.),520.)*7.+pow(max(dot(N,H),0.),90.)*.22)*F*${ocean ? '5.' : '7.'};
      col+=vec3(.6,.85,1.)*flash.w*(pow(max(dot(R,normalize(flash.xyz)),0.),6.)*.7+.05);
      float w1=texture2D(uNoise,vW.xz*.16-vec2(uTime*vF*.13,0.)+n.xy*.03).b, w2=texture2D(uNoise,vW.xz*.41+vec2(-uTime*vF*.3,uTime*.02)+n.yx*.04).b; float web=smoothstep(.13,.0,w1)*.6+smoothstep(.11,.0,w2)*.5;
      ${ocean ? 'float fo=(smoothstep(.42,1.25,hh+n.x*.45)*web*1.1+smoothstep(.9,1.7,hh)*.4*web+web*.05)*(.25+.75*near);' : 'float fo=smoothstep(.30,.02,vD+n.x*.12)*(.12+web*.8)*.55+web*.05*min(abs(vF),2.);'}
      col=mix(col,(uSunColor*.11+uFogColor*1.5),clamp(fo,0.,.92)); float al=${ocean ? '1.' : 'clamp(1.-exp(-max(vD,0.)*2.6)+F+fo,0.,1.)*smoothstep(20.,6.,vD)'};
      col=airFog(col,vW); col=laserBurn(col,vW); gl_FragColor=vec4(col,al); }` });
}
const foam = (hw, hd, y) => { // churned water around a hull
  foamMat ??= Glow(`vec2 p=vL.xz*vI.xy; vec2 b=vI.xy*.5-1.05; float d=length(max(abs(p)-b,0.)); vec2 q=vW.xz*.32+vec2(uTime*.09,uTime*.03); float n=texture2D(uNoise,q).b*.6+texture2D(uNoise,q*2.7-uTime*.05).b*.4; float a=smoothstep(1.,.1,d)*smoothstep(.30,.04,n*.8+d*.17); c=vec4(airFog(uSunColor*.11+uFogColor*1.5,vW),a*.8);`, { blending: THREE.NormalBlending, vert: 'vI.xy=vec2(length(im[0].xyz),length(im[2].xyz));' });
  foam.g ??= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); const m = new THREE.Mesh(foam.g, foamMat); m.scale.set(hw * 2 + 2.1, 1, hd * 2 + 2.1); m.position.y = y; m.renderOrder = 3; m.layers.set(1); return m; };

// ---------- platforms: {o: object, hw, hd: half size you can stand on, y: standing height, sub: dives, sink: seconds before it gives way}
const P = {
  log(r) { const l = r.pick(A.log), m = mk(l.geo, MAT.log); m.rotation.z = Math.PI / 2; m.position.y = -.53; const g = grp(m, foam(l.len / 2, .5, -.71)); return { o: g, hw: l.len / 2, hd: .5, y: .07, roll: m }; },
  croc(r) { const g = grp(mk(A.croc.body, MAT.skinV), mk(A.croc.eyes, MAT.eye, false)); g.children[0].position.y = g.children[1].position.y = -.50; g.add(foam(2.3, .6, -.71)); return { o: g, hw: 2.4, hd: .55, y: -.08, sub: 1, face: 1 }; },
  lily(r) { const m = mk(A.pad, MAT.lily); m.position.y = -.68; m.rotation.y = r() * 6; const g = grp(m); if (r() < .3) { const f = mk(A.flower, MAT.petal); f.position.set(.75, -.58, .6); g.add(f); } return { o: g, hw: 1.2, hd: 1.2, y: -.6, sink: 1.1 }; },
  slab(r) { const m = mk(r.pick(A.slab), MAT.sandObj); m.position.y = -.33; m.rotation.y = r() < .5 ? 0 : Math.PI; return { o: grp(m), hw: 1.7, hd: 1.15, y: .02 }; },
  coffin(r, b) { const m = mk(MDL.coffin, b === 'space' ? MAT.voidObj : MAT.sandStone); m.rotation.y = r() < .5 ? 0 : Math.PI; m.position.y = .05; return { o: grp(m), hw: 1.95, hd: 1.0, y: .12, hover: b === 'space' ? .7 : .4 }; },
  drum(r) { const m = mk(MDL.altar, MAT.altarV); m.rotation.y = r() * 6; return { o: grp(m), hw: 1.2, hd: 1.2, y: .06, sink: 1.0 }; },
  raft(r) { const f = A.raft(r.int(1, 99), r.int(6, 9)), g = grp(mk(f.geo, MAT.raftLog), mk(f.rope, MAT.cloth, false), foam(f.hw, 1.3, .02)); return { o: g, hw: f.hw, hd: 1.4, y: .27, own: 2 }; },
  boat(r) { const m = mk(MDL.boat, MAT.boatV); m.position.y = -.12; return { o: grp(m, foam(2.4, .9, .05)), hw: 2.2, hd: .85, y: .5 }; },
  whale(r) { const g = grp(mk(A.whaleBody, MAT.whale), mk(A.whaleSpots, MAT.bone, false)); g.children.forEach(c => c.position.y = .02); g.add(foam(3.9, 1.1, .1)); return { o: g, hw: 3.6, hd: 1.05, y: .74, sub: 1, face: 1, spout: 1 }; },
  float(r) { const m = mk(MDL.raftbox, MAT.woodV); m.rotation.y = r.range(-.12, .12); return { o: grp(m, foam(1.1, 1, .08)), hw: 1.2, hd: 1.1, y: .27, sink: 1.1 }; },
  asteroid(r) { const m = mk(r.pick(A.asteroid), MAT.regolith); m.position.y = -.47; m.rotation.y = r() < .5 ? 0 : Math.PI; return { o: grp(m), hw: 1.8, hd: 1.25, y: 0, hover: .6 }; },
  shard(r) { const m = mk(MDL['slab' + r.int(0, 2)], MAT.voidObj); m.rotation.y = Math.PI / 2; m.scale.set(1.1, 1.3, 1.1); return { o: grp(m), hw: 1.9, hd: 1.3, y: 0, hover: .5 }; },
  hex(r) { const m = mk(MDL['slab' + r.int(0, 2)], MAT.voidObj); m.rotation.y = r.pick([0, Math.PI]); return { o: grp(m), hw: 1.2, hd: 1.7, y: 0, sink: .9 }; },
};
// ---------- hazards that cross a lane: {o, hw, hd, h, roll: radius}
const H = {
  boulder() { const m = mk(A.boulder, MAT.mossObj); m.scale.setScalar(1.25); m.position.y = 1.1; return { o: grp(m), hw: 1.1, hd: .95, h: 2.1, roll: 1.2, spin: m, dirt: [.55, .42, .28] }; },
  wheel() { const m = mk(MDL.wheel, MAT.boneObj); m.scale.setScalar(1.05); m.position.y = 1.18; return { o: grp(m), hw: 1.15, hd: .62, h: 2.2, roll: 1.18, spin: m, bounce: .22, dirt: [1.1, .55, .30] }; },
  mine() { const m = grp(mk(A.mine.body, MAT.iron)); m.position.y = 1.2; return { o: grp(m), hw: 1.15, hd: 1.1, h: 2.2, roll: 1.25, spin: m, dirt: [1.0, 1.2, 1.2] }; },
  ray() { const m = mk(MDL.ray, MAT.rayV); m.position.y = 1.0; m.scale.setScalar(1.0); return { o: grp(m), hw: 2.3, hd: 1.45, h: 1.55, face: -1, hover: 2.2, jet: [.25, .7, 2.2] }; },
};
const RULES = {
  jungle: { float: ['log', 'log', 'log', 'croc'], pads: 'lily', traffic: ['boulder'], v: [1.2, 2.3], tv: [4.6, 6.4], bag: ['river', 'traffic', 'roll', 'slam', 'hurdle', 'chasm', 'pulse', 'river'], must: ['gauntlet', 'slam'] },
  desert: { float: ['slab', 'slab', 'coffin'], pads: 'drum', traffic: ['wheel'], v: [1.3, 2.5], tv: [7, 10], bag: ['river', 'traffic', 'breach', 'pulse', 'hurdle', 'crumble', 'roll', 'chasm'], must: ['gauntlet', 'slam', 'volley'] },
  ocean: { float: ['raft', 'raft', 'boat', 'whale'], pads: 'float', traffic: ['mine'], v: [1.0, 2.0], tv: [4.4, 6], bag: ['river', 'traffic', 'breach', 'hurdle', 'crumble', 'slam', 'river'], must: ['slam', 'pulse', 'gauntlet'] },
  space: { float: ['asteroid', 'shard', 'coffin'], pads: 'hex', traffic: ['ray'], v: [1.5, 2.8], tv: [8, 11.5], bag: ['river', 'traffic', 'pulse', 'chasm', 'breach', 'river', 'traffic'], must: ['slam', 'crumble', 'gauntlet'] },
};
// ---------- lane plan: a river first, then the world's signature traps shuffled in with the rest, always with ground to breathe between
function plan(biome, s0, d, r) {
  const R = RULES[biome], out = [], sets = [], room = () => SEC - 4 - out.length, add = (kind, o = {}) => { out.push({ i: s0 + out.length, kind, blocked: [], items: [], boxes: [], posts: [], walls: [], ...o }); return out[out.length - 1]; };
  for (let i = 0; i < (s0 ? 3 : 2); i++) add('ground', { calm: 1 }); let dir = r.sign(); const shuf = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = r.int(0, i);[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const must = shuf(R.must), bag = shuf(R.bag); let seq = ['river']; while (must.length || bag.length) { const p = must.length && (seq.length % 2 === 1 || !bag.length) ? must.shift() : bag.shift(); if (p !== seq[seq.length - 1]) seq.push(p); else if (bag.length) bag.push(p); else break; }
  const many = (t, q) => { const n = Math.min(room(), r.int(q[0], q[1] + (d > .8 ? 1 : 0))); for (let i = 0; i < n; i++) add(t, { ph: r() * 6 + i * (q[2] ?? .8), s: i % 2 ? -1 : 1, k: i }); };
  const set = (type, n, kind, o = {}) => { const s = { type, i0: s0 + out.length, n, lanes: [], ...o }; for (let k = 0; k < n; k++) s.lanes.push(add(kind(k), { set: s, k, ...(o.lane || {}) })); sets.push(s); };
  let guard = 0; while (room() > 1 && guard++ < 40) {
    const t = seq.length ? seq.shift() : r.pick(['river', 'traffic', 'hurdle', 'pulse'].filter(k => k !== 'pulse' || biome !== 'desert'));
    if (t === 'river') { const n = Math.min(room(), r.int(2, 3 + (d > .8 ? 1 : 0))); for (let i = 0; i < n; i++) if (i && r() < .30) add('pads', { type: R.pads }); else { dir = -dir; add('float', { type: r.pick(R.float), v: dir * r.range(...R.v) * (1 + d * .2) }); } }
    else if (t === 'traffic') { const n = Math.min(room(), r.int(1, 2 + (d > .5 ? 1 : 0))); for (let i = 0; i < n; i++) { dir = -dir; add('traffic', { type: r.pick(R.traffic), v: dir * r.range(...R.tv) * (1 + d * .14) }); } }
    else if (R.multi?.[t]) many(t, R.multi[t]); else if (R.sets?.[t]) { const n = Math.min(room(), R.sets[t]); if (n < R.sets[t]) continue; set(t, n, () => t, { x: r.int(-1, 1) * C, ph: r() * 6 }); }
    else if (t === 'gauntlet') { const n = Math.min(room(), 5 + (d > .6 ? 1 : 0)); if (n < 4) continue; set('gauntlet', n, () => 'bridge', { x: r.int(-1, 1) * C, ph: r() * 6 }); }
    else if (t === 'crumble') { const n = Math.min(room(), 4); if (n < 3) continue; set('crumble', n, () => 'crumble'); }
    else if (t === 'roll') { const n = 6; if (room() < n) continue; set('roll', n, () => 'roll', { ph: r() * 3 }); }
    else if (t === 'volley') { const n = Math.min(room(), 2 + (d > .7 ? 1 : 0)); for (let i = 0; i < n; i++) add('volley', { ph: r() * 3 + i * 1.3, s: r.sign() }); }
    else if (t === 'hurdle') { add('hurdle'); if (room() > 2 && r() < .7) { add('ground', { calm: 1 }); add('hurdle'); } }
    else if (t === 'chasm') add('gap'); else add(t, { ph: r() * 6, s: r.sign() });
    if (room() > 0) add('ground', { flat: 1 }); if (room() > 4 && r() < .4) add('ground');
  }
  while (out.length < SEC) add('ground', { calm: 1 });
  for (const l of out) if (l.kind === 'ground' && !l.calm) { const n = r.int(2, 4), used = []; for (let i = 0; i < n; i++) { const x = r.range(-11.5, 11.5); if (used.every(u => Math.abs(u - x) > 3)) { used.push(x); l.blocked.push(x); } } }
  return { out, sets };
}

let pulseMat; const PULSE = { jungle: [1.3, 1.5, .25], desert: [2.4, .75, .18], ocean: [1.2, 2.6, 3.4], space: [.9, 1.0, 5.0] };
function pulseMesh(lane, biome) {
  pulseMat ??= Glow(`float on=vI.x, warn=vI.y; float x=abs(vUv.x-.5)*2.; float n=texture2D(uNoise,vec2(vUv.x*.5+vI.z,vUv.y*1.2-uTime*2.6)).g; float n2=texture2D(uNoise,vec2(vI.z+floor(uTime*24.)*.37,vUv.y*.55)).r-.5;
    float core=exp(-pow(abs(x-abs(n2)*vI.w*1.3)*mix(5.,9.,vI.w),1.5)); float body=smoothstep(1.,.1,x)*(.25+n*1.1)*(1.-vI.w*.90); float a=on*(body*1.4+core*mix(6.,4.2,vI.w))*smoothstep(1.,.35,vUv.y*(1.-vI.w))*smoothstep(0.,.02,vUv.y); a+=warn*exp(-vUv.y*16.)*smoothstep(1.,.0,x)*(1.2+sin(uTime*40.)*.6); a*=mix(.18,1.,smoothstep(.8,4.5,distance(vW,cameraPosition))); c=vec4(uCol*a,1.);`, { head: 'uniform vec3 uCol;', uniforms: { uCol: { value: new THREE.Color() } }, vert: `vec3 b0=(im*vec4(0.,0.,0.,1.)).xyz; vec3 sd=normalize(cross(vec3(0.,1.,0.),cameraPosition-b0)); w=vec4(b0+sd*position.x*length(im[0].xyz)+vec3(0.,(position.y+.5)*length(im[1].xyz),0.),1.);` });
  const mat = pulseMat.clone(); for (const k in U) mat.uniforms[k] = U[k]; mat.uniforms.uCol = { value: new THREE.Color(...PULSE[biome]) };
  const g = new THREE.PlaneGeometry(1, 1), n = COLS * 2 + 1, im = new THREE.InstancedMesh(g, mat, n); lane.ai = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('aI', lane.ai); for (let i = 0; i < n; i++) { im.setMatrixAt(i, m4((i - COLS) * C, .02, -lane.i * L, 0, 0, 0, biome === 'ocean' ? 2.4 : 1.7, biome === 'ocean' ? 44 : DEF[biome]?.pulse.h ?? 7, 1)); lane.ai.setXYZW(i, 0, 0, i * .173, biome === 'ocean' ? 1 : 0); } im.frustumCulled = false; im.renderOrder = 6; im.layers.set(1); return im;
}

// ---------- what each kind of lane is made of
const KIND = {
  float(S, l, sc) { move(S, l, P, [2.0, 3.9 + S.d * .7]); },
  traffic(S, l, sc) { move(S, l, H, l.type === 'boulder' || l.type === 'mine' ? [8, 14] : [11, 19]); l.hit = (x, y, z) => { if (Math.abs(z - l.z) > 1.9) return; for (const p of l.items) if (p.o.visible && Math.abs(p.x - x) < p.hw + .24 && Math.abs(l.z - z) < p.hd + .24 && y < p.h - .2) return l.type; }; },
  pads(S, l) { const r = S.r, cols = new Set(); for (let q = 0; q < 7; q++) cols.add(r.int(-COLS, COLS)); for (const c of cols) { const p = P[l.type](r, S.biome); p.x = c * C; p.z = l.z; p.top = 0; p.o.position.set(p.x, 0, l.z); p.ph = r() * 6; p.dip = p.dv = p.sunk = 0; p.lane = l; l.items.push(p); l.boxes.push(p); S.group.add(p.o); }
    l.up = (t, dt) => { for (const p of l.items) { spring(p, dt, 80, 8); if (dt) { if (p.on) { p.held = (p.held || 0) + dt; if (p.held > p.sink) p.sunk = Math.min(1, p.sunk + dt * 1.6); } else { p.held = 0; if (p.sunk > 0) { p.rest = (p.rest || 0) + dt; if (p.rest > 1.6) p.sunk = Math.max(0, p.sunk - dt * 1.2); if (!p.sunk) p.rest = 0; } } }
      const warn = p.on && p.held > p.sink * .4 ? .035 * Math.sin(t * 46) : 0; let y = S.biome === 'ocean' ? S.med + waveH(p.x, l.z, t) + .3 : S.biome === 'desert' ? 0 : .025 * Math.sin(t * 1.6 + p.ph); y -= p.sunk * (S.biome === 'space' ? 9 : S.def ? S.def.sink ?? 9 : 1.8); if (p.up) y += p.up(p, t, dt) || 0; p.top = y + p.y - p.dip; p.gone = p.sunk > .55; p.o.position.set(p.x + warn, y - p.dip, l.z); p.o.visible = p.sunk < .99; if (S.biome === 'ocean') p.o.rotation.z = (waveH(p.x + 1, l.z, t) - waveH(p.x - 1, l.z, t)) / 2 * .7; } }; },
  hurdle(S, l, sc) { const b = S.biome, h = .86; l.walls.push({ x0: -30, x1: 30, z0: l.z - .40, z1: l.z + .40, h }); l.boxes.push({ x: 0, z: l.z, hw: 14, hd: .42, top: h }); const y = h - .54;
    if (S.def) S.def.hurdle(S, l, sc, y, h); else if (b === 'jungle') sc.add(A.beam ??= asset([{ geo: at(A.log[2].geo.clone(), 0, 0, 0, 0, 0, Math.PI / 2, 1, 1, 1), mat: MAT.trunk2 ??= M({ roughness: 1 }, { tri: { wall: 'bark', top: 'moss', s: 1.8, ts: 1.6, lo: .5, hi: .9, topTint: 0xa8c870 } }) }]), m4(0, y, l.z, 0, 0, .008, 4.2, .9, .9));
    else if (b === 'ocean') sc.add(A.mast ??= asset([{ geo: merge([at(new THREE.CylinderGeometry(.5, .54, 30, 18), 0, 0, 0, 0, 0, Math.PI / 2), ...[-9, -3, 4, 10].map(x => at(new THREE.TorusGeometry(.53, .06, 6, 20), x, 0, 0, 0, Math.PI / 2, 0))]), mat: MAT.planks }]), m4(0, y - .02, l.z, 0, 0, .006));
    else for (let k = 0; k < 5; k++) sc.add(b === 'desert' ? A.colD ??= asset([{ geo: MDL.column, mat: MAT.carvedV }]) : A.colS ??= asset([{ geo: MDL.column, mat: MAT.voidV }]), m4((k - 2) * 5.9 + S.r.range(-.1, .1), y, l.z + S.r.range(-.06, .06), S.r() * 6, S.r.range(-.02, .02), 0)); },
  slam(S, l, sc) { const r = S.r, b = S.biome, s = l.s, z = l.z, T = 4.6 - Math.min(.9, S.d * .3); const ang = f => f < 1.5 ? 0 : f < 2.15 ? smooth(1.5, 2.15, f) * .22 : f < 2.34 ? .22 - 1.22 * Math.pow((f - 2.15) / .19, 2.2) : f < 3.05 ? -1 : -1 + smooth(3.05, T, f); // 0 raised, .22 wound up, -1 down
    l.T = T; let was = -1; const base = V(s * 18.5, b === 'ocean' ? -3.5 : -1.5, z);
    if (b === 'desert' || b === 'space') { const g = new THREE.Group(), inner = new THREE.Group(); g.position.set(s * (b === 'desert' ? 20.5 : 16.6), b === 'desert' ? 1.25 : .0, z); g.rotation.y = s > 0 ? Math.PI : 0; g.add(inner);
      if (b === 'desert') { const hd = mk(MDL.handGrip, MAT.mummy); hd.scale.setScalar(1.55); hd.rotation.set(0, Math.PI / 2, 0); const hh = grp(hd); hh.rotation.set(0, 0, -.42); hh.position.set(-1.9, -4.35, -1.0); inner.add(mk(A.colossusSword, MAT.iron), mk(A.swordRunes, MAT.runeM ??= M({ color: 0, emissive: 0xff4a12, emissiveIntensity: 2.6 }), false), hh); } else { const hd = mk(MDL.handSlam, MAT.pale); hd.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(1, 0, 0), V(0, -1, 0))); hd.scale.setScalar(1.12); hd.position.set(15.4, 1.75, .9); inner.add(hd); }
      S.group.add(g); l.up = (t, dt, near) => { const f = (t + l.ph) % T, a = ang(f), up = b === 'desert' ? 1.12 : .95; inner.rotation.z = a < 0 ? up * (1 + a) - (b === 'desert' ? .022 : 0) * -a : up + a * .9 + .02 * Math.sin(t * 1.3); l.down = a < -.86; l.f = f; strike(S, l, f, near, dt, s, b === 'desert' ? 13 : 12); };
      l.hit = (x, y, zz) => { if (!l.down) return null; const q = Math.abs(zz - z); if (b === 'desert') return q < .62 && y < 2.4 && (s * 20.5 - x) * s < 25.6 ? 'sword' : null; const r = (s * 16.6 - x) * s; return r < 23 && q < (r > 14.5 ? 2.5 : 1.35) && y < 2.4 ? 'hand' : null; }; }
    else { const LEN = 33, tn = l.tn = new Tentacle(LEN, b === 'ocean' ? 1.55 : 1.35, .28, MAT.tentacle[b], { nu: 58, nv: 14 }); S.group.add(tn.mesh); S.own.push(tn.geo); const d = V(0, 1, 0), n = V(-s, 0, 0), rise = (1.0 - base.y - 2.6) / LEN, bend = u => { const q = (u - rise) / .125; return q < 0 || q > 1 ? (q > 1 ? .0035 : 0) : 1.585 / (.125 * LEN) * 1.5708 * Math.sin(q * Math.PI); };
      const Q = f => { const a = ang(f < 0 ? f + T : f); return a < 0 ? -a : -a * .55; }; l.up = (t, dt, near) => { const f = (t + l.ph) % T, q = Q(f); d.set(s * (.10 + .30 * Math.max(0, -q) * 1.8) * (1 - Math.max(0, q)), 1, .05 * Math.sin(t * .8) * (1 - Math.max(0, q))).normalize();
        const lag = u => Q(f - u * .10); tn.pose(base, d, n, u => { const k = Math.max(0, lag(u)), e = Math.max(0, -lag(u)); return (1 - k) * (.045 * Math.sin(u * 4.6 + t * .9 + l.ph) + .17 * Math.pow(u, 1.8) * (1.1 + .5 * Math.sin(t * .7)) - e * .20 * (1 - u * .6)) + k * bend(u); }, u => (1 - Math.max(0, lag(u))) * .040 * Math.sin(u * 4 - t * .8) + .010 * Math.sin(u * 14 + t * 2)); l.down = q > .86 && f > 2.15; l.f = f; strike(S, l, f, near, dt, s, 14); };
      l.hit = (x, y, zz) => { if (!l.down) return null; for (let i = 3; i < tn.pts.length - 1; i += 1) { const p = tn.pts[i]; if (Math.abs(p.x - x) < .6 && Math.abs(p.z - zz) < tn.r[i] + .3 && y < p.y + tn.r[i] * .8 && y + 1.7 > p.y - tn.r[i]) return 'tentacle'; } return null; }; } },
  volley(S, l) { const T = 3.0 - Math.min(.7, S.d * .25), a = mk(A.arrow, MAT.iron), s = l.s, line = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), (KIND.vm ??= Glow('float x=abs(vUv.y-.5)*2.; c=vec4(uC*(exp(-x*9.)*2.2+exp(-x*2.6)*.25)*uK*(.55+.45*texture2D(uNoise,vec2(vW.x*.09-uTime*1.4*uS,.3)).g*2.),1.);', { head: 'uniform vec3 uC; uniform float uK,uS;', uniforms: { uC: { value: new THREE.Color(3, .5, .12) }, uK: { value: 0 }, uS: { value: 1 } } })).clone()); for (const k in U) line.material.uniforms[k] = U[k]; line.scale.set(70, .55, 1); line.position.set(0, 1.2, l.z); line.layers.set(1); line.renderOrder = 6; line.frustumCulled = false; a.scale.setScalar(1.25); a.rotation.y = s > 0 ? 0 : Math.PI; line.material.uniforms.uS.value = s; S.group.add(a, line); S.own.push(line.geometry); let w = 0;
    l.up = (t, dt, near) => { const f = (t + l.ph) % T, k = f < .95 ? smooth(0, .3, f) : Math.max(0, 1 - (f - .95) * 5); line.material.uniforms.uK.value = k * (.5 + f * .7); line.visible = k > .01; l.ax = s * (62 - 74 * Math.max(0, f - .95)); a.visible = f > .95 && Math.abs(l.ax) < 62; a.position.set(l.ax, 1.2, l.z); if (near && dt) { if (w > f) S.events.push({ type: 'draw', x: s * 14, z: l.z }); if (w <= .95 && f > .95) S.events.push({ type: 'loose', x: 0, z: l.z }); } w = f; };
    l.hit = (x, y, z) => a.visible && Math.abs(z - l.z) < .52 && Math.abs(x - l.ax) < 3.6 && y < 1.5 ? 'arrow' : null; },
  breach(S, l) { l.n = -1; const b = S.biome, dq = S.def?.breach, w = dq ? dq.make(S, l) : grp(mk(A.worm.body, b === 'desert' ? MAT.worm : MAT.eel), mk(A.worm.teeth, MAT.bone), mk(A.worm.maw, MAT.maw ??= M({ color: 0x3a0f0a, roughness: .4, side: THREE.BackSide }))); w.position.set(0, -2.6, l.z); w.visible = false; S.group.add(w); const T = 4.9, col = dq ? dq.col : b === 'desert' ? [1.1, .55, .30] : b === 'ocean' ? [1.3, 1.5, 1.5] : [.35, .4, 1.0]; const dst = (x, k) => dq?.emit ? dq.emit(x, k, l) : b === 'space' ? fx.add.emit(3, { p: [x, 0, l.z], spread: [.8, .1, .8], vel: [0, 2, 0], vs: [1.4, 1.5, 1.4], life: .9, size: .10, col: [.6, 1.0, 3.5], g: -2 }) : fx.soft.emit(4 * k, { p: [x, .05, l.z], spread: [.9, .1, .9], vel: [0, 3.5 * k, 0], vs: [2, 2, 2], life: 1.1, size: .55, col, g: -8, grow: 2.4 });
    l.up = (t, dt, near) => { const k = (t + l.ph) / T, n = Math.floor(k), f = (k - n) * T; if (n !== l.n) { l.n = n; const q = rng(n * 77 + l.i * 13); l.cx = q.pick([-6, -2, 2, 6]); if (near && dt) S.events.push({ type: 'rumble', x: l.cx, z: l.z }); } const go = f > 1.35 && f < 4.2; if (go && !l.go && near && dt) S.events.push({ type: 'burst', x: l.cx + 4.7, z: l.z }); w.visible = go; l.go = go; w.position.x = l.cx; const ed = 4.75; if (near && dt) { if (f < 1.5 && Math.random() < .5) dst(l.cx + ed, .22); if (go && Math.random() < .75) dst(l.cx + ed * (Math.random() < .5 ? 1 : -1), 1); } if (go) { l.rot = 2.72 + (f - 1.35) / 2.85 * 6.283; w.rotation.z = l.rot; dq?.up?.(w, f, t); } };
    l.hit = (x, y, z) => { if (!l.go || Math.abs(z - l.z) > 1.3) return null; for (const h of [.2, .9, 1.6]) { const dx = x - l.cx, dy = y + h + 2.6, a = Math.atan2(dy, dx); if (Math.abs(Math.hypot(dx, dy) - A.worm.R) < 1.15 && ((a - l.rot) % 6.2832 + 12.566) % 6.2832 < 4.05) return dq ? dq.cause : b === 'desert' ? 'worm' : 'eel'; } return null; }; },
  pulse(S, l, sc) { const b = S.biome; S.group.add(l.fxm = pulseMesh(l, b)); S.own.push(l.fxm.geometry); const pad = PULSE_BASE[b] || S.def.pulse.base; for (let c = -COLS; c <= COLS; c++) sc.add(pad(), m4(c * C, .01, l.z)); const T = 3.6 - Math.min(.8, S.d * .25), pr = [];
    l.up = (t, dt, near) => { for (let i = 0; i <= COLS * 2; i++) { const f = ((t + l.ph + i * (b === 'ocean' ? 1.37 : .34)) % T) / T, on = f > .72 ? 1 : 0, wn = f > .46 && f <= .72 ? 1 : 0; l.ai.setX(i, on * (b === 'ocean' ? Math.max(0, 1 - (f - .72) * 3) : 1)); l.ai.setY(i, wn); if (on && !pr[i] && near && dt) { S.events.push({ type: b === 'ocean' ? 'bolt' : 'jet', x: (i - COLS) * C, z: l.z }); fx.add.emit(8, { p: [(i - COLS) * C, .2, l.z], spread: [.4, .1, .4], vel: [0, 4, 0], vs: [2.4, 2.5, 2.4], life: .8, size: .06, col: PULSE[b].map(v => v * 3), g: -8, stretch: .15 }); } pr[i] = on; } l.ai.needsUpdate = true; };
    l.hit = (x, y, z) => { if (Math.abs(l.z - z) > 1.0) return null; const c = Math.round(x / C) + COLS; return pr[c] && l.ai.getX(c) > .35 && Math.abs(x - (c - COLS) * C) < .85 && y < 6 ? { jungle: 'spores', desert: 'geyser', ocean: 'lightning', space: 'plasma' }[b] || S.def.pulse.cause : null; }; },
};
const spring = (p, dt, k, c) => { if (dt) { p.dv += (-p.dip * k - p.dv * c) * dt; p.dip += p.dv * dt; } };
export function strike(S, l, f, near, dt, s, n) { if (near && dt) { if (l.pf < 1.5 && f >= 1.5) S.events.push({ type: 'windup', x: s * 10, z: l.z }); if (l.down && !l.wd) { S.events.push({ type: 'slam', x: 0, z: l.z }); const b = S.biome, c = b === 'jungle' ? [.5, .42, .28] : b === 'desert' ? [1.1, .55, .30] : b === 'ocean' ? [1.2, 1.4, 1.4] : [.4, .4, .7]; for (let i = 0; i < n; i++) fx.soft.emit(5, { p: [s * (13 - i * 2), .1, l.z], spread: [1, .1, 1.1], vel: [0, 1.8, 0], vs: [2.2, 1.6, 3.2], life: 1.3, size: .7, col: c, g: -2.5, drag: 1.5, grow: 2.8 }); } } l.wd = l.down; l.pf = f; }
// things that travel along a lane and wrap around far out of sight
function move(S, l, lib, gap) { const r = S.r, G = S.group, b = S.biome, traffic = lib === H; if (S.def?.gap) gap = S.def.gap(traffic, S.d) || gap; let x = 0; while (x < 66) { const p = lib[l.type](r, b); p.off = x + p.hw; x += p.hw * 2 + r.range(...gap); p.ph = r() * 6.28; p.dip = p.dv = p.x = p.top = 0; p.lane = l; p.z = l.z; p.o.position.z = l.z; if (p.face) p.o.rotation.y = l.v * p.face > 0 ? Math.PI : 0; for (let k = 0; k < (p.own | 0); k++) S.own.push(p.o.children[k].geometry); l.items.push(p); if (!traffic) l.boxes.push(p); G.add(p.o); } l.span = x; const h = x / 2, fadeAt = Math.min(h, 34), dir = Math.sign(l.v);
  l.up = (t, dt, near) => { for (const p of l.items) {
    const nx = ((p.off + l.v * t) % l.span + l.span) % l.span - h; p.dx = Math.abs(nx - p.x) < 2 ? nx - p.x : 0; p.x = nx; const e = smooth(fadeAt, fadeAt - 5, Math.abs(p.x)); p.o.visible = e > .01; p.gone = !p.o.visible; if (p.gone) continue; let y = 0; const z = l.z;
    if (!traffic) {
      let sub = 0; if (p.sub) { const c = (t + p.ph * 2) % 9; sub = c < 5.4 ? 0 : c < 6.6 ? .06 * Math.sin(c * 34) * .5 : c < 7.4 ? smooth(6.6, 7.4, c) : c < 8.2 ? 1 : smooth(9, 8.2, c); if (near && p.spout && c < .1 && dt) fx.soft.emit(6, { p: [p.x + 3.4 * dir, .9, z], vel: [0, 7, 0], vs: [.7, 1.4, .7], life: 1.2, size: .5, col: [1.2, 1.4, 1.4], g: -6, grow: 2.5 }); if (near && dt && c > 5.4 && c < 6.6 && Math.random() < .3) fx.soft.emit(2, { p: [p.x, S.med + .1, z], spread: [p.hw, .02, .9], vel: [0, .8, 0], vs: [.3, .4, .3], life: .5, size: .2, col: [1.2, 1.4, 1.4], g: -2 }); }
      y = b === 'ocean' ? S.med + waveH(p.x, z, t) + .12 : .035 * Math.sin(t * 1.4 + p.ph); if (p.hover) y += .09 * p.hover * Math.sin(t * 1.7 + p.ph);
      if (b === 'ocean') { p.o.rotation.z = (waveH(p.x + 1.3, z, t) - waveH(p.x - 1.3, z, t)) / 2.6 * .8; p.o.rotation.x = -(waveH(p.x, z + 1, t) - waveH(p.x, z - 1, t)) / 2 * .7; } else p.o.rotation.z = .018 * Math.sin(t * 1.1 + p.ph);
      y -= sub * (p.spout ? 2.5 : 1.3); if (p.roll) p.roll.rotation.x = .10 * Math.sin(t * .6 + p.ph);
    } else {
      if (S.H && Math.abs(p.x) > 11) y = lerp(0, S.H(p.x, z), smooth(11, 15, Math.abs(p.x))); if (p.spin) p.spin.rotation.z = -p.x / p.roll; if (p.bounce) y += Math.abs(Math.sin(p.x * .55 + p.ph)) * p.bounce; if (p.hover) y += .06 * p.hover * Math.sin(t * 2.4 + p.ph);
      if (near && dt && p.dirt && Math.abs(p.x) < 18 && Math.random() < .35) fx.soft.emit(1, { p: [p.x - dir * p.hw, y + .15, z], spread: [.2, .1, .8], vel: [dir, .9, 0], vs: [.7, .5, .7], life: 1.2, size: .55, col: p.dirt, g: -.2, drag: 1.5, grow: 3 }); if (near && dt && p.jet && Math.random() < .5) fx.add.emit(1, { p: [p.x - dir * 2.4, 1.0, z], spread: [.6, .3, 1.2], vel: [l.v * .2, 0, 0], vs: [.4, .3, .3], life: .9, size: .16, col: p.jet, g: 0, grow: .3 });
    }
    if (p.up) y += p.up(p, t, dt, near) || 0; spring(p, dt, 90, 9); p.top = y + p.y - p.dip; p.o.position.set(p.x, y - p.dip, z); if (e < 1) { if (b === 'space' || p.hover || traffic) p.o.scale.setScalar(e); else p.o.position.y -= (1 - e) * 1.6; } else if (p.o.scale.x !== 1) p.o.scale.setScalar(1);
  } }; }
// ---------- traps that span several lanes
const SET = {
  gauntlet(S, s, sc) { const b = S.biome, G = S.group, r = S.r, i1 = s.i0 + s.n - 1, zm = -(s.i0 + i1) / 2 * L, skip = s.n > 4 && (S.d > .3 || r() < .5) ? r.int(2, s.n - 3) : -1; s.skip = skip;
    if (b === 'jungle') {
      const parts=skip<0?[[-.9,s.n-.1]]:[[-.9,skip-.62],[skip+.62,s.n-.1]];
      for(const [a,e] of parts){
        const z0=-(s.i0+a)*L, z1=-(s.i0+e)*L;
        const g=A.trunkBridge(z0-z1), m=mk(g,MAT.log), q=grp(m);
        S.own.push(g);
        m.rotation.z=Math.PI/2;
        q.rotation.y=Math.PI/2;
        q.position.set(s.x,-1,(z0+z1)/2);
        G.add(q);
        const bx={x:s.x,z:q.position.z,hw:1.18,hd:(z0-z1)/2,top:0};
        s.lanes.forEach(l=>l.boxes.push(bx));
      }
      if(skip>=0){
        const edge=-(s.i0+skip-.62)*L, far=-(s.i0+skip+.62)*L;
        const mark=new THREE.MeshBasicMaterial({color:0xffbe65});
        const stripe=new THREE.BoxGeometry(1.52,.042,.078);
        S.own.push(mark,stripe);
        for(const z of [edge+.16,edge+.39,far-.16]){
          const band=mk(stripe,mark,false);
          band.position.set(s.x,.052,z);G.add(band);
        }
        S.logGap={x:s.x,edge,far};
      }
    }
    else s.lanes.forEach((l, k) => { if (k === skip) return; const m = S.def?.span ? S.def.span(S, l, r) : mk(r.pick(A.bridge), b === 'desert' ? MAT.carvedV : b === 'ocean' ? MAT.seaRockV : MAT.voidV); m.position.set(s.x, 0, l.z); G.add(m); l.boxes.push({ x: s.x, z: l.z, hw: 1.18, hd: L / 2 + .03, top: 0 }); });
    s.blades = []; const PV = 46; s.lanes.forEach((l, k) => { if (k === skip || k === 0 && s.n > 4) return; const g = new THREE.Group(), kind = S.def?.blade ? S.def.blade.kind : b === 'jungle' ? 'ram' : b === 'ocean' ? 'anchor' : 'axe'; let len = 0, hw = 1.9;
      if (S.def?.blade) { const q = S.def.blade.make(S, g, r); len = q.len; hw = q.hw; } else if (kind === 'axe') { const a = grp(mk(A.axe.iron, MAT.ironV), ...(b === 'space' ? [mk(A.axe.edge, MAT.runeB ??= M({ color: 0, emissive: 0x6a7cff, emissiveIntensity: 7 }), false)] : [])); a.scale.setScalar(1.12); g.add(a); len = 4.2; hw = 2.35; } else if (kind === 'anchor') { const a = mk(MDL.anchor, MAT.anchorM); a.position.y = 2.75; g.add(a); len = 6.2; hw = 2.6; } else { const a = grp(mk(A.ram, MAT.trunk), mk(A.ramSpikes, MAT.iron)); a.position.y = 1.1; a.scale.setScalar(1.25); g.add(a); len = 1.9; hw = 2.0; }
      if (S.def?.blade?.line) { if (!s.li) { s.li = new Lines(s.n); G.add(s.li.mesh); S.own.push(s.li.g); } } else g.add(chain([V(0, len, 0), V(0, PV, 0)], kind === 'ram' ? .55 : .8, MAT.iron)); const h = grp(g); g.position.y = -PV; h.position.set(s.x, PV + .22, l.z); G.add(h); const mo = S.def?.blade?.top ? S.def.blade.top(S, r) : mk(A.mono, MAT.obsidian, false); mo.position.set(s.x, PV + 3, l.z); if (!S.def?.blade?.top) { mo.rotation.y = r() * 6; mo.scale.setScalar(.8); } G.add(mo); const p = { h, x: 0, hw, z: l.z, k, len }; s.blades.push(p); l.hit = (x, y, z) => Math.abs(z - l.z) < .55 && Math.abs(x - p.x) < hw + .15 && y < p.y + 2.6 ? kind : null; });
    const w = (1.75 + S.d * .12), Am = .185; s.up = (t, dt, pz) => { if (s.li) { s.blades.forEach((p, i) => { const a = Am * Math.sin(t * w + s.ph + p.k * .95), q = PV - p.len; s.li.set(i, [s.x + Math.sin(a) * q, PV + .22 - Math.cos(a) * q, p.z], [s.x, PV + .22, p.z], .05, S.def.blade.line, p.k * .2); }); s.li.flush(); } for (const p of s.blades) { const a = Am * Math.sin(t * w + s.ph + p.k * .95); p.h.rotation.z = a; p.x = s.x + Math.sin(a) * PV; p.y = PV * (1 - Math.cos(a)) + .22; if (dt && Math.abs(p.z - pz) < 14) { const v = Math.cos(t * w + s.ph + p.k * .95); if (p.v * v < 0) p.armed = 1; if (p.armed && Math.abs(p.x - s.x) < 2) { p.armed = 0; S.events.push({ type: S.def?.blade?.sound || 'blade', x: s.x, z: p.z }); } p.v = v; } } };
  },
  crumble(S, s, sc) { const r = S.r, b = S.biome, mat = S.def ? S.def.tile() : b === 'desert' ? MAT.sandStone : b === 'ocean' ? MAT.seaStone : MAT.voidObj; let path = r.int(-2, 2); s.tiles = []; s.lanes.forEach((l, k) => { const keep = new Set([path]); if (k < s.n - 1) { const np = clamp(path + r.int(-1, 1), -4, 4); keep.add(np); path = np; } for (let c = -5; c <= 5; c++) if (keep.has(c) || r() < .42) { const m = S.def?.tileMesh ? S.def.tileMesh(r, mat) : mk(MDL['slab' + r.int(0, 2)], mat); m.rotation.y = r.pick([0, Math.PI]); m.position.set(c * 2.52, 0, l.z); S.group.add(m); const p = { o: m, x: c * 2.52, z: l.z, hw: 1.2, hd: 1.76, top: 0, lane: l, tile: 1, t: 0, ph: r() * 6, dip: 0, dv: 0 }; s.tiles.push(p); l.boxes.push(p); } });
    s.up = (t, dt) => { for (const p of s.tiles) { spring(p, dt, 90, 8); if (p.on || p.t > 0) { if (p.t === 0) S.events.push({ type: 'crack', x: p.x, z: p.z }); p.t += dt; } const f = p.t - .52; const y = b === 'ocean' ? 0 : .03 * Math.sin(t + p.ph) * (b === 'space' ? 2 : .5); if (f > 0) { p.gone = f > .10; p.o.position.y = y - 8 * f * f; p.o.rotation.x = f * .7 * Math.sin(p.ph); p.o.rotation.z = f * .8 * Math.cos(p.ph); p.o.visible = f < 2.6; if (f > 7) { p.t = 0; p.gone = false; p.o.rotation.x = p.o.rotation.z = 0; p.on = false; } } else { p.o.visible = true; p.o.position.y = y - p.dip; p.o.position.x = p.x + (p.t > 0 ? .02 * Math.sin(t * 60) : 0); } p.top = p.o.position.y; } }; },
  roll(S, s, sc) { const b = S.biome, r = S.r, z1 = -(s.i0 + s.n - .5) * L, z0 = -(s.i0 - .4) * L, len = z0 - z1, v = 5.6 + S.d * .6, R = b === 'jungle' ? .46 : .5, gap = 9.5 - S.d; s.items = []; const K = 3; for (let k = 0; k < K; k++) { const m = b === 'jungle' ? mk(A.log[2].geo, MAT.log) : mk(MDL.column, MAT.sandPlainV), q = grp(m); if (b === 'jungle') { m.rotation.z = Math.PI / 2; m.scale.set(.76, 1.35, .76); } else m.scale.set(1.5, .95, .95); S.group.add(q); s.items.push({ o: q, m, k, x: (k - 1) * 3.4, hw: b === 'jungle' ? 4.85 : 4.35 }); } const per = K * gap;
    s.up = (t, dt, pz) => { for (const p of s.items) { const n = Math.floor((t * v + p.k * gap) / per), u = (t * v + p.k * gap) - n * per; const q = rng(n * 31 + p.k * 7 + s.i0); p.x = [-4.2, 0, 4.2][q.int(0, 2)]; p.z = z1 + u; const fall = Math.max(0, 1 - u / 3.2); const y = R + 9 * fall * fall + (u > 3.2 && u < 5 ? .5 * Math.sin((u - 3.2) / 1.8 * Math.PI) : 0); p.live = u < len - .8; p.o.visible = u < len + 1.2; const sink = smooth(len - .9, len + 1, u) * 1.3; p.o.position.set(p.x, y - sink, p.z); p.o.rotation.x = u / R; p.y = y; if (dt && Math.abs(p.z - pz) < 20) { if (p.pu < 3.2 && u >= 3.2) { S.events.push({ type: 'thud', x: p.x, z: p.z }); dust(p.x, 0, p.z, b === 'jungle' ? [.5, .42, .28] : [1.1, .55, .30], 1.5); } if (Math.random() < .3) dust(p.x + (Math.random() - .5) * 8, 0, p.z, b === 'jungle' ? [.5, .42, .28] : [1.1, .55, .30], .1); } p.pu = u; } };
    const hit = (x, y, z) => { for (const p of s.items) if (p.live && Math.abs(p.x - x) < p.hw + .2 && Math.abs(p.z - z) < R + .22 && y < p.y + R - .16 && y + 1.7 > p.y - R) return b === 'jungle' ? 'roller' : 'column'; return null; }; for (const l of s.lanes) l.hit = hit; },
};

// ---------- section
export class Section {
  constructor(biome, s0, d, seed, loop=0) {
    this.biome = biome; this.def = DEF[biome]; this.s0 = s0; this.d = d; this.group = new THREE.Group(); this.r = rng(seed); this.t = 0; const p = plan(biome, s0, d, this.r); this.route = insertCrossing(p,s0,seed,biome,d,loop); this.lanes = p.out; this.end = s0 + this.lanes.length; this.sets = p.sets; this.med = MED[biome]; this.ready = false; this.own = []; this.events = []; this.actors = []; this.flamePts = []; this.watchers = []; this.strips = []; this.lods = []; this.hazards = []; this.lampPts = [];
    this.z0 = -s0 * L; this.z1 = -this.end * L; this.gateZ = -(this.end - .5) * L - (biome === 'desert' ? 7 : this.def?.gateBack ?? 3); for (const l of this.lanes) l.z = -l.i * L; this.job = this.build();
  }
  lane(i) { return this.lanes[i - this.s0]; }
  get loaded() { return !PACK[this.biome] || ready.has(this.biome); }
  work(ms) { if (this.ready) return true; if (!this.loaded) return false; const t = performance.now(); while (performance.now() - t < ms) if (this.job.next().done) { this.ready = true; return true; } return false; }
  finish() { if (!this.loaded) throw new Error('world not loaded: ' + this.biome); while (!this.ready) this.work(50); }
  profile(test) { // 0..1 mask along z for lanes that pass the test, softened at the banks
    const z0 = this.z0 + (BACK + 12) * L, n = Math.ceil((this.lanes.length + BACK + 60) * L / .2), a = new Float32Array(n), b = new Float32Array(n);
    for (let i = 0; i < n; i++) { const z = z0 - i * .2, l = this.lane(Math.round(-z / L)); a[i] = l && test(l) ? 1 : 0; } for (let p = 0; p < 2; p++) { for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = -2; k <= 2; k++) { const v = a[i + k]; if (v !== undefined) { s += v; c++; } } b[i] = s / c; } a.set(b); }
    return z => { const f = (z0 - z) / .2, i = Math.floor(f); if (i < 0 || i >= n - 1) return 0; return lerp(a[i], a[i + 1], f - i); };
  }
  *build() {
    const { biome, r, group: G, lanes, z0, z1 } = this, sc = new Scatter(G), col = (a, b) => new THREE.Color().setHSL(0, 0, 1).multiplyScalar(r.range(a, b));
    const river = this.profile(l => l.kind === 'float' || l.kind === 'pads');
    // Recess the underlying terrain only *inside* the deck. Smoothing the
    // crossing as a chasm also excavates the approach and return banks.
    const pits = this.profile(l => deep(l) && l.kind !== 'crossing');
    const abyss = z => Math.max(pits(z), smooth(0, 2.6, Math.min(this.route.start-z,z-this.route.end)));
    const road = this.profile(l => l.kind === 'traffic' || l.kind === 'volley'); this.river = river; this.abyss = abyss;
    let Hf = () => 0; const own = g => { this.own.push(g); return g; }; const J = biome === 'jungle', med = this.med, zR = this.zR = lerp(z0, z1, .44); // zR: where the forest ends and the lake begins
    // ----- ground
    if (J || biome === 'desert') {
      Hf = this.H = (x, z) => {
        const ax = Math.abs(x), wz = z + noise(x * .33, z * .05, 7) * .42 * smooth(1, 5, ax), rv = river(wz), ab = abyss(wz), wob = noise(z * .07, x > 0 ? 3 : 8) * 4; let h;
        if (J) h = smooth(14 + wob, 46 + wob, ax) * (5 + 8 * (fbm(x * .03, z * .03, 1, 3) + .5)) + smooth(12.5, 20, ax) * fbm(x * .16, z * .16, 4, 3) * 1.6;
        else { const dn = Math.pow(ridge(x * .013 + z * .007, z * .019, 2, 2), 2); h = smooth(15 + wob, 74, ax) * (2 + 19 * dn) + smooth(12.5, 24, ax) * (fbm(x * .1, z * .1, 4, 3) * 1.3); }
        const ahead = smooth(z1 - 18, z1 - 90, z); h += ahead * smooth(8, 34, ax) * (J ? 7 : 5); h *= 1 - road(z) * .72 * smooth(60, 30, ax); h += noise(x * .45, z * .45) * .07 + noise(x * 1.3, z * 1.3) * .035 - .02;
        if (J) h = lerp(h, med - 2.4 + .5 * noise(x * .2, z * .2), smooth(zR + 8, zR - 16, z + noise(x * .06, 3) * 9) * smooth(-14.6, -25, x + noise(z * .13, 5) * 2.4 - 1.2));
        h = lerp(h, med - 1.35 + .5 * noise(x * .3, z * .3) - (J ? 0 : .5), smooth(.02, .98, rv) * (1 - .25 * smooth(40, 70, ax))); return ab > .02 ? lerp(h, -38 + 4 * noise(x * .1, z * .3), Math.pow(smooth(.02, .98, ab), .7) * (1 - .55 * smooth(50, 90, ax))) : h;
      };
      const xs = spaced(J ? 110 : 300, .55, 1.07), zs = []; { let z = z0 + (BACK + 9) * L, s = .5; while (z > z1 - (J ? 190 : 460)) { zs.push(z); s = z < z1 - 14 ? s * 1.06 : .5; z -= s; } }
      const geo = gridGeo(xs, zs, Hf); yield; geo.computeVertexNormals(); yield; this.own.push(geo); this.wet = J ? med : -100;
      const mat = J ? (MAT.floorJ ??= M({ roughness: 1 }, { tri: { wall: 'rock', top: 'litter', top2: 'grass', s: 3.4, ts: 2.6, ts2: 3.6, lo: .58, hi: .80, wet: 1, tint: 0x9a9c8c, topTint: 0xc4b8a4, top2Tint: 0xa6bc84, bump: 1.3, mask: '-.25*smoothstep(-.3,.1,vW.y)*smoothstep(16.,6.,abs(vW.x))+.05' } })) : (MAT.floorD ??= M({ roughness: 1 }, { tri: { wall: 'sandstone', top: 'sand', s: 6, ts: 3.6, lo: .55, hi: .76, strata: .5, tint: new THREE.Color().setRGB(.66, .66, .72), topTint: new THREE.Color().setRGB(.70, .80, 1.02), bump: 1.3 } }));
      { const m = mk(geo, mat); this.ground = m; this.strip(geo, zs, xs); G.add(m); } yield;
      if (J) { const xs2 = spaced(90, 1.0, 1.09), zs2 = []; for (let z = z0 - L; z > z1; z -= .45) zs2.push(z); const wg = gridGeo(xs2, zs2, (x, z) => abyss(z) > .02 ? med - 30 : med, (x, z) => abyss(z) > .02 ? 30 : med - Hf(x, z)); const f = new Float32Array(xs2.length * zs2.length); zs2.forEach((z, j) => { const l = this.lane(Math.round(-z / L)); for (let i = 0; i < xs2.length; i++) f[j * xs2.length + i] = l?.kind === 'float' ? l.v : .4; }); wg.setAttribute('aF', new THREE.BufferAttribute(f, 1)); this.strip(wg, zs2, xs2); const w = new THREE.Mesh(own(wg), water(false)); w.renderOrder = 1; w.layers.set(1); G.add(w); yield;
        const lx = [], lz = []; { let x = -13, s = .7; while (x > -640) { lx.unshift(x); x -= s; s *= 1.07; } let z = zR + 16, q = 1.1; while (z > z1 - 640) { lz.push(z); z -= q; if (z < z1 - 20) q *= 1.08; } } const lg = gridGeo(lx, lz, () => med - .012, (x, z) => { const l = this.lane(Math.round(-z / L)); return l && !solid(l) && x > -90 ? (deep(l) ? 30 : 0) : x > -108 ? clamp(med - Hf(x, z), -1, 5) : 5; }); lg.setAttribute('aF', new THREE.BufferAttribute(new Float32Array(lx.length * lz.length).fill(.12), 1)); const lw = new THREE.Mesh(own(lg), water(false)); lw.renderOrder = 1; lw.layers.set(1); G.add(lw); }
      else for (const l of lanes) if (l.kind === 'float' || l.kind === 'pads') { const m = MAT['q' + Math.sign(l.v || 1) + (l.v ? Math.round(Math.abs(l.v)) : 0)] ??= M({ roughness: 1 }, { tri: { wall: 'sand', s: 2.4, flow: l.v || .4, bump: 1.8, tint: new THREE.Color().setRGB(.50, .56, .70) } }); const p = mk(own(new THREE.PlaneGeometry(150, L + .9).rotateX(-Math.PI / 2)), m, false); p.position.set(0, med + (l.i % 2) * .012, l.z); G.add(p); }
      yield;
    }
    if (biome === 'ocean') { const xs = spaced(760, 1.0, 1.085), zs = []; { let z = z0 + 60, s = .8; while (z > z1 - 1000) { zs.push(z); s = z < z1 - 4 ? Math.min(s * 1.05, 16) : .8; z -= s; } } const g = gridGeo(xs, zs, (x,z) => Math.abs(x)<12 && this.route.has(z) ? med-12 : med, () => 6); g.setAttribute('aF', new THREE.BufferAttribute(new Float32Array(xs.length * zs.length).fill(.7), 1)); this.strip(g, zs, xs); const w = new THREE.Mesh(own(g), water(true)); w.frustumCulled = false; G.add(w); yield; }
    if (biome === 'ocean' || biome === 'space') for (let i = this.s0 - BACK; i < this.end + 2; i++) { const l = this.lane(i); if (l && !solid(l)) continue; const w = 15.5 + r() * 3; if (biome === 'ocean') { const m = mk(own(A.deck(i * 7 + 3, w)), MAT.planks); m.position.z = -i * L; G.add(m); } else { let x = -w; while (x < w) { const s = r.range(2.2, 2.9); sc.add(r.pick(A.flags ??= [0, 1, 2].map(k => asset([{ geo: FAR['slab' + k], mat: MAT.voidGiant }]))), m4(x + s / 2, -.03 + r.range(-.03, .02), -i * L, r.range(-.008, .008), r() < .5 ? 0 : Math.PI, r.range(-.012, .012), s / 2.42, r.range(1.0, 1.7), 1.0)); x += s; } } yield; }
    if (this.def) yield* this.def.ground(this, sc, { own, river, abyss, road, r, z0, z1 }); Hf = this.H || Hf;
    // ----- things standing in the way
    const BL = this.def?.blocks || { jungle: ['statue', 'graveJ', 'rock', 'rock', 'stump', 'column', 'brazier'], desert: ['statue', 'graveD', 'pillar', 'sandrock', 'brazier', 'graveD'], ocean: ['crate', 'barrels', 'bollard', 'brazier', 'statue'], space: ['statue', 'graveS', 'graveS', 'brazier', 'columnS'] }[biome], LP = this.def?.lamp || 'brazier';
    for (const l of lanes) for (const x of l.blocked) this.prop(sc, r.pick(BL), x, l.z + r.range(-.25, .25), l, r, col(.8, 1.1));
    for (const x of [-5.4, 5.4]) this.prop(sc, LP, x, z0 - L * .9, lanes[0], r); for (const x of [-8.6, 8.6]) this.prop(sc, LP, x, z1 + L * .9, lanes[lanes.length - 1], r);
    this.route.build(this); yield;
    // ----- movers and traps
    for (const l of lanes) { KIND[l.kind]?.(this, l, sc); yield; } for (const s of this.sets) { SET[s.type](this, s, sc); yield; }
    yield* (this.def ? this.def.scenery(this, sc, Hf, river, abyss, road) : scenery(this, sc, Hf, river, abyss, road));
    sc.flush(); this.scatter = sc; if (this.flamePts.length) G.add(flames(this.flamePts)); yield;
    // ----- the fog gate
    const last = lanes[lanes.length - 1], gz = this.gateZ, gq = this.def?.gate?.(this, gz), hw = gq ? gq.hw : biome === 'desert' ? 11.6 : 10.2; for (const s of [-1, 1]) last.walls.push({ x0: s > 0 ? hw : -40, x1: s > 0 ? 40 : -hw, z0: gz - 9, z1: gz + 6.5, h: 99 });
    if (gq); else if (biome === 'desert') { const sk = mk(MDL.skull, MAT.boneGiant); sk.scale.setScalar(1.12); sk.position.set(0, -.6, gz - 1.5); G.add(sk); } else { const g = mk(MDL.gate, biome === 'jungle' ? MAT.mossGiant : biome === 'ocean' ? MAT.seaGiant : MAT.voidGiant); g.position.set(0, -.4, gz); G.add(g); }
    const next = ORDER[(ORDER.indexOf(biome) + 1) % ORDER.length], fw = gq ? gq.fw : biome === 'desert' ? 30 : 23, fh = gq ? gq.fh : biome === 'desert' ? 19 : 41, film = new THREE.Mesh(own(new THREE.PlaneGeometry(fw, fh)), new THREE.ShaderMaterial({ uniforms: { ...U, cube: { value: skyCube(next) }, k: { value: ENV[next].exposure }, torn: { value: biome === 'desert' || gq?.torn ? 1 : 0 } }, transparent: true, side: THREE.DoubleSide, vertexShader: `varying vec2 p; varying vec3 vW; void main(){ p=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec2 p; varying vec3 vW; uniform samplerCube cube; uniform float k,torn; ${COMMON} void main(){ ${gq?.clip ? `if(${gq.clip}) discard; ` : ''}float t=uTime*.022; vec2 q=vW.xy*vec2(.020,.009); float a=texture2D(uNoise,q+vec2(t*.3,-t)).r, b=texture2D(uNoise,q*2.1-vec2(t*.5,t*1.5)+a*.16).r, c2=texture2D(uNoise,q*vec2(5.,2.6)+vec2(-t*.6,-t*2.6)+b*.12).g; float f=a*.52+b*.33+c2*.15; vec3 d=normalize(vW-cameraPosition); d=normalize(d+vec3(b-.5,(a-.5)*.6,0.)*.35); float dist=distance(vW,cameraPosition), nr=smoothstep(46.,9.,dist); vec3 sk=textureLod(cube,normalize(vec3(d.x,abs(d.y)+.04,d.z)),mix(3.,.4,nr)).rgb*k;
        float w=smoothstep(.30,.72,f); vec3 pale=${gq?.tint ?? 'vec3(.86,.82,.70)'}; vec3 c=pale*(.085+.22*w*w)*(1.-.55*nr)+sk*mix(.22,.80,nr); c+=pale*(.42-.24*nr)*pow(smoothstep(.56,.80,f),2.); c+=pale*.30*exp(-max(vW.y+1.,0.)*.13)*(.4+.8*w); float ed=smoothstep(.0,.16,p.x)*smoothstep(1.,.84,p.x); c+=pale*.18*(1.-ed); float al=mix(.93,.985,w)*smoothstep(1.,.86,p.y); al*=smoothstep(.4,3.,dist)*.5+.5; if(torn>0.){ float sd=min(p.x,1.-p.x)*30.; al*=smoothstep(.2,3.4,sd+(a-.5)*5.+(b-.5)*3.); } gl_FragColor=vec4(airFog(c,vW)*.6+c*.4,al); }` })); film.position.set(0, fh / 2 - (gq?.sink ?? 1.6), gz - (biome === 'desert' ? 1 : gq?.fz ?? 0)); film.renderOrder = 4; film.layers.set(1); G.add(film);
    G.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !LIGHT.has(o.geometry)) return; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); this.lods.push([o, g, LIGHT.get(g), 13 + g.boundingSphere.radius * 3.2]); });
    this.update(0, 0, z0, true);
  }
  strip(g, zs, xs) { this.strips.push({ g, zs, n: (xs.length - 1) * 6, j: 0 }); }
  // one object in the way, with its collision
  prop(sc, k, x, z, l, r, tint) {
    const add = (a, y, s, rad, h, ry = r() * 6.3) => { sc.add(a, m4(x, y, z, 0, ry, 0, s), tint); if (l) l.posts.push({ x, z, r: rad, h }); }, b = this.biome, gy = this.H && Math.abs(x) > W ? this.H(x, z) : 0; if (this.def) return this.def.prop(this, sc, k, x, z, l, r, tint, gy);
    if (k === 'statue') { const m = { jungle: MAT.mossStone, desert: MAT.sandStone, ocean: MAT.seaStone, space: MAT.voidObj }[b]; const s = r.range(.23, .30), o = mk(MDL.mourner, m), f = mk(FAR.mourner, m), g = grp(o, f); g.position.set(x, gy - .05, z); g.rotation.y = r.range(-.5, .5); g.scale.setScalar(s); this.group.add(g); this.watchers.push({ g, o, f }); if (l) l.posts.push({ x, z, r: .80, h: 3 }); }
    else if (k[0] === 'g' && k.startsWith('grave')) { const c = k[5], m = { J: MAT.graveJ ??= M({ roughness: 1 }, { vao: 1, tri: { wall: 'rock', top: 'moss', s: 1.4, ts: 1.3, lo: .3, hi: .8, wet: 1, tint: 0xa3aca0, topTint: 0xa6bf7c, bump: 1.3 } }), D: MAT.carvedV, S: MAT.voidV }[c], as = (A['grv' + c] ??= A.graves.map(g => asset([{ geo: g, mat: m }]))); for (let i = 0; i < 3; i++) { const gx = x + (i - 1) * 1.25 + r.range(-.12, .12), gz = z + r.range(-.4, .4); sc.add(r.pick(as), m4(gx, gy, gz, r.range(-.10, .10), r.range(-.3, .3), r.range(-.12, .12), r.range(.85, 1.15)), tint); if (l) l.posts.push({ x: gx, z: gz, r: .52, h: 1.5 }); } if (r() < .5) sc.add(A.sword ??= asset([{ geo: A.stuckSword, mat: MAT.iron }], { maxDist: 70 }), m4(x + .6, gy, z + .9, r.range(-.2, .2), r() * 6, r.range(-.2, .2), 1.15)); }
    else if (k === 'brazier') { add(A.brazier, gy, 1.15, .50, 1.5); this.flamePts.push([x, gy + 1.36, z, .95]); if (r() < .6) { const cx = x + r.range(.8, 1.1) * r.sign(); sc.add(A.candles, m4(cx, gy, z + .3)); for (const [a, h, c] of A.candlePts.slice(0, 5)) this.flamePts.push([cx + a, gy + h, z + .3 + c, .13]); } }
    else if (k === 'rock' || k === 'sandrock') { const s = r.range(1.0, 1.35); add(r.pick(k === 'rock' ? A.rock : A.sandrock), .3, s, s * .98, s * .75 + .3); }
    else if (k === 'columnS') add(A.pilS ??= asset([{ geo: A.pillar.parts[0].geo, mat: MAT.voidV }]), 0, 1, .85, 3);
    else { const a = { stump: A.stump, column: A.column, pillar: A.pillar, crate: A.crate, barrels: A.barrels, bollard: A.bollard }[k]; add(a, 0, 1, k === 'bollard' ? .6 : 1.0, k === 'bollard' ? 1.2 : k === 'crate' ? 2 : 3); }
  }
  // ---------- motion. Positions are pure functions of time wherever possible.
  update(t, dt, pz, all) {
    this.t = t; const pi = -pz / L; this.k = clamp((this.z0 - pz) / (this.z0 - this.z1)); if (!all) for (const f of this.actors) f(t, dt, pz, this.k);
    for (const l of this.lanes) { if (!l.up || (!all && (l.i < pi - 7 || l.i > pi + 28))) continue; l.up(t, dt, Math.abs(l.i - pi) < 12, pz); }
    for (const s of this.sets) if (s.up && (all || (s.i0 < pi + 26 && s.i0 + s.n > pi - 7))) s.up(t, dt, pz);
    // Moving cover needs the current pendulum transforms before it can stop a shot.
    this.route.update(t,dt,this.pl);
    this.afterMotion?.(t, dt, pz, all);
    for (const w of this.watchers) { const p = w.g.position, dz = pz - p.z, dx = (this.px || 0) - p.x, d = Math.hypot(dx, dz); w.o.visible = d < 9 * this.detail + 3; w.f.visible = !w.o.visible; if (!dt || d > 70 || !this.eye) continue; const seen = (-dx * this.eye.x - dz * this.eye.z) / (d + .01) > (d < 4 ? .2 : .52); if (seen) continue; let a = Math.atan2(dx, dz) - w.g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); w.g.rotation.y += clamp(a, -2.6 * dt, 2.6 * dt); } // they only turn while you are looking away
    { const zc = Math.min(U.uLaserZ.value + 7, pz + 70); for (const s of this.strips) { let j = s.j; while (j > 0 && s.zs[j] < zc) j--; while (j < s.zs.length - 2 && s.zs[j + 1] > zc) j++; if (j !== s.j) { s.j = j; s.g.setDrawRange(j * s.n, Infinity); } } if (this.ground) this.ground.castShadow = this.detail >= 1; }
    for (const [o, near, far, d] of this.lods) o.geometry = Math.abs(o.matrixWorld.elements[14] - pz) > d * (.35 + .65 * this.detail) ? far : near;
    if (this.scatter) { const q = this.detail; for (const m of this.scatter.meshes) { const b = m.boundingSphere, u = m.userData, d = Math.abs(b.center.z - pz) - Math.min(b.radius, 15); m.castShadow = u.cast && (q >= 1 || d < 14 + 40 * q); m.visible = d < u.maxDist * (q < 1 ? .75 : 1) && b.center.z - b.radius < U.uLaserZ.value + 6 && (u.far < 0 || (u.far ? d >= u.at * q : d < u.at * q)); } }
  }
  // ---------- collision queries
  floor(x, z, y, m = .16) { // highest surface at or just below y
    if (this.route.has(z)) return this.route.floor(x,z,y,m);
    const i = Math.round(-z / L); let best = null; for (let j = i - 1; j <= i + 1; j++) { const l = this.lane(j); if (l) for (const b of l.boxes) if (!b.gone && b.top <= y && Math.abs(b.x - x) <= b.hw + m && Math.abs(b.z - z) <= b.hd + m && (!best || b.top > best.y)) best = { y: b.top, b: b.lane ? b : null }; }
    let g = -99; if (this.H) g = this.H(x, z); else { const l = this.lane(i); if ((!l || solid(l)) && Math.abs(x) < 15.8) g = 0; } if (g > this.med - .7 && g <= y && (!best || g > best.y)) best = { y: g, b: null }; return best;
  }
  push(p, rad, y, ox=p.x, oz=p.z) { // slide p out of anything solid
    if(this.route.has(p.z)) return this.route.push(p,rad,ox,oz);
    const i = Math.round(-p.z / L); for (let j = i - 1; j <= i + 1; j++) { const l = this.lane(j); if (!l) continue; for (const o of l.posts) { if (y > o.h - .35) continue; const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), R = rad + o.r; if (d < R && d > 1e-4) { p.x = o.x + dx / d * R; p.z = o.z + dz / d * R; p.bumped = 1; } } }
    for (let j = i - 3; j <= i + 3; j++) { const l = this.lane(j); if (l) for (const w of l.walls) { if (y > w.h - .22 || p.x < w.x0 - rad || p.x > w.x1 + rad || p.z < w.z0 - rad || p.z > w.z1 + rad) continue; const a = p.x - (w.x0 - rad), b = w.x1 + rad - p.x, c = p.z - (w.z0 - rad), d = w.z1 + rad - p.z, m = Math.min(a, b, c, d); if (m === a) p.x = w.x0 - rad; else if (m === b) p.x = w.x1 + rad; else if (m === c) p.z = w.z0 - rad; else p.z = w.z1 + rad; p.bumped = 1; } }
    const l = this.lane(i); if ((!l || solid(l)) && Math.abs(p.x) > W) p.x = Math.sign(p.x) * W;
  }
  liquid(x, z, t) { if(this.route.has(z)) return -99; const l = this.lane(Math.round(-z / L)); if (this.def) return this.def.liquid?.(this, x, z, t, l) ?? -99; if (this.biome === 'ocean') return this.med + waveH(x, z, t); if (this.biome === 'space' || (l && deep(l))) return -99; return this.med; }
  danger(x, y, z) { for (const h of this.hazards) { const c = h(x, y, z); if (c) return c; }
    if(this.route.has(z))return this.route.danger(x,y,z,this.pl?.height ?? 1.84);
    const i = Math.round(-z / L); for (let j = i - 1; j <= i + 1; j++) { const h = this.lane(j)?.hit; if (h) { const c = h(x, y, z); if (c) return c; } } return null; }
  nearMiss(x, z) { const i = Math.round(-z / L); let m = 9; for (let j = i - 1; j <= i + 1; j++) { const l = this.lane(j); if (l?.kind === 'traffic' && Math.abs(l.z - z) < 2.6) for (const p of l.items) m = Math.min(m, Math.abs(p.x - x) - p.hw); } return m; }
  dispose() {
    this.group.removeFromParent();
    // Three polls the compiled materials from a timer. Detach obsolete scenes
    // immediately, then release the program handles once that poll is done.
    if(this.compiling){this.compiling.then(()=>this.dispose());return;}
    this.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); const g = o.geometry; if (g) for (const k in g.attributes) if (g.attributes[k].isInstancedBufferAttribute) { g.dispose(); break; } }); this.own.forEach(g => g.dispose());
  }
}
const PULSE_BASE = {
  jungle: () => A.pustule ??= asset([{ geo: merge([at(new THREE.SphereGeometry(.62, 18, 9, 0, 6.3, 0, 1.25), 0, -.18, 0, 0, 0, 0, 1, .62, 1), ...[0, 1, 2, 3, 4].map(i => at(new THREE.SphereGeometry(.2, 10, 6), Math.cos(i * 1.26) * .62, 0, Math.sin(i * 1.26) * .62, 0, 0, 0, 1, .6, 1))]), mat: MAT.fungus }]),
  desert: () => A.vent ??= asset([{ geo: at(new THREE.TorusGeometry(.62, .22, 8, 20), 0, -.02, 0, Math.PI / 2, 0, 0, 1, 1, .8), mat: MAT.sandObj }, { geo: at(new THREE.CircleGeometry(.6, 20), 0, .03, 0, -Math.PI / 2), mat: MAT.black }]),
  space: () => A.emitter ??= asset([{ geo: merge([new THREE.CylinderGeometry(.85, .95, .1, 6), at(new THREE.TorusGeometry(.6, .06, 8, 24), 0, .06, 0, Math.PI / 2)]), mat: MAT.dark }]),
  ocean: () => A.rod ??= asset([{ geo: merge([at(new THREE.CylinderGeometry(.42, .5, .07, 16), 0, .02, 0), at(new THREE.TorusGeometry(.36, .05, 6, 20), 0, .06, 0, Math.PI / 2)]), mat: MAT.dark }]),
};

// ---------- register the later worlds
for (const [k, d] of Object.entries(DEF)) {
  NAMES[k] = d.name; LINES[k] = d.line; MED[k] = d.med ?? -40; RULES[k] = d.rules; PULSE[k] = d.pulse.col; if (d.pack) PACK[k] = d.pack; Object.assign(P, d.P); Object.assign(H, d.H);
  for (const [n, q] of Object.entries(d.lanes || {})) { KIND[n] = q.make; if (q.solid) SOLID.add(n); if (q.deep) DEEP.add(n); } for (const [n, q] of Object.entries(d.sets || {})) { SET[n] = q.make; if (q.solid) SOLID.add(n); if (q.deep) DEEP.add(n); }
  addSky(k, d.env(), d.sky); WX[k] = d.wx; SOUND[k] = d.sound;
}
