import {launch} from './browser.mjs';
import assert from 'node:assert/strict';
const {page,browser,errors}=await launch({world:null,live:true,width:640,height:360});
try{
  page.setDefaultTimeout(90000);
  await page.locator('#w-heaven').click();
  await page.waitForFunction(()=>GAME.cur.biome==='heaven');
  await page.locator('#play').click();
  await page.waitForFunction(()=>GAME.state==='play');
  const firstYaw=await page.evaluate(()=>GAME.look.yaw);
  await page.mouse.move(412,185);
  await page.mouse.move(474,186);
  assert.notEqual(await page.evaluate(()=>GAME.look.yaw),firstYaw);
  await page.keyboard.down('KeyC');
  await page.keyboard.down('KeyW');
  await page.waitForFunction(()=>GAME.p.z<-.1 && GAME.p.crouched);
  await page.keyboard.up('KeyW');
  await page.keyboard.up('KeyC');
  await page.waitForFunction(()=>!GAME.p.crouched);
  const result=await page.evaluate(()=>({world:GAME.cur.biome,state:GAME.state,audio:GAME.p.snd.c?.state,dead:GAME.p.dead,z:GAME.p.z}));
  console.log('Live offline',result);
  assert(!result.dead && result.state==='play' && result.world==='heaven' && result.z<0);
  assert.equal(errors.length,0);
}finally{ await browser.close(); }
