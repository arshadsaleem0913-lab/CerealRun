import { launch } from './browser.mjs';
import assert from 'node:assert/strict';
import { patterns } from '../Oblivion Line/js/charms.js';
const {browser, page, errors}=await launch({width:640,height:360});
try {
  await page.evaluate(async patterns=>{
    const g=GAME;
    for(const b of g.ORDER) await g.need(b);
    g.snap({b:'heaven',seed:4});
    window.shot=(type,x,z,vx,vz,t=g.T)=>{
      const pattern=patterns[type],y=pattern.y,prev=g.cam().position.clone().set(x,y,z);
      const s={x,y,z,type,pattern,prev,pos:prev.clone(),vx,vy:0,vz,t0:t,life:4,seed:.5};
      g.cur.shots.push(s);return s;
    };
    window.reset=()=>{
      if (g.cur.shots) g.cur.shots.length=0;
      for(const k in g.held) g.held[k]=0;
      g.p.reset(g.cur);g.laser.on=false;g.laser.z=27;
    };
    window.tick=(n=1,dt=1/60)=>{ for(let i=0;i<n;i++){ g.hud(g.step(dt)); g.view(dt); } };
  },patterns);
  await page.keyboard.down('KeyC');
  const crouch=await page.evaluate(()=>{
    tick();const p=GAME.p,first=GAME.cam().position.y;
    tick(14);return [p.height,first,GAME.cam().position.y];
  });
  console.log('Height, camera after 1 and 15 frames',crouch);
  assert(crouch[0]<1.1 && crouch[1]>1 && crouch[1]<1.68 && crouch[2]<1);
  await page.keyboard.down('ControlLeft');await page.keyboard.up('KeyC');
  assert(await page.evaluate(()=>{tick();return GAME.p.crouched}));
  await page.keyboard.up('ControlLeft');
  assert(!await page.evaluate(()=>{tick(); return GAME.p.crouched}));
  const results=await page.evaluate(()=>{
    const g=GAME,p=g.p,tests=[];
    for(const fps of [40,60,120])for(const [type,dodge] of [
      ['high','none'],['high','crouch'],['high','jump'],['low','crouch'],['low','none'],['low','jump'],
      ['standard','none'],['standard','crouch'],['standard','jump'],['standard','right']]){
      reset();
      shot(type,0,-4.5,0,15);
      if(dodge==='jump'){p.jump();g.held.j=1;}
      if(dodge==='crouch')g.held.duck=1;
      if(dodge==='right')g.held.r=1;
      tick(Math.floor(.49*fps),1/fps);
      tests.push({fps,type,dodge,dead:p.dead});
    }
    reset();g.held.f=1;g.held.duck=1;tick(30);
    const pace=-p.vz;
    reset();g.held.f=1;g.held.s=1;tick(30);
    const sprint=[-p.vz,p.st];
    reset();g.held.duck=1;g.laser.z=.5;tick();
    const laser=p.dead;
    reset();g.held.duck=1;shot('high',0,-4.5,0,15);tick(15);g.held.duck=0;tick(4);
    const early=p.dead;
    reset();shot('low',0,-4,0,15);tick(1,.5);
    const sweep=p.dead;
    reset();
    return {tests,pace,sprint,laser,early,sweep};
  });
  for(const t of results.tests) assert.equal(t.dead, ({low:'jump',high:'crouch',standard:'right'})[t.type]===t.dodge ? null:'sealed',JSON.stringify(t));
  console.log(results.tests.length,'dodge checks',results.pace,results.sprint,results.laser,results.early,results.sweep);
  assert(results.pace>3.7 && results.pace<4 && results.sprint[0]>8.9 && results.sprint[1]<92);
  assert.equal(results.laser,'laser');assert.equal(results.early,'sealed');assert.equal(results.sweep,'sealed');

  const bellTests=await page.evaluate(()=>{
    const g=GAME,s=g.cur,gauntlet=s.sets.find(x=>x.type==='gauntlet');
    const v=(x,y,z)=>g.cam().position.clone().set(x,y,z);
    let hit=0,total=0,miss=0,shielded=0,chimes=0,killed=0,side=0;
    const w=1.75+s.d*.12;
    for(let i=0;i<s.bells.length;i++){
      const b=s.bells[i],p=gauntlet.blades[i];
      for(const a of [0,.22,.55,1.3,2.9,3.25,3.9,4.8,5.6]){
        const t=(a+2*Math.PI*3-gauntlet.ph-p.k*.95)/w,dt=1/60;
        gauntlet.up(t-dt,0,p.z);b.update(true);
        gauntlet.up(t,0,p.z);b.update(false);
        const x=p.x, y=p.y+1.2,z=p.z;
        const at=v(0,1,0).applyMatrix4(b.mesh.matrixWorld);
        if(Number.isFinite(b.hit(v(at.x,at.y,z-4),v(at.x,at.y,z+4)))) hit++;
        if(Number.isFinite(b.hit(v(at.x-4,at.y,z),v(at.x+4,at.y,z)))) side++;
        if(!Number.isFinite(b.hit(v(x+3,y,z-4),v(x+3,y,z+4)))) miss++;
        total++;
        if(s.danger(x,0,z)==='bell')killed++;
        for(const type of ['low','standard','high']){
          // Fire from just outside the actual lip. At extreme sideways displacement
          // the raised rim can leave a real opening for low shots.
          reset();
          Object.assign(g.p,{x,z:z+2.6});
          s.events.length=0;
          const test=shot(type,x,z-2.8,0,16,t-.35);
          s.afterMotion(t,dt,z,false);
          if(test.dead && s.events.some(e=>e.type==='bronzeHit')){
            chimes++;
            if(!s.hazards.some(h=>h(x,0,z+2.6)))shielded++;
          }else if(a===0)throw Error('upright bell missed '+type);
        }
      }
    }
    reset();
    return {hit,total,miss,side,killed,chimes,shielded};
  });
  console.log('Bell mesh sweeps',bellTests);
  for(const k of ['hit','miss','side','killed']) assert.equal(bellTests[k],bellTests.total,k);
  assert(bellTests.chimes>=bellTests.total*2);assert.equal(bellTests.chimes,bellTests.shielded);

  const audio=await page.evaluate(async()=>{
    const levels=[];
    for(const [type,pan] of [['invoke',-.41],['invoke',.41],['bronzeHit',0]]){
      const sound=new GAME.p.snd.constructor(), c=sound.c=new OfflineAudioContext(2,57600,48000);
      sound.out=c.destination;
      sound.rev=c.createGain();
      sound.nb=c.createBuffer(1,144000,48000);
      const noise=sound.nb.getChannelData(0);
      for(let i=0;i<noise.length;i++)noise[i]=Math.random()-.5;
      sound[type](.5,pan);
      const output=await c.startRendering();
      levels.push([0,1].map(i=>Math.sqrt(output.getChannelData(i).reduce((n,v)=>n+v*v,0)/output.length)));
    }
    return levels;
  });
  console.log('Rendered left, right and bronze effects, RMS',audio);
  assert(audio[0][0]>2*audio[0][1]&&audio[1][1]>2*audio[1][0]&&audio[2][0]>.01);
  const directions=await page.evaluate(()=>{
    const g=GAME,log=[];
    g.p.snd.invoke=(gain,pan)=>log.push([gain,Math.max(-.96,Math.min(.96,pan*1.85))]);
    for(const side of [-1,1]){
      g.snap({b:'heaven',seed:4});
      const sentry=g.cur.casters.find(c=>c.ground);
      for (const c of g.cur.casters) if(c!==sentry)c.ready=Infinity;
      sentry.x=13.65*side;
      g.put({z:sentry.z+27});tick();
      const w=g.cur.warning;
      if(!w || w.type!=='high') throw Error('missing warning');
      log[log.length-1].push(document.querySelector('#bearing').textContent);
    }
    return log;
  });
  console.log('Attack loudness, stereo pan and tell',directions);assert(directions[0][1]<-.55&&directions[1][1]>.55);
  const stats=await page.evaluate(()=>{
    const g=GAME,results={layouts:0,placements:{},heights:{},volleys:0,minWarning:10,minSide:10,minSpacing:100,bridge:0,side:0,blocks:0,through:0};
    for(let seed=1;seed<=36;seed++){
      const d=[0,.6,1.2,2.2][seed%4];
      const s=new g.Section('heaven',0,d,seed*131+5);
      s.finish();results.layouts++;
      const P=s.pl={x:0,y:0,z:0,vx:0,vz:seed%3===0?-9:-5.7,best:0,height:1.84};
      s.casters.forEach(c=>c.ready=0);
      const name=[d,s.casters.filter(c=>!c.ground).length,s.casters.filter(c=>c.ground).length].join('/');
      results.placements[name]=(results.placements[name]||0)+1;
      const bridge=s.sets.find(s=>s.type==='gauntlet');
      const dt=1/40;
      let last=-100, warning, fired=new Map();
      for(let t=dt;P.z>s.gateZ;t+=dt){
        P.z+=dt*P.vz;P.best=P.z;
        bridge?.up(t,dt,P.z);s.afterMotion(t,dt,P.z,false);
        for(const e of s.events){
          if(e.type==='invoke')warning={t,x:e.x,z:e.z};
          if(e.type==='bronzeHit')results.blocks++;
          if(e.type==='talis'){
            if(!warning||warning.x!==e.x||warning.z!==e.z)throw Error('missing matching warning '+seed);
            const charge=t-warning.t;
            const shots=s.shots.filter(a=>a.t0===t),type=shots[0].type;
            results.minWarning=Math.min(results.minWarning,charge);
            results.minSpacing=Math.min(results.minSpacing,t-last);
            results.volleys++;last=t;
            results.heights[type]=(results.heights[type]||0)+1;
            if(Math.abs(e.x)>12){ results.side++; results.minSide=Math.min(results.minSide,charge); }
            if(s.lane(Math.round(-P.z/3.6))?.kind==='bridge')results.bridge++;
            for(const a of shots)fired.set(a,[a.vx,a.vy,a.vz]);
          }
        }
        for(const a of s.shots)if(fired.has(a)){
          const v=fired.get(a);
          if(a.vx!==v[0]||a.vy!==v[1]||a.vz!==v[2]||a.vy!==0)throw Error('changed course');
        }
        if(s.hazards.some(f=>f(P.x,P.y,P.z)))results.through++;
        s.events.length=0;
      }
      s.dispose();
    }
    return results;
  });
  console.log('Procedural attack scheduling',stats);
  assert(stats.minWarning>=1.17 && stats.minSide>=1.54 && stats.minSpacing>1.6);
  assert(stats.heights.low && stats.heights.high && stats.heights.standard && stats.side && stats.blocks);
  const worlds=await page.evaluate(()=>{
    const g=GAME,arr=[];
    for(const b of g.ORDER.filter(b=>b!=='heaven')){
      g.snap({b,seed:9});reset();
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyC'}));
      g.held.f=1; g.held.s=1;
      tick(24);
      const p=g.p;
      arr.push([b,p.crouched,p.dead,p.height,p.st,p.z,p.vz,document.querySelector('#crouch').hidden,document.querySelector('#omen').hidden]);
      window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyC'}));
    }
    return arr;
  });
  console.log('Other worlds',worlds);
  for(const [b,crouch,dead,h,st,z,v,hidden,quiet] of worlds)assert(crouch&&!dead && h===1.04 && Math.abs(st-92.8)<.01 && v<-5.8 && !hidden && quiet,b);
  assert.equal(errors.length,0);
  console.log('All checks passed');
} finally { await browser.close(); }
