import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const root=new URL('../Oblivion Line/',import.meta.url);
const source=JSON.parse(readFileSync(0,'utf8').replace(/^\uFEFF/,''));
globalThis.document={createElement(){return {getContext(){return new Proxy({}, {get:()=>()=>{}})}}}};
globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(readFileSync(new URL(url,root)))});
async function load(stock){
  const {outputFiles}=await build({absWorkingDir:fileURLToPath(root),bundle:true,write:false,platform:'node',format:'cjs',
    stdin:{contents:"export * from './js/core.js';export * from './js/world.js';export * from './js/player.js';export * from './js/assets.js';export * from './js/fx.js';export * from './js/audio.js';",resolveDir:fileURLToPath(root)},
    plugins:stock?[{name:'archive',setup(build){
      build.onLoad({filter:/[\\/]js[\\/].*\.js$/},({path})=>({contents:source[path.split(/[\\/]/).pop()]}));
    }}]:[]
  });
  const mod={exports:{}};
  new Function('module',outputFiles[0].text)(mod);
  const g=mod.exports;
  g.THREE.TextureLoader.prototype.loadAsync=async()=>new g.THREE.Texture();
  await g.loadTextures({capabilities:{getMaxAnisotropy:()=>1},initTexture(){}},()=>{});
  await g.loadModels(()=>{});
  for(const world of g.ORDER)await g.need(world);
  g.buildAssets();
  g.fx.add=g.fx.soft={emit(){}};
  return g;
}
const before=await load(true), after=await load(false);
function trace(g,world,seed,d){
  Math.random=g.rng(seed);
  const s=new g.Section(world,0,d,seed);
  const lanes=s.lanes.filter(l=>l.kind!=='crossing').map(l=>[l.kind,l.type,l.v,l.blocked,l.ph,l.set?.type,l.set?.n,l.set?.x]);
  s.dispose();return {lanes};
}
const random=Math.random;
for(const world of before.ORDER){
  for(const [seed,d] of [[847,0],[13035,1.2],[915,2.2]]){
    const a=trace(before,world,seed,d),b=trace(after,world,seed,d);
    assert.equal(JSON.stringify(a)===JSON.stringify(b),true,world+' changed for seed '+seed);
  }
  console.log(world,'preserved the original lane order, velocities, obstacles and set sizes.');
}
Math.random=random;
