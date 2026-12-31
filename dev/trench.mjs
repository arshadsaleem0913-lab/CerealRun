// Verify the swimming controls and one-hit traffic with actual Player physics.
import './sim.mjs';
import assert from 'node:assert/strict';
import {THREE} from '../Oblivion Line/js/core.js';
import {Player} from '../Oblivion Line/js/player.js';
import {Sound} from '../Oblivion Line/js/audio.js';
import {Section} from '../Oblivion Line/js/world.js';
import {shoalHit} from '../Oblivion Line/js/trench.js';
const p=new Player(new THREE.PerspectiveCamera(),new Sound());
let hits=0,passes=0,lifts=0,contacts=0;
for(const hz of [40,60,90])for(const seed of [3,5,8,11])for(const d of [0,1.2,2.2]){
  for(const mode of ['controls','idle','normal','vent']){
    const s=new Section('sunken',0,d,seed*131+5),r=s.route,dt=1/hz;
    if(mode==='vent'&&!r.secret)continue;
    r.section=s;r.light=[.5,1,1];s.pl=p;p.reset(s);
    Object.assign(p,{x:5.5*r.sign,z:r.origin-4,y:-3.96,ground:false});
    let frame=0,entered=false;
    function tick(keys={},gap=28){
      const t=++frame*dt;
      r.update(t,dt,p);
      p.update(dt,t,s,p.z+gap,{r:0,f:0,...keys},0);
      s.events.length=0;
      if(p.swimming){
        assert(p.y>=-4.5 && p.y+p.height<-.69 && !p.ground);
        assert(!p.crouched && !p.slide);
        entered=true;
      }
    }
    tick();assert(p.swimming);
    if(mode==='controls'){
      const first=p.y;
      p.jump();tick({r:1});
      assert(p.vy>4);
      for(let i=0;i<hz*.61;i++)tick({r:1});
      assert(p.y>first+.8 && p.vy<0 && p.vz< -6 && p.x>5.5*r.sign+1);
      tick({crouch:true});assert(p.vy< -4);
      tick({},.25);assert.equal(p.dead,'laser');
      continue;
    }
    while(frame<11*hz && !p.dead && !p.launch?.fired && r.u(p.z)<r.ramp+7){
      const u=r.u(p.z),wave=r.trench.find(o=>o.start===null||o.u>u-1.62);
      if(mode==='idle'){tick();continue;}
      if(wave?.active){
        for(const f of wave.fish){
          assert.equal(shoalHit(r,f.x,f.y-.4,f.u,p.height),'reefFangs');
          assert(!shoalHit(r,f.x,0,f.u,1.84) && !shoalHit(r,f.x,r.high,f.u,1.84));
          contacts++;
        }
      }
      const dive=mode==='vent'&&u>16;
      const lane=wave?.lanes[1]===3?0:1;
      const goal=dive?7.05:5.5+(lane-1)*1.94;
      const rise=!dive && wave?.lanes[lane]===1;
      const right=Math.max(-1,Math.min(1,(goal*r.sign-p.x)*1.4-p.vx*.10));
      tick({f:p.swimming?0:1,r:right,hold:rise,crouch:p.swimming&&!rise});
    }
    assert(entered);
    if(mode==='idle'){assert.equal(p.dead,'reefFangs');hits++;}
    else{
      assert(!p.dead && !p.swimming && frame<11*hz);
      if(mode==='vent'){assert(p.launch.fired);lifts++;}
      else{assert(p.ground && r.trench.every(o=>o.start!==null));passes++;}
    }
  }
}
console.log({hits,passes,lifts,contacts});
