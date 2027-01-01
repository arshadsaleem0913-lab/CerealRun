// Keep laser displacement local on the long crossings. A flat ray test alone
// misses this regression because the laser moves vertices on the GPU.
import './sim.mjs';
import assert from 'node:assert/strict';
import {THREE as T} from '../Oblivion Line/js/core.js';
import {Section} from '../Oblivion Line/js/world.js';

for(const world of ['jungle','grid'])for(const seed of [5,13]){
  const section=new Section(world,0,0,seed*131+5);
  section.finish();
  section.group.updateMatrixWorld(true);
  const r=section.route;
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,1.01);
  for(const u of [52,75,87,101])for(const x of [0,2,9]){
    ray.ray.origin.set(x*r.sign,1,r.origin-u);
    const hits=ray.intersectObject(section.group,true).filter(h=>Math.abs(h.point.y)<1e-5);
    const label=[world,seed,u,x].join('/');
    assert.equal(hits.length,1,label+' overlapping or missing deck');
    const {object,instanceId,face}=hits[0];
    const matrix=new T.Matrix4();
    object.getMatrixAt(instanceId,matrix);
    const zs=[face.a,face.b,face.c].map(i=>new T.Vector3()
      .fromBufferAttribute(object.geometry.attributes.position,i)
      .applyMatrix4(matrix).applyMatrix4(object.matrixWorld).z);
    assert.ok(Math.max(...zs)-Math.min(...zs)<=1.51,label+' long laser triangle');
  }
  section.dispose();
  console.log(world,seed,'deck clear');
}
