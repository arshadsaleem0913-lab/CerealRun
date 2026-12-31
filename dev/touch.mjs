import {launch} from './browser.mjs';
import assert from 'node:assert/strict';
const {page, browser,errors}=await launch({touch:true,width:390,height:844});
try{
  await page.waitForTimeout(1200);
  await page.getByRole('button',{name:'Run',exact:true}).tap({timeout:60000});
  assert.equal(await page.evaluate(()=>GAME.state),'play');
  const box=await page.locator('#crouch').boundingBox();
  assert(box);
  const session=await page.context().newCDPSession(page);
  const finger={x:box.x+box.width/2,y:box.y+box.height/2,id:2};
  const stick={x:80,y:720,id:1};
  const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
  await touch('touchStart',stick);
  await touch('touchMove',{...stick,y:667});
  await touch('touchStart',{...stick,y:667},finger);
  const state=await page.evaluate(()=>{
    for(let i=0;i<20;i++){GAME.step(1/60);GAME.view(1/60);}
    return [GAME.p.crouched,GAME.p.vz,GAME.p.height,GAME.cam().position.y,document.querySelector('#crouch').getAttribute('aria-pressed')];
  });
  console.log('Stick and crouch',state);
  assert(state[0] && state[1]<-3.5 && state[2]<1.1 && state[3]<1 && state[4]==='true');
  await touch('touchCancel');
  assert(await page.evaluate(()=>{GAME.step(1/60);return !GAME.p.crouched && !GAME.stick.y}));
  await page.setViewportSize({width:844,height:390});
  const rects=await page.evaluate(()=>['jump','behind','hold','crouch'].map(id=>document.getElementById(id).getBoundingClientRect().toJSON()));
  for(const b of rects) for(const other of rects) if(b!==other){
    assert(b.left>=other.right||b.right<=other.left||b.top>=other.bottom||b.bottom<=other.top);
  }
  await touch('touchStart',{id:1,x:rects[3].x+37,y:rects[3].y+37});
  assert(await page.evaluate(()=>{GAME.step(1/60);return GAME.p.crouched}));
  await touch('touchEnd');
  assert(await page.evaluate(()=>{GAME.step(1/60);return !GAME.p.crouched}));
  console.log('Touch press, movement, cancellation, rotation and release passed.');
  assert.equal(errors.length,0);
}finally{await browser.close()}
