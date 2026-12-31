// The Crimson Ascent. A city of temples where everyone reached heaven and something came back wearing them.
import { THREE, U, TEX, MDL, FAR, LIGHT, COMMON, M, Glow, m4, at, merge, neutral, asset, rng, noise, lerp, smooth, clamp, L, C, W, COLS, cbox } from './core.js';
import { patterns, bellCover, roadCover, cylinderHit } from './charms.js';
import { A, MAT } from './assets.js';
import { mist, fx, dust } from './fx.js';
import { Titan, Tentacle, flock, chain } from './titans.js';
import { mk, grp, solid, deep, strike } from './world.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), rgb = (r, g, b) => new THREE.Color().setRGB(r, g, b), one = (g, m, o = {}) => asset([{ geo: g, mat: m }], o);
const EMBER = [1, .40, .12], VOID = [1.5, .42, 3.4];

// ---------- surfaces
let Q = null;
function mats() {
  if (Q) return Q; const V1 = { vao: 1 }, hash = 'float hs(vec3 p){ return fract(sin(dot(p,vec3(12.98,78.23,37.7)))*43758.5); }', uGl = { value: TEX.glyph };
  // stone that was gilded once; soot runs down it
  const LEAF = `{ float g=texture2D(uNoise,vOP.xy*.17+vOP.z*.11).r*.6+texture2D(uNoise,vOP.zy*.71+vOP.x*.3).g*.4, l=smoothstep(.57,.72,g+(vK.y-.5)*.16)*smoothstep(.25,.6,vK.x); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.165,.050)*(.35+1.1*g),l*.66); tr=mix(tr,.42,l*.8); float so=smoothstep(.46,.74,texture2D(uNoise,vec2(vOP.x*.33+vOP.z*.29,vOP.y*.035)).g); diffuseColor.rgb*=1.-.58*so*(1.-l*.6); }`;
  const near = 'smoothstep(46.,17.,distance(cameraPosition,vW))';
  // a fire at their feet: light from below, the way you light something you are afraid of
  const UPLIT = 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(4.6,1.20,.29)*max(0.,dot(normalize(vWN),vec3(-.62*sign(vW.x),-.70,.34)))*exp(-max(0.,vW.y-1.)*.105)*step(abs(vW.x),34.)*vK.x*(.80+.20*sin(uTime*6.3+floor(vW.z*.1)*5.)*sin(uTime*4.1+floor(vW.z*.1)));';
  Q = {
    stone: M({ roughness: .86 }, { ...V1, tri: { wall: 'rock', s: 3.4, obj: 1, tint: rgb(.66, .58, .60), bump: 1.4 }, color: LEAF }),
    idol: M({ roughness: .84 }, { ...V1, tri: { wall: 'rock', s: 3.4, obj: 1, tint: rgb(.66, .58, .60), bump: 1.4 }, color: LEAF, emit: UPLIT }),
    isle: M({ roughness: 1, envMapIntensity: .35 }, { ...V1, tri: { wall: 'rock', s: 5, obj: 1, tint: rgb(.34, .24, .28), bump: 1.2 } }),
    face: M({ roughness: .84 }, { ...V1, tri: { wall: 'rock', s: 3.0, obj: 1, tint: rgb(.70, .60, .62), bump: 1.2 }, color: LEAF, vhead: 'varying vec3 vO2;', vert: 'vO2=position;', head: 'varying vec3 vO2;',
      emit: `{ vec3 p=vO2; float ey=smoothstep(.40,.12,vK.x)*step(.72,p.z)*step(abs(p.x),.86)*smoothstep(.20,.10,abs(p.y-1.53)); float th=smoothstep(.17,.05,length((p.xy-vec2(0.,1.98))*vec2(1.3,1.)))*step(.9,p.z)*smoothstep(.55,.2,vK.x); float dr=smoothstep(.055,.0,abs(abs(p.x)-.42-.03*sin(p.y*9.)))*step(.70,p.z)*smoothstep(1.45,1.30,p.y)*smoothstep(-.6,.9,p.y); diffuseColor.rgb*=1.-.75*dr; totalEmissiveRadiance+=vec3(3.6,.42,.16)*(ey*1.8+th*2.2)*${near}*(.75+.25*sin(uTime*1.7+vW.x)); }` + UPLIT }),
    arm: M({ roughness: .84 }, { ...V1, tri: { wall: 'rock', s: 2.6, obj: 1, tint: rgb(.62, .54, .57), bump: 1.3 }, color: LEAF, vhead: 'varying vec3 vO2;', vert: 'vO2=position;', head: 'varying vec3 vO2;', emit: `totalEmissiveRadiance+=vec3(3.4,.50,.18)*smoothstep(.14,.03,length(vO2-vec3(0.,4.32,.24)))*${near}*1.5;` + UPLIT }),
    wood: M({ roughness: .72 }, { ...V1, tri: { wall: 'planks', s: 2.6, obj: 1, tint: rgb(.40, .15, .145), bump: 1.2 }, head: hash, emit: 'vec3 c0=floor(vW*vec3(.16,.11,.16)); float c1=hs(c0); totalEmissiveRadiance+=vec3(3.0,.66,.15)*smoothstep(.27,.09,vK.x)*step(.30,c1)*(.82+.18*sin(uTime*(1.+c1*3.)+c1*40.))*(.5+c1);' }),
    // rows of half-round tiles, drawn from the slope itself
    tile: M({ roughness: .50 }, { ...V1, tri: { wall: 'rock', s: 4, obj: 1, tint: rgb(.34, .25, .29), bump: .6 }, color: `{ bool ax=abs(vON.x)>abs(vON.z); float u=(ax?vOP.z:vOP.x)*2.6, t=1.-smoothstep(.93,.99,vON.y); t*=step(.15,vON.y); float w=fract(u)-.5, q=1.-pow(abs(w)*2.,2.4); float rr=fract(vOP.y*2.2+floor(u)*.13); float lip=smoothstep(.0,.16,rr); diffuseColor.rgb*=mix(1.,(.34+.80*q)*(.55+.45*lip),t); vec3 dv=vec3(0.); if(ax) dv.z=w; else dv.x=w; off+=(vR*dv)*3.4*t; tr*=mix(1.,.62+.5*(1.-q),t); }` }),
    low: M({ roughness: .8 }, { tri: { wall: 'rock', s: 6, obj: 1, tint: rgb(.24, .15, .19), bump: .8 }, head: hash + 'varying vec3 vO2;', vhead: 'varying vec3 vO2;', vert: 'vO2=position;', emit: '{ float g=abs(vON.x)>abs(vON.z)?vO2.z:vO2.x; float c=floor(g*.95+.5), f=abs(fract(g*.95+.5)-.5); vec3 id=floor(vW*vec3(.06,.13,.06)); float h=hs(vec3(c,id.y,id.x+id.z*3.)); float m=abs(fract(vO2.y*2.6)-.5); totalEmissiveRadiance+=vec3(2.8,.56,.13)*step(f,.33)*step(1.25,vO2.y)*step(vO2.y,3.05)*step(.55,h)*step(abs(vON.y),.3)*(.35+.65*smoothstep(.10,.16,m))*(.35+h); }' }),
    trim: M({ roughness: .80 }, { ...V1, tri: { wall: 'rock', s: 1.7, obj: 1, tint: rgb(.60, .50, .53), bump: 1.3 } }),
    lamp: M({ roughness: .82 }, { ...V1, tri: { wall: 'rock', s: 1.2, obj: 1, tint: rgb(.58, .48, .50), bump: 1.2 }, vhead: 'varying vec3 vO2;', vert: 'vO2=position;', head: 'varying vec3 vO2;', emit: 'totalEmissiveRadiance+=vec3(5.2,1.35,.28)*smoothstep(.36,.10,vK.x)*step(1.30,vO2.y)*step(vO2.y,1.80)*(.86+.14*sin(uTime*7.+vW.z*3.)*sin(uTime*4.3+vW.x));' }),
    road: M({ roughness: .85 }, { tri: { wall: 'flag', s: 5.2, tint: rgb(.74, .58, .61), bump: 1.5 }, color: `{ float p=texture2D(uNoise,vW.xz*.043).r*.62+texture2D(uNoise,vW.xz*.17+.3).g*.38, w=smoothstep(.47,.58,p)*step(.5,vWN.y); diffuseColor.rgb*=1.-.66*w; tr=mix(tr*.86,.045,w); off*=1.-.90*w; }` }),
    wall: M({ roughness: .95 }, { tri: { wall: 'flag', s: 7.5, tint: rgb(.42, .31, .35), bump: 1.6 } }),
    lacquer: M({ roughness: .58 }, { ...V1, tri: { wall: 'planks', s: 3.4, obj: 1, tint: rgb(.62, .13, .11), bump: 1.1 }, color: `{ float g=texture2D(uNoise,vOP.xy*.12+vOP.z*.2).r*.55+texture2D(uNoise,vOP.xy*.63).g*.45; float pe=smoothstep(.55,.62,g+(1.-vK.y)*.05); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.050,.034,.036)*(.5+g),pe*.85); tr=mix(tr,1.,pe*.7); }` }),
    bronze: M({ roughness: .62, metalness: .78 }, { ...V1, tri: { wall: 'metal', s: 1.4, obj: 1, tint: rgb(1.05, .56, .25), bump: .5 }, color: `{ float g=texture2D(uNoise,vOP.xy*.33+vOP.z*.27).r*.5+texture2D(uNoise,vOP.zy*1.3).g*.5; float ve=smoothstep(.50,.66,g+(1.-vK.x)*.42); diffuseColor.rgb=mix(diffuseColor.rgb*(.55+.9*vK.y),vec3(.045,.085,.070),ve*.75); tr=mix(tr,1.1,ve*.6); }` }),
    gold: M({ color: 0x9a6a24, metalness: .9, roughness: .34, emissive: 0xff8a2c, emissiveIntensity: 1.7 }, {}),
    robe: M({ roughness: .94 }, { ...V1, tri: { wall: 'bark', s: .8, obj: 1, tint: rgb(.30, .22, .27), bump: .6 }, vhead: 'varying vec3 vO2;', vert: 'vO2=position; { float h=smoothstep(1.4,-1.7,position.y); wP.x+=h*.16*sin(uTime*1.3+position.y*2.); wP.z+=h*.12*sin(uTime*1.7+position.y*1.6+1.); }', head: 'varying vec3 vO2;', emit: '{ vec3 e=vec3(abs(vO2.x)-.115,vO2.y-3.98,vO2.z-.42); totalEmissiveRadiance+=vec3(2.6,1.0,5.2)*exp(-dot(e*vec3(1.,1.6,.45),e*vec3(1.,1.6,.45))*420.)*2.2; }' }),
    shroud: M({ roughness: .9 }, { ...V1, tri: { wall: 'bark', s: .6, obj: 1, tint: rgb(.34, .27, .33), bump: .6 }, vhead: 'varying vec3 vO2;', vert: 'vO2=position;', head: 'varying vec3 vO2;', emit: '{ vec3 e=vec3(abs(vO2.x)-.075,vO2.y-2.38,0.); totalEmissiveRadiance+=vec3(2.6,1.0,5.2)*exp(-dot(e,e)*1500.)*step(.18,vO2.z)*2.4; }' }),
    steel: M({ roughness: .40, metalness: .78 }, { ...V1, uniforms: { uGl }, tri: { wall: 'metal', s: 1.5, obj: 1, tint: rgb(.78, .74, .82), bump: .5 }, head: 'uniform sampler2D uGl;', emit: '{ vec2 q=vec2(vOP.x*.95,vOP.z/.46+.5); vec2 c=floor(vec2(q.x,0.)); float gl=texture2D(uGl,(vec2(mod(c.x*3.+5.,8.),mod(c.x*5.,8.))+vec2(fract(q.x),clamp(q.y,0.,1.)))/8.).r; totalEmissiveRadiance+=vec3(4.6,.75,.20)*gl*step(abs(vOP.z),.23)*step(.5,abs(vON.y))*step(vOP.x,2.4)*step(-4.2,vOP.x)*(.5+.5*sin(uTime*2.-vOP.x*1.3)); }' }),
    burnt: M({ roughness: .9 }, { ...V1, tri: { wall: 'rock', s: 2.2, obj: 1, tint: rgb(.34, .22, .24), bump: 1.4 }, emit: 'totalEmissiveRadiance+=vec3(4.2,.70,.14)*(smoothstep(.34,.10,vK.x)*.42+smoothstep(.030,.0,abs(texture2D(uNoise,vOP.xy*.21+vOP.z*.17).r-.5))*.40*smoothstep(.45,.62,texture2D(uNoise,vOP.zy*.09).g))*(.7+.3*sin(uTime*3.+vOP.y));' }),
    skull: M({ roughness: .55 }, { ...V1, tri: { wall: 'rock', s: 1.4, obj: 1, tint: rgb(.80, .62, .55), bump: .8 }, emit: 'totalEmissiveRadiance+=vec3(3.6,.45,.12)*smoothstep(.34,.10,vK.x)*1.4;' }),
    // hanging cloth, torn along the bottom, one column of letters
    banner: M({ roughness: .95, side: THREE.DoubleSide }, { trans: .5, uniforms: { uGl }, vhead: 'attribute float aSd; varying vec2 vU2; varying float vSd;', vert: 'vU2=uv; vSd=fract(iM[3].x*.137+iM[3].z*.071); { float h=1.-uv.y, p=vSd*20.; wP.x+=h*h*(.55*sin(uTime*.9+p+h*2.)+.22*sin(uTime*2.3+p+h*5.)); wP.z+=h*(.45*sin(uTime*1.2+p+h*4.+uv.x*2.)+.12*sin(uTime*3.1+h*9.+uv.x*4.)); }', head: 'varying vec2 vU2; varying float vSd; uniform sampler2D uGl;',
      color: `{ float n=texture2D(uNoise,vec2(vU2.x*.9+vSd,vU2.y*.35)).g, n2=texture2D(uNoise,vU2*vec2(2.,5.)+vSd).r; if(vU2.y<.05+.20*n+.05*sin(vU2.x*40.)*n2||(n2>.74&&vU2.y<.55)) discard; vec2 c=vec2((vU2.x-.5)/.62+.5,(vU2.y-.24)/.62*4.); float row=floor(c.y), id=floor(vSd*61.)+row*7.; float gl=(c.x>0.&&c.x<1.&&row>=0.&&row<4.)?texture2D(uGl,(vec2(mod(id,8.),mod(floor(id/8.)+row,8.))+vec2(c.x,fract(c.y)))/8.).r:0.; float bd=smoothstep(.02,.0,abs(abs(vU2.x-.5)-.44)-.006)+smoothstep(.01,.0,abs(vU2.y-.93)-.004); diffuseColor.rgb=mix(vec3(.30,.018,.022),vec3(.13,.010,.016),n)*(.6+.6*n2); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.030,.010,.012),clamp(gl*.95+bd*.7,0.,1.)); }` }),
  };
  A.H = { wall: one(MDL.wall, Q.wood, { at: 24, cast: false, far: [{ geo: merge([at(new THREE.BoxGeometry(6.1, 4.6, 6.1).toNonIndexed(), 0, 2.2, 0), at(new THREE.BoxGeometry(7.9, .30, 7.9).toNonIndexed(), 0, .05, 0), at(new THREE.BoxGeometry(7.9, .12, .12).toNonIndexed(), 0, 1.15, 3.9), at(new THREE.BoxGeometry(7.9, .12, .12).toNonIndexed(), 0, 1.15, -3.9), at(new THREE.BoxGeometry(.12, .12, 7.9).toNonIndexed(), 3.9, 1.15, 0), at(new THREE.BoxGeometry(.12, .12, 7.9).toNonIndexed(), -3.9, 1.15, 0)]), mat: Q.low }] }), roof: one(MDL.roof, Q.tile, { at: 26, cast: false }), rail: one(MDL.rail, Q.trim, { at: 22 }), lamp: one(MDL.lantern, Q.lamp, { at: 20 }), torii: one(MDL.torii, Q.lacquer, { at: 60 }), isle: one(MDL.isle, Q.stone, { at: 90 }), bead: MDL.bead, plinth: null,
    beam: one(merge([cbox(29, .84, .74, 0, 0, 0, .08), ...[-13.6, 13.6].map(x => cbox(.9, 1.0, .9, x, 0, 0, .08)), ...[-9, -4.4, .2, 4.8, 9.4].map(x => cbox(.34, .92, .82, x, 0, 0, .04))]), M({ roughness: .6 }, { tri: { wall: 'planks', s: 2.4, obj: 1, tint: rgb(.58, .13, .11), bump: 1.2 }, color: `{ float g=texture2D(uNoise,vOP.xy*.2+vOP.z*.3).r; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.034,.036),smoothstep(.50,.62,g)*.85); }` })) };
  // far storeys: a box and a lid with the same turned-up corners
  { const P = [], I = []; const n = 6, h = (x, z) => { const m = Math.max(Math.abs(x), Math.abs(z)), c = Math.min(Math.abs(x), Math.abs(z)) / m, t = (m - 2.5) / 2.5; return 2.25 * Math.pow(Math.max(0, 1 - t), 1.55) + 1.35 * Math.pow(t, 2.2) * Math.pow(c, 4.5); }; const T = []; for (let q = 0; q < 4; q++) for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const f = (u, v) => { const m = 2.5 + 2.5 * v, x = (u * 2 - 1) * m, a = q * Math.PI / 2, y = 4.25 + h(x, m); return V(x * Math.cos(a) + m * Math.sin(a), y, m * Math.cos(a) - x * Math.sin(a)); }; const a = f(i / n, j / 2), b = f((i + 1) / n, j / 2), c = f((i + 1) / n, (j + 1) / 2), d = f(i / n, (j + 1) / 2); T.push(a, d, c, a, c, b); }
    const g = new THREE.BufferGeometry().setFromPoints(T); g.computeVertexNormals(); A.H.low = one(merge([g, at(new THREE.BoxGeometry(6.1, 4.6, 6.1).toNonIndexed(), 0, 2.2, 0), at(new THREE.BoxGeometry(5.0, .1, 5.0).toNonIndexed(), 0, 6.6, 0), at(new THREE.BoxGeometry(9.7, .12, 9.7).toNonIndexed(), 0, 4.15, 0)]), Q.low, { cast: false }); }
  // the ring that hangs behind each of the ascended
  { const g = [new THREE.TorusGeometry(1, .030, 8, 64), new THREE.TorusGeometry(.84, .014, 6, 56)]; for (let i = 0; i < 24; i++) g.push(at(new THREE.BoxGeometry(.02, i % 3 ? .10 : .22, .02), 0, i % 3 ? .92 : 1.05, 0)); for (let i = 2; i < 26; i++) g[i].applyMatrix4(m4(0, 0, 0, 0, 0, (i - 2) / 24 * 6.2832)); for (let i = 0; i < 8; i++) g.push(at(at(new THREE.OctahedronGeometry(.075), 0, 1.0, 0), 0, 0, 0, 0, 0, i / 8 * 6.2832)); A.H.ring = merge(g); }
  A.H.cloth = new THREE.PlaneGeometry(1, 1, 8, 22); A.H.cloth.translate(0, -.5, 0); return Q;
}

// ---------- paper. aI = [letter seed, heat, burn, ambient]
const charmColour = 'vI.w>3.5?vec3(4.7,.85,4.):vI.w>2.5?vec3(.42,3.7,5.):vec3(6.,2.7,.26)';
const slipGeo = () => { const g = new THREE.PlaneGeometry(.36, 1.06, 2, 7); return g; };
let slipMat; const slips = (n) => { // charms: a border, four letters, and fire looking for a way out
  slipMat ??= new THREE.ShaderMaterial({ uniforms: { ...U, uGl: { value: TEX.glyph } }, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aI; varying vec4 vI; varying vec2 vUv; varying vec3 vW; uniform float uTime; void main(){ vUv=uv; vI=aI; vec3 p=position; float s=aI.x*40.; p.z+=.10*sin(uv.y*3.4+uTime*7.+s)*(.3+uv.y)+.05*sin(uv.x*3.+uTime*5.+s); p.x+=.03*sin(uv.y*5.+uTime*6.+s); vec4 w=modelMatrix*instanceMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec4 vI; varying vec2 vUv; varying vec3 vW; ${COMMON} uniform sampler2D uGl; void main(){ if(laserGap(vW)<0.) discard; float id=floor(vI.x*63.), n=texture2D(uNoise,vUv*vec2(.5,1.3)+vI.x).g, n2=texture2D(uNoise,vUv*vec2(1.7,3.1)+vI.x*3.).r; vec2 e=min(vUv,1.-vUv)*vec2(.36,1.06); float ed=min(e.x,e.y); float bn=vI.z*1.25; if(ed<.012*n2||n*.8+ed*1.2<bn) discard;
      vec2 q=vec2((vUv.x-.5)/.60+.5,(vUv.y-.10)/.80*4.); float row=floor(q.y); float gl=(q.x>0.&&q.x<1.&&row>=0.&&row<4.)?texture2D(uGl,(vec2(mod(id+row*5.,8.),mod(floor(id/8.)+row*3.,8.))+vec2(q.x,fract(q.y)))/8.).r:0.; float bd=smoothstep(.010,.004,abs(ed-.034));
      float ink=max(gl,bd*.8); float edge=smoothstep(.10,.0,n*.8+ed*1.2-bn)*step(.001,vI.z)+smoothstep(.030,.0,ed)*.55; vec3 pap=mix(vec3(.30,.155,.060),vec3(.40,.24,.11),n)*(uFogColor*3.2+uSunColor*.10+.10); vec3 hot=vI.w>1.5?(${charmColour}):vec3(6.5,1.25,.24); vec3 c=pap*(1.-ink*.85)+hot*(ink*(.15+.85*vI.y)+edge*(.35+.9*vI.y)+.20*vI.y); c=mix(airFog(c,vW),c,clamp(vI.y*.6,0.,.7)); gl_FragColor=vec4(laserBurn(c,vW),1.); }` });
  const g = slipGeo(), im = new THREE.InstancedMesh(g, slipMat, n), a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', a); im.userData.a = a; im.frustumCulled = false; im.layers.set(1); im.count = 0; for (let i = 0; i < n; i++) a.setX(i, (i * .6180) % 1); return im; };
// the ones that only drift. They keep clear of the road, so whatever comes down the middle is meant for you
let driftGeo; function drift(n) {
  const g = slipGeo(), q = new THREE.InstancedBufferGeometry(); q.index = g.index; q.attributes.position = g.attributes.position; q.attributes.uv = g.attributes.uv; const r = rng(8), s = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) s[i] = r(); q.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); q.instanceCount = n; const m = slips(1).material.clone(); for (const k in U) m.uniforms[k] = U[k]; m.uniforms.uGl = { value: TEX.glyph };
  m.vertexShader = `attribute vec4 aS; varying vec4 vI; varying vec2 vUv; varying vec3 vW; uniform float uTime; void main(){ vUv=uv; vI=vec4(aS.w,.22+.30*step(.8,aS.y),0.,1.); vec3 B=vec3(84.,34.,90.); float s=aS.w*40.; vec3 p=position*(.8+1.1*aS.x); p.z+=.10*sin(uv.y*3.4+uTime*3.+s); float a=uTime*(.25+.5*aS.y)+s,b=.6*sin(uTime*.7+s)+aS.z*3.; p.yz=mat2(cos(b),sin(b),-sin(b),cos(b))*p.yz; p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz; vec3 c=aS.xyz*B+vec3(1.1,-.55,.7)*uTime*(.5+aS.w)+.8*sin(uTime*vec3(.4,.6,.5)+s); c=mod(c-cameraPosition,B)-B*.5+cameraPosition; c.y=max(c.y,-6.+aS.y*3.); float ok=step(14.5,abs(c.x))+step(8.,c.y); vec4 w=vec4(c+p*min(ok,1.),1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
  const o = new THREE.Mesh(q, m); o.frustumCulled = false; o.layers.set(1); return o; }

// ---------- circles of light: under a falling hand, in front of a casting one. aI = [strength, spin, seed, colour 0 red / 1 violet]
let sealMat;
function sealMesh(n) { // [strength, spin, seed, violet] per circle
  sealMat ??= Glow(`vec2 p=(vUv-.5)*2.; float r=length(p),a=atan(p.y,p.x)/6.2832+.5,sp=vI.y; float l=smoothstep(.016,0.,abs(r-.97))+smoothstep(.007,0.,abs(r-.90))+smoothstep(.012,0.,abs(r-.64))+smoothstep(.006,0.,abs(r-.58))+smoothstep(.012,0.,abs(r-.24)); float a2=fract(a+sp*.05),a3=fract(a-sp*.08+1.); float k=floor(a2*16.),id=mod(k*7.+floor(vI.z*50.),64.); vec2 g=vec2(fract(a2*16.),(r-.67)/.20);
    if(g.y>0.&&g.y<1.) l+=texture2D(uGl,(vec2(mod(id,8.),floor(id/8.))+vec2(clamp((g.x-.5)*1.25+.5,0.,1.),g.y))/8.).r*1.1; float st=abs(fract(a3*8.)-.5)*r*.785; if(r<.58&&r>.24) l+=smoothstep(.014,.0,abs(st-.34*(.58-r)))+smoothstep(.010,.0,abs(fract(a3*8.+.5)-.5)*r*.785)*.6; l+=smoothstep(.09,.0,r)*.8+smoothstep(.02,.0,abs(length(p*vec2(1.,2.2))-.17));
    float fi=smoothstep(1.,.2,r)*.10+smoothstep(.98,.90,r)*smoothstep(.3,1.,r)*.14; c=vec4((vI.w>1.5?(${charmColour}):mix(vec3(5.2,.85,.20),vec3(2.0,.55,5.0),vI.w))*(l*1.25+fi)*vI.x*(.75+.35*texture2D(uNoise,p*.2+uTime*.05).g)*step(r,1.),1.);`, { head: 'uniform sampler2D uGl;', uniforms: { uGl: { value: TEX.glyph } } });
  const g = new THREE.PlaneGeometry(1, 1), im = new THREE.InstancedMesh(g, sealMat, n), a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('aI', a); im.userData.a = a; im.frustumCulled = false; im.renderOrder = 6; im.layers.set(1); return im; }

// ---------- orbs of nothing
let orbMat; const orbGlow = () => { orbMat ??= Glow(`vec2 p=(vUv-.5)*2.; float r=length(p),a=atan(p.y,p.x); float n=texture2D(uNoise,vec2(a*.3183,r*.35-uTime*.35)).r*.6+texture2D(uNoise,vec2(a*.6366+.3,r*.7-uTime*.6)).g*.4; float co=smoothstep(.40,.47,r)*exp(-(r-.45)*(5.+n*7.))*(.4+1.6*n); float ri=smoothstep(.05,.0,abs(r-.45))*1.6; c=vec4(vec3(1.05,.27,3.1)*(co*1.35+ri*.9),1.); c.rgb*=smoothstep(1.,.75,r);`, { vert: 'vec3 c0=im[3].xyz; float sz=length(im[0].xyz); w=vec4(c0+(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*position.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*position.y)*sz,1.);' }); return orbMat; };
function orb(R) { const co = mk(A.H.ball ??= new THREE.SphereGeometry(1, 24, 16), MAT.voidCore ??= M({ color: 0x020104, roughness: .12 }), false), gl = new THREE.Mesh(A.H.quad ??= new THREE.PlaneGeometry(1, 1), orbGlow()); co.scale.setScalar(R); gl.scale.setScalar(R * 4.4); gl.layers.set(1); gl.renderOrder = 6; const r1 = mk(A.H.band ??= merge([new THREE.TorusGeometry(1.35, .035, 6, 48), ...[0, 1, 2, 3, 4, 5].map(i => at(at(new THREE.BoxGeometry(.05, .16, .09), 0, 1.35, 0), 0, 0, 0, 0, 0, i * 1.0472))]), Q.gold, false), r2 = mk(A.H.band, Q.gold, false); r1.scale.setScalar(R); r2.scale.setScalar(R * .86); return Object.assign(grp(co, gl, r1, r2), { r1, r2 }); }

// Immortals and rail sentries draw a fan of charms down to the flight plane.
class Caster {
  constructor(S, o) {
    Object.assign(this, o);
    this.ready = 0;
    this.last = -Infinity;
    this.ry = 0;
    const g = this.g = new THREE.Group();
    this.body = mk(MDL[o.ground ? 'corpse' : 'immortal'], o.ground ? Q.shroud : Q.robe);
    this.ring = mk(A.H.ring, Q.gold, false);
    this.ring.position.set(0, o.ground ? 2.25 : 4.15, -.35);
    g.add(this.body, this.ring);
    if (o.ground) {
      const ch = this.mark = slips(1);
      ch.count = 1;
      ch.setMatrixAt(0, m4(0, 2.30, .33, -.10, 0, 0, .48, .55, .4));
      ch.userData.a.setXYZW(0, o.ph / 7, 1, 0, 1);
      g.add(ch);
      S.own.push(ch.geometry);
    }
    g.scale.setScalar(o.ground ? 1.32 : 1);
    g.position.set(o.x, o.y, o.z);
    S.group.add(g);
    S.lods.push([this.body, this.body.geometry, LIGHT.get(this.body.geometry), 34]);
  }
  pose(t, P, power) {
    const g = this.g, ph = this.ph;
    const x = this.x + (this.ground ? 0 : .5 * Math.sin(t * .43 + ph * 2));
    const lift = this.ground ? .65 * power : .32 * Math.sin(t * .9 + ph) + .34 * power;
    g.position.set(x, this.y + lift, this.z);
    if (P) this.ry = Math.atan2(P.x - x, P.z - this.z);
    g.rotation.set(this.ground ? 0 : .10 + .05 * Math.sin(t * .8 + ph), this.ry,
      this.ground ? 0 : .06 * Math.sin(t * .6 + ph), 'YXZ');
    this.body.rotation.x = -.15 * power;
    this.ring.rotation.z = t * .35 + ph + power * 2.2;
    this.ring.scale.setScalar(.95 + power * .45);
    if (this.mark) {
      const a = this.mark.userData.a;
      a.setY(0, .95 + power);
      a.needsUpdate = true;
    }
  }
  muzzle(i, count, pattern, charge, out) {
    const fall = smooth(.35, .94, charge), dx = i - (count - 1) / 2;
    const side = dx * lerp(.92, .54, fall), reach = 1.8 + .55 * fall;
    const y = this.g.position.y + (this.ground ? 3.4 : 4.6) - dx * dx * .28;
    const sn = Math.sin(this.ry), co = Math.cos(this.ry);
    return out.set(this.g.position.x + side * co + reach * sn, lerp(y, pattern.y, fall),
      this.z - side * sn + reach * co);
  }
}
const TV = V(0, 0, 0), QA = new THREE.Quaternion(), EA = new THREE.Euler(), SA = V(1, 1, 1), MA = new THREE.Matrix4();

// Estimate a crossing once. Only the warnings look at the runner after release.
function intercept(x, z, P, speed) {
  const dx = P.x - x, dz = P.z - z;
  const k = speed * speed - P.vx ** 2 - P.vz ** 2, dot = dx * P.vx + dz * P.vz;
  return k > 1 ? (dot + Math.sqrt(dot * dot + k * (dx * dx + dz * dz))) / k : Math.hypot(dx, dz) / speed;
}

// The final pair offers opposite height dodges. Reserve the takeoff and
// landing window even when the runner changes pace during a charge.
function nearSplit(S,z){
  const u=S.route.u(z);
  // Reserve the reaction window for a charging sword formation.
  return Math.abs(u-S.route.crossingTraps.end)<4.6 ||
    (S.route.incoming && u>4 && u<33);
}

function approach(S, z, range) {
  let narrow = false, jump = false, bridge = false;
  for (const l of S.lanes) {
    if (Math.abs(z - l.z) > range + L / 2) continue;
    if (l.kind === 'bridge') bridge = true;
    if (!solid(l)) narrow = true;
    if (l.kind === 'gap' || l.kind === 'hurdle' || (l.kind === 'bridge' && l.k === l.set.skip)) jump = true;
  }
  return { narrow, jump, bridge };
}

function impact(S, p, bell, col) {
  const pos = p.toArray();
  if (bell) {
    S.events.push({ type: 'bronzeHit', x: p.x, z: p.z });
    fx.add.emit(16, { p: pos, vel: [0, 1.5, 0], vs: [4, 3.8, 4], life: .37,
      size: .065, col: [10, 4.4, .85], g: -11, stretch: .63, grow: .15 });
    fx.add.emit(5, { p: pos, spread: [.12, .12, .12], vs: [.4, .4, .4], life: .22,
      size: .72, col: [5, 1.7, .32], g: 0, grow: .12 });
  }
  fx.add.emit(bell ? 13 : 6, { p: pos, vel: [0, 1.2, 0], vs: [1.7, 1.6, 1.7],
    life: .48, size: .095, col, g: -3, grow: .22 });
}

function casters(S, list) {
  const cs = S.casters = list.map(o => new Caster(S, o)), shots = S.shots = [];
  const bells = S.bells || [], road = roadCover(S.lanes.concat({
    posts:[],walls:S.route.blocks.filter(b=>b.y>0 && b.y<1).map(b=>({
      x0:Math.min(b.x0*S.route.sign,b.x1*S.route.sign),x1:Math.max(b.x0*S.route.sign,b.x1*S.route.sign),
      z0:S.route.origin-b.b,z1:S.route.origin-b.a,h:b.y
    }))
  }));
  const im = slips(24), a = im.userData.a, gl = sealMesh(cs.length + 24);
  S.group.add(im, gl);
  S.own.push(im.geometry, gl.geometry);
  const start = V(0, 0, 0), up = V(0, 1, 0), dir = V(0, 0, 0), spin = new THREE.Quaternion();
  const speed = 14.5 + Math.min(3.5, S.d * 1.8);
  let cast = null, next = 0, sequence = 0;
  // The rendered tick precedes Player.update. Keep the segment up to the
  // first surface for the subsequent moving-body test, even on a blocked shot.
  S.hazards.push((x, y, z) => {
    const end = { x, y, z };
    for (const s of shots) {
      if (s.dead && s.block === undefined) continue;
      const u = cylinderHit(s.prev, s.pos, start, end, S.pl.height, .32);
      if (u < (s.block ?? Infinity)) return 'sealed';
    }
    return null;
  });

  function begin(t, P) {
    // One charge across the whole section. Give an unspent sentry priority
    // over a second shot from a nearby immortal.
    const can = cs.filter(c => {
      const d = P.z - c.z;
      return t >= c.ready && d > (c.ground ? 13 : 15) && d < (c.ground ? 38 : 36);
    });
    can.sort((a, b) => a.last - b.last || b.z - a.z);
    const c = can[0];
    if (!c) return;
    const bridge = approach(S, P.z - 8, 10).bridge;
    const duration = (c.ground ? 1.55 : 1.18) + (bridge ? .25 : 0);
    const forecast = P.z + clamp(P.vz, -9, 0) * (duration + .8);
    if(nearSplit(S,forecast))return;
    const route = approach(S, forecast, 3.0);
    let type = ['high', 'standard', 'low'][sequence % 3];
    if (route.jump) type = 'low';
    else if (type === 'standard' && (bridge || route.narrow)) type = sequence % 2 ? 'high' : 'low';
    cast = { c, duration, start: t, type, pattern: patterns[type], count: type === 'standard' ? 1 : 3, bridge };
    S.events.push({ type: 'invoke', x: c.x, z: c.z });
  }

  function release(t, P) {
    const { c, pattern, type, count, bridge } = cast;
    cast = null;
    c.last = t;
    c.ready = t + 2.6 - Math.min(.7, S.d * .32);
    next = t + (bridge ? .95 : .52);
    c.muzzle(0, 1, pattern, 1, TV);
    const flight = intercept(TV.x, TV.z, P, speed);
    const route = approach(S, P.z + P.vz * flight, 1.65);
    // A sprint can put the crossing on a missing span after the tell begins.
    // Abort a conflicting cast instead of changing its colour or height.
    if (P.z - c.z < 3 || flight < .40 || nearSplit(S,P.z+P.vz*flight) || (type !== 'low' && route.jump) ||
        (type === 'standard' && route.narrow)) return;
    sequence++;
    c.fired = t;
    const aimX = P.x + P.vx * flight, aimZ = P.z + P.vz * flight;
    for (let i = 0; i < count; i++) {
      c.muzzle(i, count, pattern, 1, TV);
      const side = (i - (count - 1) / 2) * (bridge ? .82 : 1.08);
      const dx = aimX - TV.x + side * Math.cos(c.ry), dz = aimZ - TV.z - side * Math.sin(c.ry);
      const scale = speed / (Math.hypot(dx, dz) || 1);
      shots.push({ type, pattern, x: TV.x, y: TV.y, z: TV.z, vx: dx * scale, vy: 0, vz: dz * scale,
        t0: t, life: Math.min(4, flight + 1.5), prev: TV.clone(), pos: TV.clone(), seed: (c.ph + .37 * i) % 1 });
    }
    S.events.push({ type: 'talis', x: c.x, z: c.z });
  }

  function moveShots(t, P) {
    let threat = null;
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i], u = t - s.t0;
      if (s.dead || u > s.life) { shots.splice(i, 1); continue; }
      s.prev.copy(s.pos);
      s.pos.set(s.x + s.vx * u, s.y, s.z + s.vz * u);
      const stone = road(s.prev, s.pos);
      let bronze = Infinity;
      for (const b of bells) bronze = Math.min(bronze, b.hit(s.prev, s.pos));
      s.block = Math.min(stone, bronze);
      if (s.block < Infinity) {
        s.dead = true;
        impact(S, TV.lerpVectors(s.prev, s.pos, s.block), bronze <= stone, s.pattern.col);
        continue;
      }
      if (!P || P.dead) continue;
      const dx = P.x - s.pos.x, dz = P.z - s.pos.z, vx = s.vx - P.vx, vz = s.vz - P.vz;
      const eta = (dx * vx + dz * vz) / (vx * vx + vz * vz || 1);
      const miss = Math.hypot(dx - vx * eta, dz - vz * eta);
      if (eta >= -.04 && eta < s.life - u && miss < 3 && (!threat || miss < threat.miss)) {
        threat = { type: s.type, x: s.pos.x, z: s.pos.z, eta, miss };
      }
    }
    return threat;
  }

  function draw(t, dt) {
    let k = 0, j = 0;
    for (const c of cs) {
      const charging = cast?.c === c;
      const u = charging ? clamp((t - cast.start) / cast.duration) : 0;
      const power = charging ? smooth(0, .88, u) : clamp(1 - (t - (c.fired ?? -1)) * 3.5);
      const strength = (c.ground ? .25 : 0) + (charging ? .5 : 0) + power * (1.2 + .28 * Math.sin(t * 16));
      if (strength > 0) {
        const scale = (c.ground ? 2.7 : 3.25) + power * 1.85;
        TV.set(c.g.position.x + Math.sin(c.ry) * 1.35, c.g.position.y + (c.ground ? 2.8 : 3.35),
          c.z + Math.cos(c.ry) * 1.35);
        gl.setMatrixAt(j, MA.compose(TV, QA.setFromEuler(EA.set(0, c.ry, 0)), SA.setScalar(scale)));
        gl.userData.a.setXYZW(j++, strength, t * 3 + power * 7, c.ph / 7, charging ? cast.pattern.id : 1);
      }
      if (!charging) continue;
      for (let i = 0; i < cast.count; i++) {
        c.muzzle(i, cast.count, cast.pattern, u, TV);
        EA.set(.14 * Math.sin(t * 3 + i), c.ry, .32 * Math.sin(t * 4 + i));
        im.setMatrixAt(k, MA.compose(TV, QA.setFromEuler(EA), SA.setScalar(.75 + power * .52)));
        a.setXYZW(k++, (i * .37 + c.ph) % 1, 1 + power, 0, cast.pattern.id);
        if (dt && Math.random() < power * .56) fx.add.emit(1, { p: TV.toArray(), spread: [.25,.24,.25],
          vel: [0, 1.2, 0], vs: [.5,.6,.5], life: .42, size: .10, col: cast.pattern.col, g: 1 });
      }
    }
    for (const s of shots) {
      if (s.dead) continue;
      dir.set(s.vx, 0, s.vz).normalize();
      QA.setFromUnitVectors(up, dir).multiply(spin.setFromAxisAngle(up, t * 9 + s.seed * 6));
      im.setMatrixAt(k, MA.compose(s.pos, QA, SA.setScalar(1.18)));
      a.setXYZW(k++, s.seed, 1.35, 0, s.pattern.id);
      // A frontal seal keeps even an edge-on strip of paper legible.
      QA.setFromEuler(EA.set(0, Math.atan2(s.vx, s.vz), 0));
      gl.setMatrixAt(j, MA.compose(s.pos, QA, SA.setScalar(.72)));
      gl.userData.a.setXYZW(j++, .95, t * 4, s.seed, s.pattern.id);
      if (dt) fx.add.emit(1, { p: s.pos.toArray(), spread: [.06,.06,.06], vel: [0, .2, 0],
        vs: [.35,.4,.35], life: .29, size: .096, col: s.pattern.col, g: .45, grow: .18 });
    }
    im.count = k;
    gl.count = j;
    im.instanceMatrix.needsUpdate = a.needsUpdate = gl.instanceMatrix.needsUpdate = gl.userData.a.needsUpdate = true;
  }

  S.afterMotion = (t, dt, pz, all) => {
    for (const b of bells) b.update(all);
    const P = S.pl;
    if (P) start.set(P.x, P.y, P.z);
    const threat = moveShots(t, P);
    const sheltered=P && S.route.has(P.z) && (P.y<-.8 || P.y>3.1 || P.launch?.fired);
    if (!P || P.dead || sheltered) cast = null;
    else if (!cast && !threat && dt && t >= next && P.best < S.z0 - 2) begin(t, P);
    for (const c of cs) {
      const power = cast?.c === c ? smooth(0, cast.duration * .88, t - cast.start) : 0;
      c.pose(t, P, power);
    }
    S.warning = sheltered ? null : cast ? { type: cast.type, x: cast.c.x, z: cast.c.z, charge: clamp((t - cast.start) / cast.duration) } : threat;
    if (cast && t - cast.start >= cast.duration) release(t, P);
    draw(t, dt);
  };
}

// ---------- the guardians beside the road. Their hands come up as you pass, and the faces only turn when you are not looking
function guardians(S, list) {
  const G = S.group, st = [], NA = 10, near = new THREE.InstancedMesh(MDL.arm, Q.arm, 60), far = new THREE.InstancedMesh(FAR.arm, Q.arm, list.length * NA + 40); for (const m of [near, far]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; G.add(m); }
  for (const o of list) { const g = new THREE.Group(), b = mk(MDL[o.body], Q.idol), h = mk(MDL[o.head], Q.face), s = o.s; h.position.set(0, 7.75, .02); g.add(b, h); g.position.set(o.x, o.y, o.z); g.rotation.y = o.ry; g.scale.setScalar(s); G.add(g); g.updateMatrixWorld(); S.lods.push([b, MDL[o.body], FAR[o.body], 34], [h, MDL[o.head], FAR[o.head], 38]); st.push({ ...o, g, h, u: 0, yaw: 0, tilt: 0, big: s > 3 }); }
  const P = V(0, 0, 0), E = new THREE.Euler(), K = new THREE.Quaternion(), S1 = V(1, 1, 1), X = new THREE.Matrix4();
  S.actors.push((t, dt, pz) => { let n = 0, f = 0; for (const o of st) {
    const dz = pz - o.z, dx = (S.px || 0) - o.x, d = Math.hypot(dx, dz), R = o.big ? 170 : 30; const w = dz > -10 && d < R ? 1 : 0; o.u += (w - o.u) * Math.min(1, dt * (o.big ? .45 : 1.1)); if (Math.abs(dz) > 240) continue;
    if (dt && S.eye && d < (o.big ? 300 : 62)) { const seen = (-dx * S.eye.x - dz * S.eye.z) / (d + .01) > .60 && !o.big; const a = Math.atan2(dx, dz) - o.ry, e = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.75, 1.75); if (!seen || o.big) { o.yaw += clamp(e - o.yaw, -dt * (o.big ? .10 : 3.2), dt * (o.big ? .10 : 3.2)); o.tilt += (((o.z * .7) % 1) * .9 - .35 - o.tilt) * Math.min(1, dt * .8); } o.h.rotation.set(d < 30 ? .16 : .05, o.yaw, o.tilt * (o.big ? .3 : 1), 'YXZ'); }
    for (let i = 0; i < NA; i++) { const sd = i % 2 ? 1 : -1, k = i >> 1, u = clamp(o.u * 1.5 - k * .12, 0, 1), e = u * u * (3 - 2 * u), a1 = .38 + k * .47 + .05 * Math.sin(t * .8 + i * 1.7 + o.z), a0 = 2.75 - k * .10; const a = lerp(a0, a1, e); P.set(sd * (1.25 + .12 * k), 6.05 - k * .28, -.95 - k * .10); E.set(lerp(-.25, .12 - .05 * k, e), lerp(sd * 1.1, 0, e), -sd * a, 'YXZ'); X.compose(P, K.setFromEuler(E), S1.setScalar(lerp(.80, 1.02 - k * .03, e))); X.premultiply(o.g.matrixWorld); if (d < 30 && n < 60) near.setMatrixAt(n++, X); else far.setMatrixAt(f++, X); }
  } near.count = n; far.count = f; near.instanceMatrix.needsUpdate = far.instanceMatrix.needsUpdate = true; });
}

const urn = () => heaven.URN();
export const heaven = {
  name: 'The Crimson Ascent', line: 'Every one of them reached heaven. Look what came back.', med: -40, sink: 7, gateBack: 6, lamp: 'lampH', glyph: [2.6, .5, .12], dust: [.60, .22, .24], phys: { g: 19.5, j: 6.75 },
  pack: { mdl: ['arhat', 'arhatM', 'headA', 'headB', 'headC', 'arm', 'immortal', 'corpse', 'roof', 'wall', 'bell', 'lantern', 'rail', 'torii', 'paifang', 'flysword', 'palmup', 'bead', 'isle', 'qilin', 'mount'], tex: ['flag', 'metal'] },
  rules: { float: ['sword', 'sword', 'bier'], pads: 'palm', traffic: ['orb'], v: [1.4, 2.6], tv: [6.5, 9], bag: ['river', 'traffic', 'breach', 'pulse', 'hurdle', 'chasm', 'river', 'crumble'], must: ['gauntlet', 'smite', 'beads'], multi: { smite: [1, 1] }, sets: { beads: 6 } },
  why: { sealed: 'Sealed', bell: 'Rung', smite: 'Blessed', orb: 'Hollowed out', bead: 'Counted', paper: 'Written over', seal: 'Burned hollow', fell: 'You did not ascend' },
  events: { invoke: [68, 0], bronzeHit: [38, .22], charge: [34, 0], talis: [34, .15], toll: [30, .5] },
  sfx: {
    invoke(v, p) {
      // The opening metallic scrape has a wider stereo image than the voice of a falling hand.
      p = clamp(p * 1.85, -.96, .96);
      this.hiss(5300, 1350, .23, .44 * v, 2, 1, .005, p);
      this.tone(710, 705, .48, .21 * v, 'sine', 1, 0, .004, p);
      this.tone(290, 1450, 1.12, .20 * v, 'triangle', 1, .04, .82, p);
      this.hiss(1200, 4900, 1.1, .29 * v, 3, 1, .93, p);
    },
    bronzeHit(v, p) {
      this.hiss(6400, 850, .105, .56 * v, 1.4, 1, .002, p);
      for (const [f, d, a] of [[317, 1.1, .28], [744, .8, .19], [1215, .58, .16], [2120, .26, .10]])
        this.tone(f, .994 * f, d, a * v, 'sine', 1, 0, .002, p);
    },
    charge(v, p) { this.tone(420, 1240, .8, .07 * v, 'sine', 2, 0, .5, p); this.hiss(2400, 5200, .8, .10 * v, 5, 1, .5, p); },
    talis(v, p) { for (let i = 0; i < 4; i++) { this.hiss(3600 - i * 300, 1200, .10, .26 * v, 1.6, 1, .004, p, i * .07); } this.tone(1480, 1460, .9, .05 * v, 'sine', 2, 0, .003, p); this.tone(2218, 2190, .7, .03 * v, 'sine', 2, .02, .003, p); },
    toll(v, p) { for (const [r, g, d] of [[.5, .5, 5], [1, .42, 4], [1.19, .26, 3.2], [1.5, .18, 2.6], [2.0, .20, 2.2], [2.74, .10, 1.4], [3.9, .06, .8]]) this.tone(104 * r, 103.6 * r, d, g * v * .8, 'sine', 2, 0, .004, p); this.hiss(1800, 600, .12, .35 * v, 1, 2, .002, p); },
    chant() { const c = this.c; if (!c) return; const t = c.currentTime + .05, D = 9; for (const [f0, q] of [[58.3, 0], [58.7, .4], [87.3, -.4], [116.9, .2]]) { const o = c.createOscillator(), a = c.createGain(), lf = c.createOscillator(), lg = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.setValueAtTime(f0 * 1.06, t + 3.1); o.frequency.setValueAtTime(f0, t + 4.4); o.frequency.linearRampToValueAtTime(f0 * .92, t + D); lf.frequency.value = 6.1; lg.gain.value = f0 * .012; lf.connect(lg).connect(o.frequency); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(.22, t + 1.2); for (let i = 0; i < 12; i++) a.gain.setTargetAtTime(i % 2 ? .10 : .22, t + 1.4 + i * .55, .07); a.gain.setTargetAtTime(0, t + D - 1.4, .4); const G = this.bus(q, 2); for (const [ff, qq, gg] of [[340, 6, 1], [760, 9, .55], [2300, 12, .10]]) { const F = c.createBiquadFilter(), g = c.createGain(); F.type = 'bandpass'; F.frequency.setValueAtTime(ff, t); F.frequency.linearRampToValueAtTime(ff * 1.35, t + 4); F.frequency.linearRampToValueAtTime(ff * .9, t + D); F.Q.value = qq; g.gain.value = gg; o.connect(F).connect(g).connect(a); } a.connect(G); o.start(t); lf.start(t); o.stop(t + D + .5); lf.stop(t + D + .5); } this.toll(.35, 0); },
  },
  sound: { call: 36, root: 43.65, air: [230, .16, 2600, .020], floor: (s, k, v, j) => { s.tone(240 * j, 120, .07, .22 * v, 'triangle', 1); s.hiss(1700 * j, 700, .05, .18 * v, .9, 1); s.tone(72, 44, .10, .30 * v); s.hiss(5200, 2600, .09, .03 * v, 3, 1); } },
  wx: { v: [.7, .9, .5], size: .026, st: 0, col: [3.4, .75, .22, .9], n: 900, mode: 0 },
  env: () => ({ sun: V(.10, .42, -.90).normalize(), sunCol: rgb(1.0, .36, .28), sunI: 4.6, zen: rgb(.020, .0035, .010), hor: rgb(.30, .028, .040), glow: rgb(2.3, .27, .17), fog: [.0098, .030, -2, .985], fogCol: rgb(.080, .0082, .020), fogSun: rgb(.52, .046, .040), hemi: [rgb(.62, .27, .40), rgb(.22, .09, .14), 1.9], fill: [1.55, 1.15, 1.30], envI: 1.8, gobo: [0, .02, .003], exposure: 1.22, wind: [.4, .2], grade: [rgb(1.03, .97, 1.0), 1.14, 1.0], rays: .42, vol: .50, flame: EMBER }),
  sky: `vec3 world(vec3 r){ float y=r.y; vec3 c0=normalize(vec3(.07,.40,-.91)),a,b; frame(c0,a,b); vec2 q=vec2(dot(r,a),dot(r,b)); if(dot(r,c0)<0.) q=normalize(q+1e-4)*(2.-length(q)); float e=length(q),an=atan(q.y,q.x); vec3 col=mix(hor,zen,pow(smoothstep(-.02,.90,y),.55)); col+=glow*(.62*exp(-e*3.0)+.20*exp(-e*1.2));
    float sw=an+1.35/(e+.30)+uTime*.014,lr=log(e+.07); float n=tn(vec2(sw*.3183,lr*.30-uTime*.0030))*.50+tn(vec2(sw*.6366+.3,lr*.72-uTime*.0052))*.30+tg(vec2(sw*1.2732,lr*1.6-uTime*.007))*.20; vec2 p=r.xz/(max(y,0.)+.16); float n2=cl(p*.8+vec2(cl(p*.5)*.6,0.)); n=mix(n,n2,smoothstep(.55,1.3,e)); float rd=1.-abs(n*2.-1.)*1.5;
    col=mix(col,vec3(.020,.0035,.010),smoothstep(.44,.70,n)*.80*smoothstep(.02,.20,y)); col+=glow*pow(smoothstep(.62,1.,rd),2.5)*.50*exp(-e*1.5)*smoothstep(.0,.2,y); float s=max(swim(p*.9,1.,1.6),swim(p*1.1+vec2(.5,1.2),5.,1.2)*.8); col*=1.-s*.55*smoothstep(.03,.14,y); return mix(col,air(r),exp(-max(y,0.)*5.4)*.975); }`,

  // ---- things to stand on
  P: {
    sword() { const m = mk(MDL.flysword, Q.steel); m.position.set(1.10, -.10, 0); return { o: grp(m), hw: 3.75, hd: .66, y: 0, hover: .8, face: 1, up(p, t, dt, near) { if (near && dt && Math.random() < .35) fx.add.emit(1, { p: [p.x - Math.sign(p.lane.v) * 4.5, -.05, p.z], spread: [.5, .05, .3], vel: [0, 0, 0], vs: [.2, .2, .2], life: .9, size: .07, col: [5, .9, .25], g: .3 }); p.o.rotation.x = .05 * Math.sin(t * 1.3 + p.ph); return 0; } }; },
    bier() { const m = mk(MDL.coffin, Q.stone); m.position.y = .05; m.rotation.y = Math.random() < .5 ? 0 : Math.PI; return { o: grp(m), hw: 1.95, hd: 1.0, y: .12, hover: .5 }; },
    palm(r) { const m = mk(MDL.palmup, Q.stone); m.position.set(0, .06, 0); m.rotation.y = r.range(-.25, .25); return { o: grp(m), hw: 1.15, hd: 1.25, y: 0, sink: 1.15 }; },
  },
  // ---- things that cross the road
  H: { orb() { const o = orb(.92); o.position.y = 1.12; return { o: grp(o), hw: .98, hd: .95, h: 2.15, hover: 1.4, up(p, t, dt, near) { o.r1.rotation.set(t * .9 + p.ph, t * .7, 0); o.r2.rotation.set(1.2 + t * .5, p.ph + t * 1.1, t * .4); if (near && dt && Math.random() < .6) fx.add.emit(1, { p: [p.x, 1.1, p.z], spread: [.6, .6, .5], vel: [-Math.sign(p.lane.v) * 1.2, .2, 0], vs: [.4, .5, .4], life: 1.0, size: .16, col: [.9, .28, 2.2], g: .2, grow: .3 }); return 0; } }; } },
  gap: (traffic, d) => traffic ? [7.5, 13] : [2.2, 4.0 + d * .6],
  pulse: { col: VOID, h: 8.5, cause: 'seal', base: () => A.H.sigil ??= asset([{ geo: at(new THREE.CylinderGeometry(1.02, 1.08, .07, 32), 0, .0, 0), mat: M({ roughness: .8 }, { tri: { wall: 'rock', s: 1.4, obj: 1, tint: rgb(.40, .30, .36), bump: 1 }, uniforms: { uGl: { value: TEX.glyph } }, head: 'uniform sampler2D uGl;', emit: '{ vec2 p=vOP.xz/1.02; float r=length(p),a=atan(p.y,p.x)/6.2832+.5; float l=smoothstep(.03,.0,abs(r-.90))+smoothstep(.02,.0,abs(r-.60)); float k=floor(a*10.); vec2 g=vec2(fract(a*10.),(r-.62)/.26); if(g.y>0.&&g.y<1.) l+=texture2D(uGl,(vec2(mod(k*3.,8.),mod(k,8.))+g)/8.).r; totalEmissiveRadiance+=vec3(1.1,.30,2.6)*l*step(.5,vON.y)*.55; }' }) }]) },
  hurdle(S, l, sc, y) { sc.add(A.H.beam, m4(0, y + .02, l.z, 0, 0, S.r.range(-.006, .006))); },
  tile: () => Q.trimT ??= M({ roughness: .85 }, { vao: 1, tri: { wall: 'rock', s: 2, obj: 1, tint: rgb(.60, .46, .50), bump: 1.4 } }),
  span: (S, l, r) => mk(r.pick(A.bridge), Q.spanM ??= M({ roughness: .9 }, { vao: 1, tri: { wall: 'rock', s: 2.2, tint: rgb(.56, .42, .46), bump: 1.4 } })),
  blade: { kind: 'bell', sound: 'toll', make(S, g) { const b = mk(MDL.bell, Q.bronze); b.scale.setScalar(1.24); b.position.y = .12; g.add(b); (S.bells ??= []).push(bellCover(b)); S.lods.push([b, MDL.bell, FAR.bell, 26]); return { len: 5.6, hw: 1.86 }; }, top: (S, r) => { const h = mk(MDL.palmup, Q.above ??= Titan({ color: 0x3a2024, haze: [.0, 1.02, 88], rim: .30, tile: .16, bump: 2 }), false); h.scale.setScalar(4.2); h.rotation.set(Math.PI, r.range(-.5, .5), 0); return grp(h); } },
  // a dragon made of nothing but charms, with somebody's face at the front
  breach: { cause: 'paper', col: [1.6, .5, .3], emit: (x, k, l) => fx.add.emit(Math.ceil(5 * k), { p: [x, .1, l.z], spread: [.8, .1, .8], vel: [0, 3.2 * k, 0], vs: [2, 2, 2], life: 1.1, size: .07, col: [6, 1.2, .3], g: -6 }), make(S) { const n = 620, im = slips(n), a = im.userData.a, r = S.r, R = 5.4, up = V(0, 0, 1); for (let i = 0; i < n; i++) { const u = i / n * 3.86, th = r() * 6.283, w = .84 * Math.min(1, .16 + (i / n) * 3.2), rr = R + Math.cos(th) * w, z = Math.sin(th) * w; EA.set(r.range(-.4, .4) + th, r.range(-.5, .5), u + r.range(-.35, .35), 'ZXY'); im.setMatrixAt(i, MA.compose(V(Math.cos(u) * rr, Math.sin(u) * rr, z), QA.setFromEuler(EA), V(1.15, .86, 1))); a.setXYZW(i, r(), r() < .10 ? .9 : .08 + .10 * r(), 0, 0); } im.count = n; S.own.push(im.geometry); const h = mk(MDL.headB, Q.face), hg = grp(h); h.scale.setScalar(.62); h.position.y = -.75; h.rotation.y = 0; hg.position.set(Math.cos(4.0) * R, Math.sin(4.0) * R, 0); hg.rotation.set(0, 0, 4.0 + Math.PI); h.rotation.set(-Math.PI / 2 + .2, 0, 0); return grp(im, hg); } },
  // ---- lanes of its own
  lanes: {
    smite: { solid: 1, make(S, l) { // a hand the size of a house comes down where the circle is
      const T = 4.4 - Math.min(.8, S.d * .25), hd = mk(MDL.palmup, Q.burnt), g = grp(hd), se = sealMesh(1); hd.scale.setScalar(2.75); hd.rotation.set(Math.PI, 0, 0); hd.position.set(0, .35, 1.1); se.setMatrixAt(0, m4(0, 0, 0, -Math.PI / 2, 0, 0, 8.2)); S.group.add(g, se); S.own.push(se.geometry); g.position.z = se.position.z = l.z; let was = -1; const at0 = n => { const q = rng(n * 53 + l.i * 17); return q.pick([-7.2, -2.4, 2.4, 7.2]); };
      l.up = (t, dt, near, pz) => { const k = (t + l.ph) / T, n = Math.floor(k), f = (k - n) * T; if (n !== was) { was = n; l.cx = at0(n); if (near && dt && S.pl && Math.abs(S.pl.z - l.z) < 13 && S.r() < .6) l.cx = clamp(Math.round((S.pl.x + 7.2) / 4.8) * 4.8 - 7.2, -7.2, 7.2); } const wn = smooth(.2, 1.5, f), dn = f < 1.62 ? 0 : f < 1.80 ? Math.pow((f - 1.62) / .18, 2) : f < 2.65 ? 1 : 1 - smooth(2.65, 3.9, f); l.down = dn > .93; g.visible = f > 1.2 && dn > 0 || (f > 1.0 && f < 1.62) || (f > 2.6 && f < 3.95); const y = lerp(34, .05, dn); g.position.set(l.cx, y, l.z); se.position.set(l.cx, .05, l.z); se.userData.a.setXYZW(0, f < 2.7 ? wn * (1.1 + .5 * Math.sin(t * 18) * smooth(1, 1.6, f)) : Math.max(0, 1 - (f - 2.7) * 2.4), t * 6, l.i * .13 % 1, 0); se.userData.a.needsUpdate = true;
        if (near && dt) { if (l.pf < .2 && f >= .2) S.events.push({ type: 'charge', x: l.cx, z: l.z }); if (l.down && !l.wd) { S.events.push({ type: 'slam', x: l.cx, z: l.z }); for (let i = 0; i < 9; i++) fx.soft.emit(5, { p: [l.cx + (i - 4) * .8, .1, l.z], spread: [.8, .1, 1.6], vel: [(i - 4) * .5, 1.8, 0], vs: [2.6, 1.6, 3.2], life: 1.3, size: .8, col: heaven.dust, g: -2.5, drag: 1.5, grow: 2.8 }); fx.add.emit(40, { p: [l.cx, .3, l.z], spread: [3, .1, 2.2], vel: [0, 3, 0], vs: [6, 3, 5], life: 1, size: .07, col: [7, 1.4, .3], g: -7, stretch: .12 }); } } l.wd = l.down; l.pf = f; l.warm = f > .3 && f < 2.7; };
      l.hit = (x, y, z) => l.down && Math.abs(x - l.cx) < 3.25 && Math.abs(z - l.z) < 2.35 && y < 2.6 ? 'smite' : null; } },
  },
  sets: {
    beads: { solid: 1, make(S, s) { // a rosary, rolled down the road by something that has lost count. Slip between the beads
      const r = S.r, z1 = -(s.i0 + s.n - .5) * L, z0 = -(s.i0 - .4) * L, len = z0 - z1, v = 4.6 + S.d * .5, R = 1.0, gap = 11.5 - S.d, K = 3, PX = 3.5; s.items = []; const rope = Q.cord ??= M({ color: 0x2a1512, roughness: .9 }); for (let k = 0; k < K; k++) { const g = new THREE.Group(), b = []; for (let i = 0; i < 8; i++) { const m = mk(MDL.bead, Q.skull), q = grp(m); m.scale.setScalar(R / 1.1); m.rotation.set(0, 0, Math.PI / 2); q.position.x = (i - 3.5) * PX; g.add(q); b.push(q); S.lods.push([m, MDL.bead, FAR.bead, 20]); } const c = mk(A.H.cord ??= at(new THREE.CylinderGeometry(.075, .075, 30, 8), 0, 0, 0, 0, 0, Math.PI / 2), rope); g.add(c); S.group.add(g); s.items.push({ g, b, k }); } const per = K * gap;
      s.up = (t, dt, pz) => { for (const p of s.items) { const n = Math.floor((t * v + p.k * gap) / per), u = (t * v + p.k * gap) - n * per; if (n !== p.n) { p.n = n; const q = rng(n * 41 + p.k * 7 + s.i0); p.x = q.range(-1.75, 1.75); p.miss = q.int(1, 6); } p.z = z1 + u; const fall = Math.max(0, 1 - u / 3), y = R + 12 * fall * fall, sink = smooth(len - .9, len + 1, u) * 2.6; p.live = u > 2.2 && u < len - .8; p.g.visible = u < len + 1.2; p.g.position.set(p.x, y - sink, p.z); p.y = y; p.b.forEach((b, i) => { b.rotation.x = u / R + i; b.visible = i !== p.miss; }); if (dt && Math.abs(p.z - pz) < 22) { if (p.pu < 3 && u >= 3) { S.events.push({ type: 'thud', x: p.x, z: p.z }); } if (Math.random() < .4) dust(p.x + (Math.random() - .5) * 22, 0, p.z, heaven.dust, .1); } p.pu = u; } };
      const hit = (x, y, z) => { for (const p of s.items) if (p.live && Math.abs(p.z - z) < R + .20 && y < p.y + R - .2) { const q = (x - p.x) / PX + 3.5, i = Math.round(q); if (i >= 0 && i < 8 && i !== p.miss) { const dx = (q - i) * PX, dz = p.z - z; if (Math.hypot(dx, dz) < R + .20) return 'bead'; } if (y < R + .1 && y + 1.7 > R - .1 && Math.abs(dz2(p, z)) < .2 && i === p.miss && false) return 'bead'; } return null; }; const dz2 = (p, z) => p.z - z; for (const l of s.lanes) l.hit = hit; } },
  },

  // ---- the road, and what holds it up
  *ground(S, sc, { own, r, z0, z1 }) {
    mats(); const G = S.group; let i = S.s0 - 5; const end = S.end + 5, open = i => { const l = S.lane(i); return l && !solid(l); };
    while (i <= end) { if (open(i)) { i++; continue; } let j = i; while (j < end && !open(j + 1)) j++; const n = j - i + 1, zc = -(i + j) / 2 * L, len = n * L + (S.lane(i - 1) ? 0 : 0); const top = mk(own(new THREE.BoxGeometry(29.4, 1.1, len + .5)), Q.road); top.position.set(0, -.55, zc); const b = mk(own(new THREE.BoxGeometry(27.6, 52, len - .4)), Q.wall); b.position.set(0, -27, zc); const c = mk(own(new THREE.BoxGeometry(30.4, .5, len + 1.1)), Q.wall); c.position.set(0, -1.35, zc); G.add(top, b, c); for (let q = i; q <= j; q++) { if ((q - i) % 3 === 1) for (const s of [-1, 1]) { const u = mk(A.H.butt ??= merge([cbox(1.5, 46, 1.6, 0, -24.5, 0, .1), cbox(2.0, .7, 2.1, 0, -2.0, 0, .1)]), Q.wall); u.position.set(s * 14.3, 0, -q * L); G.add(u); } } i = j + 1; yield; }
    const LA = []; for (let q = S.s0 - 5; q <= S.end + 4; q++) { if (open(q)) continue; for (const s of [-1, 1]) { sc.add(A.H.rail, m4(s * 13.95, 0, -q * L, 0, s > 0 ? 0 : Math.PI, 0)); if ((q + (s > 0 ? 1 : 0)) % 3 === 0) { const z = -q * L + (s > 0 ? -1.62 : 1.62); sc.add(A.H.lamp, m4(s * 13.95, 1.10, z, 0, r() * .2, 0, .92)); S.lampPts.push([s * 13.5, 2.5, z, .85]); LA.push([s * 13.95, 2.53, z]); } } } S.LA = LA;
  },
  blocks: ['lampH', 'corpseH', 'corpseH', 'headH', 'graveH', 'urnH'],
  prop(S, sc, k, x, z, l, r, tint, gy) {
    const post = (rad, h) => l && l.posts.push({ x, z, r: rad, h });
    if (k === 'lampH') { sc.add(A.H.lamp, m4(x, 0, z, 0, r.range(-.2, .2), 0, 1.12)); S.lampPts.push([x, 1.75, z + .5, .95]); (S.LA ||= []).push([x, 1.75, z]); post(.62, 2.6); }
    else if (k === 'corpseH') { const o = mk(MDL.corpse, Q.shroud), f = mk(FAR.corpse, Q.shroud), g = grp(o, f); g.position.set(x, 0, z); g.rotation.y = r.range(-.6, .6); S.group.add(g); S.watchers.push({ g, o, f }); const c = slips(1); c.count = 1; c.setMatrixAt(0, m4(0, 2.30, .33, -.10, 0, 0, .40, .46, .4)); c.userData.a.setXYZW(0, r(), .12, 0, 0); g.add(c); S.own.push(c.geometry); post(.55, 3); }
    else if (k === 'headH') { const m = mk(MDL[r.pick(['headA', 'headC'])], Q.face), s = r.range(.62, .80); m.scale.setScalar(s); m.position.set(x, .22, z); m.rotation.set(r.range(-1.1, -.5), r.range(-.6, .6), r.range(-.7, .7)); S.group.add(m); post(1.0, 1.9); }
    else if (k === 'graveH') { const as = A.H.grv ??= A.graves.map(g => asset([{ geo: g, mat: Q.trim }])); for (let i = 0; i < 3; i++) { const gx = x + (i - 1) * 1.25, gz = z + r.range(-.4, .4); sc.add(r.pick(as), m4(gx, 0, gz, r.range(-.1, .1), r.range(-.3, .3), r.range(-.12, .12), r.range(.85, 1.15)), tint); if (l) l.posts.push({ x: gx, z: gz, r: .52, h: 1.5 }); } }
    else { sc.add(urn(), m4(x, 0, z, 0, r() * 6, 0, 1.05), tint); S.flamePts.push([x, 1.30, z, .80]); post(.82, 1.6); }
  },
  URN: () => A.H.urn ??= asset([{ geo: merge([at(new THREE.LatheGeometry([[.0, .42], [.34, .44], [.62, .62], [.74, .92], [.70, 1.18], [.62, 1.26], [.80, 1.36], [.80, 1.46], [.58, 1.46], [.52, 1.20], [0, 1.10]].map(p => new THREE.Vector2(...p)), 28)), ...[0, 1, 2].map(i => at(new THREE.CylinderGeometry(.10, .07, .58, 8), Math.cos(i * 2.094) * .46, .26, Math.sin(i * 2.094) * .46, 0, 0, .0)), ...[-1, 1].map(s => at(new THREE.TorusGeometry(.17, .045, 6, 16), s * .80, 1.58, 0, 0, 0, 0))]), mat: Q.bronzeP ??= M({ roughness: .6, metalness: .75 }, { tri: { wall: 'metal', s: 1.2, obj: 1, tint: rgb(.62, .34, .17), bump: .5 }, color: '{ float g=texture2D(uNoise,vOP.xy*.6+vOP.z*.4).r; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.04,.075,.062),smoothstep(.48,.64,g)*.7); }' }) }, { geo: at(new THREE.CircleGeometry(.56, 20), 0, 1.30, 0, -Math.PI / 2), mat: MAT.coal }]),
  gate(S, gz) { const g = mk(MDL.paifang, Q.stone); g.position.set(0, -.4, gz); S.group.add(g); return { hw: 10.2, fw: 23, fh: 23, sink: 1.2 }; },

  // ---- everything above, beside and far below
  *scenery(S, sc, H, X0, abyss) {
    const r = S.r, { z0, z1 } = S, G = S.group, zk = k => lerp(z0, z1, k), tint = (a, b) => rgb(r.range(a, b), r.range(a, b) * .97, r.range(a, b));
    const finder = gap => { const used = []; return (k, n = 0, spacing = gap) => { const c = Math.round(S.s0 + k * (S.end - S.s0)); for (let q = 0; q < 14; q++) for (const i of [c + q, c - q]) { let ok = i > S.s0 + 1 && i < S.end - 3; for (let j = -n; j <= n; j++) { const l = S.lane(i + j); if (!l || !solid(l) || l.kind === 'smite' || l.kind === 'beads') ok = false; } if (ok && !used.some(u => Math.abs(u - i) < spacing)) { used.push(i); return -i * L; } } return null; }; }, quiet = finder(4), qPole = finder(3), qCast = finder(3);
    const tower = (x, y, z, s, n, ry, lo) => { const t = tint(.7, 1.05); for (let i = 0; i < n; i++) { if (lo) sc.add(A.H.low, m4(x, y, z, 0, ry, 0, s), t); else { sc.add(A.H.wall, m4(x, y, z, 0, ry, 0, s), t); sc.add(A.H.roof, m4(x, y + 4.35 * s, z, 0, ry, 0, s), t); } y += (lo ? 6.7 : 7.05) * s; s *= .90; } sc.add(A.H.pin ??= one(at(new THREE.ConeGeometry(.55, 7, 8), 0, 3.0, 0), Q.low, { cast: false }), m4(x, y - .3 * s, z, 0, 0, 0, s), t); return y; };
    // statues first: they own the roadside
    const list = [], heads = ['headA', 'headC', 'headB', 'headA', 'headA', 'headC']; let side = r.sign(); const plinth = A.H.pl ??= merge([cbox(10.4, 60, 10.0, 0, -30.4, .2, .2), cbox(11.4, 1.1, 11.0, 0, -.55, .2, .15), cbox(11.0, .7, 10.6, 0, -2.6, .2, .12)]);
    for (let k = .02, i = 0; k < .97; k += .068, i++) { const s = r.range(1.0, 1.22), x = side * (15.4 + 4.75 * s), z = zk(k) - 3; list.push({ x, y: -.1, z, s, ry: -side * r.range(.85, 1.15), body: i % 4 === 2 ? 'arhatM' : 'arhat', head: heads[i % 6] }); const fx0 = x + Math.sin(-side * 1.0) * 5.4 * s, fz0 = z + Math.cos(1.0) * 5.4 * s; sc.add(urn(), m4(fx0, -.1, fz0, 0, r() * 6, 0, 1.25)); S.flamePts.push([fx0, 1.42, fz0, 1.05]); const p = mk(plinth, Q.wall); p.position.set(x, -.1, z); p.rotation.y = -side * 1.0; p.scale.set(s, 1, s); G.add(p); side = -side; } yield;
    list.push({ x: -84, y: -34, z: zk(.92), s: 6.2, ry: .95, body: 'arhat', head: 'headA' }, { x: 104, y: -46, z: zk(1.45), s: 7.4, ry: -.80, body: 'arhatM', head: 'headC' }); guardians(S, list); yield;
    // the city: near towers full, the rest just silhouettes with lights on
    const T = []; const free = (x, z, d) => T.every(o => Math.hypot(o[0] - x, o[1] - z) > d) && list.every(o => Math.hypot(o.x - x, o.z - z) > 9 + 5 * o.s);
    for (let i = 0; i < 300 && T.length < 13; i++) { const s = r.range(1.7, 2.5), x = r.sign() * r.range(33, 56), z = zk(r.range(-.05, 1.12)); if (!free(x, z, 21)) continue; T.push([x, z]); tower(x, r.range(-44, -26), z, s, r.int(6, 9), r.range(-.15, .15)); } yield;
    for (let i = 0; i < 700 && T.length < 78; i++) { const f = r(), x = r.sign() * lerp(62, 250, f), z = lerp(z0 + 10, z1 - 330, r()); if (Math.abs(x) < 85 && z < z1 - 40 && z > z1 - 330 && r() < .6) continue; if (!free(x, z, 20 + f * 12)) continue; const s = r.range(2.2, 4.6) * (1 + f * .5); T.push([x, z]); tower(x, -r.range(50, 80), z, s, r.int(6, 11), r.range(-.3, .3), 1); } yield;
    // walkways between them, and chains that hold the higher parts up
    const WK = []; for (let i = 0; i < 30; i++) { const a = r.pick(T), b = T.filter(o => o !== a && Math.sign(o[0]) === Math.sign(a[0])).sort((p, q) => Math.hypot(p[0] - a[0], p[1] - a[1]) - Math.hypot(q[0] - a[0], q[1] - a[1]))[r.int(0, 2)]; if (!b) continue; const y = r.range(-14, 58), dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz); if (d > 60) continue; const n = Math.round(d / 3.4), M4 = m4((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, 0, -Math.atan2(dz, dx), 0); for (const g of [new THREE.BoxGeometry(d, 1.0, 4.4), at(new THREE.BoxGeometry(d, .26, .26), 0, 2.0, 2.1), at(new THREE.BoxGeometry(d, .26, .26), 0, 2.0, -2.1), ...Array.from({ length: n }, (_, i) => [-1, 1].map(s => at(new THREE.BoxGeometry(.26, 1.6, .26), ((i + .5) / n - .5) * d, 1.2, s * 2.1))).flat()]) WK.push(g.applyMatrix4(M4)); }
    if (WK.length) { const g = merge(WK); S.own.push(g); G.add(mk(g, Q.dim ??= M({ roughness: 1, color: 0x1c0d12 }, {}), false)); }
    G.add(chain([V(-62, 74, zk(.10)), V(46, 96, zk(.75))], 5, MAT.iron, .30), chain([V(70, 60, zk(.35)), V(-30, 120, z1 - 60)], 6, MAT.iron, .28), chain([V(-90, 110, z1 - 40), V(60, 150, z1 - 230)], 9, MAT.iron, .22)); yield;
    // gates over the road, dressed in torn cloth
    const cl = []; for (const k of [.13, .50, .80]) { const z = quiet(k); if (z === null) continue; const s = 1.46, ry = r.range(-.03, .03); sc.add(A.H.torii, m4(0, -.2, z, 0, ry, 0, s, s * r.range(.98, 1.12), s), tint(.85, 1.05)); for (const x of [-9.6, 9.6, r.range(-4, 4)]) if (r() < .85) cl.push(m4(x, 17.6 * 1.0, z + .3, 0, ry, 0, r.range(2.4, 3.2), r.range(6.5, 10.5), 1)); }
    for (let i = 0; i < 22; i++) { const [x, z] = T[r.int(0, Math.min(12, T.length - 1))]; cl.push(m4(x - Math.sign(x) * r.range(6.5, 8.5), r.range(12, 38), z + r.range(-5, 5), 0, Math.PI / 2 + r.range(-.4, .4), 0, r.range(3, 5), r.range(12, 24), 1)); }
    for (const [x, z] of [[-15.2, qPole(.16)], [15.2, qPole(.42)], [-15.2, qPole(.66)], [15.2, qPole(.88)]]) if (z) { cl.push(m4(x, 12.5, z, 0, x > 0 ? -.9 : .9, 0, 2.6, 10, 1)); sc.add(A.H.pole ??= one(merge([cbox(.34, 15, .34, 0, 5.5, 0, .04), cbox(3.4, .26, .26, 0, 12.6, 0, .04)]), A.H.beam.parts[0].mat), m4(x, 0, z - .1, 0, x > 0 ? -.9 : .9, 0)); }
    { const im = new THREE.InstancedMesh(A.H.cloth, Q.banner, cl.length); cl.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; G.add(im); } yield;
    // islands that let go of the ground, and what stands on them
    const fl = []; for (const [x, y, d, s] of [[-58, 44, -70, 1.6], [74, 66, -20, 2.1], [-110, 92, 60, 2.8], [128, 118, 130, 3.4], [-40, 126, 170, 2.6], [52, 40, 40, 1.3], [190, 74, 60, 3.0], [-210, 60, 20, 3.6]]) { const o = mk(MDL.isle, Q.isle, s < 2); o.position.set(x, y, z1 - d); o.scale.setScalar(s); o.rotation.y = r() * 6; G.add(o); fl.push([o, y, r() * 6]); } S.actors.push(t => { for (const [o, y, p] of fl) o.position.y = y + 1.8 * Math.sin(t * .16 + p); });
    // the mountain, the ring above it, the light they are all climbing toward
    const mz = z1 - 330, mx = 34, mt = mk(MDL.mount, Titan({ color: 0x1c0a10, haze: [.86, .24, 240], rim: .34, tile: .045, bump: 3, glowV: 'col+=vec3(3.2,.62,.14)*smoothstep(.22,.08,vK.x)*step(.25,fract(sin(dot(floor(vL*.22),vec3(12.98,78.2,37.7)))*4375.5))*.9;' }), false); mt.scale.setScalar(1.28); mt.position.set(mx, -58, mz); mt.frustumCulled = false; G.add(mt);
    { const arcs = []; for (const [a0, a1] of [[.15, 2.6], [2.85, 4.4], [4.62, 6.0]]) { const P = [], n = 40; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); P.push(V(Math.cos(a) * 118, 0, Math.sin(a) * 118)); } const c = new THREE.CatmullRomCurve3(P), sh = new THREE.Shape(); sh.moveTo(-5, -4); sh.lineTo(5, -6); sh.lineTo(7, 0); sh.lineTo(5, 6); sh.lineTo(-5, 4); sh.closePath(); arcs.push(new THREE.ExtrudeGeometry(sh, { steps: 44, extrudePath: c, bevelEnabled: false })); } const g = neutral(merge(arcs)); S.own.push(g); const o = mk(g, Titan({ color: 0x14060a, haze: [.42, .42, 300], rim: .55, tile: .03, bump: 3, glowV: 'float gi=smoothstep(.62,.95,dot(normalize(vec3(-vL.x,0.,-vL.z)),N)); col+=vec3(3.4,.62,.24)*gi*(.35+.65*step(.42,fract(atan(vL.z,vL.x)*11.)));' }), false); o.position.set(mx, 214, mz); o.frustumCulled = false; G.add(o); S.actors.push(t => { o.rotation.set(.20 + .03 * Math.sin(t * .07), t * .022, .10); }); }
    { const b = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), Glow(`float x=abs(vUv.x-.5)*2.; float n=texture2D(uNoise,vec2(vUv.x*.4,vUv.y*2.-uTime*.09)).r; c=vec4(vec3(4.2,.62,.34)*(exp(-x*x*90.)*1.5+exp(-x*7.)*.30*(.4+n))*smoothstep(1.,.55,vUv.y)*(.8+.2*sin(uTime*1.7)),1.);`)); b.scale.set(60, 420, 1); b.position.set(mx, 410, mz + 4); b.frustumCulled = false; b.renderOrder = 3; b.layers.set(1); G.add(b); S.own.push(b.geometry); }
    // the qilin. It is supposed to be a good omen
    const qm = Titan({ color: 0x24101a, haze: [.97, .30, 210], rim: .52, tile: .05, bump: 4, breath: .5, breathK: .05, eyes: [[67.0, 106.2, 7.2, 1.5], [67.0, 106.2, -7.2, 1.5]], eyeCol: [5.5, .9, .5], glowV: 'col+=vec3(2.6,.42,.22)*smoothstep(.30,.10,vK.x)*(.25+.75*smoothstep(40.,110.,vL.y))*(.6+.4*sin(uTime*.8+vL.x*.1));' }), ql = mk(MDL.qilin, qm, false), qx = -178, qz = z1 - 190; ql.scale.setScalar(1.55); ql.position.set(qx, -52, qz); ql.frustumCulled = false; G.add(ql); qm.uniforms.uEi.value = 1.5;
    const hr = mk(A.H.ring, Q.halo ??= new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec3 vW; ${COMMON} void main(){ gl_FragColor=vec4(vec3(3.0,.95,.32)*(.55+.45*texture2D(uNoise,vW.xy*.004+uTime*.01).r),1.); }` }), false); hr.scale.set(74, 74, 40); hr.position.set(qx + 60, 122, qz - 26); hr.frustumCulled = false; G.add(hr);
    // smoke that behaves like silk
    const silk = Q.silk ??= new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 vN,vW; varying vec2 vUv; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec3 vN,vW; varying vec2 vUv; ${COMMON} void main(){ vec3 r=normalize(vW-cameraPosition); float f=1.-abs(dot(normalize(vN),r)); float n=texture2D(uNoise,vec2(vUv.x*.5,vUv.y*.12-uTime*.02)).r; gl_FragColor=vec4(mix(vec3(.62,.16,.18),vec3(.34,.15,.62),step(.5,fract(vUv.x*.5+.3))*.6)*pow(f,1.6)*(.15+.9*n)*.55,1.); }` });
    const rb = []; for (const [x, y, z, len, R, s] of [[qx + 40, 96, qz, 190, 5, 1], [qx + 20, 70, qz + 10, 230, 6, -1], [qx + 66, 60, qz + 8, 170, 4, 1], [qx - 20, 110, qz, 200, 5, -1], [96, 60, z1 - 90, 190, 4.5, -1]]) { const o = new Tentacle(len, R, .3, silk, { nu: 46, nv: 8, cast: false }); o.mesh.layers.set(1); o.mesh.renderOrder = 3; G.add(o.mesh); S.own.push(o.geo); rb.push([o, V(x, y, z), r() * 6, s]); }
    S.actors.push((t, dt, pz, k) => { const a = Math.atan2((S.px || 0) - qx, pz - qz); ql.rotation.y = -.62 + .10 * Math.sin(t * .09) + .06 * k; hr.rotation.z = t * .03; const bl = Math.pow(Math.max(0, Math.sin(t * .31)), 80); qm.uniforms.uEi.value = 1.6 * (1 - bl); for (const [o, b, p, s] of rb) { const q = 190 / o.len; o.pose(b, V(-.5 * s, .55, .3).normalize(), V(0, -.4, s), u => q * (.012 * Math.sin(t * .22 + p + u * 5.) + .009 * Math.sin(t * .13 + u * 9.)), u => q * .014 * Math.sin(t * .17 + p * 2 + u * 4.)); } });
    // the choir in the sky: more of the ascended, much larger, not yet interested
    const im = new THREE.InstancedMesh(MDL.immortal, Titan({ color: 0x1a0b12, haze: [.62, .46, 120], rim: .42, tile: .055, bump: .45 }), 9), hal = new THREE.InstancedMesh(A.H.ring, Q.halo, 9), sp = []; for (const [x, y, d, s, ry] of [[-66, 46, -46, 9, .7], [72, 58, 10, 12, -.7], [-128, 96, 70, 19, .7], [150, 104, 90, 22, -.8], [-26, 84, 70, 9, .3], [110, 40, -70, 8, -1.1], [-104, 30, -100, 8, 1.1], [104, 170, 200, 20, -.5], [-52, 186, 230, 22, .25]]) sp.push([x, y, z1 - d, s, ry, r() * 6]); im.frustumCulled = hal.frustumCulled = false; G.add(im, hal);
    S.actors.push(t => { sp.forEach(([x, y, z, s, ry, p], i) => { const yy = y + s * .22 * Math.sin(t * .23 + p); EA.set(.12, ry + .06 * Math.sin(t * .11 + p), .05 * Math.sin(t * .17 + p)); im.setMatrixAt(i, MA.compose(TV.set(x, yy, z), QA.setFromEuler(EA), SA.setScalar(s))); hal.setMatrixAt(i, MA.compose(TV.set(x - Math.sin(ry) * s * .4, yy + 4.15 * s, z - Math.cos(ry) * s * .4), QA.setFromEuler(EA.set(0, ry, t * .06 + p)), SA.set(s * 1.05, s * 1.05, s * .6))); }); im.instanceMatrix.needsUpdate = hal.instanceMatrix.needsUpdate = true; }); yield;
    // the ones who are interested
    const cs = [], f = r.sign();
    function place(k, x, y, ground = false) {
      // Crowded rolls can lack a third open lane between perches.
      const z = qCast(k) ?? qCast(k, 0, 2);
      if (z !== null) cs.push({ x, y, z, ground, ph: r() * 6 });
    }
    // Leave the first rail empty. Keep the four elevated silhouettes and the late extra sentry.
    place(.17, f * r.range(5, 8), 3.2);
    place(.43, -f * r.range(4, 8), 3.6);
    place(.57, f * 13.65, 1.30, true);
    place(.68, f * r.range(3, 7), 3.8);
    place(.82, -f * r.range(5, 8), 3.3);
    if (S.d > .5) place(.90, -f * 13.65, 1.30, true);
    casters(S, cs);
    G.add(drift(170)); S.own.push(G.children[G.children.length - 1].geometry); G.add(flock(60, 0, 74, z1 - 60, 80, 60, 1.6, 0x120308, .2));
    S.idol = { x: mx, y: 214, z: mz, r: .12, on: () => true }; S.cues = [{ k: .05, type: 'chant' }, { k: .34, type: 'call' }, { k: .52, type: 'chant' }, { k: .86, type: 'chant' }];
    // lantern light hangs in the wet air
    { const g = Q.bloomM ??= Glow('float d=length(vUv-.5)*2.; c=vec4(vec3(1.5,.42,.11)*(exp(-d*d*9.)*.55+exp(-d*3.2)*.10)*smoothstep(1.,.6,d)*vI.x,1.);', { vert: 'vec3 c0=im[3].xyz; float sz=length(im[0].xyz); w=vec4(c0+(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*position.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*position.y)*sz,1.);' }), q = new THREE.PlaneGeometry(1, 1), l = S.LA, b = new THREE.InstancedMesh(q, g, l.length); l.forEach(([x, y, z], i) => b.setMatrixAt(i, m4(x, y, z, 0, 0, 0, 3.4))); q.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(l.length * 4).fill(1), 4)); b.frustumCulled = false; b.renderOrder = 6; b.layers.set(1); G.add(b); S.own.push(q); }
    const mm = []; for (let i = 0; i < 44; i++) mm.push([r.range(-30, 30), r.range(.6, 2.6), lerp(z0, z1 - 40, r()), r.range(12, 24), .15]); for (let i = 0; i < 60; i++) mm.push([r.range(-90, 90), r.range(-22, -5), lerp(z0 + 10, z1 - 90, r()), r.range(28, 60), .42]); for (let i = 0; i < 30; i++) mm.push([r.range(-320, 320), r.range(-20, 70), z1 - r.range(60, 300), r.range(90, 210), .30]); G.add(mist(mm)); yield;
  },
};
