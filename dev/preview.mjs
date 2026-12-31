import {launch} from './browser.mjs';
const touch = process.argv.includes('--touch');
const {browser,page,errors}=await launch(touch?{touch:true, width:390,height:844}:{width:1100,height:620});
try {
  await page.waitForTimeout(1300);
  const result=await page.evaluate(()=>{
    const g=GAME;
    g.snap({b:'heaven',seed:4});
    document.getElementById('touch').hidden=!document.body.classList.contains('touch');
    const s=g.cur, c=s.casters.find(x=>x.ground);
    for (const other of s.casters) if(c!==other) other.ready=100;
    const z=c.z+27;
    g.put({z}); g.p.best=z;
    for(let i=0;i<80;i++){
      g.held.duck=0; g.p.z=z; g.p.y=0; g.p.ground=true;
      g.p.dead=null;
      g.hud(g.step(1/60));g.view(1/60);
    }
    g.render();
    return {warning: s.warning,casters:s.casters.map(c=>[c.x,c.z]), dead:g.p.dead, height:g.p.height, z, shot:s.shots.length, bells:s.bells?.length, lane:s.lane(Math.round(-z/3.6))?.kind};
  });
  console.log(result);
  await page.screenshot({path:touch?'dev/mobile.png':'dev/charge.png',timeout:90000});
  console.log('screenshot saved',errors.length);
} finally { await browser.close() }
