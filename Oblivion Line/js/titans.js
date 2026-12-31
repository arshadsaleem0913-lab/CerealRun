// The enormous things: how they are lit through miles of air, how they move, and how they watch.
import { THREE, U, COMMON, TEX, MDL, DATA, M, Glow, m4, rng, lerp, smooth, clamp, loft, noise } from './core.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const flash = { value: 0 };          // lightning, 0..1
export const watch = { value: 0 };          // how long you have been staring at something you should not

// ---------- skin for distant giants. Haze is painted from the real sky behind them, so they sit miles deep in the air.
// haze [at the feet, at the top, height]; sway [metres, from y, to y]; eyes: local positions that glow inside a cowl
export function Titan(o) {
  const n = o.eyes?.length || 0;
  return new THREE.ShaderMaterial({
    side: o.side ?? THREE.FrontSide,
    uniforms: { ...U, uFl: flash, uBody: { value: new THREE.Color(o.color ?? 0x3a3a34) }, uHz: { value: new THREE.Vector3(...(o.haze || [.9, .5, 100])) }, uRim: { value: o.rim ?? .3 }, uTile: { value: o.tile ?? .03 }, uPose: { value: new THREE.Vector3() }, uE: { value: (o.eyes || []).map(e => new THREE.Vector4(...e)) }, uEc: { value: new THREE.Color(...(o.eyeCol || [1, 1, 1])) }, uEi: { value: 0 }, uIn: { value: 1 } },
    vertexShader: `attribute vec2 aK; varying vec3 vW,vN,vL; varying vec2 vK; uniform float uTime; uniform vec3 uPose; mat2 ro(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
      void main(){ vec3 p=position,n=normal; vL=position; vK=aK; mat4 iM=modelMatrix;
      #ifdef USE_INSTANCING
      iM=modelMatrix*instanceMatrix;
      #endif
      ${o.bow ? `{ float a=uPose.x*smoothstep(5.2,9.8,vL.y); p.yz=ro(a)*(p.yz-vec2(7.4,.1))+vec2(7.4,.1); n.yz=ro(a)*n.yz; float b=uPose.y*smoothstep(6.2,9.8,vL.y); p.xz=ro(b)*p.xz; n.xz=ro(b)*n.xz; }` : ''}
      ${o.breath ? `p+=n*${o.breath.toFixed(3)}*sin(uTime*.42+p.y*${(o.breathK ?? .03).toFixed(3)});` : ''}
      ${o.swim ? `{ float e=smoothstep(${(o.swim[3] ?? 20).toFixed(1)},${(o.swim[4] ?? -34).toFixed(1)},p.x)*.85+.15, a=p.x*${o.swim[1].toFixed(3)}+uTime*${o.swim[2].toFixed(3)}; p.z+=e*${o.swim[0].toFixed(2)}*sin(a); p.y+=e*${(o.swim[0] * .30).toFixed(2)}*sin(a*.6+1.); n.xz=ro(-e*${(o.swim[0] * o.swim[1]).toFixed(3)}*cos(a))*n.xz; }` : ''}
      ${o.sway ? `{ float k=1.-smoothstep(${o.sway[1].toFixed(1)},${o.sway[2].toFixed(1)},p.y); p.x+=k*${o.sway[0].toFixed(2)}*sin(uTime*.33+p.y*.023+p.z*.04+p.x*.02); p.z+=k*${(o.sway[0] * .7).toFixed(2)}*sin(uTime*.27+p.x*.05); }` : ''}
      vec4 w=iM*vec4(p,1.); vW=w.xyz; vN=normalize(mat3(iM)*n); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW,vN,vL; varying vec2 vK; ${COMMON} uniform float uFl,uRim,uTile,uEi,uIn; uniform vec3 uBody,uHz,uEc; uniform samplerCube uSkyCube; ${n ? `uniform vec4 uE[${n}];` : ''}
      void main(){ vec3 N=normalize(vN); vec3 q=vL*uTile; vec3 bw=pow(abs(N),vec3(3.)); bw/=bw.x+bw.y+bw.z; float h=texture2D(uNoise,q.zy).g*bw.x+texture2D(uNoise,q.xz).g*bw.y+texture2D(uNoise,q.xy*vec2(1.,.45)).g*bw.z; h=h*.65+.35*(texture2D(uNoise,q.zy*4.1).g*bw.x+texture2D(uNoise,q.xy*vec2(4.1,1.9)).g*bw.z+texture2D(uNoise,q.xz*4.1).g*bw.y);
        { vec3 dx=dFdx(vW),dy=dFdy(vW); float hx=dFdx(h),hy=dFdy(h); vec3 r1=cross(dy,N),r2=cross(N,dx); float de=dot(dx,r1); vec3 g=sign(de)*(hx*r1+hy*r2); N=normalize(abs(de)*N-g*${(o.bump ?? 3).toFixed(1)}); }
        vec3 r=normalize(vW-cameraPosition); float nv=max(dot(N,-r),0.), bl=max(dot(r,uSunDir),0.); vec3 up=airColor(normalize(vec3(r.x,.25,r.z)));
        vec3 alb=uBody*(.35+1.1*h)*(.25+.75*vK.x)*(.55+.9*vK.y); vec3 col=alb*(mix(uFogColor*.8,up*1.3+uFogColor*.6,N.y*.5+.5)*vK.x+uSunColor*.16*max(dot(N,uSunDir),0.)); col+=uSunColor*uRim*pow(1.-nv,2.6)*(.06+bl*bl)*vK.x*(.4+h);
        col+=vec3(.50,.72,.80)*uFl*(alb*1.6*(N.y*.4+.6)+pow(1.-nv,3.)*.16)*vK.x; ${o.glowV ? o.glowV : ''}
        ${n ? `float em=0.; for(int i=0;i<${n};i++){ vec3 k=(vL-uE[i].xyz)*vec3(1.,1.,.42); float d=length(k)/uE[i].w; em+=exp(-d*d*2.2)*(1.+3.*exp(-d*d*16.)); } col+=uEc*em*uEi;` : ''}
        vec3 air=mix(airColor(r),textureLod(uSkyCube,normalize(vec3(r.x,max(r.y,.02),r.z)),3.6).rgb,smoothstep(.02,.32,r.y)); float hz=uHz.x+(uHz.y-uHz.x)*smoothstep(0.,1.,clamp(vW.y/uHz.z,0.,1.)); hz+=(texture2D(uNoise,vec2(vW.x*.0011+uTime*.0016,vW.y*.0042)).r-.5)*.42*(1.-hz)+ (texture2D(uNoise,vec2(vW.x*.0031-uTime*.0021,vW.y*.0095)).g-.5)*.16; hz=clamp(hz,0.,.992); hz=mix(1.,hz,uIn);
        ${n || o.eyeThrough ? 'vec3 lit=col; ' : ''}col=mix(col,air*(1.+uFl*.8),hz); ${n ? 'col+=uEc*em*uEi*.35*(1.-hz*.5);' : ''} gl_FragColor=vec4(col,1.); }`,
  });
}

// ---------- eyes. aI = [how open, colour shift, seed, haze]
let eyeMat;
export function eyes(list, hazeCol) { // [x,y,z, nx,ny,nz, radius, colour, haze]
  eyeMat ??= new THREE.ShaderMaterial({ uniforms: { ...U, uFl: flash }, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aI; varying vec4 vI; varying vec3 vL,vG,vW,vN; void main(){ mat4 iM=modelMatrix*instanceMatrix; vec4 w=iM*vec4(position*(aI.w>0.?smoothstep(0.,.30,aI.x)*.45+.55*step(.004,aI.x):1.),1.); vL=position; vI=aI; vW=w.xyz; vec3 c=(iM*vec4(0.,0.,0.,1.)).xyz; mat3 R=mat3(normalize(iM[0].xyz),normalize(iM[1].xyz),normalize(iM[2].xyz)); vG=transpose(R)*normalize(cameraPosition-c); vN=R*position; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec4 vI; varying vec3 vL,vG,vW,vN; ${COMMON} uniform samplerCube uSkyCube; uniform float uFl;
      void main(){ if(laserGap(vW)<0.) discard; vec3 p=normalize(vL); vec2 g=vG.xy/max(vG.z,.35); g=clamp(g,-.62,.62)+.035*vec2(sin(uTime*1.7+vI.z*9.)*step(.7,fract(uTime*.37+vI.z)),cos(uTime*2.3+vI.z*5.)*step(.8,fract(uTime*.31+vI.z*2.))); vec3 G=normalize(vec3(g,1.)); vec3 a=normalize(cross(vec3(0.,1.,0.),G)),b=cross(G,a); vec2 e=vec2(dot(p,a),dot(p,b)); float d=length(e), an=atan(e.y,e.x);
        float f=texture2D(uNoise,vec2(an*.9549+vI.z,d*.6)).r*.6+texture2D(uNoise,vec2(an*2.3873,d*1.7+vI.z)).g*.5; float pu=smoothstep(.10,.085,length(e*vec2(mix(1.,3.4,step(.4,fract(vI.z*7.3))),1.))*(1.-.25*f)*.42);
        vec3 ic=mix(vec3(1.5,.62,.10),vec3(.95,1.15,.30),vI.y); vec3 iris=ic*(.35+1.5*f*f)*smoothstep(.56,.44,d)+ic*.9*smoothstep(.10,.0,abs(d-.26)); iris*=1.-pu; vec3 sc=vec3(.42,.34,.24)*(.55+.45*p.z)-vec3(.02,.20,.17)*smoothstep(.13,.0,texture2D(uNoise,p.xy*.8+vI.z).b); vec3 c=mix(max(sc,0.)*(uFogColor*1.6+uSunColor*.05+.05),iris*(1.05+.6*uFl),smoothstep(.555,.545,d));
        vec3 H=normalize(uSunDir-normalize(vW-cameraPosition)); c+=vec3(1.)*pow(max(dot(normalize(vN),H),0.),120.)*.9*vI.x;
        float o=vI.x*.80*pow(max(0.,1.-p.x*p.x*1.12),.7), y=p.y+.06*sin(p.x*4.+vI.z*20.); float lid=smoothstep(-.012,.012,abs(y)-o); vec3 sk=vec3(.030,.027,.020)*(.5+1.1*texture2D(uNoise,p.xy*.5+vI.z).g)*(uFogColor*2.2+uSunColor*.045); sk*=.35+.75*smoothstep(0.,.22,abs(y)-o); c*=.30+.70*smoothstep(0.,.16,o-abs(y)); c=mix(c,sk,lid);
        vec3 r=normalize(vW-cameraPosition); vec3 air=mix(airColor(r),textureLod(uSkyCube,normalize(vec3(r.x,max(r.y,.02),r.z)),3.6).rgb,smoothstep(.02,.32,r.y)); if(vI.w>0.) c=mix(c,air,vI.w*mix(.42+.5*smoothstep(.55,1.,length(p.xy)),.62,(1.-lid)*smoothstep(.6,.3,d))); else c=airFog(c,vW); gl_FragColor=vec4(c,1.); }` });
  const g = new THREE.SphereGeometry(1, 20, 9, 0, Math.PI * 2, 0, Math.PI * .5).rotateX(Math.PI / 2), im = new THREE.InstancedMesh(g, eyeMat, list.length), a = new Float32Array(list.length * 4), q = new THREE.Quaternion(), mx = new THREE.Matrix4();
  list.forEach(([x, y, z, nx, ny, nz, R, col, hz], i) => { mx.lookAt(V(nx, ny, nz), V(0, 0, 0), V(0, 1, 0)); q.setFromRotationMatrix(mx); im.setMatrixAt(i, new THREE.Matrix4().compose(V(x, y, z), q, V(R, R * .94, R * .62))); a.set([0, col, (i * .377) % 1, hz || 0], i * 4); });
  im.userData.ai = new THREE.InstancedBufferAttribute(a, 4); g.setAttribute('aI', im.userData.ai); im.frustumCulled = false; return im;
}
export function openEyes(im, want, dt, t) { const a = im.userData.ai; for (let i = 0; i < a.count; i++) { let w = want(i); const s = a.getZ(i), bl = Math.pow(Math.max(0, Math.sin(t * (.23 + s * .2) + s * 40)), 60); w *= 1 - bl; const c = a.getX(i); a.setX(i, c + (w - c) * Math.min(1, dt * (bl > .1 ? 14 : 1.1))); } a.needsUpdate = true; }

// ---------- tentacles: a spine integrated from curvature every frame, so they can really coil
export class Tentacle {
  constructor(len, r0, r1, mat, { nu = 40, nv = 12, ex = .85, cast = true } = {}) {
    this.len = len; this.nu = nu; this.nv = nv; const n = (nu + 1) * (nv + 1), P = this.P = new Float32Array(n * 3), N = this.N = new Float32Array(n * 3), uv = new Float32Array(n * 2), T = new Float32Array(n * 2), I = []; this.r = []; this.cs = []; let al = 0;
    for (let j = 0; j <= nv; j++) this.cs.push([Math.cos(j / nv * Math.PI * 2), Math.sin(j / nv * Math.PI * 2)]);
    for (let i = 0; i <= nu; i++) { const s = i / nu, r = lerp(r0, r1, Math.pow(s, ex)) * (i === nu ? .02 : 1); this.r.push(r); al += len / nu / Math.max(r, .05); for (let j = 0; j <= nv; j++) { const k = i * (nv + 1) + j; uv[k * 2] = j / nv * Math.max(1, Math.round(r0 * 1.2)); uv[k * 2 + 1] = s * len / (r0 * 4.2); T[k * 2] = j / nv - .5; T[k * 2 + 1] = al; } }
    const w = nv + 1; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * w + j, b = a + w; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aT', new THREE.BufferAttribute(T, 2)); const K = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { K[i * 2] = 235; K[i * 2 + 1] = 128; } g.setAttribute('aK', new THREE.BufferAttribute(K, 2, true)); g.setIndex(I);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = cast; this.mesh.receiveShadow = true; this.tip = V(0, 0, 0); this.mid = V(0, 0, 0); this.pts = Array.from({ length: nu + 1 }, () => V(0, 0, 0));
  }
  // base point, unit direction, unit "inside of the curl", curve(s) -> bend per metre toward that side, twist(s) -> sideways bend
  pose(b, d, n, curve, twist) {
    let px = b.x, py = b.y, pz = b.z, dx = d.x, dy = d.y, dz = d.z, nx = n.x, ny = n.y, nz = n.z; { const k = nx * dx + ny * dy + nz * dz; nx -= dx * k; ny -= dy * k; nz -= dz * k; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; }
    const ds = this.len / this.nu, { P, N, nv, cs } = this; let k = 0;
    for (let i = 0; i <= this.nu; i++) {
      const s = i / this.nu, r = this.r[i], bx = dy * nz - dz * ny, by = dz * nx - dx * nz, bz = dx * ny - dy * nx; this.pts[i].set(px, py, pz);
      for (let j = 0; j <= nv; j++) { const c = cs[j][0], q = cs[j][1], x = nx * c + bx * q, y = ny * c + by * q, z = nz * c + bz * q; P[k] = px + x * r; N[k++] = x; P[k] = py + y * r; N[k++] = y; P[k] = pz + z * r; N[k++] = z; }
      const c1 = curve(s) * ds, c2 = twist ? twist(s) * ds : 0; px += dx * ds; py += dy * ds; pz += dz * ds; dx += nx * c1 + bx * c2; dy += ny * c1 + by * c2; dz += nz * c1 + bz * c2; let l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; const e = nx * dx + ny * dy + nz * dz; nx -= dx * e; ny -= dy * e; nz -= dz * e; l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    }
    this.tip.copy(this.pts[this.nu]); this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
}
const SUCK = { vhead: 'attribute vec2 aT; varying vec2 vT;', vert: 'vT=aT;', head: 'varying vec2 vT; float suck(vec2 t){ float a=abs(abs(t.x)-.5); a=.5-abs(t.x); vec2 q=vec2((abs(a)-.070)*9.,(fract(t.y*1.15)-.5)*1.05); return length(q); }' };
export function flesh(color, o = {}) { // wet hide with two rows of suckers along the inside
  return M({ map: TEX.rock_c, normalMap: TEX.rock_n, color, roughness: o.rough ?? .38, metalness: 0, ...(o.p || {}) }, { pk: 1, ...SUCK, color: `{ float d=suck(vT), un=smoothstep(.20,.10,.5-abs(vT.x)); diffuseColor.rgb=mix(diffuseColor.rgb*(.65+.7*texture2D(uNoise,vT*vec2(1.7,.11)).g),vec3(${(o.belly || [.34, .20, .17]).join(',')}),un*.8); float rg=smoothstep(.15,.0,abs(d-.37)); diffuseColor.rgb*=1.-.62*smoothstep(.32,.16,d); diffuseColor.rgb*=1.+rg*.62; }`, emit: o.glow ? `{ float gl=smoothstep(.80,.92,texture2D(uNoise,vT*vec2(2.3,.21)+.3).g)*smoothstep(.2,.35,.5-abs(vT.x)); totalEmissiveRadiance+=vec3(${o.glow.join(',')})*gl*(.6+.4*sin(uTime*1.1-vT.y*.35)); }` : '' });
}

// ---------- walking colossi
export class Strider {
  constructor(mat, legMat, o) {
    this.o = o; this.group = new THREE.Group(); this.body = new THREE.Mesh(MDL.strider, mat); this.group.add(this.body); const g = Strider.leg ??= (() => { const g = loft((t, p) => p.set(Math.sin(t * 3.14) * .03, t, 0), (t, a) => .040 * (1 - .35 * t) + .034 * Math.exp(-Math.pow((t - .0) * 11, 2)) + .030 * Math.exp(-Math.pow((t - 1.) * 12, 2)) + .012 * Math.exp(-Math.pow((t - .52) * 14, 2)) + .004 * Math.sin(a * 3 + t * 9), 46, 12, { uvS: [1, 1] }); const a = new Uint8Array(g.attributes.position.count * 2).fill(150); g.setAttribute('aK', new THREE.BufferAttribute(a, 2, true)); return g; })();
    this.legs = new THREE.InstancedMesh(g, legMat, 24); this.legs.frustumCulled = false; this.body.frustumCulled = false; this.group.add(this.legs); this.hips = []; for (const s of [-1, 1]) for (const [k, z] of [-20, -2, 17].entries()) this.hips.push([s, z, ((k * .37 + (s > 0 ? .5 : 0)) % 1)]); this.legs.count = this.hips.length * 2; this.feet = []; this.step = 0;
  }
  update(t, onStep) { // walks along local +z
    const { x, z, ry, H, s, v } = this.o, T = 9.5, S = v * T, D = V(Math.sin(ry), 0, Math.cos(ry)), R = V(Math.cos(ry), 0, -Math.sin(ry)), adv = v * t, bob = Math.sin(t * 2 * Math.PI / T * 3) * 2.2 * s; const bx = x + D.x * adv, bz = z + D.z * adv; this.body.position.set(bx, H + bob, bz); this.body.rotation.set(.03 * Math.sin(t * .7), ry, .035 * Math.sin(t * 2 * Math.PI / T)); this.body.scale.setScalar(s);
    const up = V(0, 1, 0), q = new THREE.Quaternion(), m = new THREE.Matrix4(), a = V(0, 0, 0), b = V(0, 0, 0), k = V(0, 0, 0); let i = 0;
    for (const [sd, hz, ph] of this.hips) {
      a.set(bx, H + bob, bz).addScaledVector(R, sd * 13.5 * s).addScaledVector(D, hz * s); const c = t / T + ph, n = Math.floor(c), f = c - n, st = .68; const p0 = (n + 0) * T - ph * T, land = p => V(x, -6, z).addScaledVector(D, v * (p + st * T * .5) + hz * s * 1.25).addScaledVector(R, sd * 33 * s); const from = land(p0), to = land(p0 + T); let ft = from; if (f > st) { const u = (f - st) / (1 - st), e = u * u * (3 - 2 * u); ft = from.lerp(to, e); ft.y += Math.sin(u * Math.PI) * 30 * s; if (u > .93 && this.feet[i] !== n) { this.feet[i] = n; onStep?.(to.x, to.z); } }
      b.copy(ft); const l1 = H * .56, l2 = H * .62, dv = b.clone().sub(a), L = Math.min(dv.length(), (l1 + l2) * .999); dv.normalize(); const ca = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), pole = R.clone().multiplyScalar(sd).addScaledVector(up, .55); pole.addScaledVector(dv, -pole.dot(dv)).normalize(); k.copy(a).addScaledVector(dv, l1 * ca).addScaledVector(pole, l1 * Math.sqrt(1 - ca * ca));
      for (const [p, e, w] of [[a, k, 1.15], [k, b, .95]]) { const d = e.clone().sub(p), l = d.length(); q.setFromUnitVectors(up, d.normalize()); m.compose(p, q, V(l * .9 * w * .62, l, l * .9 * w * .62)); this.legs.setMatrixAt(i++, m); }
    } this.legs.instanceMatrix.needsUpdate = true;
  }
}

// ---------- small life around large things: a flock gives the scale away
export function flock(n, cx, cy, cz, R, H, size, col = 0x0a0c0b, haze = .5) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .5, 0, 0, -.5, 1, 0, -.15, 0, 0, .5, -1, 0, -.15, 0, 0, -.5], 3)); const r = rng(n), s = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) s[i] = r(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, C: { value: V(cx, cy, cz) }, D: { value: V(R, H, size) }, K: { value: new THREE.Color(col) }, hz: { value: haze } },
    vertexShader: `attribute vec4 aS; uniform vec3 C,D; uniform float uTime; varying vec3 vW; void main(){ float w=(.055+.05*aS.y)*(aS.w<.5?1.:-1.); float a=uTime*w+aS.x*6.283+aS.z*.8; float R=D.x*(.45+.75*aS.y+.1*sin(uTime*.2+aS.x*30.)); vec3 c=C+vec3(cos(a)*R,(aS.z-.5)*D.y+sin(uTime*.23+aS.x*20.)*D.y*.10,sin(a)*R); vec3 f=vec3(-sin(a),0.,cos(a))*sign(w); vec3 s=vec3(f.z,0.,-f.x); float fl=sin(uTime*(4.+3.*aS.y)+aS.x*40.)*step(.25,fract(uTime*.13+aS.z)); vec3 p=c+(s*position.x+f*position.z*.8+vec3(0.,abs(position.x)*fl*.6,0.))*D.z*(.6+.8*aS.w); vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying vec3 vW; ${COMMON} uniform vec3 K; uniform float hz; void main(){ gl_FragColor=vec4(mix(K,airColor(normalize(vW-cameraPosition)),hz),1.); }` })); m.frustumCulled = false; m.layers.set(1); return m;
}

// ---------- flames, and the two real lights that follow whichever burn nearest you
let flameMat; export const flameCol = { value: new THREE.Color(1, .46, .14) };
export function flames(list) { // [x,y,z,size]
  flameMat ??= Glow(`vec2 p=vec2(vUv.x-.5,vUv.y); float sw=(texture2D(uNoise,vec2(vI.x,p.y*.35-uTime*.9)).r-.5)*.55*p.y; float w=.21*pow(max(1.-p.y,0.),.75)*(.55+smoothstep(0.,.18,p.y)*.6); float n=texture2D(uNoise,vec2(p.x*.8+vI.x,p.y*.5-uTime*.75)).g; float b=smoothstep(w,w*.15,abs(p.x+sw))*smoothstep(1.,.35,p.y+n*.42)*smoothstep(0.,.05,p.y); float hot=smoothstep(.25,1.,b)*smoothstep(.75,.05,p.y); c=vec4(mix(uFC,vec3(1.,.93,.80),hot*.55)*(b*2.6+hot*5.)*(.85+.15*sin(uTime*17.+vI.x*50.))+uFC*.22*exp(-dot((vUv-vec2(.5,.32))*vec2(1.,.9),(vUv-vec2(.5,.32))*vec2(1.,.9))*16.),1.); c.rgb*=smoothstep(.5,2.2,distance(vW,cameraPosition));`,
    { head: 'uniform vec3 uFC;', uniforms: { uFC: flameCol }, vert: 'vec3 c0=im[3].xyz; vec3 sd=normalize(cross(vec3(0.,1.,0.),cameraPosition-c0)); w=vec4(c0+sd*position.x*length(im[0].xyz)+vec3(0.,(position.y+.5)*length(im[1].xyz),0.),1.);' });
  const g = new THREE.PlaneGeometry(1, 1), im = new THREE.InstancedMesh(g, flameMat, list.length), a = new Float32Array(list.length * 4); list.forEach(([x, y, z, s], i) => { im.setMatrixAt(i, m4(x, y - s * .06, z, 0, 0, 0, s * 1.5, s * 1.7, 1)); a[i * 4] = (i * .618) % 1; }); g.setAttribute('aI', new THREE.InstancedBufferAttribute(a, 4)); im.frustumCulled = false; im.renderOrder = 6; im.layers.set(1); return im;
}

// ---------- chains with links the size of houses
export function chain(pts, link, mat, sag = 0, cast = false) { // pts: two ends
  const [a, b] = pts, L = a.distanceTo(b) * (1 + sag * .5), n = Math.max(2, Math.round(L / (link * .74))), g = chain.g ??= (() => { const c = new THREE.CatmullRomCurve3([[0, .5, 0], [.22, .40, 0], [.27, 0, 0], [.22, -.40, 0], [0, -.5, 0], [-.22, -.40, 0], [-.27, 0, 0], [-.22, .40, 0]].map(p => V(...p)), true); const g = new THREE.TubeGeometry(c, 16, .085, 5, true); const k = new Uint8Array(g.attributes.position.count * 2).fill(160); g.setAttribute('aK', new THREE.BufferAttribute(k, 2, true)); return g; })();
  const im = new THREE.InstancedMesh(g, mat, n), p = V(0, 0, 0), q = V(0, 0, 0), f = (t, o) => { o.lerpVectors(a, b, t); o.y -= Math.sin(t * Math.PI) * sag * L * .5; return o; }, Q = new THREE.Quaternion(), R = new THREE.Quaternion(), up = V(0, 1, 0), m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { const t = (i + .5) / n; f(t - .004, p); f(t + .004, q); q.sub(p).normalize(); Q.setFromUnitVectors(up, q); R.setFromAxisAngle(up, i % 2 ? 1.45 : -.1); f(t, p); m.compose(p, Q.multiply(R), V(link, link, link)); im.setMatrixAt(i, m); } im.computeBoundingSphere(); im.castShadow = cast; im.receiveShadow = true; return im;
}
