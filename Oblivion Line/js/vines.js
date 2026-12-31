// All positions below use crossing-local x and forward distance u.
// Jump reaches for the tassel. The swing is an arc about a fixed pivot.
// Leaning across steers the free end, then normal gravity takes over.
import {clamp,lerp,smooth} from './core.js';

export const gripHeight=1.94, suspension=12;
export function vineHint(r,p,u,touch){
  if(p.swing){
    const right=p.swing.v.dir*r.sign>0;
    if(p.swing.pull>=.92)return 'Straight ahead';
    return right?(touch?'Steer right   ›':'D   ·   Swing right   ›'):(touch?'‹   Steer left':'‹   Swing left   ·   A');
  }
  if(p.vineReach)return 'Reaching for the vine';
  if(p.support?.vine){
    const d=p.support.b-u;
    if(d>6)return 'Jump at the hanging vine';
    return touch?'Tap Jump to catch the vine':'Space to catch the vine';
  }
  return '';
}

export function grabReady(p,r){
  const u=r.u(p.z);
  const v=p.support?.vine;
  if(v && u>=v.lip-6.45)return v;
  // The normal coyote jump can still reach a tassel just off the lip.
  if(p.canopy && !p.ground)return r.vines.find(o=>Math.abs(o.from.x-p.x*r.sign)<2.65 && u>o.lip && u<o.lip+1.25);
  return null;
}

export function swingTick(p,r,dt,input){
  const u=r.u(p.z),x=p.x*r.sign,v=p.vineReach;
  if(v){
    if(u<v.lip-7 || u>v.lip+1.5 || p.y<r.high-1 || p.crouched)p.vineReach=null;
    else if(u>=v.lip+.48 && Math.abs(x-v.from.x)<2.85){
      p.vineReach=null;
      const end=v.to.a-.91,ax=(v.to.x+x)/2,au=(u+end)/2;
      const span=Math.hypot(ax-x,au-u),drop=r.high+suspension-p.y;
      const arc=Math.atan2(span,drop);
      p.swing={v,x,u,ax,au,arc,end,age:0,pull:0,length2:span*span+drop*drop,
        duration:1.08+.039*span};
      p.leave();p.buffer=p.coyote=p.cx=p.slide=0;
      p.jumped=false;p.parkour=true;
      r.sound('vineGrip',x,u);
    }
  }
  const s=p.swing;
  if(!s)return false;
  s.age+=dt;
  const dir=s.v.dir;
  // Accumulate deliberate steering through the bottom of the arc. With
  // no input the vine comes up short of both ledges. Reversals are possible.
  const a=clamp(s.age/s.duration);
  if(a<.84)s.pull=clamp(s.pull+input.r*r.sign*dir*dt*2.65,-.5,1);
  const phase=a-.27*Math.sin(2*Math.PI*a)/(2*Math.PI);
  const f=.5+.5*Math.sin((phase*2-1)*s.arc)/Math.sin(s.arc);
  const miss=Math.min(5.35,Math.abs(s.v.to.x));
  const xu=lerp(s.x,s.v.to.x,f)-dir*miss*smooth(.12,1,f)*(1-clamp(s.pull));
  const next=lerp(s.u,s.end,f);
  const y=r.high+suspension-Math.sqrt(s.length2-(xu-s.ax)**2-(next-s.au)**2);
  p.vx=(xu-x)*r.sign/dt;p.vz=(u-next)/dt;p.vy=(y-p.y)/dt;
  p.x=xu*r.sign;p.z=r.origin-next;p.y=y;
  p.amt*=Math.exp(-10*dt);p.buffer=0;
  if(a===1){
    p.swing=null;p.air=0;p.vx=dir*r.sign*1.5;p.vz=-11.6;p.vy=3.15;
    p.vineFlight=true;
    r.sound('vineRelease',xu,next);
  }
  return true;
}

// A failed canopy attempt feeds a bloom below the runner. Never arm it
// for a road/tunnel jump, or for a deliberate drop off the final landing.
export function canopyFall(p,r){
  if(!p.canopy || p.swing || p.dead)return;
  const u=r.u(p.z);
  if((u>=r.last-.28 && !p.vineFlight) || !r.has(p.z)){p.canopy=p.vineFlight=false;return;}
  if(p.y<r.high-3.55 && !p.ground){
    const b=r.catcher;
    b.side=p.x*r.sign<0?-1:1;
    b.aimX=p.x*r.sign;b.aimU=u;b.snapped=true;
    r.sound('vineBite',b.aimX,u);
    p.die('flytrap',r.section);
  }
}
