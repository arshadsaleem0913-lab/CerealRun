// Image pipeline: HDR scene, contact shadows, light shafts, bloom, lens and film response.
import { THREE, U } from './core.js';
const VS = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const pass = (fs, u) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: `varying vec2 v; ${fs}`, depthTest: false, depthWrite: false });
const tx = () => ({ value: null }), v2 = () => ({ value: new THREE.Vector2() });
export class Post {
  constructor(renderer) {
    this.r = renderer; this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.fx = { hit: 0, speed: 0, danger: 0, flash: 0, flashCol: new THREE.Color(1, 1, 1), water: 0, fade: 0, mad: 0 };
    this.flame = [new THREE.Vector4(0, -999, 0, 0), new THREE.Vector4(0, -999, 0, 0)];
    this.ao = pass(`uniform sampler2D d,n; uniform vec2 px; uniform vec4 pr; uniform float t;
      float lin(vec2 u){ float z=texture2D(d,u).r*2.-1.; return pr.w/(z+pr.z); }
      vec3 pos(vec2 u){ float z=lin(u); return vec3((u*2.-1.)*pr.xy*z,-z); }
      void main(){ float raw=texture2D(d,v).r; if(raw>.99999){ gl_FragColor=vec4(1.); return; } vec3 p=pos(v); vec3 a=pos(v+vec2(px.x,0.))-p,b=p-pos(v-vec2(px.x,0.)); vec3 c=pos(v+vec2(0.,px.y))-p,e=p-pos(v-vec2(0.,px.y));
        vec3 nn=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e)); float R=.75,o=0.; float ang=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283; float rs=min(R/(-p.z*pr.y)*.5,.16);
        for(int i=0;i<10;i++){ float q=(float(i)+.5)/10.; float th=ang+float(i)*2.4; vec2 u=v+vec2(cos(th)*pr.y/pr.x,sin(th))*rs*q; vec3 s=pos(u)-p; float l=length(s); o+=max(dot(s/max(l,.001),nn)-.12,0.)*smoothstep(R*1.6,R*.3,l); }
        gl_FragColor=vec4(vec3(clamp(1.-o*.19,0.,1.)),1.); }`, { d: tx(), n: tx(), px: v2(), pr: { value: new THREE.Vector4() }, t: { value: 0 } });
    // light through dust and mist: march each view ray through the sun's shadow map
    this.vol = pass(`
      #include <packing>
      uniform sampler2D d,sm,uNoise; uniform mat4 smM,iV; uniform vec4 pr,fog,fl[2]; uniform vec3 ro,sun,sc,gob,fc; uniform float t,lz,k; 
      float vis(vec3 w){ vec4 c=smM*vec4(w,1.); vec3 p=c.xyz/c.w; if(p.z>1.||p.z<0.) return 1.; vec2 e=min(p.xy,1.-p.xy); float m=min(e.x,e.y); if(m<=0.) return 1.; float z=unpackRGBAToDepth(texture2D(sm,p.xy)); return mix(1.,step(p.z-.0015,z),smoothstep(0.,.06,m)); }
      uniform vec4 ecl; float go(vec3 w){ if(gob.x<=0.) return 1.; vec2 p=w.xz-sun.xz/max(sun.y,.12)*w.y; if(gob.x>1.5){ float sh=1.; if(ecl.w>0.){ vec2 d=p-ecl.xy; float c=cos(ecl.z),s=sin(ecl.z); d=vec2(c*d.x+s*d.y,c*d.y-s*d.x)/ecl.w; sh=1.-.9*smoothstep(1.4,.7,length(d*vec2(.030,.16))); } float n=texture2D(uNoise,p*.0135+t*vec2(.0021,.0013)).r*.5+texture2D(uNoise,p*.047-t*vec2(.0035,.0028)).g*.5; return (.06+3.4*pow(smoothstep(.44,.80,n),1.6))*sh; } vec2 q=p*gob.y+t*gob.z*vec2(1.,.4); float n=texture2D(uNoise,q).g*.62+texture2D(uNoise,q*3.1+t*gob.z).r*.38; return mix(1.,smoothstep(.42,.60,n)*1.35,gob.x); }
      void main(){ float raw=texture2D(d,v).r, z=pr.w/(raw*2.-1.+pr.z); vec3 rd=(iV*vec4((v*2.-1.)*pr.xy,-1.,0.)).xyz; float len=length(rd); rd/=len; float far=min(z*len,92.); float j=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); vec3 S=vec3(0.); float T=1.,pv=0.;
        for(int i=0;i<24;i++){ float u=(float(i)+j)/24., ds=far*u*sqrt(u), e=ds-pv; pv=ds; vec3 w=ro+rd*ds; float n=texture2D(uNoise,w.xz*.018+vec2(t*.006,w.y*.03)).r*.6+texture2D(uNoise,w.xz*.061+vec2(w.y*.07-t*.011,t*.008)).g*.4; float de=fog.x*k*exp(-fog.y*max(w.y-fog.z,0.)*1.15)*(.15+1.7*smoothstep(.28,.78,n))*e;
          S+=T*de*sc*vis(w)*go(w); float g=lz-w.z; S+=T*de*vec3(7.,.45,.14)*exp(-max(g,0.)*.24); for(int q=0;q<2;q++){ vec3 h=w-fl[q].xyz; S+=T*(de+.0016*e)*fc*fl[q].w*exp(-dot(h,h)*.16)*2.2; } T*=exp(-de*.55); }
        float c=dot(rd,sun); float ph=.040+.30*pow(max(c,0.),3.)+.34*pow(max(c,0.),14.); S*=ph; S/=1.+max(S.r,max(S.g,S.b))*.42; gl_FragColor=vec4(S,min(z,900.)); }`,
      { d: tx(), sm: tx(), uNoise: U.uNoise, smM: { value: null }, iV: { value: null }, pr: { value: new THREE.Vector4() }, fog: U.uFog, fl: { value: this.flame }, ro: { value: null }, sun: U.uSunDir, sc: U.uSunColor, gob: U.uGobo, ecl: U.uEcl, fc: { value: new THREE.Color() }, t: U.uTime, lz: U.uLaserZ, k: { value: 1 } });
    this.volB = pass(`uniform sampler2D s,d; uniform vec2 px; void main(){ vec3 c=vec3(0.); float w=0.,z=texture2D(s,v).a; for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){ vec4 a=texture2D(s,v+vec2(x,y)*px); float k=exp(-abs(a.a-z)/z*14.-float(x*x+y*y)*.10)+1e-4; c+=a.rgb*k; w+=k; } gl_FragColor=vec4(c/w,z); }`, { s: tx(), d: tx(), px: v2() });
    this.aoB = pass(`uniform sampler2D s,d; uniform vec2 px; void main(){ float c=0.,w=0.,z=texture2D(d,v).r; float lz=1./(1.0001-z); for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){ vec2 u=v+(vec2(x,y)+.5)*px; float k=exp(-abs(1./(1.0001-texture2D(d,u).r)-lz)/lz*30.)+1e-4; c+=texture2D(s,u).r*k; w+=k; } gl_FragColor=vec4(vec3(c/w),1.); }`, { s: tx(), d: tx(), px: v2() });
    this.down = pass(`uniform sampler2D s; uniform vec2 px; uniform float first; vec3 g(vec2 o){ vec3 c=texture2D(s,v+o*px).rgb; if(first>.5){ c=min(c,vec3(60.)); c*=1./(1.+max(c.r,max(c.g,c.b))*.06); float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.75,2.2,l); } return c; }
      void main(){ vec3 c=g(vec2(0.))*.125; c+=(g(vec2(-2.,2.))+g(vec2(2.,2.))+g(vec2(-2.,-2.))+g(vec2(2.,-2.)))*.03125; c+=(g(vec2(0.,2.))+g(vec2(-2.,0.))+g(vec2(2.,0.))+g(vec2(0.,-2.)))*.0625; c+=(g(vec2(-1.,1.))+g(vec2(1.,1.))+g(vec2(-1.,-1.))+g(vec2(1.,-1.)))*.125; gl_FragColor=vec4(c,1.); }`, { s: tx(), px: v2(), first: { value: 0 } });
    this.up = pass(`uniform sampler2D s,b; uniform vec2 px; void main(){ vec3 c=texture2D(s,v).rgb*4.; c+=(texture2D(s,v+px*vec2(1.,0.)).rgb+texture2D(s,v-px*vec2(1.,0.)).rgb+texture2D(s,v+px*vec2(0.,1.)).rgb+texture2D(s,v-px*vec2(0.,1.)).rgb)*2.; c+=texture2D(s,v+px).rgb+texture2D(s,v-px).rgb+texture2D(s,v+px*vec2(1.,-1.)).rgb+texture2D(s,v-px*vec2(1.,-1.)).rgb; gl_FragColor=vec4(c/16.*.9+texture2D(b,v).rgb,1.); }`, { s: tx(), b: tx(), px: v2() });
    this.rays = pass(`uniform sampler2D s,d; uniform vec2 sun; uniform float asp; void main(){ vec2 dl=(sun-v)/26.*.85; vec2 u=v+dl*fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2)))*43758.5); vec3 c=vec3(0.); float w=1.; for(int i=0;i<26;i++){ if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){ float z=step(.99999,texture2D(d,u).r); vec3 k=min(texture2D(s,u).rgb,vec3(7.)); vec2 q=(u-sun)*vec2(asp,1.); c+=k*z*w*exp(-dot(q,q)*9.); } w*=.955; u+=dl; } gl_FragColor=vec4(c/26.,1.); }`, { s: tx(), d: tx(), sun: v2(), asp: { value: 1 } });
    this.fin = pass(`uniform sampler2D s,b,a,g,d,vl; uniform vec4 fx,fy; uniform vec3 fc,tint,sc; uniform vec4 gr; uniform float t; uniform vec2 px,vpx,pz;
      vec3 rrt(vec3 x){ vec3 a=x*(x+.0245786)-.000090537,b=x*(.983729*x+.4329510)+.238081; return a/b; }
      vec3 aces(vec3 c){ c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c; c=rrt(c); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.); }
      void main(){ vec2 c=v-.5; float r2=dot(c,c); vec2 u=v; if(fy.w>0.) u+=vec2(sin(v.y*11.+t*1.15)+.5*sin(v.y*23.-t*1.9),cos(v.x*9.+t*.95))*.0016*fy.w; if(fy.x>0.) u+=vec2(sin(v.y*24.+t*3.),cos(v.x*20.+t*2.6))*.006*fy.x; if(fy.z>0.) u+=(c*sin(sqrt(r2)*26.-t*2.4)*.020+vec2(sin(v.y*9.+t*1.3),cos(v.x*8.-t*1.1))*.007)*fy.z*smoothstep(.0,.3,r2);
        float ca=.0011+fx.x*.012+fx.z*.004+fy.z*.010; vec3 col=vec3(0.); float bl=fx.y*.055+fx.x*.05;
        for(int i=0;i<7;i++){ float k=1.-bl*r2*2.6*float(i)/6.; vec2 q=.5+(u-.5)*k; col.r+=texture2D(s,q+c*ca*r2*4.).r; col.g+=texture2D(s,q).g; col.b+=texture2D(s,q-c*ca*r2*4.).b; } col/=7.;
        col*=mix(1.,texture2D(a,u).r,gr.w); { float z0=pz.y/(texture2D(d,u).r*2.-1.+pz.x); vec2 f=vpx*.75; vec3 vo=vec3(0.); float vw=0.; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*f; vec4 a=texture2D(vl,u+o); float k=1./(abs(a.a-min(z0,900.))/min(z0,900.)*30.+.03); vo+=a.rgb*k; vw+=k; } col+=vo/vw; } col+=texture2D(g,u).rgb*sc; col+=texture2D(b,u).rgb*(.085+fx.x*.15);
        if(fy.x>0.) col=mix(col,col*vec3(.12,.42,.46)+vec3(.01,.05,.06),fy.x);
        col*=gr.x*tint; col=aces(col*.92); float l=dot(col,vec3(.2126,.7152,.0722)); col=mix(vec3(l),col,gr.z); col=pow(max(col,0.),vec3(1./2.2)); col=clamp((col-.42)*gr.y+.42,0.,1.);
        col*=1.-r2*(.86+fx.z*.6); col=mix(col,vec3(.95,.05,.02),fx.z*smoothstep(.12,.62,r2)*(.42+.1*sin(t*9.)));
        col=mix(col,vec3(l*.9,l*.72,l*.62)*.8,fy.z*.45); col*=1.-fy.z*.75*smoothstep(.05,.5,r2); col=mix(col,fc,fx.w); col*=1.-fy.y; col+=(fract(sin(dot(gl_FragCoord.xy+fract(t)*91.,vec2(12.98,78.2)))*43758.5)-.5)*.022; gl_FragColor=vec4(col,1.); }`,
      { s: tx(), b: tx(), a: tx(), g: tx(), d: tx(), vl: tx(), fx: { value: new THREE.Vector4() }, fy: { value: new THREE.Vector4() }, fc: { value: new THREE.Color() }, tint: { value: new THREE.Color() }, sc: { value: new THREE.Color() }, gr: { value: new THREE.Vector4() }, t: U.uTime, px: v2(), vpx: v2(), pz: v2() });
    this.fxaa = pass(`uniform sampler2D s; uniform vec2 px; void main(){ vec3 m=texture2D(s,v).rgb; const vec3 L=vec3(.299,.587,.114); float a=dot(texture2D(s,v-px).rgb,L),b=dot(texture2D(s,v+px*vec2(1.,-1.)).rgb,L),c=dot(texture2D(s,v+px*vec2(-1.,1.)).rgb,L),d=dot(texture2D(s,v+px).rgb,L),e=dot(m,L);
      float lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d))); if(hi-lo<max(.045,hi*.12)){ gl_FragColor=vec4(m,1.); return; }
      vec2 r=vec2((c+d)-(a+b),(a+c)-(b+d)); r=clamp(r/(min(abs(r.x),abs(r.y))+max((a+b+c+d)*.03125,.0078)),-8.,8.)*px; vec3 A=.5*(texture2D(s,v-r/6.).rgb+texture2D(s,v+r/6.).rgb),F=texture2D(s,v-r*.5).rgb,G=texture2D(s,v+r*.5).rgb,B=A*.5+.25*(F+G); float l=dot(B,L),p=dot(F,L)-e,q=dot(G,L)-e; bool dot3=p*q>0.&&min(abs(p),abs(q))>.35*(hi-lo); gl_FragColor=vec4(dot3?mix(m,A,.35):l<lo||l>hi?A:B,1.); }`, { s: tx(), px: v2() });
    this.white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.white.needsUpdate = true; this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true; this.clear = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); this.clear.needsUpdate = true;
  }
  rt(w, h, o = {}) { return new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o }); }
  setSize(w, h, q) {
    this.free?.forEach(t => t.dispose()); this.w = w; this.h = h; this.q = q;
    const depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.scene = this.rt(w, h, { depthBuffer: true, samples: q.msaa, depthTexture }); this.aoA = this.rt(w / 2, h / 2, { type: THREE.UnsignedByteType }); this.aoC = this.rt(w / 2, h / 2, { type: THREE.UnsignedByteType }); this.gr = this.rt(w / 3, h / 3); const vk = q.vdiv || 4; this.vA = this.rt(w / vk, h / vk); this.vC = this.rt(w / vk, h / vk); this.ldr = this.rt(q.fxaa ? w : 1, q.fxaa ? h : 1, { type: THREE.UnsignedByteType });
    this.mips = []; this.ups = []; let a = w / 2, b = h / 2; for (let i = 0; i < 6 && b > 6; i++) { this.mips.push(this.rt(a, b)); this.ups.push(this.rt(a, b)); a /= 2; b /= 2; }
    this.free = [this.ldr, this.scene, this.aoA, this.aoC, this.gr, this.vA, this.vC, ...this.mips, ...this.ups];
  }
  run(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  render(scene, cam, env, sun) {
    const r = this.r, q = this.q, S = this.scene; r.setRenderTarget(S); r.render(scene, cam); const D = S.depthTexture;
    if (q.ao) { const u = this.ao.uniforms, p = cam.projectionMatrix.elements; u.d.value = D; u.px.value.set(1 / this.w, 1 / this.h); u.pr.value.set(1 / p[0], 1 / p[5], p[10], p[14]); u.pr.value.z = -p[10]; u.pr.value.w = -p[14]; 
      // view depth = p14 / (ndc + p10) with signs folded in
      u.pr.value.z = p[10]; u.pr.value.w = p[14]; this.run(this.ao, this.aoA); const b = this.aoB.uniforms; b.s.value = this.aoA.texture; b.d.value = D; b.px.value.set(2 / this.w, 2 / this.h); this.run(this.aoB, this.aoC); }
    const sp = U.uSunDir.value.clone().multiplyScalar(500).add(cam.position).project(cam), fwd = new THREE.Vector3(); cam.getWorldDirection(fwd); const facing = Math.max(0, fwd.dot(U.uSunDir.value)), ray = q.rays && facing > .15;
    if (ray) { const u = this.rays.uniforms; u.s.value = S.texture; u.d.value = D; u.sun.value.set(sp.x * .5 + .5, sp.y * .5 + .5); u.asp.value = this.w / this.h; this.run(this.rays, this.gr); }
    const vol = q.vol && env.vol > 0 && sun.shadow.map; if (vol) { const u = this.vol.uniforms, p = cam.projectionMatrix.elements; u.d.value = D; u.sm.value = sun.shadow.map.texture; u.smM.value = sun.shadow.matrix; u.iV.value = cam.matrixWorld; u.pr.value.set(1 / p[0], 1 / p[5], p[10], p[14]); u.ro.value = cam.position; u.k.value = env.vol; u.fc.value.setRGB(...env.flame); this.run(this.vol, this.vA); const b = this.volB.uniforms; b.s.value = this.vA.texture; b.d.value = D; b.px.value.set(1 / this.vA.width, 1 / this.vA.height); this.run(this.volB, this.vC); }
    let src = S; const d = this.down.uniforms; this.mips.forEach((m, i) => { d.s.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.first.value = i ? 0 : 1; this.run(this.down, m); src = m; });
    let low = this.mips[this.mips.length - 1]; const u = this.up.uniforms; for (let i = this.mips.length - 2; i >= 0; i--) { u.s.value = low.texture; u.b.value = this.mips[i].texture; u.px.value.set(1 / low.width, 1 / low.height); this.run(this.up, this.ups[i]); low = this.ups[i]; }
    const f = this.fin.uniforms, x = this.fx; f.s.value = S.texture; f.b.value = low.texture; f.a.value = q.ao ? this.aoC.texture : this.white; f.g.value = ray ? this.gr.texture : this.black; f.vl.value = vol ? this.vC.texture : this.clear; f.d.value = D; f.vpx.value.set(1 / this.vA.width, 1 / this.vA.height); { const p = cam.projectionMatrix.elements; f.pz.value.set(p[10], p[14]); } f.fx.value.set(x.hit, x.speed, x.danger, x.flash); f.fy.value.set(x.water, x.fade, x.mad, env.ripple || 0); f.fc.value.copy(x.flashCol);
    f.tint.value.copy(env.grade[0]); f.gr.value.set(env.exposure, env.grade[1], env.grade[2], q.ao ? .9 : 0); f.sc.value.setScalar(env.rays * Math.min(1, (facing - .15) * 2.2) * .55); this.run(this.fin, q.fxaa ? this.ldr : null); if (q.fxaa) { this.fxaa.uniforms.s.value = this.ldr.texture; this.fxaa.uniforms.px.value.set(1 / this.w, 1 / this.h); this.run(this.fxaa, null); }
  }
}
