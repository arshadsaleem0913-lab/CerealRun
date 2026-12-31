// The Temple Below. Local +x points toward the vent, +u toward the ramp.
// Bits in each formation mark occupied depths in the three channels.
import {clamp,lerp,rng} from './core.js';

const LOW=1, HIGH=2;
export const swimHeight=.86;
const bed=-4.5, roof=-.69;
const damp=(v,to,response,dt)=>lerp(v,to,1-Math.exp(-response*dt));

export function planTrench(r){
  const roll=rng((r.phase*1e7|0)^0xefa81);
  const forms=[
    r.level>=2 && roll()<.5?[1,1,3]:[1,1,1],
    roll()<.45?[3,2,2]:[2,2,2],
    roll.pick([[1,3,2],[2,3,1],[3,1,2],[2,1,3]]),
    roll.pick(r.level?[[3,2,1],[1,1,3],[2,3,2],[1,3,1]]:[[2,2,1],[1,2,2],[1,1,2]])
  ];
  r.trench=forms.map((lanes,index)=>{
    const fish=[];
    lanes.forEach((mask,lane)=>{
      for(const depth of [LOW,HIGH])if(mask&depth){
        const x=5.5+(lane-1)*1.94,y=depth===LOW?-3.4:-1.81;
        fish.push({lane,depth,x,y,home:x,level:y,offset:roll.range(-.20,.20),phase:roll()*6.28,u:0});
      }
    });
    return {trigger:[5.6,14.35,24.9,33.2][index],speed:roll.range(4.4,5.1)+.32*r.level,
      fish,start:null,active:false,lanes};
  });
}

export function moveShoals(r,t,p,u){
  for(const wave of r.trench){
    if(wave.start===null){
      if(!p?.swimming || p.dead || p.launch || u<wave.trigger || u>wave.trigger+4)continue;
      wave.start=t;
      // Keep the last shoal inside the tunnel and give late entries the
      // same approach distance. The fish never turn to follow the swimmer.
      wave.from=Math.min(u+14.5,r.ramp-1.8);
      r.sound('shoal',wave.fish[0].home,u+6);
    }
    const age=t-wave.start;
    wave.u=wave.from-wave.speed*age;
    wave.active=wave.u>u-2.2 && wave.u>4;
    if(!wave.active)continue;
    for(const f of wave.fish){
      f.u=wave.u+f.offset;
      f.x=f.home+.056*Math.sin(age*4.5+f.phase);
      f.y=f.level+.063*Math.cos(age*3.8+f.phase);
    }
  }
}

export function shoalHit(r,x,y,u,height){
  if(y>=roof || y+height<=bed)return null;
  for(const wave of r.trench){
    if(!wave.active)continue;
    for(const f of wave.fish){
      // Rounded nose and narrowing tail, evaluated at the swimmer's depth.
      const z=u-f.u,side=Math.abs(x-f.x);
      if(z< -1.03 || z>1.26 || side>1.04)continue;
      const dy=Math.max(0,f.y-y-height,y-f.y);
      const dx=Math.max(0,side-.31),dz=Math.max(0,Math.abs(z-.11)-.43);
      if((dx/.73)**2+(dy/.55)**2+(dz/.71)**2<1)return 'reefFangs';
    }
  }
  return null;
}

// Movement is confined to the water below the stone deck. A stroke is an
// impulse even if the key was released between ticks. Holding it keeps kicking.
export function enterWater(r,p){
  if(!r.trench || p.swimming || p.launch || p.climb || p.y> -2.32 || p.y<bed-.2)return;
  const u=r.u(p.z),x=p.x*r.sign;
  if(u<3.6 || u>=r.ramp || x<2.25 || x>8.75)return;
  p.leave();
  p.swimming=true;
  p.slide=p.slideBuffer=p.coyote=p.cx=p.air=0;
  p.crouched=p.jumped=false;
  p.vy=clamp(p.vy,-1.45,1);
  p.vz=clamp(p.vz,-8.4,-4.8);
  p.swimBeat=0;
  r.sound('wakeRush',x,u);
}

export function swim(r,p,dt,inp,fast){
  const u=r.u(p.z);
  const forward=fast?8.35:6.3+clamp(inp.f,-1,1)*.64;
  const stroke=p.buffer>0 || (inp.hold && !p.swimHeld);
  p.buffer=0;
  p.swimHeld=inp.hold;
  if(inp.crouch){
    p.vy=p.duckHeld?damp(p.vy,-5.7,18,dt):-4.8;
    if(!p.duckHeld)r.sound('swimKick',p.x*r.sign,u);
  }else if(stroke){
    p.vy=5.05;
    p.swimBeat=0;
    r.sound('swimKick',p.x*r.sign,u);
  }else if(inp.hold)p.vy=damp(p.vy,3.8,10,dt);
  else p.vy=Math.max(-1.74,p.vy-10*dt);
  p.duckHeld=!!inp.crouch;
  p.vx=damp(p.vx,clamp(inp.r,-1,1)*6.5,15,dt);
  p.vz=damp(p.vz,-forward,7,dt);
  const x=clamp((p.x+p.vx*dt)*r.sign,2.88,8.12);
  if(x===2.88 || x===8.12)p.vx=0;
  p.x=x*r.sign;
  p.z+=p.vz*dt;
  const next=r.u(p.z);
  const lower=bed+4.5*clamp((next-r.ramp)/11);
  const top=roof-swimHeight-.12;
  if(p.launch)p.vy=-4.6;
  p.y=clamp(p.y+dt*p.vy,lower,top);
  if(p.y===lower || p.y===top)p.vy=0;
  p.swimBeat+=dt*(fast?6.6:4.9);
  p.lean=damp(p.lean,p.vx/6.5,7,dt);
  p.amt=damp(p.amt,0,12,dt);
  p.best=Math.min(p.best,p.z);
  if(next>=r.ramp && p.y<=lower+.001){
    // Only leave the water on contact with the actual slope.
    p.swimming=false;
    p.stand(r.floor(p.x,p.z,lower+.03,.16),0);
    p.vy=0;
  }
}
