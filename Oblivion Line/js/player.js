// First-person body: running, sprinting, jumping, hauling yourself over ledges, and the weight of all of it on the camera and arms.
import { THREE, U, M, MDL, L, W, clamp, lerp, smooth } from './core.js';
import {grabReady,swingTick,canopyFall} from './vines.js';
import { setRide, drawBike } from './bike.js';
import { enterWater, swim, swimHeight } from './trench.js';
import { solid, deep } from './world.js';
import { splash, dust, fx } from './fx.js';
const DUST = { jungle: [.45, .38, .26], desert: [1.1, .56, .32], ocean: [1.1, 1.3, 1.3], space: [.3, .3, .5] };
export const RUN = 5.7, SPRINT = 9.0;
const puff = sec => DUST[sec.biome] || sec.def.dust;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export class Player {
  constructor(camera, sound) { this.cam = camera; this.snd = sound; this.motion = 1; this.arms(); }
  reset(sec) { Object.assign(this, { x: 0, z: sec.z0, y: 0, vx: 0, vy: 0, vz: 0, cx: 0, crouched: false, slide: 0, slideView: 0, slideReady: 0, slideBuffer: 0, duckHeld: false, launch: null, swing:null, canopy:false, vineFlight:false, vineReach:null, vineLean:0, gripView:0, support: null, parkour: false, riding:false, bikeView:0, motor:0, swimming:false, swimView:0, swimHeld:false, swimBeat:0, skyView: 0, crouchView: 0, ground: true, on: null, climb: null, coyote: 0, buffer: 0, air: 0, dead: null, deadT: 0, fell: false, st: 100, rest: 0, winded: false, run: 0, amt: 0, ph: 0, lastStep: 0, dip: 0, dipV: 0, eo: 0, roll: 0, lean: 0, shake: 0, back: 0, fall: 0, pump: 0, reach: 0, best: sec.z0, jumped: false, wet: 0, start: sec.z0 }); this.y = sec.floor(0, sec.z0, 9)?.y ?? 0; this.hands.visible = true; }
  get height() { return this.riding?1.58:this.swimming?swimHeight:this.slide>0 ? .80 : this.crouched ? 1.04 : 1.84; }
  posture(dt,inp,route,forward) {
    // A fresh press while sprinting spends existing momentum. A press just
    // before touchdown is buffered, but holding crouch never chains slides.
    const duck=!!inp.crouch;
    const sprint=inp.sprint && forward>.35 && (!this.winded || this.parkour);
    // A timed slide under a bite or airborne skull works while winded. It adds
    // no speed and still needs a fresh press in the indicated window.
    const skull=route.skullCue;
    const dodge=(route.bloomCue?.locked || (skull?.called && skull.action==='duck')) && duck && !this.duckHeld;
    this.slideReady=Math.max(0,this.slideReady-dt);
    this.slideBuffer=duck && !this.duckHeld && sprint ? .18 : Math.max(0,this.slideBuffer-dt);
    this.duckHeld=duck;
    this.slide=Math.max(0,this.slide-dt);
    if(!this.ground || this.climb || this.buffer>0 || forward<-.15)this.slide=0;
    else if(dodge || (this.slideBuffer>0 && !this.slideReady && sprint && !this.launch &&
            Math.hypot(this.vx,this.vz)>6.25)){
      this.slide=.56;
      this.slideBuffer=0;
      this.slideReady=.94;
      this.snd.slide();
    }
    this.crouched=duck || this.slide>0 || route.ceiling(this.x,this.z,this.y)<this.y+1.84;
  }
  get dist() { return Math.max(0, Math.round(-this.best)); }
  jump() { this.buffer = this.parkour ? .17 : .14; }
  leave() { if (this.on) { this.cx = clamp((this.on.dx || 0) / Math.max(this.dt, .001), -12, 12) * .8; this.on.on = false; this.on = null; } else if(this.support) this.cx=clamp(this.support.dx/Math.max(.001,this.dt),-2.5,2.5);
    else if(this.ground || !this.parkour)this.cx=0;
    this.support=null;this.ground=false;
  }
  stand(f, hit) {
    this.support=f.route??null;
    this.parkour=!!this.support?.sky;
    if(this.support?.canopy)this.canopy=true;
    this.vineFlight=false;
    const b = f.b; if (this.on && this.on !== b) this.on.on = false; this.on = b; if (b) { b.on = true; b.dv += hit; } this.ground = true; this.cx = 0; }
  die(cause, sec) { if (this.dead) return; this.dead = cause; this.deadT = 0; if (this.on) this.on.on = false; this.hitDir = Math.random() < .5 ? -1 : 1; this.snd.die(cause); if (cause === 'drown') { const lv = sec.liquid(this.x, this.z, U.uTime.value); sec.biome === 'desert' ? dust(this.x, lv, this.z, DUST.desert, 3) : splash(this.x, lv + .1, this.z, 2.5); } }
  update(dt, t, sec, laserZ, inp, yaw) {
    this.dt = dt; if (this.dead) { this.deadT += dt; return; }
    const ph = sec.def?.phys, low = sec.biome === 'space', g = ph ? ph.g : low ? 12.5 : 19.5, vj = ph ? ph.j : low ? 6.0 : 6.75, c = Math.cos(yaw), s = Math.sin(yaw); let f = inp.f, r = inp.r; const m = Math.hypot(f, r); if (m > 1) { f /= m; r /= m; }
    const dx = c * r - s * f, dz = -s * r - c * f, mv = Math.min(1, m);
    const route = sec.route;
    if(route.trench)enterWater(route,this);
    if(route.biome==='grid'||this.riding)setRide(this,route,dt);
    const bike=this.riding;
    if(route.vines && swingTick(this,route,dt,inp)){
      this.hurt(t,sec,laserZ);
      return;
    }
    if(!this.swimming && !bike)this.posture(dt,inp,route,f);
    route.begin(this,t,dt);
    // A launch must actually land. Hold the ordinary stamina account,
    // including any winded state, for just the elevated traversal.
    if(this.parkour && (!route.has(this.z) || this.y<route.high-1.18 ||
      route.u(this.z)>route.last+.24 || route.u(this.z)<10.4))this.parkour=false;
    const upper=this.parkour;
    const inSpan=upper && !this.ground && route.u(this.z)>22 && route.u(this.z)<40;
    const gravity=bike?22:upper?(inSpan && low?24:26):g;
    // stamina: sprinting and jumping spend it, and running dry leaves you winded
    const run = !bike && inp.sprint && f > .35 && (upper || !this.winded) && !this.climb;
    if(!upper){
      if (run) { this.st -= 18 * dt; this.rest = 0; } else { this.rest += dt; if (this.rest > .4) this.st += (mv > .1 ? 25 : 36) * dt; } if (this.st <= 0) { this.st = 0; if (!this.winded) { this.winded = true; this.snd.winded(); } } if (this.winded && this.st > 30) this.winded = false; this.st = Math.min(100, this.st);
    }
    this.run = damp(this.run, bike?1.16:run ? 1 : 0, 7, dt);
    if(this.swimming){
      swim(route,this,dt,inp,run);
      this.hurt(t,sec,laserZ);
      return;
    }
    if (this.climb) return this.hoist(dt, sec, laserZ);
    // carried by whatever is underfoot
    if (this.ground && this.on) { this.x += this.on.dx || 0; }
    if(this.ground && this.support?.sky && !this.support.gone){
      this.x+=this.support.dx;
      this.y+=this.support.dy;
    }
    const sliding=this.slide>0;
    const sp = (upper ? 1.42 : 1) * (run ? SPRINT : RUN * (f < -.1 ? .72 : 1)) * mv * (this.wet > 0 ? .62 : 1) * (this.crouched ? .68 : 1), k = sliding ? 3.6 : upper ? (this.ground?16:8.6) : this.ground ? (mv > .05 ? 11 : 13) : 3.4;
    const current=inSpan && sec.biome==='sunken' ? .72*Math.sin(2.3*t+route.phase) : 0;
    const pace=sliding?Math.hypot(this.vx,this.vz)*.94:sp;
    const steering=this.vineFlight?smooth(.12,.38,this.air):1;
    this.vx = damp(this.vx, bike?inp.r*9:dx*pace*steering+current, bike?(this.ground?14:9):k, dt);
    this.vz = damp(this.vz, bike?-route.bikeSpeed:dz*pace, bike?8:k, dt);
    if (!this.ground) this.cx *= Math.exp(-dt * (upper?4:.9));
    route.thrust(this,dt,dx,-dz);
    const ox = this.x, oz = this.z; this.bumped = 0; this.x += (this.vx + this.cx) * dt; this.z += this.vz * dt; if (this.z > sec.z0 + 7) this.z = sec.z0 + 7; sec.push(this, .34, this.y, ox, oz); if (this.bumped) { const q = 1 / Math.max(dt, .001); this.vx = lerp(this.vx, clamp((this.x - ox) * q - this.cx, -10, 10), .6); this.vz = lerp(this.vz, clamp((this.z - oz) * q, -10, 10), .6); }
    // jump, with a little grace either side of the edge
    this.buffer -= dt; this.coyote -= dt;
    const spring=this.support?.kind==='spring' && route.u(this.z)>this.support.b-1.48;
    if (spring || (this.buffer > 0 && (this.ground || this.coyote > 0))) {
      this.buffer = this.coyote = 0;
      if (this.on) this.on.dv += 2.2;
      if(route.vines)this.vineReach=grabReady(this,route);
      this.leave();
      this.vy=bike?7.35:upper?(spring?10.45:7.85):vj*(this.winded?.90:1);
      this.jumped=!spring; this.air=0;
      if(!upper){this.st=Math.max(0,this.st-11);this.rest=0;}
      this.dipV+=1;
      if(spring)route.sound('routeFire',this.x*route.sign,route.u(this.z));
      else this.snd.jump(this.run);
    }
    if (this.ground) {
      const fl = sec.floor(this.x, this.z, this.y + .48,upper?.24:.16); if (fl && fl.y > this.y - .5) { const d = fl.y - this.y; if (Math.abs(d) > .07 && !(this.on && this.on === fl.b)) this.eo -= d; this.y = fl.y; if (fl.b !== this.on || this.support!==(fl.route??null)) this.stand(fl, .9); } else { this.leave(); this.coyote = .13; this.vy = -.4; this.jumped = false; this.air = 0; }
    } else {
      this.air += dt; const py = this.y;
      if (!this.launch?.fired) this.vy -= gravity * dt * (!bike && this.jumped && this.vy > 0 && !inp.hold ? 1.75 : 1);
      this.y += this.vy * dt;
      if (this.vy>0) {
        const cap=route.ceiling(this.x,this.z,py)-this.height;
        if (this.y>cap) { this.y=Math.max(py,cap); this.vy=0; this.launch=null; }
      }
      if (this.vy <= 0) { const fl = sec.floor(this.x, this.z, py + (upper?.115:route.has(this.z) ? .025 : .24),upper?.24:.16); if (fl && this.y <= fl.y + .02) { const hit = -this.vy; this.y = fl.y; this.stand(fl, Math.min(3.2, hit * .32)); this.launch=null; this.vy = 0; this.dipV -= Math.min(this.parkour?3.3:5.5, hit * .55); this.jumped = false; this.snd.land(sec.biome, this.kind(sec), hit); if (hit > 4) { if (fl.b && fl.b.lane && !fl.b.tile && !fl.b.hover && sec.biome !== 'space' && !sec.def) splash(this.x, sec.biome === 'ocean' ? this.y - .3 : sec.med, this.z, .3); else dust(this.x, this.y, this.z + .2, puff(sec), .5); } if (fl.b?.bounce) { fl.b.dv += 3; this.leave(); this.vy = fl.b.bounce; this.jumped = false; this.air = 0; this.snd.bounce?.(); fl.b.hop?.(); } } }
      if (!this.ground && this.vy < 2.2 && !route.has(this.z)) { const hv = Math.hypot(this.vx, this.vz), hx = mv > .1 ? dx / m * Math.max(1, m) : this.vx / (hv || 1), hz = mv > .1 ? dz / m * Math.max(1, m) : this.vz / (hv || 1), hl = Math.hypot(hx, hz) || 1; if (mv > .1 || hv > 2) for (const d of [.42, .74]) { const qx = this.x + hx / hl * d, qz = this.z + hz / hl * d, fl = sec.floor(qx, qz, this.y + 1.12, .04); if (fl && fl.y > this.y + .10 && fl.y > sec.liquid(qx, qz, t) - .2) { const tx = qx + hx / hl * .30, tz = qz + hz / hl * .30; this.climb = { t: 0, T: .15 + .19 * (fl.y - this.y), x: this.x, y: this.y, z: this.z, tx, ty: fl.y, tz, b: fl.b, ox: fl.b ? tx - fl.b.x : 0, h: fl.y - this.y, hx: hx / hl, hz: hz / hl }; this.st = Math.max(0, this.st - 5); this.rest = 0; this.snd.climb(); break; } } }
    }
    if(this.parkour && (this.y<route.high-1.18 || route.u(this.z)>route.last+.24))this.parkour=false;
    if(!this.ground)this.slide=0;
    this.hurt(t, sec, laserZ);
    // footsteps
    const v = Math.hypot(this.vx, this.vz); this.amt = damp(this.amt, !bike && this.ground ? clamp(v / RUN, 0, 1.25) : 0, 9, dt); if (!bike && this.ground && !this.slide && v > .6) { this.ph += v * dt / lerp(1.62, 2.35, clamp((v - RUN) / (SPRINT - RUN))) * Math.PI; const n = Math.floor(this.ph / Math.PI); if (n !== this.lastStep) { this.lastStep = n; this.snd.step(sec.biome, this.kind(sec), this.run); if (this.run > .5 && sec.biome !== 'space') dust(this.x, this.y, this.z + .1, puff(sec), .12); if (this.wet > 0) splash(this.x, sec.med + .02, this.z, .2); } }
    this.lean = damp(this.lean, clamp((this.vx * c - this.vz * s) / RUN, -1, 1), 7, dt); this.best = Math.min(this.best, this.z);
  }
  kind(sec) { const b = this.on; return b ? (b.lane?.type || 'stone') : sec.biome === 'ocean' ? 'planks' : 'ground'; }
  hoist(dt, sec, laserZ) { const p = this.climb; p.t += dt; const k = clamp(p.t / p.T), up = Math.sin(Math.min(1, k * 1.35) * Math.PI / 2), fw = smooth(.25, 1, k); if (p.b) { p.tx = p.b.x + p.ox; p.ty = p.b.top; } this.x = lerp(p.x, p.tx, fw); this.z = lerp(p.z, p.tz, fw); this.y = lerp(p.y, p.ty, up); if (p.b?.gone) { this.climb = null; this.vy = -1; return; } if (k >= 1) { this.climb = null; this.y = p.ty; this.stand({ b: p.b }, 1.2); this.vy = 0; this.vx = p.hx * 3.6; this.vz = p.hz * 3.6; this.dipV -= .8; } this.hurt(U.uTime.value, sec, laserZ); }
  hurt(t, sec, laserZ) {
    if(sec.route.vines)canopyFall(this,sec.route);
    const lv = sec.liquid(this.x, this.z, t); this.wet = this.ground && !this.on && this.y < lv - .06 ? 1 : 0; const l = sec.lane(Math.round(-this.z / L)), abyss = !l || deep(l); this.fell = !this.ground && this.y < (sec.route.has(this.z)? -6 : -1.6);
    if (this.y < lv - .42) this.die('drown', sec); else if (this.y < -13) this.die(sec.biome === 'space' ? 'void' : 'fell', sec); else if (Math.abs(this.x) > 27) this.die('swept', sec); else { const c = sec.danger(this.x, this.y, this.z); if (c) this.die(c, sec); } if (this.z > laserZ - .9) this.die('laser', sec);
  }
  camera(dt, t, sec, look) {
    const c = this.cam, mo = this.motion; this.dipV += (-this.dip * 210 - this.dipV * 17) * dt; this.dip = clamp(this.dip + this.dipV * dt, -.9, .6); this.eo *= Math.exp(-dt * 13); this.back = damp(this.back, look.behind ? 1 : 0, 15, dt); const a = this.amt * mo * (1 + .35 * this.run), p = this.ph;
    this.gripView=damp(this.gripView,this.swing?1:0,15,dt);
    const swingLook=this.swing?this.swing.v.dir*sec.route.sign*Math.sin(Math.PI*this.swing.age/this.swing.duration):0;
    this.vineLean=damp(this.vineLean,swingLook,11,dt);
    this.slideView=damp(this.slideView,this.slide>0?1:0,13,dt);
    this.bikeView=damp(this.bikeView,this.riding?1:0,13,dt);
    this.swimView=damp(this.swimView,this.swimming?1:0,10,dt);
    this.crouchView = damp(this.crouchView, this.riding?.32:this.swimming?1.21:this.slide>0?1.08:this.crouched?.80:0, 19, dt);
    this.skyView=damp(this.skyView,this.parkour?.19:0,6,dt);
    let rx = look.pitch - this.skyView*mo + this.dip * .07 * mo, ry = look.yaw - this.vineLean*.46*mo + this.back * Math.PI * .97, rz = (this.slideView*.038-this.lean*.016) * mo + Math.cos(p) * .0055 * a; const cy = Math.cos(ry), sy = Math.sin(ry), bx = Math.cos(p) * .026 * a, by = -Math.abs(Math.sin(p)) * .052 * a + .026 * a; let ex = this.x + cy * bx, ey = this.y + this.eo + 1.68 - this.crouchView + by + this.dip * .115 * mo + .008 * Math.sin(t * 1.7) + (this.winded && !this.parkour ? .016 * Math.sin(t * 9) : 0), ez = this.z - sy * bx;
    rz-=this.vineLean*.085*mo;
    rz-=this.lean*.083*this.bikeView*mo;
    if(this.swimming)rz-=this.lean*.052*mo;
    if (this.on && this.on.o && !this.on.tile) rz += this.on.o.rotation.z * .45 * mo; if (!this.ground && !this.climb) { rx += clamp(this.vy * .0052, -.10, .035) * mo; } if (this.climb) { const k = this.climb.t / this.climb.T; rx -= Math.sin(k * Math.PI) * .13 * mo; rz += Math.sin(k * Math.PI) * .035 * mo; }
    const s = this.shake * mo; if (s > .001) { rx += s * .010 * (Math.sin(t * 47) + .5 * Math.sin(t * 83)); ry += s * .008 * Math.sin(t * 53 + 1); rz += s * .011 * Math.sin(t * 41 + 2); ey += s * .012 * Math.sin(t * 61); } if (this.fell) this.roll = damp(this.roll, .22, 1.4, dt); rz += this.roll * (this.dead ? 0 : 1);
    if (this.dead) { const q = this.deadT, e = 1 - Math.exp(-q * 3); if (this.dead === 'drown' || this.dead === 'swept') { const lv = Math.max(-40, sec.liquid(this.x, this.z, t)); ey = lerp(ey, lv + (sec.biome === 'desert' ? .13 : -.38 - q * .3), e); rx += .34 * e; rz += .14 * Math.sin(q * 1.4); } else if (this.dead === 'void' || this.dead === 'fell') { ey -= q * 15; rz += q * .7 + this.roll; rx -= q * .22; } else if(this.dead==='flytrap'){
      ey=lerp(ey,this.canopy?this.y+1.66:1.65,smooth(0,.16,q));rx*=1-e;ry*=1-e;rz+=.11*e*mo;
    } else if (this.dead !== 'laser') { const f = Math.min(1, q * 2.4), g = f * f; ey = lerp(ey, this.y + .30, g); rz += 1.2 * g * this.hitDir; rx += .30 * g; ex += .8 * e * this.hitDir; } }
    if(!this.dead) ey=Math.min(ey,sec.route.ceiling(this.x,this.z,this.y)-.10);
    c.position.set(ex, ey, ez); c.rotation.set(clamp(rx, -1.5, 1.5), ry, rz, 'YXZ'); this.pose(dt, t, rx);
    if(this.swing)this.swing.v.follow?.(this);
  }
  pose(dt, t, rx) { // arms pump against the legs, spread in the air, and catch the edge when you climb
    const H = this.hands; H.visible = !this.dead || /void|fell|drown/.test(this.dead); H.position.y = -.055*this.slideView + clamp(-rx * .10, -.07, .07) - this.dip * .022 - this.back * .3; H.rotation.x = clamp(-rx * .24, -.2, .2); const inAir = !this.ground && !this.climb && !this.dead ? 1 : 0; this.fl = damp(this.fl || 0, this.fell || /void|fell/.test(this.dead || '') ? 1 : 0, 7, dt); this.airA = damp(this.airA || 0, inAir, 9, dt); this.reach = damp(this.reach, this.climb ? 1 : 0, 20, dt);
    drawBike(this,t);
    const a = this.amt, rn = this.run, ai = this.airA, re = this.reach, fl = this.fl, ck = this.climb ? this.climb.t / this.climb.T : 1; for (const [o, d] of [[this.armL, -1], [this.armR, 1]]) {
      const q = Math.sin(this.ph + (d > 0 ? Math.PI : 0)) * a, br = Math.sin(t * 1.6 + d * .6) * .004; let x = .225 - rn * .030 + ai * .055 + fl * .07, y = -.262 + a * .022 + q * (.030 + .034 * rn) + br + ai * .040 + rn * .018 + fl * (.13 + .04 * Math.sin(t * 15 + d)), z = -.43 - a * .02 - q * (.070 + .060 * rn) + ai * .03, px = .20 + q * (.20 + .22 * rn) + ai * .20 + rn * .16 + fl * .5, py = .16 + rn * .16 - ai * .22, pr = 1.02 - rn * .10 - ai * .45;
      const hy = lerp(-.075, -.33, smooth(.2, 1, ck)); x = lerp(x, .185, re); y = lerp(y, hy, re); z = lerp(z, -.54, re); px = lerp(px, lerp(.62, .30, ck), re); py = lerp(py, .12, re); pr = lerp(pr, .10, re);
      if(this.gripView>.001){
        const w=this.gripView;
        x=lerp(x,d>0?.265:.36,w);y=lerp(y,d>0?.018:-.2,w);z=lerp(z,d>0?-.5:-.45,w);
        px=lerp(px,d>0?.72:.24,w);py=lerp(py,d*.05,w);pr=lerp(pr,-d*.26,w);
      }
      if(this.swimView>.001){
        const s=this.swimView,beat=this.swimBeat,reach=.5+.5*Math.cos(beat);
        x=lerp(x,.21+.108*(1-reach),s);
        y=lerp(y,-.25+.067*reach-.04*Math.sin(beat),s);
        z=lerp(z,-.31-.30*reach,s);
        px=lerp(px,.15+.48*(1-reach),s);
        py=lerp(py,.32-.48*reach,s);
        pr=lerp(pr,.97+.41*Math.sin(beat),s);
      }
      if(this.bikeView>.001){
        const b=this.bikeView;
        x=lerp(x,.248,b);y=lerp(y,-.252+d*this.lean*.015,b);z=lerp(z,-.355,b);
        px=lerp(px,.4,b);py=lerp(py,-.08,b);pr=lerp(pr,1.34,b);
      }
      o.position.set(d * x, y, z); o.rotation.set(px, d * py, -d * pr, 'YXZ'); }
    this.gem.material.emissiveIntensity = damp(this.gem.material.emissiveIntensity, .6 + 26 * Math.pow(this.danger || 0, 1.5) * (.75 + .25 * Math.sin(t * (6 + 14 * (this.danger || 0)))), 8, dt);
  }
  arms() {
    const k = { keep: 1, vao: 1 }, LIT = 'totalEmissiveRadiance+=diffuseColor.rgb*(uFogSun*.30+uFogColor*.9+uFill*.045)*(.35+.65*max(normalize(vNormal).z,0.))*vK.x;', steel = M({ color: 0xffffff, metalness: .62, roughness: .50 }, { ...k, emit: LIT, tri: { wall: 'rock', s: .30, obj: 1, bump: .28, tint: new THREE.Color().setRGB(.80, .80, .86) }, color: '{ float g=texture2D(uNoise,vOP.xy*9.+vOP.z*5.).g; diffuseColor.rgb=mix(diffuseColor.rgb*(.9+1.5*smoothstep(.55,.75,vK.y)),vec3(.075,.040,.022),smoothstep(.50,.70,g)*.55*(1.-smoothstep(.5,.7,vK.y))); }' }), leather = M({ color: 0x5a4432, roughness: .74 }, { ...k, emit: LIT, tri: { wall: 'rock', s: .22, obj: 1, bump: .5, tint: 0xb09a86 } }), cloth = M({ color: 0x4a4541, roughness: .96 }, { ...k, emit: LIT, tri: { wall: 'bark', s: .16, obj: 1, bump: .35, tint: 0xb8aea2 } });
    const mk = d => { const g = new THREE.Group(); for (const [n, m] of [['glove', leather], ['steel', steel], ['sleeve', cloth]]) { const o = new THREE.Mesh(MDL[n], m); o.receiveShadow = true; o.scale.set(d < 0 ? .1 : -.1, .1, .1); g.add(o); } return g; };
    this.armL = mk(-1); this.armR = mk(1); this.gem = new THREE.Mesh(new THREE.SphereGeometry(.0105, 14, 10), M({ color: 0x1a0200, emissive: 0xff2a0c, emissiveIntensity: 1, roughness: .15 }, { keep: 1 })); this.gem.position.set(0, .0615, .092); const ring = new THREE.Mesh(new THREE.TorusGeometry(.0125, .0032, 8, 22), steel); ring.geometry.setAttribute('aK', new THREE.BufferAttribute(new Uint8Array(ring.geometry.attributes.position.count * 2).fill(170), 2, true)); ring.position.set(0, .0600, .092); ring.rotation.x = Math.PI / 2 - .13; this.armL.add(this.gem, ring);
    this.hands = new THREE.Group(); this.hands.add(this.armL, this.armR); this.hands.traverse(o => { o.layers.set(1); o.frustumCulled = false; }); this.cam.add(this.hands);
  }
}
