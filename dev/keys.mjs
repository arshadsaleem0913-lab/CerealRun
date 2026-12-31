// Discrete keyboard steering in the standalone game, with no analog stick
// or direct velocity changes. Pick a target every four ticks (100 ms).
import {launch} from './browser.mjs';
import assert from 'node:assert/strict';
const {page,browser,errors}=await launch({world:'desert',width:640,height:360});
try{
  const results=await page.evaluate(()=>{
    const runs=[],g=GAME;
    for(const seed of [3,5,8,11])for(const side of [-1,1]){
      g.snap({b:'desert',seed,d:1.8});
      const {p,cur:s}=g,r=s.route,steps=r.courses.find(c=>c.side===side).steps;
      g.put({x:10*side*r.sign,z:r.start-.5,y:0});
      p.ground=true;
      const down=new Set(),landed=new Set();
      function key(code,on){
        if(!!on===down.has(code))return;
        dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,cancelable:true}));
        if(on)down.add(code);else down.delete(code);
      }
      key('KeyW',true);key('ShiftLeft',true);
      let st=null,air=false,slid=false,stepsTaken=0;
      for(let i=0;i<430 && !p.dead && r.u(p.z)<r.length-.12;i++){
        const u=r.u(p.z);
        key('KeyC',p.parkour && u>r.last-4.9 && u<r.last-.35);
        if(p.parkour){
          if(st===null)st=p.st;
          if(p.st!==st)throw Error('Stamina drained');
          if(p.support)landed.add(p.support);
          const b=p.support;
          if(b && b!==steps[3] && b.kind!=='spring' && u>b.b-1.65 && !down.has('Space')){
            key('Space',true);stepsTaken++;
          }else if(p.ground)key('Space',false);
          if(i%4===0){
            const target=u>40?side*9.27:(p.support && p.support.b-u>2?p.support:steps.find(q=>!landed.has(q))||steps[3]).x;
            const delta=target*r.sign-p.x-p.vx*.104;
            key('KeyA',delta<-.48);key('KeyD',delta>.48);
          }
          if(!p.ground && (down.has('KeyA')||down.has('KeyD')))air=true;
        }else{key('KeyA',false);key('KeyD',false);key('Space',false);}
        g.hud(g.step(.025));g.view(.025);
        if(p.slide && Math.abs(u-r.last+1.24)<.43)slid=true;
      }
      for(const code of [...down])key(code,false);
      runs.push({seed,side,stepsTaken,air,slid,dead:p.dead,landed:landed.size,pattern:steps.map(b=>b.kind+(landed.has(b)?'':'!')).join('/'),
        done:r.u(p.z)>r.length-.15&&p.ground&&!p.parkour&&p.st<st});
    }
    return runs;
  });
  console.table(results);
  assert(results.every(r=>r.landed===4 && r.done && !r.dead && r.stepsTaken>=2 && r.air && r.slid));
  assert(!errors.length);
}finally{await browser.close()}
