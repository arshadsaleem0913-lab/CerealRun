import {clamp, smooth} from './core.js';
import {plantThorns,moveThorns,thornHit} from './thorns.js';

// An ambush has one clock. The pose, sound, HUD and bite all read the same
// deadline. A 0.56 s slide covers the whole bite from the first blue frame.
export const LOCK=.43, BITE=.095;

export function plantBlooms(r){
  const make=(overhead,trigger,side)=>({
    overhead,trigger,side,home:trigger+11.25,
    track:.92-.035*r.level+(overhead?.04:0),
    start:null,aimX:0,aimU:0,locked:false,snapped:false,
    eta:Infinity,charge:0,active:false
  });
  r.blooms=[make(true,4.45,0),make(false,19.35,r.phase<Math.PI?1:-1)];
  r.catcher={...make(false,0,1),catcher:true};
  plantThorns(r);
}

export function moveBlooms(r,t,dt,p,u,x){
  moveThorns(r,t,p,u,x);
  r.bloomCue=null;
  const road=p && !p.dead && !p.launch && !p.parkour && p.y>=-.08 && p.y<2;
  for(const b of r.blooms){
    if(b.start===null){
      // Never ambush a rider falling back into the middle, or a runner
      // dropping down a shaft. A late arrival must have full reaction time.
      if(!road || !(p.ground || p.jumped) || u<b.trigger || u>b.trigger+1.8)continue;
      b.start=t;
      r.sound('vineWake',b.side*11,b.home);
    }
    const eta=b.eta=b.start+b.track+LOCK-t;
    b.charge=smooth(0,b.track,t-b.start);
    b.active=eta<=0 && eta>=-BITE;
    if(!b.locked){
      b.aimX=clamp(x+p.vx*r.sign*.16,-13,13);
      b.aimU=u+clamp(-p.vz,0,9)*LOCK;
      if(eta<=LOCK){
        b.locked=true;
        r.sound('vineStrike',b.aimX,b.aimU);
      }
    }
    if(!b.snapped && eta<=0){
      b.snapped=true;
      r.sound('vineBite',b.aimX,b.aimU);
    }
    if(road && eta>-dt)r.bloomCue=b;
  }
}

export function bloomHit(r,x,y,u,height){
  const hit=thornHit(r,x,y,u,height);
  if(hit)return hit;
  if(y<-.08 || y>=2.55 || y+height<=.92)return null;
  for(const b of r.blooms){
    if(!b.active)continue;
    // The lower jaw clears a slide but catches a standing or crouching body.
    const dx=Math.max(0,Math.abs(x-b.aimX)-.25);
    const dz=Math.max(0,Math.abs(u-b.aimU)-.25);
    if((dx/1.58)**2+(dz/1.02)**2<=1)return 'flytrap';
  }
  return null;
}
