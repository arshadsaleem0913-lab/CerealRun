// Property checks use the generated collision data and actual Player without
// building the meshes. offline-crossings.mjs also exercises the complete build.
import './sim.mjs';
import {runTrial} from './crossing.mjs';
import {Section,ORDER} from '../Oblivion Line/js/world.js';
import {THREE} from '../Oblivion Line/js/core.js';
import {Player} from '../Oblivion Line/js/player.js';
import {Sound} from '../Oblivion Line/js/audio.js';
import assert from 'node:assert/strict';
const p=new Player(new THREE.PerspectiveCamera(),new Sound());
function make(b,seed,d,loop=0){
  const s=new Section(b,0,d,seed*131+5,loop);
  s.route.section=s;
  s.route.light=[1,1,1];
  s.pl=p;
  return s;
}
const patterns=new Set(),attacks=new Set(),fails=[];
let passes=0;
for(const b of ORDER){
  for(let seed=1;seed<=Number(process.argv[2]||24);seed++){
    const d=[0,.6,1.2,1.8,2.2,2.2][seed%6],loop=seed%6===5?2:0;
    for(const mode of ['middle','upperL','upperR','lower','shortcut','miss','fall']){
      const s=make(b,seed,d,loop),r=s.route;
      if(mode==='shortcut'&&!r.secret)continue;
      const out=runTrial(s,p,mode,.133*seed,1/[40,60,90][seed%3],false);
      if(b==='grid'){
        const sections=s.lanes.filter(l=>l.kind==='crossing').length;
        assert([41,42].includes(sections) && s.lanes.length-sections===36);
        assert(r.courses.every(c=>c.steps.length===10));
        if(mode==='middle'){
          assert.equal(r.incoming.length,6);
          assert(r.incoming.every(q=>q.called && q.done) && !p.riding,'bike waves and dismount');
        }
        if(mode==='shortcut')assert(out.leftAt>=r.last-.4,'shortcut left the upper path early');
      }
      if(out.pattern)patterns.add(out.pattern);
      if(!out.ok)fails.push({b,seed,d,mode,pattern:out.pattern,dead:out.dead,kinds:out.kinds,drop:out.leftAt,u:out.u});
      else passes++;
    }
    // Arm a fresh copy at the approach distance. Check a real hit, an escape
    // at the advertised height or lane, and the intact road on another tier.
    const s=make(b,seed,d,loop),r=s.route;
    for(const o of r.attacks){
      if(attacks.has(o.kind))continue;
      p.reset(s);
      const u=o.u-(o.sky?13:o.side?10:8);
      Object.assign(p,{x:(o.side?o.x:3.7)*r.sign,z:r.origin-u,y:o.y,parkour:o.sky});
      r.update(1,0,p);
      assert(o.warning && !o.active,o.kind+' missing tell');
      assert(s.events.some(e=>e.type==='routeAlarm'));
      r.update(1.5,.01,p);assert(!o.active);
      r.update(o.shot?1.81:2.06,.01,p);
      assert(o.active,o.kind+' inactive');
      const hit=(x,y,h)=>r.danger(x*r.sign,y,r.origin-o.cu,h);
      assert(hit(o.cx,o.y,1.84),o.kind+' missed');
      if(o.action==='Duck')assert(!hit(o.cx,o.y,1.04),o.kind+' too low');
      else if(o.action==='Jump')assert(!hit(o.cx,o.y+.89,1.84),o.kind+' too high');
      else assert(!hit(o.sky?9*o.side:5.5-2*o.side,o.y,1.84),o.kind+' no safe lane');
      assert(!hit(o.cx,0,1.84),o.kind+' leaked onto road');
      attacks.add(o.kind);
    }
  }
}
console.log({patterns:[...patterns],attacks:[...attacks],passes,failures:fails.length});
console.table(fails.slice(0,14));
assert.equal(fails.length,0);
assert.equal(patterns.size,7);
assert(attacks.has('roots') && attacks.has('rootWall'));
assert.equal(attacks.size,28);
