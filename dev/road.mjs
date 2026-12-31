// Probe the new contacts with unassisted forward movement. A route clear
// alone doesn't tell us whether a missed slide or an edge run can slip by.
import './sim.mjs';
import {planRoadAttacks} from '../Oblivion Line/js/roadAttacks.js';
import {Section,ORDER} from '../Oblivion Line/js/world.js';
import {THREE} from '../Oblivion Line/js/core.js';
import {Player} from '../Oblivion Line/js/player.js';
import {Sound} from '../Oblivion Line/js/audio.js';
import assert from 'node:assert/strict';
const p=new Player(new THREE.PerspectiveCamera(),new Sound()),dt=1/60;
for(const world of ORDER){
  const s=new Section(world,0,1.8,660),r=s.route;
  s.pl=p;s.finish();
  const c=r.crossingTraps;
  let t=0;
  function start(x,u,y=0){
    p.reset(s);
    Object.assign(p,{x:x*r.sign,z:r.origin-u,y,vz:-9});
    t=0;
    if(r.incoming)planRoadAttacks(r);
    for(const b of r.blooms||[])Object.assign(b,{start:null,locked:false,snapped:false,active:false});
  }
  function run(n,duck=false,sprint=true){
    for(let j=0;j<n&&!p.dead;j++){
      t+=dt;
      r.update(t,dt,p);
      p.update(dt,t,s,p.z+20,{f:1,r:0,sprint,crouch:duck},0);
    }
  }
  for(const x of [-12.85,-7,0,7,12.85]){
    if(r.blooms){
      start(x,3);run(110);
      assert.equal(p.dead,'flytrap');
    }else{
      start(x,3);run(130);
      assert(p.dead && r.incoming[0].active,world+' evaded rush without moving');
    }
  }
  start(0,c.gate-6);run(55);
  assert.equal(p.dead,'roadGuard');
  assert.equal(r.danger((c.traps[0].x+c.traps[0].dx)*r.sign,0,r.origin-c.gate,1.84),'roadGuard');
  for(const o of c.traps.filter(a=>a.kind!=='guard')){
    start(o.side?9.22*o.side:o.x,o.u-5,o.y);
    run(59);
    assert.equal(p.dead,'sweepRoute',world+' standing '+o.kind);
    start(o.side?9.22*o.side:o.x,o.u-5,o.y);
    run(14);
    run(1,true);
    assert(p.slide>0 && p.height===.8 && -p.vz>8,'slide press');
    run(26);
    if(o.kind==='high')assert(!p.dead && r.u(p.z)>o.u+.45,'tap slide under bar');
    else assert.equal(p.dead,'sweepRoute','no slide invulnerability');
  }
  start(0,3);p.vz=0;run(1,true);
  assert(!p.slide && p.height===1.04,'ordinary crouch at rest');
  start(0,3);run(40,true);
  if(world==='grid'){
    assert(p.riding && !p.slide && !p.crouched && -p.vz>12,'bike cancels crouch');
    start(0,-7);run(40,true);
  }
  assert(!p.slide && p.crouched && p.st<90,'hold ends in crouch with ordinary cost');
  start(0,3);run(2,true);p.jump();run(1);
  assert(!p.slide && p.vy>0,'jump cancels slide');
  s.dispose();
  console.log(world,'blocked edge runs, pillar hit, standing hits, tap slides and low-bar deaths passed');
}
