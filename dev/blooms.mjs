import './sim.mjs';
import {Section,ORDER} from '../Oblivion Line/js/world.js';
import {Player} from '../Oblivion Line/js/player.js';
import {THREE} from '../Oblivion Line/js/core.js';
import {Sound} from '../Oblivion Line/js/audio.js';
import assert from 'node:assert/strict';
const p=new Player(new THREE.PerspectiveCamera(),new Sound());
for(const world of ORDER.slice(1))assert(!new Section(world,0,1,17).route.blooms);
let slides=0,deaths=0,escapes=0;
for(const hz of [40,60,90]){
  for(const d of [0,1.2,2.2]){
    for(const index of [0,1]){
      for(const speed of ['run','sprint','winded']){
        for(const response of ['miss','early','immediate','normal','late','sidestep']){
          const s=new Section('jungle',0,d,5*131+5);
          const r=s.route,b=r.blooms[index],dt=1/hz;
          r.section=s;s.pl=p;p.reset(s);
          Object.assign(p,{x:0,z:r.origin-b.trigger,vz:speed==='sprint'?-9:-5.7,
            winded:speed==='winded',st:speed==='winded'?0:100});
          let locked=null,pressed=false;
          const eventTimes={};
          for(let frame=1;frame<2*hz&&!p.dead;frame++){
            const t=frame*dt;
            const etas={immediate:.43,normal:.225,late:.04,early:.8};
            const duck=!pressed && b.eta<=etas[response];
            pressed||=duck;
            const steer=response==='sidestep' && b.locked;
            r.update(t,dt,p);
            for(const e of s.events)eventTimes[e.type]=t;
            s.events.length=0;
            if(b.locked){
              if(!locked)locked=[b.aimX,b.aimU];
              assert.deepEqual([b.aimX,b.aimU],locked,'changed after cue');
            }else if(r.bloomCue){
              assert(Math.abs(b.aimU-(r.u(p.z)-p.vz*.43))<.001,'plant lost projected position');
            }
            if(b.active){
              const x=b.aimX*r.sign,z=r.origin-b.aimU;
              assert.equal(r.danger(x,0,z,1.04),'flytrap');
              assert(!r.danger(x,0,z,.8));
              assert(!r.danger(x,r.high,z,1.84));
              assert(!r.danger(x,-4.5,z,1.84));
            }
            p.update(dt,t,s,p.z+24,{f:steer?0:1,r:steer?1:0,sprint:speed!=='run',hold:true,crouch:duck},0);
            if(b.eta<-.17)break;
          }
          assert.equal(b.snapped,true);
          assert(eventTimes.vineStrike-eventTimes.vineWake>=.8);
          assert(eventTimes.vineBite-eventTimes.vineStrike>=.40);
          if(response==='miss'||response==='early'){
            assert.equal(p.dead,'flytrap',speed+' '+response);deaths++;
          }else{
            assert.equal(p.dead,null,[speed,response,d,index,hz].join(' '));
            if(response==='sidestep')escapes++;else slides++;
          }
        }
      }
    }
  }
}
console.log({slides,deaths,escapes});
