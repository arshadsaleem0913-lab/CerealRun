// Spitters grow out of the two banks. Each gets its own approach window.
// Aim once at release and sweep the glowing core against the moving body.
import {clamp} from './core.js';
import {cylinderHit,patterns} from './charms.js';

export function plantThorns(r){
  const side=r.phase<Math.PI?-1:1;
  r.spitters=[side,-side].map((side,i)=>({side,home:71+i*35,spitter:true,
    start:null,eta:Infinity,aimX:0,aimU:0,charge:0}));
  const types=side<0?['low','high','standard','low']:['high','low','standard','high'];
  r.thorns=types.map((type,i)=>{
    const plant=r.spitters[i>>1],trigger=43+17*i;
    return {type,side:plant.side,plant,trigger,source:trigger+20,
      wind:.71-r.level*.035,travel:.89-r.level*.032,y:patterns[type].y,
      start:null,locked:false,done:false,called:false,active:false,eta:Infinity,
      aimX:0,aimU:0,x:0,u:0,dir:0};
  });
}

export function moveThorns(r,t,p,u,x){
  r.thornCue=null;
  if(!p)return;
  const onRoad=!p.dead && !p.launch && !p.parkour && p.y>=-.08 && p.y<2.1;
  r.shotStart={x,y:p.y,z:u};
  for(const q of r.thorns){
    if(q.done)continue;
    if(q.start===null){
      if(!onRoad || !(p.ground||p.jumped) || u<q.trigger || u>q.trigger+2)continue;
      q.start=t;
      r.sound('vineWake',q.side*12,q.source);
    }
    const age=t-q.start;
    const muzzle=q.side*12.65;
    if(!q.locked){
      q.aimX=clamp(x+p.vx*r.sign*.09,-13,13);
      q.aimU=u+clamp(-p.vz,0,9)*q.travel;
      q.dir=x>0?-1:1;
      q.x=muzzle;q.u=q.source;
      if(age>=q.wind){
        q.locked=true;
        r.sound('thornShot',muzzle,q.source);
      }
    }
    const a=(age-q.wind)/q.travel;
    q.eta=q.travel-(age-q.wind);
    q.px=q.x;q.pu=q.u;
    if(q.locked){
      q.x=muzzle+(q.aimX-muzzle)*a;
      q.u=q.source+(q.aimU-q.source)*a;
      q.active=true;
      if(!q.called && q.eta<=(q.type==='standard'?q.travel:q.type==='low'?.34:.42)){
        q.called=true;
        r.sound(q.type==='standard'?'roadDodge':'routeShot',q.aimX,q.aimU);
      }
    }
    if(q.u<u-5 || Math.abs(q.x)>15 || a>1.9){
      q.done=true;q.active=false;
    }
    if(onRoad && q.eta>-.09 && !q.done)r.thornCue=q;
  }
}

export function thornHit(r,x,y,u,height){
  if(y<-.1 || y>2.1)return null;
  for(const q of r.thorns){
    if(!q.active)continue;
    const a={x:q.px,y:q.y,z:q.pu},b={x:q.x,y:q.y,z:q.u};
    if(cylinderHit(a,b,r.shotStart,{x,y,z:u},height,.26)<=1)return 'thorn';
  }
  return null;
}
