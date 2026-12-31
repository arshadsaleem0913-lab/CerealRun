import './sim.mjs';
import { Section,ORDER } from '../Oblivion Line/js/world.js';
import { THREE, U } from '../Oblivion Line/js/core.js';
import { Sound } from '../Oblivion Line/js/audio.js';
import { Player } from '../Oblivion Line/js/player.js';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const p=new Player(new THREE.PerspectiveCamera(),new Sound());
for(const world of ORDER){
  const [{seed,frames,period,controls}]=JSON.parse(readFileSync(new URL('./run-'+world+'.json',import.meta.url)));
  const s=new Section(world,0,0,seed*131+5);
  s.finish();s.pl=p;p.reset(s);s.update(0,0,0,true);
  let laser=27,on=false,t=0;const dt=.025;
  let min=0,max=0;
  for(let i=0;i<frames;i++){
    const [f,r,sprint,j,crouch]=controls[Math.floor(i/period)].match(/-?\d/g).map(Number);
    if(j&&i%period===0)p.jump();
    t+=dt;U.uTime.value=t;U.uLaserZ.value=laser;s.update(t,dt,p.z);
    p.update(dt,t,s,laser,{f,r,sprint,hold:true,crouch},0);
    if(s.route.has(p.z)){min=Math.min(min,p.y);max=Math.max(max,p.y);}
    assert.equal(p.dead,null,world+' frame '+i+' '+p.dead);
    if(p.z<-3)on=true;
    if(on)laser=Math.min(p.z+36,laser-(2.7+Math.min(2.3,p.dist*.0032)-(t<8?.7:0))*dt);
  }
  assert(p.z<s.gateZ);
  assert(min>-.25 && max<2);
  console.log(world,'middle to gate',(-p.z).toFixed(2),'m');
  s.dispose();
}
