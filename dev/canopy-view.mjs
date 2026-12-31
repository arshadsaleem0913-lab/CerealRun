// Drive the standalone build with keyboard events from the first vine deck.
import {launch} from './browser.mjs';
import assert from 'node:assert/strict';
const {page,browser,errors}=await launch({world:'jungle',width:1000,height:560});
const capture=async file=>{
  if(!process.argv[2])return;
  await page.evaluate(()=>GAME.render());
  await page.screenshot({path:process.argv[2]+'/'+file+'.png',timeout:90000});
};
const start=(side,seed=5)=>page.evaluate(({side,seed})=>{
  const g=GAME;
  g.snap({b:'jungle',seed,d:1.8});
  const r=g.cur.route,v=r.vines.find(v=>Math.sign(v.from.x)===side && v.index===0);
  g.put({x:r.sign*v.from.x,z:r.origin-v.lip+8,y:r.high});
  g.p.ground=true;
}, {side,seed});
const tick=(condition,limit=180)=>page.evaluate(({condition,limit})=>{
  const g=GAME,r=g.cur.route,p=g.p;
  const done=Function('p','r','return '+condition);
  let n=0;
  do{g.hud(g.step(1/60));g.view(1/60);n++;}while(n<limit && !done(p,r) && !p.dead);
  return {u:r.u(p.z),x:p.x*r.sign,dir:p.swing?.v.dir*r.sign,dead:p.dead,y:p.y,
    ground:p.ground,sky:p.parkour,swing:!!p.swing,hint:document.getElementById('routeHint').textContent};
},{condition,limit});
try{
  for(const side of [-1,1]){
    await start(side);
    await page.keyboard.down('KeyW');await page.keyboard.down('ShiftLeft');
    for(let i=0;i<3;i++){
      const take=await tick('p.support?.vine && p.support.b-r.u(p.z)<4.1');
      assert(take.hint.includes('Space'),JSON.stringify(take));
      if(i===0 && side<0)await capture('canopy-vine');
      await page.keyboard.press('Space');
      const caught=await tick('p.swing');
      assert(caught.swing,JSON.stringify(caught));
      const key=caught.dir<0?'KeyA':'KeyD';
      await tick('false',12);
      await page.keyboard.down(key);
      const arc=await tick('p.swing?.pull>.97');
      await page.keyboard.up(key);
      if(side<0 && !i)await capture('canopy-swing');
      assert(arc.swing && arc.y<take.y-.3);
      await tick('!p.swing');
      const landing=await tick('p.ground');
      assert(landing.sky && landing.ground && !landing.dead,JSON.stringify(landing));
      if(!i && side<0)await capture('canopy-land');
      console.log('Swing',side,i,landing.x.toFixed(2),landing.u.toFixed(2));
    }
    await tick('r.u(p.z)>r.last-4.5');
    await page.keyboard.down('KeyC');
    await tick('r.u(p.z)>r.last');
    await page.keyboard.up('KeyC');
    const out=await tick('r.u(p.z)>r.finish+1 && p.ground');
    assert(!out.dead && !out.sky && out.ground,JSON.stringify(out));
  }
  for(const grab of [true,false]){
    await start(-1);
    await page.keyboard.down('KeyW');await page.keyboard.down('ShiftLeft');
    await tick('p.support?.vine && p.support.b-r.u(p.z)<3.2');
    if(grab)await page.keyboard.press('Space');
    const fail=await tick('p.dead');
    assert.equal(fail.dead,'flytrap',JSON.stringify(fail));
    await tick('false',4);
    if(grab)await capture('canopy-bite');
  }
  await page.keyboard.up('ShiftLeft');
  for(const i of [0,1,2,3]){
    await page.evaluate(i=>{
      const g=GAME;
      g.snap({b:'jungle',seed:5});
      const r=g.cur.route;
      g.put({x:0,z:r.origin-r.thorns[i].trigger+1,y:0});
      g.p.ground=true;
    },i);
    await page.keyboard.down('KeyW');
    await tick('r.thornCue?.locked');
    const threat=await page.evaluate(()=>[GAME.cur.route.thornCue.type,GAME.cur.route.thornCue.dir*GAME.cur.route.sign]);
    await tick('r.thornCue?.called');
    const key=threat[0]==='low'?'Space':threat[0]==='high'?'KeyC':threat[1]>0?'KeyD':'KeyA';
    if(i<3)await capture('thorn-'+threat[0]);
    await page.keyboard.down(key);
    const pass=await tick('!r.thornCue');
    await page.keyboard.up(key);
    console.log('Dodged',i,threat[0],pass.dead);
    assert(!pass.dead);
  }
  assert.equal(errors.length,0);
}finally{await browser.close()}
