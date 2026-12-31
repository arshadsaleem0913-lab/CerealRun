// Distances along a crossing increase in the direction of the run. All three
// paths share one camera, one clock, and one list of physical surfaces.
import { THREE, L, clamp, lerp, smooth, rng } from './core.js';
import { fx } from './fx.js';
import { planSky, moveSky, skyHint } from './parkour.js';
import { planAttacks, updateAttacks, encounterHit, warning } from './encounters.js';
import { planCrossingTraps, moveCrossingTraps, crossingHit, crossingHint } from './crossingTraps.js';
import { planRoadAttacks,updateRoadAttacks,roadAttackHit } from './roadAttacks.js';
import { plantBlooms, moveBlooms, bloomHit } from './blooms.js';
import { vineHint } from './vines.js';
import { planTrench,moveShoals,shoalHit } from './trench.js';
import { dressCrossing } from './routeArt.js';

export const themes = {
  jungle: ['Canopy', 'Root hollow', 'Springcap', 'root', 'Snared'],
  desert: ['Rib arch', 'Catacombs', 'Lava vent', 'column', 'Entombed'],
  ocean: ['Rigging', 'Flooded hold', 'Waterspout', 'cargo', 'Crushed by cargo'],
  space: ['High nave', 'Fractured crypt', 'Gravity well', 'debris', 'Shattered'],
  heaven: ['Temple roofs', 'Lantern shrine', 'Spirit lift', 'censer', 'Censed'],
  sunken: ['Coral crown', 'Trench', 'Thermal vent', 'clam', 'Swallowed'],
  loom: ['Warp threads', 'Gear chamber', 'Tension silk', 'frame', 'Unravelled'],
  grid: ['Data span', 'Conduit', 'Glitch pad', 'barrier', 'Disconnected']
};
export const bottom = -4.5, clearance = 1.28;
const G = 24, WIND = .18, THRUST = .20;
const inside = (v, a, b) => v >= a && v <= b;
const overlap = (x, u, o, r = 0) => inside(x, o.x0-r, o.x1+r) && inside(u, o.a-r, o.b+r);
export function insertCrossing(plan, s0, seed, biome, d, loop=0) {
  const r = rng(seed ^ 0x4bd9fa), lanes = plan.out;
  // Insert only at a safe bank. The original sets, including missing bridge
  // segments, keep their lane objects and the same relative timing.
  const banks = lanes.map((l,i) => l.kind === 'ground' && i >= 6 && i <= 24 ? i : -1).filter(i=>i>=0);
  // Reserve two more 10-lane stretches for the bike and canopy crossings.
  // The world has already been generated. Move its tail and exit together.
  const extra = biome==='grid' || biome==='jungle' ? 20 : 0;
  const index = r.pick(banks) ?? 2, count = r.int(21,22)+extra;
  const part = Array.from({length:count},()=>({kind:'crossing', blocked:[], items:[], boxes:[], posts:[], walls:[]}));
  lanes.splice(index,0,...part);
  lanes.forEach((l,i)=>l.i=s0+i);
  for (const set of plan.sets) set.i0=set.lanes[0].i;
  return new Crossing(biome, d, -(s0+index-.5)*L, count*L, r, loop, extra*L);
}

class Crossing {
  constructor(biome,d,z,length,r,loop,extension) {
    this.extension=extension;
    this.loop=loop;
    this.biome=biome; this.theme=themes[biome]; this.d=d;
    this.start=z; this.end=z-length; this.sign=r.sign();
    this.lead=r.range(10,11.6); this.origin=z-this.lead; this.length=length-this.lead;
    this.high=r.range(7.1,8.1); this.phase=r()*6.28;
    this.secret=r()<.46; this.entry=r.range(4.15,4.7);
    this.ramp=this.length-r.range(18,19.5); this.finish=this.ramp+11;
    this.last=this.length-12.8;
    this.surfaces=[]; this.blocks=[]; this.traps=[]; this.pads=[]; this.tiles=[];
    this.plan(r);
  }
  u(z){return this.origin-z;}
  has(z){return z<=this.start && z>=this.end;}
  box(x0,x1,a,b,y,h,kind,walk=true) {
    const o={x0,x1,a,b,y,h,kind,base:y,dx:0,dy:0};
    this.blocks.push(o);
    if(walk)this.surfaces.push(o);
    return o;
  }
  plan(random){
    const slab=(x0,x1,a,b)=>this.box(x0,x1,a,b,0,.69,'road');
    // Cut the surface into real separate slabs, leaving the shafts open.
    const holes=this.holes=[
      {x0:this.entry-1.8,x1:this.entry+1.8,a:0,b:8.8,kind:'drop'},
      ...(this.secret?[{x0:5.4,x1:8.65,a:23.25,b:33.5,kind:'vent'}]:[]),
      {x0:2.25,x1:8.75,a:this.ramp-1.6,b:this.finish,kind:'exit'}
    ];
    let cursor=-this.lead;
    for(const o of holes){
      slab(-14,14,cursor,o.a);
      slab(-14,o.x0,o.a,o.b); slab(o.x1,14,o.a,o.b);
      cursor=o.b;
    }
    slab(-14,14,cursor,this.length);
    this.box(2.25,8.75,-.45,this.ramp,bottom,.72,'vault');
    this.box(2.25,8.75,-.42,3.25,-2.45,.45,'ledge');
    this.box(2.25,8.75,this.ramp,this.finish,0,.5,'incline');
    for(const x of [2,9])this.box(x-.25,x+.25,-.5,this.finish,0,5,'wall',false);
    this.box(2.25,8.75,-.62,-.4,0,5,'wall',false);
    if(this.biome!=='sunken')this.box(2.25,8.75,12.5,14.1,-.63, -bottom-clearance-.63,'lintel',false);
    const pad=(x,u,y)=>this.pads.push({x,u,y,until:-100});
    for(const side of [-1,1])pad(10*side,1.35,0);
    if(this.biome==='jungle')this.vines=[];
    planSky(this,random);
    if(this.vines)for(const b of this.surfaces)if(b.sky)b.canopy=true;
    planAttacks(this,random);
    if(this.secret)pad(7.05,26,bottom);
    if(this.biome==='sunken')planTrench(this);
    else this.traps.push({kind:this.theme[3],x:4.22,u:19.6,y:bottom});
    if(this.biome==='jungle')plantBlooms(this);
    else planRoadAttacks(this);
    if(this.biome==='grid')this.bikeSpeed=12.5+.24*this.level;
    else{
      this.box(-13.5,1.5,37.6,38.35,.75,.75,'hurdle');
      this.box(5.25,13.5,37.6,38.35,.75,.75,'hurdle');
    }
    planCrossingTraps(this,random);
  }
  build(S){this.section=S; dressCrossing(this,S);}
  // Keep weapons, moving supports, light and collision on the same clock.
  update(t,dt,p){
    this.t=t;
    const u=p?this.u(p.z):-100, x=p?p.x*this.sign:0;
    const w=1.75+this.d*.18;
    for(const o of this.traps){
      const phase=t*w+this.phase+o.u*.61, wave=Math.sin(phase);
      const q=smooth(-.42,.26,wave), cycle=(phase/(Math.PI*2)%1+1)%1;
      o.cx=o.x; o.dx=1.04; o.dz=.62; o.low=o.y; o.top=o.y+2.6; o.warn=0;
      if(p && p.y<-.8 && u>9.7 && u<19 && !o.told){
        o.told=true;this.sound('routeAlarm',o.x,o.u);
      }
      switch(o.kind){
        case 'censer':
          o.angle=.86*wave; o.cx=4.6+1.67*Math.sin(o.angle);
          o.low=bottom+2.85-2.22*Math.cos(o.angle)-.58; o.top=o.low+1.16;
          o.dx=o.dz=.58; break;
        case 'cargo': case 'debris':
          o.cx=4.56+1.19*wave; o.dx=.89; o.dz=.85;
          o.low=bottom+(o.kind==='debris'?.42+.35*Math.sin(phase*2):0); o.top=o.low+1.68;
          break;
        case 'frame': case 'root': case 'clam':
          o.dx=.42+1.08*q; o.cx=3.95; o.top=bottom+(.6+2*q);
          o.warn=Math.cos(phase)>0?1:0; break;
        default:
          o.low=bottom+.08+2.47*(1-q); o.top=-.69; o.warn=cycle>.81?1:0;
      }
    }
    moveSky(this,t,p,u);
    updateAttacks(this,t,p,u,x);
    if(this.trench)moveShoals(this,t,p,u);
    moveCrossingTraps(this,t,p,u,x);
    if(this.blooms)moveBlooms(this,t,dt,p,u,x);
    else updateRoadAttacks(this,t,dt,p,u,x);
    for(const pad of this.pads){
      const close=p && Math.abs(p.y-pad.y)<1.5 && u>pad.u-9 && u<pad.u+1 && Math.abs(x-pad.x)<5;
      if(close && !pad.near)this.sound('routeHint',pad.x,pad.u);
      pad.near=close;
    }
    this.animate?.(t,dt,p);
  }
  sound(type,x,u){this.section.events.push({type,x:x*this.sign,z:this.origin-u});}
  top(b,u){return b.kind==='incline'?lerp(bottom,0,clamp((u-this.ramp)/11)):b.y;}
  floor(wx,z,cap,margin){
    const x=wx*this.sign,u=this.u(z);
    let best=null;
    for(const b of this.surfaces){
      if(b.gone || !overlap(x,u,b,b.sky?Math.min(margin,.24):Math.min(margin,.1)))continue;
      const y=this.top(b,u);
      if(y<=cap && (!best || y>best.y))best={y,b:null,route:b};
    }
    return best;
  }
  ceiling(wx,z,feet){
    if(!this.has(z))return Infinity;
    const x=wx*this.sign,u=this.u(z);
    let low=Infinity;
    for(const b of this.blocks){
      if(b.gone || !overlap(x,u,b,.23))continue;
      const roof=this.top(b,u)-b.h;
      if(roof>=feet-.01)low=Math.min(low,roof);
    }
    return low;
  }
  push(p,rad,ox,oz){
    let x=p.x*this.sign,u=this.u(p.z);
    const prevX=ox*this.sign,prevU=this.u(oz);
    for(const b of this.blocks){
      if(b.gone || !overlap(x,u,b,rad))continue;
      const top=this.top(b,u);
      if(p.y>=top-(b.kind==='incline'?.35:.155) || p.y+p.height<=top-b.h+.003) continue;
      // Slide along the contacted face, including shaft lips and the low rib.
      if(prevU<=b.a-rad+.001)u=b.a-rad;
      else if(prevU>=b.b+rad-.001)u=b.b+rad;
      else if(prevX<=b.x0-rad+.001)x=b.x0-rad;
      else if(prevX>=b.x1+rad-.001)x=b.x1+rad;
      else {
        // Feet can leave a lip before the shoulder radius clears it. If the
        // next tick begins inside that side face, finish sliding out of it.
        const dx0=x-b.x0+rad,dx1=b.x1+rad-x,du0=u-b.a+rad,du1=b.b+rad-u;
        const depth=Math.min(dx0,dx1,du0,du1);
        if(depth===dx0)x=b.x0-rad;
        else if(depth===dx1)x=b.x1+rad;
        else if(depth===du0)u=b.a-rad;
        else u=b.b+rad;
      }
      p.bumped=1;
    }
    p.x=clamp(x,-13,13)*this.sign; p.z=this.origin-u;
  }
  danger(wx,y,z,height){
    const x=wx*this.sign,u=this.u(z);
    for(const o of this.traps){
      if(Math.abs(x-o.cx)>o.dx+.25 || Math.abs(u-o.u)>o.dz+.26 || y>=o.top || y+height<=o.low || o.top-o.low<.08)continue;
      return 'routeTrap';
    }
    const hit=this.blooms?bloomHit(this,x,y,u,height):roadAttackHit(this,x,y,u,height);
    return hit || (this.trench && shoalHit(this,x,y,u,height)) || crossingHit(this,x,y,u,height) || encounterHit(this,x,y,u,height);
  }
  begin(p,t,dt){
    if(!this.has(p.z)){p.launch=null;return;}
    const u=this.u(p.z),x=p.x*this.sign;
    const vent=p.swimming && p.y<=bottom+.88;
    if(!p.launch && (p.ground || vent) && !p.dead){
      const pad=this.pads.find(o=>Math.abs(x-o.x)<1.21 && Math.abs(u-o.u)<1.6 && Math.abs(o.y-p.y)<(vent?.91:.18) && t>o.until);
      if(pad){
        pad.until=t+1.8; pad.trigger=t;
        p.launch={pad,start:t,elapsed:0};
        this.sound('routeWind',pad.x,pad.u);
      }
    }
    const f=p.launch;
    if(!f)return;
    f.elapsed=t-f.start;
    const pad=f.pad;
    if(!f.fired){
      if((!p.ground && !p.swimming) || Math.abs(x-pad.x)>1.55 || Math.abs(u-pad.u)>2.45){
        p.launch=null; pad.trigger=undefined; return;
      }
      if(f.elapsed<WIND)return;
      p.swimming=false;
      f.fired=true; f.age=0;
      f.speed=clamp(-p.vz+2.2,10.6,11.2);
      f.impulse=Math.sqrt((G*THRUST*.5)**2+2*G*(this.high+1.58-p.y))-G*THRUST*.5;
      p.leave(); p.vy=0; p.buffer=p.coyote=0; p.air=0; p.jumped=false;
      p.shake=Math.max(p.shake,.32);
      this.sound('routeFire',pad.x,pad.u);
    }
    if(f.age>2.3 || (p.ground && f.age>.3)){p.launch=null;return;}
    f.age+=dt;
  }
  thrust(p,dt,strafe,forward){
    const f=p.launch;
    if(!f?.fired)return;
    const low=f.pad.y<0, age=f.age;
    // The buried lift guides the rider vertically through its throat first.
    // Once clear, the rising current bends toward the broad final landing.
    const target=low?7.1: f.pad.x;
    const steer=low && age<.53?1.35:4.6;
    const aim=(target*this.sign-p.x)*(age<.62?4.6:.88);
    p.vx=lerp(p.vx,clamp(aim+strafe*steer,-5.6,5.6),1-Math.exp(-dt*9));
    p.vz=lerp(p.vz,-f.speed+clamp(1-forward,0,2)*(age<.68?.16:1.6),1-Math.exp(-dt*16));
    const burn=clamp((THRUST-age+dt)/dt);
    p.vy+=dt*(burn*f.impulse/THRUST-(1-burn)*G);
    if(age<.55)fx.add.emit(2,{p:[p.x,p.y-.17,p.z],spread:[.55,.1,.55],vel:[0,3,0],
      vs:[1.7,2,1.7],life:.34,size:.14,col:this.light,g:-4,stretch:.46});
  }
  hint(p,touch){
    const u=this.u(p.z),x=p.x*this.sign;
    const gap=this.section?.logGap;
    if(!p.dead && gap && p.z>gap.edge && p.z<gap.edge+9 && Math.abs(p.x-gap.x)<3)
      return 'Broken trunk   ·   Sprint and jump';
    if(p.dead || u< -this.lead-4 || u>this.length)return '';
    if(p.launch?.fired)return p.launch.pad.y<0?'':this.theme[0]+'   ·   Sprint and jump at the gold marks';
    if(this.trench && (p.swimming || (u>=0 && u<9 && p.y<-.65))){
      if(u<15)return touch?'Swim up or dive · Steer with the stick':'Space to rise · C to dive · A/D to steer';
      if(this.secret && u>16.4 && u<25.4)return 'Dive to the gold vent for a lift';
      if(u>this.ramp-5)return 'Follow the blue ramp';
      return '';
    }
    if(this.secret && p.y< -1 && u>20.5 && u<25 && x>5.5)return this.theme[2]+'   ·   Follow the light';
    if(p.riding && u<14)return touch?'Bike · Steer with the stick · Tap Jump':'Bike · A/D to steer · Space to jump';
    if(this.vines && p.parkour && u>47 && (u<110 || p.swing || p.vineFlight) && !p.support?.shortcut){
      if(this.alert?.sky && !p.swing)return warning(this);
      return vineHint(this,p,u,touch);
    }
    const road=crossingHint(this,p,u,x,touch);
    if(road)return road;
    if(this.alert)return warning(this);
    if(p.parkour && u<45+this.extension)return skyHint(this,p,u);
    if(p.y< -1 && u<14.1)return this.theme[1]+'   ·   Hold '+(touch?'Crouch':'C or Left Ctrl');
    if(p.y< -1 && u>=14.1 && u<18.5)return this.sign>0?'Move right':'Move left';
    if(p.y<1 && u<0)return 'Gold lifts   ·   Blue descends '+(this.sign>0?'on the right':'on the left');
    return '';
  }
}
