import './sim.mjs';
import {Section,ORDER} from '../Oblivion Line/js/world.js';
import {THREE} from '../Oblivion Line/js/core.js';
import {Player} from '../Oblivion Line/js/player.js';
import {Sound} from '../Oblivion Line/js/audio.js';
import assert from 'node:assert/strict';

const p=new Player(new THREE.PerspectiveCamera(),new Sound());
for(const b of ORDER)if(b!=='desert')assert(!new Section(b,0,1,660).route.skulls);
let jumps=0,slides=0,deaths=0,clearance=0;
const errors=[];
for(const hz of [40,60,90])for(const seed of [3,5,8,11])for(const d of [0,1.2,2.2]){
  for(const lane of [-3.16,-9.48])for(const pace of ['sprint','run','winded']){
    for(const response of ['still','wrong','immediate','react']){
      const s=new Section('desert',0,d,seed*131+5);
      const r=s.route,c=r.crossingTraps,a=r.skulls,dt=1/hz;
      const high=a.action==='duck',winded=pace==='winded';
      r.section=s;s.pl=p;p.reset(s);
      Object.assign(p,{x:lane*r.sign,z:r.origin-c.gate+8.35,vz:pace==='sprint'?-9:-5.7,winded,st:winded?0:100});
      let tell=null,call=null,pressed=false,leaps=0;
      for(let i=1;i<4*hz && !p.dead && r.u(p.z)<c.gate+.84;i++){
        const t=i*dt;
        r.update(t,dt,p);
        if(r.skullCue)tell??=t;
        if(a.called)call??=t;
        leaps+=s.events.filter(o=>o.type==='boneLeap').length;
        s.events.length=0;
        const press=!pressed && call!==null && t-call>=(response==='react'?.18:0) && response!=='still';
        const duck=response==='wrong'?!high:high;
        if(press && !duck)p.jump();
        pressed||=press;
        if(a.active)for(const h of a.heads){
          const contact=(y,height)=>r.danger(h.x*r.sign,y,r.origin-h.u,height);
          assert.equal(contact(0,1.84),'skullBite');
          assert.equal(contact(high?0:.76,high?.8:1.84),null);
          assert.equal(contact(-4.5,1.84),null);
          assert.equal(contact(r.high,1.84),null);
          if(high)assert.equal(contact(0,1.04),'skullBite');
          clearance++;
        }
        p.update(dt,t,s,p.z+20,{f:1,r:0,sprint:pace!=='run',hold:true,crouch:press && duck},0);
      }
      assert(leaps===1 && tell!==null && call-tell>.32,JSON.stringify({leaps,call,tell,hz,seed,pace,dead:p.dead}));
      if(response==='wrong'||response==='still'){
        assert.equal(p.dead,'skullBite');deaths++;
      }else if(p.dead)errors.push({hz,seed,d,lane,pace,response,high,death:p.dead,y:p.y});
      else if(high)slides++;
      else jumps++;
    }
  }
}
console.log({jumps,slides,deaths,clearance,errors:errors.length});
if(errors.length)console.table(errors.slice(0,8));
assert.equal(errors.length,0);
