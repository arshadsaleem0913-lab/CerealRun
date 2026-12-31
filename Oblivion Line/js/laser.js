// The thing behind you: a lattice of vertical and horizontal beams. Nothing exists on its far side.
import { THREE, U, COMMON } from './core.js';
import { fx } from './fx.js';
export class Laser {
  constructor(scene) {
    this.z = 40; this.on = false; this.light = new THREE.PointLight(0xff2a12, 0, 70, 1.25); scene.add(this.light);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(460, 240), new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
      vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec3 vW; ${COMMON}
      float beam(float x,float w){ x=abs(x); return exp(-x*w)*.55+smoothstep(.055,.0,x)*6.; }
      void main(){ vec2 p=vW.xy; float n=texture2D(uNoise,p*.013+uTime*.03).g; float t=uTime; vec2 j=(texture2D(uNoise,vec2(p.y*.4,t*2.3)).rg-.5)*.05;
        vec2 g=p/2.2+vec2(t*.07,-t*.11); vec2 id=floor(g); vec2 q=(fract(g)-.5)*2.2; vec2 fl=.55+.45*sin(t*vec2(7.,9.)+id*vec2(2.7,4.1));
        float I=beam(q.x+j.x,6.)*fl.x+beam(q.y+j.y,6.)*fl.y; I+=exp(-dot(q,q)*26.)*9.*fl.x;
        float sy=mod(-t*7.,46.)-6., sx=sin(t*.55)*17., sx2=sin(t*.41+2.)*21.; I+=beam((p.y-sy)*.45,2.)*2.6+beam((p.x-sx)*.45,2.)*2.4+beam((p.x-sx2)*.6,2.)*1.6;
        float fd=exp(-length(vec2(p.x*.7,p.y))*.016); vec3 hot=mix(vec3(1.5,.05,.02),vec3(3.,1.5,.9),smoothstep(3.,9.,I));
        vec3 voidc=vec3(.006,.002,.004)+vec3(.10,.004,.004)*n*n*fd; gl_FragColor=vec4(voidc+hot*I*fd*(.65+.6*n),1.); }` }));
    this.mesh.position.y = 60; this.mesh.frustumCulled = false; scene.add(this.mesh); this.acc = 0;
  }
  update(dt, px, pz) {
    U.uLaserZ.value = this.z; this.mesh.position.z = this.z + .4; const gap = this.z - pz; this.light.position.set(px * .5, 3.4, this.z - 1.5); this.light.intensity = (this.on ? 10 + 240 * Math.exp(-Math.max(0, gap) * .13) : 8) * (1 + .15 * Math.sin(U.uTime.value * 13));
    if (!this.on) return; this.acc += dt * 95; const n = Math.floor(this.acc); this.acc -= n; if (gap < 60 && n) { fx.add.emit(n, { p: [px, 2.5, this.z - .6], spread: [17, 3.2, .8], vel: [0, 1.4, -5.5], vs: [1.8, 2.2, 5], life: 2.1, size: .055, col: [9, 1.9, .5], g: .8, drag: .7, stretch: .22, grow: .3 }); if (Math.random() < .5) fx.add.emit(1, { p: [px, 1.4, this.z - .4], spread: [15, 1.5, .4], vel: [0, 1.5, -1.5], vs: [.8, 1.4, 1.4], life: 1.2, size: 1.1, col: [.75, .07, .03], g: .5, drag: 1, grow: 2.4 }); }
  }
}
