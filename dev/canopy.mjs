import './sim.mjs';
import {Section} from '../Oblivion Line/js/world.js';
import {Player} from '../Oblivion Line/js/player.js';
import {THREE} from '../Oblivion Line/js/core.js';
import {Sound} from '../Oblivion Line/js/audio.js';
import assert from 'node:assert/strict';
const p=new Player(new THREE.PerspectiveCamera(),new Sound());
const errors=[];
let landings=0,bites=0,spikes=0,dodges=0,laser=0;
function set(seed,d){
  const s=new Section('jungle',0,d,seed*131+5);
  s.pl=p;p.reset(s);
  const r=s.route;r.section=s;r.light=[1,1,1];
  return {s,r};
}
for(const [seed,d] of [[3,0],[5,1.8],[8,2.2],[11,.6]])for(const hz of [40,60,90]){
  const dt=1/hz;
  for(let i=0;i<6;i++)for(const mode of ['miss','wrong','still','tap','hold','late','laser']){
    const {s,r}=set(seed,d),v=r.vines[i];
    Object.assign(p,{x:v.from.x*r.sign,z:r.origin-v.lip+7,y:r.high,st:8,winded:true,vz:-12.78});
    p.stand({route:v.from,b:null},0);
    let press=false,released=false,grabbed=false,arrived=false;
    const events=new Set();
    for(let j=0;j<hz*3.8 && !p.dead;j++){
      const t=j*dt,u=r.u(p.z);
      if(mode!=='miss' && !press && u>=v.lip-(mode==='late'?1:4.6)){p.jump();press=true;}
      let right=0;
      if(p.swing){
        grabbed=true;
        if(mode!=='still' && p.swing.age>.24 && p.swing.pull<.99)
          right=r.sign*v.dir*(mode==='wrong'?-1:1);
      }
      r.update(t,dt,p);
      p.update(dt,t,s,p.z+(mode==='laser'&&p.swing?.age>.35?.1:24),
        {f:1,r:right,sprint:true,hold:mode==='hold',crouch:false},0);
      if(grabbed && !p.swing)released=true;
      if(p.swing){
        const a=p.swing;
        const length=(a.ax-p.x*r.sign)**2+(a.au-r.u(p.z))**2+(r.high+12-p.y)**2;
        assert(Math.abs(length-a.length2)<.0001,'vine changed length');
        assert(p.st===8 && p.parkour,'swing lost stamina');
      }
      for(const e of s.events)events.add(e.type);
      s.events.length=0;
      if(p.support===v.to){arrived=true;break;}
    }
    const note=[seed,hz,i,mode,p.dead,p.x,r.u(p.z)];
    if(mode==='laser'){
      if(p.dead!=='laser')errors.push(note);else laser++;
    }else if(['miss','wrong','still'].includes(mode)){
      if(p.dead!=='flytrap'||!events.has('vineBite')||!r.catcher.snapped)errors.push(note);else bites++;
    }else if(!arrived||!released||!events.has('vineGrip')||!events.has('vineRelease'))errors.push(note);
    else landings++;
  }
  for(let i=0;i<4;i++)for(const sprint of [true,false])for(const response of ['miss','prompt','delayed']){
    const {s,r}=set(seed,d),q=r.thorns[i];
    Object.assign(p,{x:0,z:r.origin-q.trigger+.5,vz:sprint?-9:-5.7});
    let aim=null,go=null;
    for(let j=0;j<hz*2.4 && !p.dead;j++){
      const t=j*dt;
      if(q.called)go??=t;
      const act=go!==null && response!=='miss' && t-go>=(response==='prompt'?0:q.type==='standard'?.27:.16);
      if(act && q.type==='low' && p.ground && q.eta>0)p.jump();
      r.update(t,dt,p);
      if(q.locked){
        aim??=[q.aimX,q.aimU];
        assert.deepEqual(aim,[q.aimX,q.aimU]);
        assert(!r.danger(q.x*r.sign,-4.5,r.origin-q.u,1.84));
        assert(!r.danger(q.x*r.sign,r.high,r.origin-q.u,1.84));
      }
      p.update(dt,t,s,p.z+24,{f:1,r:act && q.type==='standard'?q.dir*r.sign:0,
        hold:true,sprint,crouch:act && q.type==='high'},0);
      if(q.eta<-.15)break;
    }
    const note=[seed,hz,i,q.type,sprint,response,p.dead,p.y];
    if(go===null || !s.events.some(e=>e.type==='thornShot'))errors.push(note);
    else if(response==='miss'){if(p.dead!=='thorn')errors.push(note);else spikes++;}
    else if(p.dead)errors.push(note);
    else dodges++;
  }
}
console.log({landings,bites,laser,spikes,dodges,errors:errors.length});
if(errors.length)console.table(errors.slice(0,12));
assert.equal(errors.length,0);
