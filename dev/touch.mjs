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
  const jump={id:3,x:rects[0].x+rects[0].width/2,y:rects[0].y+rects[0].height/2};
  const peaks=[];
  for(const hold of [false,true]){
    await page.evaluate(()=>{
      const g=GAME;
      g.snap({b:'heaven',seed:5});
      const r=g.cur.route;
      g.put({x:10*r.sign,z:r.origin-16,y:r.high});
      g.p.ground=true;g.step(1/60);g.hud(24);
    });
    assert(await page.evaluate(()=>GAME.p.parkour&&document.querySelector('#st').classList.contains('free')));
    await touch('touchStart',jump);
    if(!hold)await touch('touchEnd');
    peaks.push(await page.evaluate(()=>{
      let peak=0;
      for(let i=0;i<28;i++){
        GAME.step(1/60);peak=Math.max(peak,GAME.p.y-GAME.cur.route.high);
      }
      return peak;
    }));
    if(hold)await touch('touchEnd');
    assert(await page.evaluate(()=>!GAME.held.j));
  }
  assert(peaks[0]>.45&&peaks[1]>peaks[0]+.4);
  console.log('Upper touch tap / hold peaks',peaks);
  await page.evaluate(()=>{
    const g=GAME;
    g.snap({b:'heaven',seed:5});
    const r=g.cur.route;
    g.put({x:9.25*r.sign,z:r.origin-r.last+9.42,y:r.high});
    g.p.ground=true;
    g.step(1/60);
  });
  const running={id:1,x:82,y:205};
  await touch('touchStart',{...running,y:304});
  await touch('touchMove',running);
  await page.evaluate(()=>{for(let j=0;j<29;j++)GAME.step(1/60);});
  await touch('touchStart',running,{id:2,x:rects[3].x+37,y:rects[3].y+37});
  const slide=await page.evaluate(()=>{
    const g=GAME,p=g.p,r=g.cur.route;
    let passed=false;
    for(let j=0;j<22;j++){
      g.step(1/60);
      if(p.slide>0 && p.height<.9 && Math.abs(r.u(p.z)-r.last+1.24)<.23)passed=true;
    }
    return {passed,dead:p.dead,st:p.st,speed:-p.vz};
  });
  console.log('Sprint stick with crouch',slide);
  assert(slide.passed && !slide.dead && slide.speed>10);
  await touch('touchCancel');
  // A tap can start and finish between frames on a busy device.
  await page.evaluate(async()=>{
    const g=GAME;
    await g.need('jungle');
    g.snap({b:'jungle',seed:5});
    g.put({x:0,z:g.cur.route.origin-3});
    g.p.ground=true;
  });
  await touch('touchStart',{...running,y:304});
  await touch('touchMove',running);
  for(let i=0;i<2;i++){
    const ready=await page.evaluate(i=>{
      const g=GAME,b=g.cur.route.blooms[i];
      for(let j=0;j<260 && b.eta>.27 && !g.p.dead;j++)g.hud(g.step(1/60));
      return [document.querySelector('#action').textContent,document.querySelector('#crouch').classList.contains('biteCue')];
    },i);
    console.log('Approach',i,ready,await page.evaluate(i=>[GAME.cur.route.blooms[i].eta,GAME.cur.route.u(GAME.p.z),GAME.stick.y,GAME.p.dead],i));
    assert.deepEqual(ready,['Slide now',true]);
    const tap={id:2,x:rects[3].x+37,y:rects[3].y+37};
    await touch('touchStart',running,tap);
    await touch('touchEnd',tap);
    const escaped=await page.evaluate(i=>{
      const g=GAME;
      for(let j=0;j<26;j++)g.hud(g.step(1/60));
      return !g.p.dead && g.p.height===.80 && g.cur.route.blooms[i].snapped;
    },i);
    assert(escaped,'touch bite '+i);
  }
  await touch('touchCancel');
  console.log('Both bloom warnings, lit Crouch button and quick taps passed');
  // Tap Jump at the glowing vine and steer three consecutive crossings.
  await page.evaluate(()=>{
    const g=GAME;g.snap({b:'jungle',seed:5});
    const r=g.cur.route,v=r.vines[0];
    g.put({x:v.from.x*r.sign,z:r.origin-v.lip+8,y:r.high});g.p.ground=true;
  });
  await touch('touchStart',{...running,y:304});
  await touch('touchMove',running);
  for(let i=0;i<3;i++){
    const ready=await page.evaluate(()=>{
      const g=GAME,r=g.cur.route,p=g.p;
      for(let j=0;j<120 && !p.dead;j++){
        g.hud(g.step(1/60));
        if(p.support?.vine && p.support.b-r.u(p.z)<3.5)break;
      }
      return [p.dead,document.getElementById('jump').classList.contains('roadCue')];
    });
    assert.deepEqual(ready,[null,true]);
    await touch('touchStart',running,jump);
    await touch('touchEnd',jump);
    const direction=await page.evaluate(()=>{
      const g=GAME;
      for(let j=0;j<56 && !g.p.swing;j++)g.hud(g.step(1/60));
      return g.p.swing?.v.dir*g.cur.route.sign;
    });
    assert(Math.abs(direction)===1);
    await touch('touchMove',{...running,x:82+direction*74});
    await page.waitForFunction(d=>GAME.stick.x*d>.6,direction,{timeout:4000});
    await page.evaluate(()=>{for(let j=0;j<36;j++)GAME.hud(GAME.step(1/60));});
    await touch('touchMove',running);
    await page.waitForFunction(()=>Math.abs(GAME.stick.x)<.05,null,{timeout:4000});
    const landed=await page.evaluate(()=>{
      const g=GAME,p=g.p,r=g.cur.route,target=p.swing.v.to;
      for(let j=0;j<112 && !p.ground && !p.dead;j++)g.hud(g.step(1/60));
      return [p.dead,p.support===target,p.parkour];
    });
    assert.deepEqual(landed,[null,true,true]);
  }
  await touch('touchCancel');
  for(const index of [0,1,2]){
    await page.evaluate(i=>{
      const g=GAME;g.snap({b:'jungle',seed:5});
      const r=g.cur.route;
      g.put({x:0,z:r.origin-r.thorns[i].trigger+1,y:0});g.p.ground=true;
    },index);
    await touch('touchStart',{...running,y:304});
    await touch('touchMove',running);
    const q=await page.evaluate(i=>{
      const g=GAME,r=g.cur.route,q=r.thorns[i];
      for(let j=0;j<160 && !q.called && !g.p.dead;j++)g.hud(g.step(1/60));
      const key=q.type==='low'?'jump':'crouch';
      return {type:q.type,dir:q.dir*r.sign,lit:document.getElementById(key).classList.contains('roadCue')};
    },index);
    if(q.type==='standard'){
      await touch('touchMove',{...running,x:82+q.dir*74});
      await page.waitForFunction(d=>GAME.stick.x*d>.6,q.dir,{timeout:4000});
    }else{
      assert(q.lit);
      await touch('touchStart',running,q.type==='low'?jump:{id:2,x:rects[3].x+37,y:rects[3].y+37});
    }
    const clear=await page.evaluate(i=>{
      const g=GAME;for(let j=0;j<70;j++)g.hud(g.step(1/60));
      return !g.p.dead && g.cur.route.thorns[i].eta<-.1;
    },index);
    assert(clear,q.type);
    await touch('touchCancel');
  }
  console.log('Three touch vine transfers and three thorn dodges passed');
  // Dodge both passes without teleporting between them. Aim the stick
  // diagonally after the actual lane cue, then run straight into the sweep.
  for(const b of ['ocean','sunken']){
    await page.evaluate(async b=>{
      const g=GAME;
      await g.need(b);
      g.snap({b,seed:5});
      g.put({x:0,z:g.cur.route.origin-3,y:0});
      g.p.ground=true;
    },b);
    await touch('touchStart',{...running,y:304});
    await touch('touchMove',running);
    const side=await page.evaluate(()=>{
      const g=GAME,r=g.cur.route,q=r.incoming[0];
      for(let j=0;j<120 && !q.called;j++)g.hud(g.step(1/60));
      return q.dir*r.sign;
    });
    assert(Math.abs(side)===1);
    await touch('touchMove',{...running,x:82+side*71});
    await page.evaluate(()=>{for(let j=0;j<32;j++)GAME.hud(GAME.step(1/60));});
    await touch('touchMove',running);
    const key=b==='ocean'?'jump':'crouch';
    const cue=await page.evaluate(key=>{
      const g=GAME,r=g.cur.route,q=r.incoming[1];
      for(let j=0;j<220 && !q.called && !g.p.dead;j++)g.hud(g.step(1/60));
      return [g.p.dead,q.called,document.getElementById(key).classList.contains('roadCue')];
    },key);
    assert.deepEqual(cue,[null,true,true],b);
    await touch('touchStart',running,key==='jump'?jump:{id:2,x:rects[3].x+37,y:rects[3].y+37});
    const result=await page.evaluate(key=>{
      const g=GAME;
      for(let j=0;j<39;j++)g.hud(g.step(1/60));
      return [g.p.dead,g.cur.route.incoming[1].eta<-.12,document.getElementById(key).classList.contains('roadCue')];
    },key);
    assert.deepEqual(result,[null,true,false],b);
    await touch('touchCancel');
    console.log(b,'touch sidestep and',key,'passed');
  }
  // Check the context-sensitive buttons in both alternative movement modes.
  const tick=n=>page.evaluate(n=>{
    const g=GAME;
    for(let j=0;j<n;j++){g.hud(g.step(1/60));g.view(1/60);}
    const p=g.p;
    return {y:p.y,vy:p.vy,vx:p.vx,vz:p.vz,dead:p.dead,swimming:p.swimming,riding:p.riding,
      rise:document.getElementById('jump').textContent,dive:document.getElementById('crouch').textContent,
      hidden:document.getElementById('crouch').hidden};
  },n);
  await page.evaluate(()=>{
    const g=GAME;
    g.snap({b:'sunken',seed:5});
    g.put({x:5.5*g.cur.route.sign,y:-3.94,z:g.cur.route.origin-4});
    g.p.ground=false;
  });
  const submerged=await tick(2);
  assert(submerged.swimming && submerged.rise==='Rise' && submerged.dive==='Dive');
  await touch('touchStart',jump);
  await touch('touchEnd');
  const rising=await tick(12);
  assert(rising.vy>0 && rising.y>submerged.y+.5 && rising.vz<0);
  await touch('touchStart',{id:2,x:rects[3].x+37,y:rects[3].y+37});
  const down=await tick(6);
  assert(down.vy< -4 && down.y<rising.y && !down.dead);
  await touch('touchCancel');
  await page.evaluate(async()=>{
    const g=GAME;
    await g.need('grid');g.snap({b:'grid',seed:5});
    g.put({x:0,y:0,z:g.cur.route.origin-4});
    g.p.ground=true;
  });
  const bike=await tick(23);
  assert(bike.riding && bike.hidden && bike.rise==='Jump' && bike.vz< -11);
  await touch('touchStart',{...running,y:304});
  await touch('touchMove',{...running,x:146,y:304});
  await touch('touchStart',{...running,x:146,y:304},jump);
  const airborne=await tick(15);
  assert(airborne.riding && airborne.vx>6 && airborne.y>.8 && !airborne.dead);
  await touch('touchCancel');
  console.log('Touch rise, dive, auto-drive, steering and bike jump passed');
  // Run between the frames and use only the button that lights up at takeoff.
  for(const [seed,key] of [[5,'crouch'],[8,'jump']]){
    await page.evaluate(async seed=>{
      const g=GAME;
      await g.need('desert');
      g.snap({b:'desert',seed});
      const r=g.cur.route;
      g.put({x:-3.16*r.sign,z:r.origin-r.crossingTraps.gate+8.35,y:0});
      g.p.ground=true;g.p.vz=-9;
    },seed);
    await touch('touchStart',{...running,y:304});
    await touch('touchMove',running);
    const cue=await page.evaluate(key=>{
      const g=GAME;
      for(let j=0;j<100 && g.cur.route.skulls.age<.12;j++)g.hud(g.step(1/60));
      return [document.getElementById('action').textContent,document.getElementById(key).classList.contains('roadCue')];
    },key);
    assert.deepEqual(cue,[key==='jump'?'Jump now':'Slide now',true]);
    const button=key==='jump'?jump:{id:2,x:rects[3].x+37,y:rects[3].y+37};
    await touch('touchStart',running,button);
    if(key==='crouch')await touch('touchEnd',button);
    const pass=await tick(18);
    assert(!pass.dead && (key==='jump'?pass.y>.65:await page.evaluate(()=>GAME.p.height===.8)));
    const clear=await tick(16);
    assert(!clear.dead && await page.evaluate(()=>GAME.cur.route.u(GAME.p.z)>GAME.cur.route.crossingTraps.gate));
    await touch('touchCancel');
    console.log('Leaping skulls',key,'passed');
  }
  assert.equal(errors.length,0);
}finally{await browser.close()}
