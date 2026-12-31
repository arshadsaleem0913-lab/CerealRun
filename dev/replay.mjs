// Replay digital movement and key presses in the offline artifact's actual loop.
// No component of the player, laser, generated hazards or physics is patched.
import {readFileSync,readdirSync} from 'node:fs';
import {launch} from './browser.mjs';
import assert from 'node:assert/strict';
const runs=readdirSync(new URL('.',import.meta.url)).filter(s=>/^run-.*json$/.test(s)).flatMap(s=>JSON.parse(readFileSync(new URL(s,import.meta.url)))).filter(o=>!process.argv[2]||o.world===process.argv[2]);
const {page,browser,errors}=await launch({width:384,height:216});
try{
  let n=0;
  for (const route of runs){
    if (n++) {
      await page.reload({ timeout: 120000 });
      await page.waitForFunction(()=>window.READY,null,{timeout:90000});
    }
    const result=await page.evaluate(async ({world,seed,controls,frames,period})=>{
      const g=GAME;
      const next=g.ORDER[(g.ORDER.indexOf(world)+1)%g.ORDER.length];
      await g.need(world); await g.need(next);
      g.snap({b:world,seed});
      const s=g.cur,p=g.p, events=new Set(), trace={seed};
      let minGap=27, minSt=100, jump=0,duck=0,rideTicks=0,rideDistance=0;
      const eventsDown=new Set();
      function key(code,down){
        if (eventsDown.has(code)===!!down)return;
        dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,cancelable:true}));
        if(down)eventsDown.add(code);else eventsDown.delete(code);
      }
      for(let i=0;i<frames && !p.dead && g.cur===s;i++){
        if(i%period===0){
          const [w,r,shift,j,c]=controls[i/period].match(/-?\d/g).map(Number);
          key('KeyW',w);key('KeyD',r===1);key('KeyA',r===-1);
          key('ShiftLeft',shift);key('KeyC',c);
          if(j){key('Space',false);key('Space',true);jump++;}
        }
        const z=p.z,gap=g.step(.025);g.view(.025);g.hud(gap);
        if(p.riding){rideTicks++;rideDistance+=z-p.z;}
        if(s.warning)events.add(s.warning.type);
        if(p.crouched)duck++;
        minGap=Math.min(minGap,gap);minSt=Math.min(minSt,p.st);
      }
      const bike=world==='grid'?{rideDistance,seconds:rideTicks*.025,dismounted:!p.riding,
        waves:s.route.incoming.filter(q=>q.called).length}:undefined;
      return {seed,from:world,next,world:g.cur.biome,dead:p.dead,distance:-p.z,gate:-s.gateZ,time:g.T,minGap,minSt,jump,duck,attacks:[...events],bike};
    },route);
    console.log(result);
    assert.equal(result.dead,null);
    assert.equal(result.world,result.next);
    assert(result.minGap>.9);
    if(result.bike){
      assert(result.bike.dismounted && result.bike.rideDistance>128 && result.bike.seconds>9.6);
      assert.equal(result.bike.waves,6);
    }
  }
  assert.equal(errors.length,0);
  console.log(runs.length,'complete offline section clears');
}finally{ await browser.close(); }
