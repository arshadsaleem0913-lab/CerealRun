import {launch} from './browser.mjs';
import assert from 'node:assert/strict';
const {page,browser,errors}=await launch({world:'jungle',width:896,height:504});
try{
  await page.waitForTimeout(1050);
  await page.evaluate(()=>{
    const g=GAME;
    g.snap({b:'jungle',seed:5});
    g.put({x:0,z:g.cur.route.origin-2});
    g.p.ground=true;
  });
  await page.keyboard.down('KeyW');
  await page.keyboard.down('ShiftLeft');
  for(const i of [0,1]){
    for(const [name,eta] of [['track',.68],['lock',.35],['strike',.115],['bite',-.045]]){
      if(name==='strike' && !i)await page.keyboard.down('KeyC');
      if(name==='bite' && !i)await page.keyboard.up('KeyC');
      const result=await page.evaluate(({i,eta})=>{
        const g=GAME,p=g.p,r=g.cur.route,b=r.blooms[i];
        for(let j=0;j<240 && b.eta>eta;j++){
          g.hud(g.step(1/60));g.view(1/60);
        }
        g.render();
        return [b.eta,p.dead,p.height,document.getElementById('action').textContent];
      },{i,eta});
      console.log(i,name,result);
      if(process.argv[2])await page.screenshot({path:process.argv[2]+'/bloom-'+i+'-'+name+'.png',timeout:90000});
      if(name==='track')assert.equal(result[3],'Get ready');
      if(name==='lock')assert.equal(result[3],'Slide now');
      if(name==='bite')assert.equal(result[1],i?'flytrap':null);
    }
  }
  assert.equal(errors.length,0);
}finally{await browser.close();}
