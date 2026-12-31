// The three Bone Waste seals release together. The outer heads jump into
// the two openings. The middle one springs directly out of the centre seal.
import {clamp,lerp,smooth} from './core.js';

const leap=.302;
export function planSkulls(r){
  const gates=r.crossingTraps.traps.filter(o=>o.kind==='guard');
  const heads=gates.map((frame,i)=>({
    frame,home:frame.x,target:(frame.x+gates[1].x)/2,x:frame.x,u:frame.u,
    side:i-1,y:1.45,w:frame.x1-frame.x0,h:2.82,spread:0
  }));
  r.skulls={heads,action:r.phase<Math.PI?'duck':'jump',name:'Skulls',start:null,
    dir:0,called:false,locked:true,charge:0,age:-1,eta:Infinity,active:false,travel:.416};
}

export function moveSkulls(r,t,p,u,x){
  const a=r.skulls,c=r.crossingTraps;
  r.skullCue=null;
  const distance=c.gate-u, speed=clamp(-(p?.vz||0),4.4,9);
  const road=p && !p.dead && !p.launch && !p.parkour && p.y>=-.08 && p.y<2.35 && x<2.25;
  // Leave a full stride after the sandworm's barricade. Use approach speed
  // to time takeoff, then let the skulls follow their own arcs even if the
  // runner brakes, changes direction or looks back.
  const takeoff=(3+speed)*a.travel;
  if(a.start===null && road && distance>0 && distance<=takeoff){
    a.start=t;
    a.dir=x<a.heads[1].home+c.shift?-1:1;
    r.sound('boneLeap',x,c.gate);
  }
  const age=a.age=a.start===null?-1:t-a.start;
  a.called=age>=0;
  a.charge=smooth(10.4,takeoff,distance);
  const forward=age<0?0:3*age+14*Math.max(0,age-a.travel)**2;
  a.eta=(distance-forward)/(speed+3);
  if(road && distance<=8.75 && a.eta>=-.065)r.skullCue=a;
  const high=a.action==='duck';
  const flight=smooth(0,leap,age);
  const arc=Math.sin(Math.PI*flight);
  const spread=smooth(.14,leap,age);
  const shiftAt=when=>(.71+.10*r.level)*Math.sin(when*(1.59+.13*r.level)+r.phase);
  const landing=age<0?0:shiftAt(a.start+a.travel);
  a.flight=flight;
  a.active=age>=leap && age<.82;
  for(const h of a.heads){
    const base=h.frame;
    const start=age<0?base.dx:Math.min(shiftAt(a.start),2-base.x1);
    // The seals flanking the chosen lane spring together. The third
    // spreads its horns across the far opening. Both gaps stay playable.
    const paired=h.side!==a.dir;
    const pairX=a.heads[1].home+a.dir*(h.side===0?2.37:3.95);
    h.x=lerp(h.home+start,(paired?pairX:h.target)+landing,flight);
    h.reach=paired?.84:1.62;
    h.u=c.gate-forward;
    h.h=lerp(2.82,high?1.48:.505,flight);
    h.w=lerp((base.x1-base.x0)*.92,high?(paired?1.5:1.81):1.03,flight);
    h.y=lerp(1.45,high?1.68:.272,flight)+arc*(high?.78:.43);
    h.spread=spread;
  }
}

export function skullHit(r,x,y,u,height){
  const a=r.skulls;
  if(!a.active || y<-.08)return null;
  for(const h of a.heads){
    if(Math.abs(u-h.u)>.45 || Math.abs(x-h.x)>h.reach+.23)continue;
    if(y<h.y+h.h*.5 && y+height>h.y-h.h*.5)return 'skullBite';
  }
  return null;
}
