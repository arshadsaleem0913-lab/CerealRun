// Encounters on the exposed part of the crossing. All distances use
// the local road frame (+u is forwards, x is mirrored with the entrance).
import {clamp,lerp,smooth} from './core.js';

const attacks={
  ocean:  [['squid','Giant squid','move'],['tentacles','Tentacles','jump']],
  sunken: [['shark','Reef shark','move'],['shark','Rising shark','duck']],
  desert: [['sandworm','Sandworm','move'],['wormBack','Burrowing worm','jump']],
  space:  [['shard','Falling spire','move'],['orbit','Orbiting stone','duck']],
  heaven: [['swords','Spirit blades','move'],['swords','Sword fan','duck']],
  loom:   [['spool','Loose spool','move'],['thread','Taut thread','jump']],
  grid:   [['block','Data block','move'],['scan','Low blocks','jump']]
};
export function planRoadAttacks(r){
  const pair=attacks[r.biome],bike=r.biome==='grid';
  // Four more passes on the long straight. Leave a full jump's recovery
  // before the next impact, and end low so steering is free for the gate.
  const sequence=bike?[...pair,...(r.phase<Math.PI?pair:[pair[1],pair[0]]),...pair]:pair;
  r.incoming=sequence.map(([kind,name,action],i)=>({
    kind,name,action,trigger:i===0?4.72:bike?21.7+(i-1)*r.extension/4:18.85,
    side:(i%2?-1:1)*(r.phase<Math.PI?1:-1),
    speed:10.6+r.level*.46,wind:bike?.4:.46-.025*r.level,
    travel:bike?(action==='jump'?.73:.8):(i?.83:.93),
    start:null,locked:false,called:false,done:false,active:false,
    x:0,u:0,aimX:0,aimU:0,dir:0,eta:Infinity
  }));
}

// Lock the path before giving the action cue. No steering after that. The
// estimated contact time can still change if the runner brakes or speeds up.
export function updateRoadAttacks(r,t,dt,p,u,x){
  r.roadCue=null;
  if(!p)return;
  const onRoad=!p.dead && !p.parkour && !p.launch && p.y>=-.08 && p.y<2.35;
  for(const q of r.incoming){
    if(q.done)continue;
    const lateral=q.action==='move';
    if(q.start===null){
      if(!onRoad || !(p.ground || p.jumped) || u<q.trigger || u>q.trigger+1.7)continue;
      q.start=t;
      const water=r.biome==='ocean'||r.biome==='sunken';
      if(r.biome==='desert')r.sound('rumble',x,u+8);
      r.sound(water?'wakeRush':'routeAlarm',clamp(x+q.side*6,-13,13),u+8);
    }
    const age=t-q.start;
    if(!q.locked){
      q.aimX=clamp(x+clamp(p.vx*r.sign*.14,-.8,.8),-13,13);
      q.aimU=u+(q.speed+clamp(-p.vz,0,r.bikeSpeed||9))*q.travel;
      // Prefer the wide bank. Never direct a dodge into the blue drop.
      q.dir=q.trigger>34?(x<0?1:-1):x< -6 || (x>5.8 && x<9.45)?1:-1;
      if(age>=q.wind)q.locked=true;
    }
    const progress=clamp(age/q.wind);
    q.u=q.locked?q.aimU-q.speed*(age-q.wind):lerp(q.trigger+24.9,q.aimU,progress);
    q.x=clamp(q.aimX+q.side*4.8*(1-smooth(0,1,progress)),-13,13);
    q.eta=(q.u-u)/(q.speed+clamp(-p.vz,0,r.bikeSpeed||9));
    const signal=lateral?q.travel:q.action==='duck'?.34:.37;
    if(q.locked && !q.called && q.eta<=signal+.001){
      q.called=true;
      r.sound(q.action==='move'?'roadDodge':'routeShot',q.x,q.u);
    }
    if(q.u<1 || q.u<u-5.8 || age>4.2){q.done=true;q.active=false;continue;}
    q.active=q.locked && q.u<r.length;
    if(onRoad && q.eta>-.085)r.roadCue=q;
  }
}

export function roadAttackHit(r,x,y,u,height){
  if(y<-.08 || y>3.95)return null;
  for(const q of r.incoming){
    if(!q.active)continue;
    const lateral=q.action==='move',duck=q.action==='duck';
    const reach=q.kind==='shark'?2.65:q.kind==='squid'?2.2:lateral?1.92:1.08;
    const across=q.kind==='sandworm'?1.63:lateral?1.32:q.kind==='shark'?1.6:3.68;
    // u is the front of the attack. The rear of the breaching shark
    // rises clear of the player's head as the tail crosses the lane.
    const z=u-q.u,dx=Math.abs(x-q.x);
    if(z<-.23 || z>reach+.23 || dx>across+.25)continue;
    if(duck && y+height<=1.18+(q.kind==='shark'?Math.max(0,z-1.34)*.66:0))continue;
    if(q.action==='jump' && y>=.61)continue;
    if(lateral && y>=2.48)continue;
    return q.kind==='shark'?'sharkBite':q.kind==='squid'||q.kind==='tentacles'?'kraken':
      r.biome==='desert'?'sandworm':r.biome==='space'?'roadStone':r.biome==='heaven'?'sword':
      r.biome==='loom'?'roadLoom':'roadScan';
  }
  return null;
}
