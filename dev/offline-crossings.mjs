import {runTrial} from './crossing.mjs';
import {launch} from './browser.mjs';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const {page,browser,errors}=await launch({width:480,height:270});
const results=[];
try{
  const worlds=await page.evaluate(async()=>{
    for(const b of GAME.ORDER)await GAME.need(b);
    return GAME.ORDER;
  });
  for (const world of worlds){
    const rows=await page.evaluate(async ({world,test})=>{
      const trial=Function('return ('+test+')')();
      const g=GAME, results=[];
      for (const [seed,d,fps] of [[3,0,40],[5,1.8,60],[8,2.2,40],[11,.6,60]]){
        const base=new g.Section(world,0,d,seed*131+5);
        const modes=['middle','upperL','upperR','lower','shortcut','miss','fall'];
        for(const name of modes) {
          if(name==='shortcut'&&!base.route.secret)continue;
          let out;
          const misses=[];
          for(const delay of [0,.55,1.15,1.75,2.35,3,3.6]){
            // Start every attempt with a new layout instance and its own clocks.
            const s=new g.Section(world,0,d,seed*131+5);
            s.finish();
            out=trial(s,g.p,name,delay,1/fps,true);
            Object.assign(out,{world,seed,d,fps,delay,sign:s.route.sign,remaining:s.route.end-s.gateZ});
            s.dispose();
            if(out.ok)break;
            misses.push({delay,u:out.u,death:out.dead||'missed route'});
          }
          results.push({...out,misses});
        }
        base.dispose();
      }
      return results;
    },{world,test:runTrial.toString()});
    results.push(...rows);
    console.log(world,rows.filter(o=>o.ok).length,'/',rows.length,rows.filter(o=>!o.ok));
  }
  writeFileSync(new URL('./crossings.json',import.meta.url),JSON.stringify(results,null,2));
  assert(results.every(o=>o.ok&&o.remaining>20));
  assert.equal(errors.length,0);
  console.log('Offline crossing tests passed',results.length);
  console.log('Unsuccessful attempts',results.flatMap(o=>o.misses));
}finally{await browser.close()}
