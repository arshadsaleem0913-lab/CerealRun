// Compare the rendered log vertices in world space against the walkable
// section. Exercise both sides of a deliberate break, including its banks.
import './sim.mjs';
import assert from 'node:assert/strict';
import {L,THREE} from '../Oblivion Line/js/core.js';
import {Section} from '../Oblivion Line/js/world.js';
import {Player} from '../Oblivion Line/js/player.js';
import {Sound} from '../Oblivion Line/js/audio.js';
const p=new Player(new THREE.PerspectiveCamera(),new Sound());
let broken=0,intact=0,samples=0,leaps=0;
for(let seed=1;seed<=20;seed++){
  const s=new Section('jungle',0,seed%2?0:1.8,seed*131+5);
  s.finish();s.pl=p;
  for(const set of s.sets.filter(q=>q.type==='gauntlet')){
    const spans=[...new Set(set.lanes.flatMap(l=>l.boxes))];
    assert.equal(spans.length,set.skip<0?1:2);
    set.skip<0?intact++:broken++;
    for(const box of spans){
      const group=s.group.children.find(m=>m.position.x===box.x && m.position.y===-1 &&
        Math.abs(m.position.z-box.z)<1e-6 && m.children.length===1);
      assert(group);
      group.updateWorldMatrix(true,true);
      const bounds=new THREE.Box3().setFromObject(group,true);
      assert(Math.abs(bounds.min.z-box.z+box.hd)<.001 && Math.abs(bounds.max.z-box.z-box.hd)<.001);
      for(let z=bounds.max.z-.01;z>bounds.min.z;z-=.09){
        for(const dx of [-1.1,0,1.1]){
          const f=s.floor(box.x+dx,z,.33);
          assert(f && f.y>=-.03,'missing support on log');
          samples++;
        }
      }
    }
    const gap=s.logGap;
    if(!gap)continue;
    assert(!s.floor(gap.x,(gap.edge+gap.far)/2,.33),'intentional break filled in');
    // Try different approach timings with moving rams active. A missed
    // landing or a fall through the deck must never count as a clear.
    for(const hz of [40,60,90]){
      let clear=false;
      for(let delay=0;delay<3.8 && !clear;delay+=.1){
        p.reset(s);
        Object.assign(p,{x:gap.x,z:gap.edge+5.5,y:0,vz:-9});
        let jumped=false;
        for(let j=0;j<hz*2 && p.z>gap.far-2.8 && !p.dead;j++){
          const t=delay+j/hz;
          set.up(t,1/hz,p.z);
          if(!jumped && p.z<=gap.edge+.76){p.jump();jumped=true;}
          p.update(1/hz,t,s,p.z+22,{f:1,r:0,sprint:true,hold:true},0);
        }
        if(p.dead)assert.equal(p.dead,'ram');
        clear=jumped && p.ground && !p.dead && p.z<gap.far-1;
      }
      assert(clear,'gap jump '+seed+' at '+hz+'Hz');
      leaps++;
    }
  }
  s.dispose();
}
assert(broken>0 && intact>0);
console.log({broken,intact,samples,leaps});
