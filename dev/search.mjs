import {sim,DT} from './sim.mjs';
import {writeFileSync} from 'node:fs';
const period=9,world=process.env.WORLD||'heaven';
function search(seed,width=16){
  const {p,s,restore,save,tick}=sim(seed,0,world);
  let frontier=[{sample:save(),moves:[]}];
  const bridge=s.sets.find(x=>x.type==='gauntlet');
  const span=bridge?[-bridge.i0*3.6,-(bridge.i0+bridge.n)*3.6]:[0,0];
  const kinds=s.lanes.map(l=>l.kind.slice(0,2)).join('/');
  console.log(seed,kinds,bridge?.x,bridge?.skip);
  let best=0,stale=0;
  for(let n=0;n<205;n++){
    const bucket=new Map();
    for (const f of frontier){
      const opts=[[1,0,1,0,0],[1,0,0,0,0],[1,-1,1,0,0],[1,1,1,0,0],[0,0,0,0,0],[0,-1,0,0,0],[0,1,0,0,0]];
      if(f.sample.p.ground || f.sample.p.coyote>0){
        opts.push([1,0,1,1,0],[1,-1,1,1,0],[1,1,1,1,0],[1,0,0,1,0]);
      }
      const u=s.route.u(f.sample.p.z);
      if((s.route.skulls && u>39 && u<48) || (s.route.blooms && u>4 && u<20) || (u>20 && u<34) || (u>48 && u<s.route.length-7) || f.sample.warning?.type==='high' || f.sample.shots.some(a=>a.type==='high')){
        opts.push([1,0,1,0,1],[1,0,0,0,1],[1,-1,1,0,1],[1,1,1,0,1]);
      }
      for(const move of opts){
        restore(f.sample);
        let i=0;
        for(;i<period && !p.dead;i++){
          tick(move,i===0);
          if(!p.dead && p.z<s.gateZ)return [...f.moves,...Array(i+1).fill(move)];
          if(p.y<-1.18)break;
        }
        if(p.dead || p.y<-1.18)continue;
        const close=bridge && p.z<span[0]+10 && p.z>span[1];
        const middle=u>-s.route.lead-4 && u<s.route.length-4;
        if(middle && (p.launch || p.y>2.4))continue;
        const dodge=s.route.incoming?.find(q=>q.action==='move'&&q.called&&q.u>u-3.5);
        const line=dodge?.called && dodge.u>u-3.5?(dodge.aimX+dodge.dir*3)*s.route.sign:
          middle && u>35 && u<s.route.length-9 ? -3.2*s.route.sign : 0;
        const score=-p.z-Math.max(0,-p.y)*4+(p.ground?.4:0)+p.st*.018+(p.winded?-1:0)
          -Math.abs(p.x-(close?bridge.x:line))*(close?.75:middle?.7:.078)+(p.climb?.42:0);
        const key=[Math.round(p.x/.85),Math.round(-p.z/1.4),p.ground?0:p.vy>0?1:2].join('/');
        if((bucket.get(key)?.score??-Infinity)>=score)continue;
        bucket.set(key,{sample:save(),score,moves:f.moves.concat(Array(period).fill(move))});
      }
    }
    const pool=[...bucket.values()].sort((a,b)=>b.score-a.score);
    if(!pool.length){console.log('lost',best);break;}
    frontier=pool.slice(0,width);
    if(-frontier[0].sample.p.z>best+.2){best=-frontier[0].sample.p.z;stale=0;}else if(++stale>=14){console.log('stuck',best);break;}
  }
}
const routes=[];
for (const seed of process.argv.slice(2).map(Number)){
  console.time('search');
  const path=search(seed);
  console.timeEnd('search');
  if(!path)continue;
  const {s,p,tick}=sim(seed,0,world);
  let types=new Set(),index=0;
  for(const move of path){
    tick(move,index%period===0);index++;
    if(s.warning)types.add(s.warning.type);
    if(p.dead)break;
  }
  console.log({seed,index,result:p.dead||'clear',z:p.z,gate:s.gateZ,types,duck:path.filter(m=>m[4]).length});
  if(!p.dead && p.z<s.gateZ) {
    routes.push({world,seed,period,controls:path.filter((_,i)=>i%period===0).map(m=>m.join('')),frames:path.length});
    writeFileSync(new URL('./run-'+world+'.json',import.meta.url),JSON.stringify(routes,null,2));
    break;
  }
}
