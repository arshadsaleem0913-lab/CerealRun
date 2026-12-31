// Last bend in the surface road and the flyover. Distances are in crossing
// coordinates. Keep the ramp (x >= 2.25), vent and high return lanes open.
import {planSkulls,moveSkulls,skullHit} from './skullGate.js';

export function planCrossingTraps(r,random){
  const gate=46.8+r.extension+random.range(-.45,.45);
  const end=r.length-random.range(8.6,9.6);
  const offset=random.range(-.23,.23);
  const split=random.pick([-4.43,-2.04]);
  const leftHigh=random()<.5;
  const traps=[];
  function add(kind,x0,x1,u,y){
    const o={kind,x:(x0+x1)/2,x0,x1,u,y,low:y,top:y+2.9,dz:.40,dx:0};
    traps.push(o);
    return o;
  }
  for(let i=0;i<3;i++){
    const x=offset-6.32*i;
    const radius=1.36+.083*r.level;
    add('guard',x-radius,x+radius,gate,0);
  }
  if(r.bikeSpeed)add('low',-7.69,1.98,end,0);
  else{
    add(leftHigh?'high':'low',-7.69,split,end,0);
    add(leftHigh?'low':'high',split,1.98,end,0);
  }
  for(const side of [-1,1]){
    add('high',side>0?7.99:-12.58,side>0?12.58:-7.99,r.last-1.24,r.high).side=side;
  }
  r.crossingTraps={gate,end,split,leftHigh,traps,offset};
  if(r.biome==='desert')planSkulls(r);
}

export function moveCrossingTraps(r,t,p,u,x){
  const c=r.crossingTraps;
  const a=t*(1.59+.13*r.level)+r.phase;
  c.shift=(.71+.10*r.level)*Math.sin(a);
  for(const o of c.traps){
    const high=o.kind==='high';
    if(o.kind==='guard')o.dx=Math.min(c.shift,2.0-o.x1);
    else{
      const wave=Math.sin(a*1.68+o.u);
      o.low=o.y+(high?1.29+.105*wave:.064);
      o.top=o.low+(high?.54:.48+.055*wave);
      o.dz=.27;
    }
  }
  if(r.skulls)moveSkulls(r,t,p,u,x);
  if(!p || p.dead)return;
  const onRoad=p.y>-.1 && p.y<2.2 && !p.launch?.fired && x<2.25;
  const cue=p.parkour && Math.abs(x)>7.97 && u>r.last-16 && u<r.last-1?'sky':
    onRoad && u>c.gate-10.5 && u<c.gate?'guard':
    onRoad && u>c.end-9.8 && u<c.end?'split':'';
  if(cue && !c[cue]){
    c[cue]=true;
    r.sound('routeAlarm',cue==='sky'?Math.sign(x)*10:cue==='guard'?0:-3.2,
      cue==='sky'?r.last-1.24:cue==='guard'?c.gate:c.end);
  }
}

export function crossingHit(r,x,y,u,height){
  for(const o of r.crossingTraps.traps){
    if(Math.abs(u-o.u)>o.dz+.24 || x<o.x0+o.dx-.22 || x>o.x1+o.dx+.22)continue;
    if(y+height>o.low && y<o.top)return o.kind==='guard'?'roadGuard':'sweepRoute';
  }
  return r.skulls?skullHit(r,x,y,u,height):null;
}

export function crossingHint(r,p,u,x,touch){
  const c=r.crossingTraps;
  if(p.parkour && Math.abs(x)>7.97 && u>r.last-14.6 && u<r.last-.65){
    const side=r.alert?.sky?((r.alert.side*r.sign>0?'Left':'Right')+'   ·   '):'';
    return side+(touch?'Sprint + Crouch to slide':'Sprint + C to slide');
  }
  if(p.y<-.1 || p.y>2.2 || p.parkour)return '';
  if(r.bikeSpeed){
    if(x<2.2 && u>34.6+r.extension && u<c.gate+.48)return 'Steer between the blocks';
    if(x<2.2 && u>c.gate+.48 && u<c.end+.5 && x>-8.3)return 'Jump the red barrier';
    return '';
  }
  if(u>32.1 && u<37.6 && (x<1.85 || x>4.9))return 'Jump or move through the gap';
  if(x>2.2)return '';
  if(u>38.47+r.extension && u<c.gate+.48){
    if(r.skulls)return 'Aim between the frames';
    return 'Run between the moving pillars';
  }
  if(u>c.gate+.48 && u<c.end+.5 && x>-8.3){
    const leftHigh=c.leftHigh===(r.sign>0);
    return leftHigh?'Left duck   ·   Right jump':'Left jump   ·   Right duck';
  }
  return '';
}
