// A renderless copy for route discovery. Checkpoints belong to the search only.
// Successful input sequences replay on the untouched offline HTML via GAME.step.
import { registerHooks } from 'node:module';
import { readFileSync,readdirSync } from 'node:fs';
const base=new URL('../Oblivion Line/',import.meta.url);
const models=Object.fromEntries(readdirSync(new URL('mdl/',base)).map(name=>[name.slice(0,-5),JSON.parse(readFileSync(new URL('mdl/'+name,base)))]));
globalThis.OBLIVION_ASSETS={models,textures:{}};
globalThis.document={createElement(){return {getContext(){return new Proxy({}, {get:()=>()=>{}})}}}};
registerHooks({load(url,ctx,next){
  const mod=next(url,ctx);
  if(url.endsWith('/js/heaven.js'))mod.source=mod.source.toString().replace('function begin(t, P) {', `
    S.save = () => [cast, next, sequence];
    S.load = state => { [cast, next, sequence] = state; };
    function begin(t,P) {`);
  if(url.endsWith('/js/core.js'))mod.source=mod.source.toString().replace('f.range = (a, b)', 'f.save=()=>a;f.load=v=>{a=v};f.range = (a, b)');
  return mod;
}});
const {loadModels,loadTextures,THREE,need,U}=await import('../Oblivion Line/js/core.js');
const {Section,ORDER}=await import('../Oblivion Line/js/world.js');
const {buildAssets}=await import('../Oblivion Line/js/assets.js');
const {Player}=await import('../Oblivion Line/js/player.js');
const {fx}=await import('../Oblivion Line/js/fx.js');
const {Sound}=await import('../Oblivion Line/js/audio.js');
THREE.TextureLoader.prototype.loadAsync=async()=>new THREE.Texture();
await loadTextures({capabilities:{getMaxAnisotropy:()=>1},initTexture(){}},()=>{});
await loadModels(()=>{});
for(const world of ORDER)await need(world);
buildAssets();
fx.add=fx.soft={emit(){}};
export const DT=1/40;
export function sim(seed, d=0, world='heaven') {
  const s=new Section(world,0,d,seed*131+5);
  s.finish();
  s.route.animate=null;
  const p=s.pl=new Player(new THREE.PerspectiveCamera(),new Sound());
  p.reset(s);s.update(0,0,0,true);
  let t=0,laser=27,on=false;
  function tick([forward,strafe,fast,jump,duck],first){
    if(jump&&first)p.jump();
    t+=DT;U.uTime.value=t;s.t=t;
    const pi=-p.z/3.6;
    for(const l of s.lanes)if(l.up && l.i>=pi-7&&l.i<=pi+28)l.up(t,DT,Math.abs(l.i-pi)<12,p.z);
    for(const a of s.sets)if(a.i0<pi+26 && a.i0+a.n>pi-7)a.up?.(t,DT,p.z);
    s.route.update(t,DT,p);
    s.afterMotion?.(t,DT,p.z,false);
    p.update(DT,t,s,laser,{f:forward,r:strafe,sprint:fast,hold:true,crouch:duck},0);
    if(p.z<-3)on=true;
    if(on)laser=Math.min(p.z+36,laser-(2.7+Math.min(2.3,p.dist*.0032)-(t<8?.7:0))*DT);
    s.events.length=0;
  }
  const affects=[...(s.casters||[]), ...s.lanes, ...s.lanes.flatMap(l=>l.items),...s.sets.flatMap(a=>a.tiles||[]),...s.route.tiles,...s.route.pads,...(s.route.blooms||[]),...(s.route.thorns||[]),...(s.route.incoming||[]),...(s.route.skulls?[s.route.skulls]:[])];
  const fields=['called','done','dir','u','start','aimX','aimU','locked','snapped','active','eta','ready','last','fired','x','y','z','top','dip','dv','dx','t','held','sunk','rest','on','gone','n','cx','down','visible'];
  const attrs=affects.map(o=>fields.filter(k=>k in o || ('dip' in o && ['t','on','held','rest','gone'].includes(k)) || (o.kind&&['n','cx','down'].includes(k))));
  const copyShot=q=>({...q,prev:q.prev.clone(),pos:q.pos.clone()});
  function save(){
    return {t,laser,on,p:{...p,climb:p.climb&&{...p.climb},launch:p.launch&&{...p.launch}},r:s.r.save(),cast:s.save?.(),shots:(s.shots||[]).map(copyShot),
      warning:s.warning,vars:affects.map((o,i)=>attrs[i].map(k=>o[k]))};
  }
  function restore(a){
    t=a.t;laser=a.laser;on=a.on;Object.assign(p,a.p,{climb:a.p.climb&&{...a.p.climb}});
    p.launch=a.p.launch&&{...a.p.launch};
    s.r.load(a.r);s.load?.(a.cast);s.shots?.splice(0,s.shots.length,...a.shots.map(copyShot));s.warning=a.warning;
    for(let i=0;i<affects.length;i++)for(let j=0;j<attrs[i].length;j++)affects[i][attrs[i][j]]=a.vars[i][j];
    for(const set of s.sets)if(set.type==='gauntlet')set.up(t,0,p.z);
    for(const b of s.bells||[])b.update(true);
  }
  return {p,s,tick,save,restore};
}
