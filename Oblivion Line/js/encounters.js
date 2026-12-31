// Warnings, motion and collisions share one clock. All coordinates are
// crossing-local. Attacks lock at the tell and never home after release.
import {clamp, smooth} from './core.js';
const floor=-4.5;
const themes={
  jungle: {sky:'vine',cross:['spores','spikes'],end:['charge','wall','crush']},
  desert: {sky:'bones',cross:['spear','eruption'],end:['roll','crush','wall']},
  ocean:  {sky:'mast',cross:['cannon','spikes'],end:['tentacle','roll','wall']},
  space:  {sky:'fragment',cross:['pulse','spikes'],end:['collapse','roll','crush']},
  heaven: {sky:'bell',cross:['charm','spear'],end:['crush','wall','rotor']},
  sunken: {sky:'manta',cross:['vent','pulse'],end:['charge','wall','crush']},
  loom:   {sky:'spool',cross:['needle','spikes'],end:['rotor','wall','collapse']},
  grid:   {sky:'cube',cross:['glitch','grid'],end:['wall','rotor','collapse']}
};
const shots=new Set(['spores','spear','cannon','charm','needle','glitch']);
const ceiling=new Set(['collapse','crush']);
const low=new Set(['spikes','eruption','vent','pulse']);
export function planAttacks(r,random){
  const theme=themes[r.biome],level=r.level;
  r.attacks=[];
  function add(kind,u,x,action,sky=false){
    const o={kind,u,x,action,sky,y:sky?r.high:floor,cx:x,cu:u,active:false,
      started:null,age:0,warning:false,shot:shots.has(kind),ceiling:ceiling.has(kind),
      strip:low.has(kind)||kind==='grid'||kind==='roots',dx:0,dz:0,low:0,top:0};
    r.attacks.push(o);
    return o;
  }
  // 7+ metres between actions, even when sprinting. The far end of the
  // first trap, then the mouth of the lift, remain free of crossfire.
  const cross=random.pick(theme.cross);
  const duck=cross==='grid'||(shots.has(cross) && random()<.5);
  const mid=add(cross,26.9,2.25,duck?'Duck':'Jump');
  mid.width=r.secret?3.08:6.5;
  mid.x+=mid.width*.5;
  // Either full-width headroom challenge or a forced lane change, never both.
  const fin=random.pick(level?theme.end:[theme.end[0],theme.end[1]]);
  const right=r.secret || random()<.56;
  const last=add(fin,37.85,right?6.96:4.04,ceiling.has(fin)?'Duck':right?'Left':'Right');
  last.side=right?1:-1;
  r.pool={a:35,b:r.ramp-r.extension-.1,y:floor-.25,side:last.side,enabled:!last.ceiling};
  // Only a broad landing can be attacked. The shaft and the
  // inside half of the landing always have a clear line to the drop.
  if(random()<.42+level*.13){
    const side=random.sign();
    const kind=r.biome==='heaven' && random()<.5?'spirit':theme.sky;
    const a=add(kind,49.1,11.68*side,side>0?'Left':'Right',true);
    a.side=side;
  }
  if(r.extension){
    // Start the next warning beyond the old pool. Alternate between
    // lane changes and full-width fences before the new return ramp.
    const step=r.extension/6;
    for(let i=2;i<=6;i++){
      const u=last.u+step*i;
      if(i%2){
        const high=(i===3)===right;
        add(r.vines?(high?'roots':'spikes'):'grid',u,5.5,high?'Duck':'Jump').width=6.5;
      }else{
        const side=i===4?last.side:-last.side;
        add(r.vines?(i===4?'charge':'rootWall'):i===4?'rotor':'wall',u,5.5+1.46*side,side>0?'Left':'Right').side=side;
      }
    }
  }
  // Keep the same random draws for the upper lane and road on old seeds.
  if(r.biome==='sunken'){
    r.attacks=r.attacks.filter(o=>o.sky);
    r.pool.enabled=false;
  }
}
export function updateAttacks(r,t,p,u,x){
  r.alert=null;
  for(const o of r.attacks){
    const {kind,sky,side}=o;
    const inTier=p && !p.dead && (sky?p.parkour && x*side>8.1:p.y<-.85 && !p.launch?.fired);
    const distance=o.u-u;
    const range=sky?13.4:o.side?10.8:8.45;
    if(inTier && o.started===null && distance<range && distance>0){
      o.started=t;
      // Aim once, keeping the advertised escape lane clear.
      o.aim=side?clamp(x-o.x,-.32,.32):0;
      r.sound('routeAlarm',o.shot?2.4:o.x,o.u);
    }
    const age=o.started===null?-1:t-o.started;
    const wind=sky?.69:o.side?.72:.59;
    const a=age-wind;
    const rise=smooth(0,.24,a);
    o.age=age;o.warning=age>=0 && a<0;o.active=a>=0;
    o.cx=o.x;o.cu=o.u;o.low=o.y;o.top=o.y+2.65;o.dx=1.29;o.dz=.55;
    if(o.active && !o.fired){
      o.fired=true;r.sound(o.shot?'routeShot':'crack',o.x,o.u);
    }
    if(sky){
      const swing=Math.sin(4.2*a);
      o.dx=1.02;o.dz=.56;
      o.cx+=side*.45*swing;
      o.low+=.12+.3*Math.abs(swing);o.top=o.low+2.16;
      if(kind==='spirit'||kind==='manta'){
        o.cx=o.x+o.aim;
        o.cu=o.u+2.4-5.7*Math.max(0,a);
        o.active=o.active&&o.cu>45;
        o.top=o.y+1.85;
      }
    }else if(o.shot){
      // A single horizontal shot traverses the marked slice. Clip its
      // travel to the wall or the launcher cutout, whichever comes first.
      o.dx=.35;o.dz=.31;
      o.cx=2.25+Math.max(0,a)*7.4;
      o.low+=o.action==='Duck'?1.3:.13;o.top=o.low+.42;
      o.active=o.active && o.cx<2.25+o.width-.24;
    }else if(o.strip){
      o.dx=o.width/2;o.dz=.34;
      const raised=rise*(1-smooth(1.56,1.86,a));
      if(o.action==='Duck'){o.low+=1.3;o.top=o.low+1.8*raised;}
      else o.top=o.low+.66*raised;
      o.active=o.active && raised>.05;
    }else if(o.ceiling){
      o.cx=5.5;o.dx=3.22;o.dz=kind==='collapse'?1.77:.85;
      o.top=-.71;o.low=o.top-.16-2.36*rise;
      if(kind==='collapse')o.cu+=1.9*Math.min(2,Math.max(0,a));
    }else if(kind==='roll'||kind==='charge'){
      o.cx+=o.aim;
      o.cu+=3.6-Math.max(0,a)*6.2;
      o.dx=.94;o.dz=.94;o.top=floor+1.88;
      o.active=o.active && o.cu>o.u-4.25;
    }else{
      o.cx+=side*1.84*(1-rise);
      if(kind==='rotor'){o.dx=1.18;o.top=floor+2.36;o.dz=.29;}
      if(kind==='tentacle')o.cx+=side*.42*Math.sin(a*4);
    }
    const passed=u>o.cu+o.dz+.34;
    if(inTier && age>=0 && !passed && (o.warning||o.active) && !r.alert)r.alert=o;
  }
  if(r.trench)return;
  const pool=r.pool,fin=r.attacks[1];
  pool.y=floor-.23+.53*smooth(.36,1.02,fin.age);
  if(!r.alert && pool.enabled && p?.y<-.85 && fin.age>=0 && u<pool.b)r.alert=fin;
}
export function encounterHit(r,x,y,u,height){
  for(const a of r.attacks){
    if(!a.active || y>=a.top || y+height<=a.low || Math.abs(u-a.cu)>a.dz+.25)continue;
    const dx=x-a.cx;
    if(Math.abs(dx)>a.dx+.24)continue;
    if(a.kind==='roll'||a.kind==='rotor'){
      const dy=Math.max(0,Math.abs(y+height/2-a.low-a.dx)-height/2);
      if(Math.hypot(Math.max(0,Math.abs(dx)-.24),dy)>a.dx)continue;
    }
    return a.sky?'skyStrike':a.shot?'crossfire':a.ceiling?'crushedBelow':a.kind==='rotor'?'blades':'ambush';
  }
  const pool=r.pool;
  if(pool.enabled && y<pool.y-.02 && u>=pool.a && u<=pool.b && (x-5.5)*pool.side>-.45 && x>=2.25 && x<=8.75)return 'surge';
  return null;
}
export function warning(r){
  const o=r.alert;
  let a=o.action;
  if(a==='Left'||a==='Right'){
    if(r.sign<0)a=a==='Left'?'Right':'Left';
    a='Move '+a.toLowerCase();
  }
  return (o.sky?r.theme[0]:r.theme[1])+'   ·   '+a;
}
