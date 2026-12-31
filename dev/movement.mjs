import './sim.mjs';
import {Section} from '../Oblivion Line/js/world.js';
import {THREE} from '../Oblivion Line/js/core.js';
import {Player} from '../Oblivion Line/js/player.js';
import {Sound} from '../Oblivion Line/js/audio.js';
import assert from 'node:assert/strict';
const p=new Player(new THREE.PerspectiveCamera(),new Sound());
const s=new Section('desert',0,1.8,5*131+5),r=s.route;
s.pl=p;s.finish();
const dt=1/60,upper=r.courses[1].steps;
let t=0;
function step(n,cmd={},gap=30){
  for(let i=0;i<n;i++){
    t+=dt;
    r.update(t,dt,p);
    p.update(dt,t,s,p.z+gap,{f:0,r:0,hold:true,...cmd},0);
    p.camera(dt,t,s,{pitch:0,yaw:0});
    s.events.length=0;
    if(p.dead)break;
  }
}
function place(b,u=(b.a+b.b)/2){
  p.reset(s);
  Object.assign(p,{x:b.x*r.sign,z:r.origin-u,y:b.y,st:0,winded:true,rest:0});
  step(1);
  assert(p.parkour && p.support===b);
}
const run={f:1,sprint:true};
place(upper[0],12);
step(34,run);
assert(-p.vz>12.5 && p.st===0 && p.winded);
p.jump();step(2,run);
assert(p.vy>6 && p.st===0 && -p.vz>12.5);
place(upper[0],upper[0].b-.55);
for(let i=0;i<60 && p.ground;i++)step(1,run);
step(4,run);p.jump();step(1,run);
assert(p.vy>6 && p.parkour && p.st===0);
place(upper[0]);
const heights=[];
for(const hold of [false,true]){
  place(upper[0]);p.jump();
  let peak=0;
  do{step(1,{hold});peak=Math.max(peak,p.y-r.high);}while(!p.ground && !p.dead);
  assert(p.ground && p.st===0);
  heights.push(peak);
}
assert(heights[1]>heights[0]+.4);
place(upper[0]);p.jump();
for(let i=0;i<60 && (p.vy>=0 || p.y>r.high+.45);i++)step(1);
p.jump();
step(7);assert(p.vy>5 && p.st===0,'buffered normal jump');
place(upper[0]);p.jump();step(15,{r:r.sign});
assert(p.x*r.sign>11 && p.vx*r.sign>6);
step(14,{r:-r.sign});assert(p.vx*r.sign< -5,'air reversal');
const moving=upper.find(b=>b.kind==='moving');
place(moving);
const dx=p.x-moving.x*r.sign;
step(70);
assert(p.ground && Math.abs(p.y-moving.y)<1e-5 && Math.abs(p.x-moving.x*r.sign-dx)<1e-5);
const phase=upper.find(b=>b.kind==='phase');
place(phase);step(1);
assert(!phase.gone);
for(let i=0;i<110&&!phase.gone;i++)step(1);
assert(phase.gone && !p.ground);
step(36);assert(!phase.gone && !p.parkour && p.y<phase.y-.9);
place(upper[0],upper[0].b-.47);
p.st=39;p.winded=false;
for(let i=0;i<90 && p.parkour;i++)step(1,run);
assert.equal(p.st,39);
step(50,run);
assert(p.ground && !p.dead && p.st<27 && !p.parkour);
// Idle with a normal lead. The laser must still catch a runner on high ground.
place(upper[0]);
let lead=18,elapsed=0;
while(!p.dead && elapsed<9){
  step(1,{},lead);
  lead-=dt*(2.7+Math.min(2.3,p.dist*.0032));
  elapsed+=dt;
}
assert.equal(p.dead,'laser');
console.log('Laser caught an idle player after',elapsed.toFixed(2),'seconds');
console.log('Passed winded sprint, jump cost, coyote, buffer, air control, carrier, phase, fall, stamina return, laser. Jump peaks',heights);
s.dispose();
