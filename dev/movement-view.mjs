// Keyboard controls in the standalone game. Optional first argument saves
// frames for checking the rider's view, mouths and depth separation.
import {launch} from './browser.mjs';
import assert from 'node:assert/strict';
const {page,browser,errors}=await launch({world:'sunken',width:900,height:504});
const tick=n=>page.evaluate(n=>{
  const g=GAME;
  for(let i=0;i<n;i++){g.hud(g.step(1/60));g.view(1/60);}
  const p=g.p;
  return {x:p.x,y:p.y,vy:p.vy,vz:p.vz,swim:p.swimming,bike:p.riding,duck:p.crouched,
    dead:p.dead,slide:p.slide,dir:g.cur.route.incoming[0].dir*g.cur.route.sign};
},n);
async function capture(view){
  if(!process.argv[2])return;
  await page.evaluate(()=>GAME.render());
  await page.screenshot({path:process.argv[2]+'/'+view+'.png',timeout:90000});
}
async function start(b){
  await page.evaluate(async b=>{
    const g=GAME;
    await g.need(b);
    g.snap({b,seed:5});
    const r=g.cur.route;
    g.put({x:b==='sunken'?5.5*r.sign:0,y:b==='sunken'?-3.87:0,z:r.origin-4});
    g.p.ground=b!=='sunken';
  },b);
}
try{
  await start('sunken');
  const first=await tick(3);
  assert(first.swim);
  await page.keyboard.press('Space');
  await page.keyboard.down('KeyD');
  const raised=await tick(18);
  await page.keyboard.up('KeyD');
  assert(raised.y>first.y+.84 && raised.x>first.x+.8);
  await capture('reef');
  const sink=await tick(17);
  assert(sink.vy<0);
  await page.keyboard.down('KeyC');
  const dive=await tick(5);
  await page.keyboard.up('KeyC');
  assert(dive.vy< -4 && !dive.duck && !dive.dead);
  await page.keyboard.down('Space');
  const rise=await tick(35);
  await page.keyboard.up('Space');
  assert(rise.swim && !rise.dead && rise.y> -2.2);
  console.log('Swim stroke, drift, dive, side movement and holding to rise passed');
  for(const b of ['desert','grid']){
    await start(b);
    await page.keyboard.down('KeyW');
    if(b==='grid')await page.keyboard.down('KeyC');
    const charge=await tick(b==='grid'?49:53);
    if(b==='grid'){
      assert(charge.bike && !charge.slide && !charge.duck && charge.vz< -12);
      await page.keyboard.up('KeyC');
    }
    await capture(b);
    const move=charge.dir<0?'KeyA':'KeyD';
    await page.keyboard.down(move);
    const evaded=await tick(b==='grid'?28:39);
    await page.keyboard.up(move);
    assert(!evaded.dead && Math.abs(evaded.x)>1.9,JSON.stringify(evaded));
    const approaching=await page.evaluate(()=>{
      const g=GAME,q=g.cur.route.incoming[1];
      for(let j=0;j<260&&!q.called&&!g.p.dead;j++){g.hud(g.step(1/60));g.view(1/60);}
      return [g.p.dead,q.called];
    });
    assert.deepEqual(approaching,[null,true]);
    await capture(b+'-jump');
    await page.keyboard.down('Space');
    const cleared=await tick(32);
    await page.keyboard.up('Space');
    await page.keyboard.up('KeyW');
    assert(!cleared.dead && cleared.y>.4);
    console.log(b,'steering and jump passed');
  }
  assert.equal(errors.length,0);
}finally{await browser.close()}
