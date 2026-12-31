// Contact and reaction tests use Player movement, the section clock and the same
// signals as the HUD. Start each pass separately so misses don't hide the next.
import './sim.mjs';
import {Section,ORDER} from '../Oblivion Line/js/world.js';
import {THREE} from '../Oblivion Line/js/core.js';
import {Player} from '../Oblivion Line/js/player.js';
import {Sound} from '../Oblivion Line/js/audio.js';
import {roadAttackHit} from '../Oblivion Line/js/roadAttacks.js';
import assert from 'node:assert/strict';

const p=new Player(new THREE.PerspectiveCamera(),new Sound());
const causes={ocean:'kraken',sunken:'sharkBite',desert:'sandworm',space:'roadStone',
  heaven:'sword',grid:'roadScan',loom:'roadLoom'};
let hits=0,clears=0,protectedRuns=0;
const errors=[];
for(const world of ORDER){
  if(world==='jungle'){
    assert.equal(new Section(world,0,1,5).route.incoming,undefined);
    continue;
  }
  const passes=new Section(world,0,0,5).route.incoming.length;
  for(const hz of [40,60,90])for(const d of [0,1.2,2.2])for(let i=0;i<passes;i++){
    const dt=1/hz;
    for(const mode of ['sprint','run','winded'])for(const response of ['miss','prompt','react']){
      const s=new Section(world,0,d,131*hz+5),r=s.route,q=r.incoming[i];
      const sprint=mode!=='run',winded=mode==='winded';
      const note=[world,d,hz,i,mode,response].join(' ');
      r.section=s;s.pl=p;p.reset(s);
      Object.assign(p,{z:r.origin-q.trigger,x:0,vz:sprint&&!winded?-9:-5.7,winded,st:winded?0:100});
      if(r.bikeSpeed && i>0){p.riding=true;p.vz=-r.bikeSpeed;}
      let aim=null,signal=null,pressed=false;
      const events=new Set();
      for(let j=0;j<hz*3&&!p.dead;j++){
        const t=j*dt;
        r.update(t,dt,p);
        for(const e of s.events)events.add(e.type);
        s.events.length=0;
        if(q.locked){
          aim??=[q.aimX,q.aimU];
          assert(q.x===aim[0] && q.aimU===aim[1],note+' changed course');
          if(q.active){
            assert.equal(roadAttackHit(r,q.x,-4.5,q.u,1.84),null);
            assert.equal(roadAttackHit(r,q.x,r.high,q.u,1.84),null);
          }
        }
        if(q.called)signal??=t;
        const delay=response==='prompt'?0:q.action==='move'?.31:.18;
        const act=response!=='miss'&&signal!==null&&t-signal>=delay;
        if(act && !pressed && q.action==='jump')p.jump();
        pressed||=act;
        p.update(dt,t,s,p.z+21,{f:1,r:act&&q.action==='move'?q.dir*r.sign:0,
          crouch:act&&q.action==='duck',sprint,hold:true},0);
        if(q.eta<-.22)break;
      }
      assert(signal!==null && signal>=.38,note+' missing windup');
      assert(events.has(q.action==='move'?'roadDodge':'routeShot'),note+' missing action sound');
      assert(events.has(['ocean','sunken'].includes(world)?'wakeRush':'routeAlarm'),note+' missing alert');
      if(response==='miss'){
        assert.equal(p.dead,causes[world],note);
        hits++;
      }else if(p.dead || !pressed)errors.push([note,p.dead,p.y,q.eta]);
      else clears++;
    }
    for(const y of [-4.5,7.7]){
      const s=new Section(world,0,d,54),r=s.route;
      r.section=s;s.pl=p;p.reset(s);
      Object.assign(p,{y,ground:true,z:r.origin-r.incoming[i].trigger,parkour:y>0});
      r.update(.3,dt,p);
      assert(r.incoming.every(q=>q.start===null) && !r.roadCue);
      protectedRuns++;
    }
  }
}
console.log({hits,clears,protectedRuns,errors:errors.length});
if(errors.length)console.table(errors.slice(0,12));
assert.equal(errors.length,0);
