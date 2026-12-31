import {launch} from './browser.mjs';
const name=process.argv[2]||'desert';
const {page,browser,errors}=await launch({world:name,width:830,height:468});
try{
 await page.waitForTimeout(1100);
 await page.evaluate(b=>GAME.snap({b,seed:5}),name);
 for(const [label,x,y,u,pitch] of [['approach',0,0,-10,-.09],['tunnel',5.6,-4.5,9.55,-.06],['vent',6.4,-4.5,21,.21],['sky',10,7.75,19,-.12],['drop',4.5,0,-1.5,-.55]]){
   await page.evaluate(({x,y,u,pitch})=>{
     const g=GAME,s=g.cur,r=s.route;
     g.put({x:x*r.sign,z:r.origin-u,y,pitch});
     g.p.ground=true;g.p.crouchView=0;
     s.update(2.42,0,g.p.z,true);s.update(2.42,.01,g.p.z);
     g.U.uTime.value=2.42;g.U.uLaserZ.value=g.laser.z;g.laser.update(0,x,g.p.z);
     g.hud(24);g.view(.016);g.render();
   },{x,y,u,pitch});
   await page.screenshot({path:'dev/'+name+'-'+label+'.png',timeout:90000});
   console.log(label,errors.length);
 }
}finally{await browser.close()}
