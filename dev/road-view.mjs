// Inspect the timed prompts and real rendered attacks with networking off.
import {launch} from './browser.mjs';
import assert from 'node:assert/strict';
const {page,browser,errors}=await launch({world:'ocean',width:896,height:504});
try{
  const worlds=process.argv.length>3?process.argv.slice(3):['ocean','sunken','desert','space','heaven','grid','loom'];
  for(const b of worlds)for(const i of [0,1]){
    await page.evaluate(async ({b,i})=>{
      const g=GAME;
      await g.need(b);
      g.snap({b,seed:5});
      const r=g.cur.route;
      g.put({x:0,z:r.origin-r.incoming[i].trigger+.8,y:0});
      g.p.ground=true;
    },{b,i});
    await page.keyboard.down('KeyW');
    await page.keyboard.down('ShiftLeft');
    for(const eta of [i?.54:.72,.31]){
      const result=await page.evaluate(({i,eta})=>{
        const g=GAME,p=g.p,r=g.cur.route,q=r.incoming[i];
        for(let j=0;j<170 && q.eta>eta&&!p.dead;j++){
          g.hud(g.step(1/60));g.view(1/60);
        }
        g.render();
        return [q.eta,p.dead,q.called,document.getElementById('action').textContent];
      },{i,eta});
      console.log(b,i,eta,result);
      assert(!result[1]&&result[0]<=eta);
      if(eta===.31)assert(result[2]);
      if(process.argv[2])await page.screenshot({path:process.argv[2]+'/'+b+'-'+i+'-'+(eta===.31?'near':'far')+'.png',timeout:90000});
    }
    await page.keyboard.up('KeyW');
    await page.keyboard.up('ShiftLeft');
  }
  assert.equal(errors.length,0);
}finally{await browser.close();}
