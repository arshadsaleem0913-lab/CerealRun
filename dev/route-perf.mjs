import {launch} from './browser.mjs';
const {page,browser,errors}=await launch({world:'desert',width:640,height:360});
try{
  console.table(await page.evaluate(()=>{
    const g=GAME;
    g.snap({b:'desert',seed:5});
    const s=g.cur,r=s.route,info=g.renderer().info;
    info.autoReset=false;
    return [[0,0,-8],[10,r.high,17],[5,-4.5,17]].map(([x,y,u])=>{
      g.put({x:x*r.sign,z:r.origin-u,y,pitch:-.19});
      g.p.ground=true;
      const timings=[];
      for(let i=0;i<6;i++){
        const t=performance.now();
        for(let j=0;j<1000;j++){
          r.update((i*1000+j)/60,1/60,g.p);
          r.floor(g.p.x,g.p.z,y+.48,.16);
          r.danger(g.p.x,y,g.p.z,g.p.height);
          r.ceiling(g.p.x,g.p.z,y);
          r.push(g.p,.34,g.p.x,g.p.z);
        }
        timings.push(performance.now()-t);
      }
      s.update(1,0,g.p.z,true);g.view(.016);info.reset();g.render();
      return {u,y,calls:info.render.calls,triangles:info.render.triangles,
        microsecondsPerRouteTick:timings.sort((a,b)=>a-b)[3]};
    });
  }));
  if(errors.length)throw Error(errors.join());
} finally{await browser.close()}
