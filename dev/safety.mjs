import './sim.mjs';
import {THREE} from '../Oblivion Line/js/core.js';
import {Section,ORDER} from '../Oblivion Line/js/world.js';
import {Player} from '../Oblivion Line/js/player.js';
import {Sound} from '../Oblivion Line/js/audio.js';
import assert from 'node:assert/strict';
const p=new Player(new THREE.PerspectiveCamera(),new Sound());
for(const b of ORDER){
  for(const [seed,d] of [[3,0],[11,.6],[5,1.8],[8,2.2]]){
    const s=new Section(b,0,d,seed*131+5);
    s.finish();s.pl=p;
    const r=s.route, dt=1/60;
    let t=0;
    function put(x,u,y=0){
      p.reset(s);
      Object.assign(p,{x:x*r.sign,z:r.origin-u,y});
      p.best=p.z;t=0;
      s.update(0,0,p.z,true);
    }
    function advance(n,inp={},gap=60){
      for(let i=0;i<n;i++){
        t+=dt;s.update(t,dt,p.z);
        p.update(dt,t,s,p.z+gap,{f:0,r:0,hold:true,...inp},0);
        s.events.length=0;
        p.camera(dt,t,s,{pitch:0,yaw:0});
        if(p.dead)break;
      }
    }
    assert(r.end>s.gateZ+20);
    // Initial/middle/final landings and both neighbouring banks.
    for(const z of [r.start-.01,r.end+.01,r.end-.1]){
      assert(Math.abs(s.floor(0,z,1)?.y??-20)<.14,b+' seam at '+z);
    }
    put(3.4,10.35,-4.5);
    if(r.trench){
      advance(8,{f:1});
      assert(p.swimming && !p.ground && p.height<1);
      p.jump();advance(22,{f:1,hold:true});
      assert(p.y> -3 && p.y+p.height<-.69 && !p.dead);
      advance(7,{crouch:true});
      assert(p.vy<0 && !p.crouched);
    }else{
      advance(38,{f:1});
      assert(r.u(p.z)<12.5 && !p.dead,b+' low ceiling blocks');
      advance(20,{f:1,crouch:true});
      assert(r.u(p.z)>12.5 && p.crouched);
      advance(1,{f:1});
      assert(p.crouched && p.cam.position.y < -3.22);
      p.jump();advance(7,{f:1});
      assert(p.y+p.height<=-3.21 && !p.dead,b+' ceiling while jumping');
      advance(20,{f:1});assert(!p.crouched);
    }
    // A surface charge cannot hit the same coordinates in the vault or on the sky path.
    assert.equal((r.incoming||r.blooms).length,b==='grid'?6:2);
    if(r.incoming){
      const q=r.incoming[0],tz=r.origin-15;
      Object.assign(q,{x:5.1,u:15,active:true});
      assert(r.danger(q.x*r.sign,0,tz,1.84));
      assert.equal(r.danger(q.x*r.sign,-4.5,tz,1.84),null);
      assert.equal(r.danger(q.x*r.sign,r.high,tz,1.84),null);
      q.active=false;
    }
    const floorZ=r.origin-17.8;
    assert.equal(s.floor(10*r.sign,floorZ,15).y,r.high);
    assert.equal(s.floor(10*r.sign,floorZ,4).y,0);
    assert.equal(s.floor(4*r.sign,floorZ,-1).y,-4.5);
    assert.equal(s.floor(4*r.sign,floorZ,1).y,0);
    assert.equal(r.ceiling(4*r.sign,floorZ,-4.5),-.69);
    // Crouch does not turn off the laser on any tier.
    for(const [x,u,y] of [[3.6,16,-4.5],[0,10,0],[10,18,r.high]]){
      put(x,u,y);advance(1,{crouch:true},.2);assert.equal(p.dead,'laser');
    }
    for(const tile of r.tiles){
      put(tile.x,(tile.a+tile.b)/2,tile.y);
      advance(44);
      assert(tile.gone);assert(p.y<tile.base-.06 && !p.ground && !p.dead);
    }
    // An unmarked hole outside the stacked stretch must stay lethal.
    const pit=s.lanes.find(l=>l.kind==='bridge');
    if(pit){
      put(12,r.u(pit.z),-.3);p.ground=false;advance(130);
      assert(p.dead,b+' pit');
    }
    put(0,r.length-1.8);advance(35,{f:1});assert(!p.dead && p.y>-.25 && p.z<r.end,b+' return');
    s.dispose();
  }
  console.log(b,'passed banks, headroom, stacked hazards, falling tiles, pits, returns and three laser heights.');
}
