// Run into the square frames from just beyond the hurdle. Use real key
// events after the on-screen call to exercise both heights and missed inputs.
import {launch} from './browser.mjs';
import assert from 'node:assert/strict';
const {page,browser,errors}=await launch({world:'desert',width:944,height:530});
try{
  for(const seed of [5,8])for(const miss of [false,true]){
    await page.evaluate(seed=>{
      const g=GAME;
      g.snap({b:'desert',seed});
      const r=g.cur.route;
      g.put({x:-3.16*r.sign,z:r.origin-r.crossingTraps.gate+8.47,y:0});
      g.p.ground=true;g.p.vz=-9;
    },seed);
    await page.keyboard.down('KeyW');
    await page.keyboard.down('ShiftLeft');
    for(const [phase,age] of [['charge',-.1],['launch',.112],['flight',.195],['pass',.368],['clear',.66]]){
      const state=await page.evaluate(age=>{
        const g=GAME,a=g.cur.route.skulls;
        for(let j=0;j<150 && !g.p.dead;j++){
          if(age<0 ? g.cur.route.skullCue && a.eta<.56 : a.age>=age)break;
          g.hud(g.step(1/60));g.view(1/60);
        }
        g.render();
        return {age:a.age,called:a.called,input:document.getElementById('action').textContent,
          dead:g.p.dead,y:g.p.y,h:g.p.height,action:a.action};
      },age);
      if(phase==='charge')assert(!state.called && state.input===(seed===5?'Slide':'Jump'));
      if(phase==='launch'){
        assert.equal(state.input,seed===5?'Slide now':'Jump now');
        if(!miss){
          if(seed===5)await page.keyboard.press('KeyC');
          else await page.keyboard.down('Space');
        }
      }
      if(process.argv[2] && !miss && phase!=='pass')await page.screenshot({
        path:process.argv[2]+'/skull-'+seed+'-'+phase+'.png',timeout:90000});
      if(phase==='pass' && !miss)assert(seed===5?state.h===.8:state.y>.60);
      if(phase==='clear'){
        console.log(seed,state.action,miss?'miss':'timed',state.dead);
        assert.equal(state.dead,miss?'skullBite':null);
      }
    }
    for(const key of ['Space','KeyW','ShiftLeft'])await page.keyboard.up(key);
  }
  assert.equal(errors.length,0);
}finally{await browser.close();}
