import './sim.mjs';
import {need,THREE} from '../Oblivion Line/js/core.js';
import {Section,ORDER} from '../Oblivion Line/js/world.js';
import {Player} from '../Oblivion Line/js/player.js';
import {Sound} from '../Oblivion Line/js/audio.js';
import {runTrial} from './crossing.mjs';
const p=new Player(new THREE.PerspectiveCamera(),new Sound());
const [world,branch,seedArg,difficulty]=process.argv.slice(2);
let pass=0,total=0;
for(const b of world?[world]:ORDER){
  await need(b);
  const rows=[];
  for(const [seed,d] of seedArg?[[+seedArg,+(difficulty||0)]]:[[3,0],[5,1.8],[8,2.2],[11,.6]]){
    const r=new Section(b,0,d,seed*131+5).route;
    const result={seed,d,sign:r.sign};
    for(const name of branch?[branch]:['middle','upperL','upperR','lower','shortcut','miss','fall']){
      if(name==='shortcut'&&!r.secret)continue;
      let out;
      for(const delay of [0,.6,1.2,1.8,2.4,3,3.6]){
        const s=new Section(b,0,d,seed*131+5);s.finish();
        out=runTrial(s,p,name,delay,d===1.8||d===.6?1/60:.025,true,!!branch);
        s.dispose();
        if(out.ok||branch)break;
      }
      total++;if(out.ok)pass++;
      result[name]=out.ok?out.time:out.dead||'stuck';
      if(!out.ok||branch)console.log(b,seed,out);
    }
    rows.push(result);
  }
  console.log(b,JSON.stringify(rows));
}
console.log('Cleared',pass,'of',total);
if(pass!==total)process.exitCode=1;
