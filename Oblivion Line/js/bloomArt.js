// Carnivorous blooms in the Drowned Wood. +Z points out of the mouth,
// towards the runner. The stalk grows along a cubic curve to the jaw hinge.
import {THREE as T, M, clamp, lerp, smooth, at, merge} from './core.js';
import {fx} from './fx.js';
import {growVines} from './vineArt.js';
import {LOCK} from './blooms.js';

export function growBlooms(r,kit){
  const {own,root,group,mesh,put,line,stone,drum,ball,ring,blue,wall}=kit;
  const green=stone('moss',0x669046,1.15,.16);
  const leaf=stone('moss',0x9ab53e,.79,.18);
  const husk=stone('bark',0xb63225,.84,.31);
  const paint=(color,emissive,intensity)=>own(M({color,emissive,emissiveIntensity:intensity,roughness:.51}));
  const velvet=paint(0x66112a,0xb11439,.39);
  const folds=paint(0x952044,0x9d182a,.30);
  const pit=paint(0x160514,0x410e20,.16);
  const bone=paint(0xffedbc,0xffc481,.55);
  const amber=paint(0xfc5f1a,0xff8b23,1.66);
  const violet=paint(0x8121c9,0xaa18ff,3.75);
  const light=paint(0xeedaff,0xe776ff,4.8);
  const vines=growVines(r,{...kit,green,leaf,paint});
  const V=(...a)=>new T.Vector3(...a);
  const half=own(new T.SphereGeometry(1,28,10,0,Math.PI*2,0,Math.PI*.5));
  const rim=own(new T.TorusGeometry(1,.066,7,36));
  // Both jaws use the same mirrored parts. Clustered geometry keeps the
  // fangs, pollinator spots and leafy collar to a few draws per plant.
  const teeth=[],spots=[],petals=[],ridges=[],pollen=[];
  for(let i=0;i<17;i++){
    const angle=(i-8)*.173;
    const length=i%2?.34:.60+.095*Math.cos(i*4);
    teeth.push(at(new T.ConeGeometry(.108,length,7),1.4*Math.sin(angle),-.33*length,
      .52+1.06*Math.cos(angle),Math.PI+.19*Math.cos(angle),0,-.21*Math.sin(angle)));
    spots.push(at(new T.SphereGeometry(1,6,4),1.34*Math.sin(angle),.295,
      .53+1.01*Math.cos(angle),0,angle,0,.09,.113,.061));
  }
  for(let i=0;i<11;i++){
    const a=2*Math.PI*i/11;
    const g=new T.SphereGeometry(1,8,6);
    g.scale(.32,.97+i%3*.12,.155);
    g.rotateX(-.28+i%3*.15);
    g.translate(0,1.08,-.41);
    g.rotateZ(a);petals.push(g);
  }
  for(let i=0;i<22;i++){
    const a=i*2*Math.PI/22;
    const g=new T.SphereGeometry(1,9,5);
    g.scale(.092,.34+.07*Math.cos(i*3),.112);
    g.translate(0,.68,.638);
    g.rotateZ(a);g.scale(1.37,.81,1);ridges.push(g);
    const bud=new T.SphereGeometry(.063,6,4);
    bud.scale(1,1.56,1);bud.translate(0,.37,.79);
    bud.rotateZ(a);bud.scale(1.35,.84,1);pollen.push(bud);
  }
  const veins=own(merge(ridges)),seeds=own(merge(pollen));
  const fangs=own(merge(teeth)),speckles=own(merge(spots)),collar=own(merge(petals));
  const joints=12,up=V(0,1,0),dir=V(),last=V(),point=V();
  for(const b of [...r.blooms,...r.spitters,r.catcher]){
    const side=b.side||1;
    const base=V(b.overhead?0:side*13.33,b.overhead?6.32:1.27,-b.home-1.6);
    const rest=V(b.overhead?0:side*8.65,b.overhead?4.42:2.25,-b.home-.87);
    // Canopy bough and side roots ground the two plants in the bridge.
    if(b.overhead){
      for(const d of [-1,1]){
        line(wall,[d*13.5,5,b.home+1.6],[0,6.34,b.home+1.6],.36);
        for(let k=0;k<8;k++){
          const x=d*(k+1)*1.48;
          put(ball,k%2?leaf:green,x,6.15-k*.14,b.home+1.56,1.24,.24,.68,.05,k,.25*d);
        }
      }
    }else if(!b.catcher){
      for(let i=0;i<8;i++){
        const a=(i-3.5)*.34;
        put(ball,i%2?leaf:green,base.x-side*.58,1.21,b.home+1.54,.47,2.14,.33,a,0,side*.53);
      }
    }
    const g=b.flower=group(0,0,0);
    const crown=mesh(g,collar,leaf);
    mesh(g,ball,green,0,0,-.32,1.23,1.14,.96);
    mesh(g,ball,velvet,0,0,.23,1.24,.88,.58);
    mesh(g,veins,folds);
    mesh(g,ball,pit,0,0,.714,.56,.36,.16);
    const throat=mesh(g,seeds,amber);
    const jaws=[];
    for(const d of [-1,1]){
      const pivot=new T.Group();pivot.scale.y=d;g.add(pivot);
      mesh(pivot,half,husk,0,0,.52,1.53,.714,1.16);
      mesh(pivot,ball,velvet,0,.052,.52,1.47,.116,1.09);
      const lip=mesh(pivot,rim,amber,0,0,.52,1.51,1.13,1.14);
      lip.rotation.x=Math.PI/2;
      mesh(pivot,fangs,bone);
      mesh(pivot,speckles,amber);
      jaws.push({pivot,lip,d});
    }
    const target=mesh(root,ring,blue);
    target.rotation.x=-Math.PI/2;
    const stalk=new T.InstancedMesh(drum,green,joints);
    const fronds=new T.InstancedMesh(ball,leaf,joints-1);
    root.add(stalk,fronds);
    stalk.frustumCulled=fronds.frustumCulled=false;
    const link=new T.Object3D();
    const path=new T.CubicBezierCurve3(base,V(),V(),g.position);
    b.pose=(t,p,u)=>{
      const fall=b.catcher && p?.canopy && (p.dead==='flytrap' || (!p.swing && p.y<r.high-1.08));
      const shot=b.spitter && r.thorns.find(q=>q.plant===b && q.start!==null && !q.done);
      const awake=!b.spitter && b.start!==null;
      const caught=p?.dead==='flytrap' && b.snapped && (fall || -b.eta<p.deadT+.15);
      const visible=b.catcher?!!fall:Math.abs(u-b.home)<42 && (!p || p.y>-.6 || caught);
      g.visible=stalk.visible=fronds.visible=visible;
      target.visible=false;
      if(!visible)return;
      const ease=awake?smooth(0,.57,t-b.start)*(1-smooth(.17,1.13,-b.eta)):0;
      const lunge=smooth(.35,0,b.eta)*(1-smooth(.12,.82,-b.eta));
      const flash=b.locked && b.eta>0;
      let open=caught?1-smooth(.025,.32,p.deadT):
        .075+.065*Math.sin(2.65*t+b.home)+.86*b.charge*(1-smooth(-.045,.095,-b.eta));
      const aim=lerp(rest.x,b.aimX,ease);
      const sway=.32*Math.sin(t*1.89+b.home)*(1-lunge);
      const wind=b.overhead?.62:side*(3.54+.32*Math.sin(4*t));
      const hx=lerp(aim+wind*ease+sway,b.aimX,lunge);
      const hy=lerp(rest.y+.16*Math.cos(2*t),b.overhead?3.25:2.57,ease);
      const distance=awake?Math.max(0,b.eta-LOCK):0;
      const ready=b.aimU+Math.max(3.25,Math.min(7,distance*6.8))+.65;
      const hz=lerp(rest.z,-ready,ease);
      g.position.set(hx,lerp(hy,1.65+open*.92,lunge),lerp(hz,-b.aimU-.55,lunge));
      if(caught){
        g.position.set(p.x*r.sign,1.68,r.u(p.z)*-1-lerp(1.59,.29,smooth(0,.28,p.deadT)));
      }
      const look=clamp((g.position.x-aim)*-.14,-.83,.83);
      g.rotation.set((b.overhead?.37:.12)*(1-lunge),look*(1-lunge),
        side*(b.overhead?.12:.53)*(1-lunge)*Math.cos(t*1.6));
      if(fall){
        const rise=caught?smooth(0,.24,p.deadT):0;
        open=caught?open:1;
        base.set(Math.sign(p.x*r.sign)*13,1.1,-u-1);
        g.position.set(p.x*r.sign,p.y+.36+1.3*rise,-u-2.2+rise*1.94);
        g.rotation.set(-.4*(1-smooth(0,.18,p.deadT)),0,0);
      }
      if(b.spitter){
        const age=shot?t-shot.start:0;
        const extend=shot?smooth(0,.42,age)*(1-smooth(.18,.78,age-shot.wind)):0;
        const bearing=shot?Math.atan2(shot.aimX-12.65*side,shot.source-shot.aimU):-side*.74;
        g.scale.setScalar(.87);
        g.position.set(lerp(side*12.1,side*12.65-.88*Math.sin(bearing),extend),
          lerp(2.18+.15*Math.cos(t*2),shot?.y??2,extend),
          lerp(-b.home,-(shot?.source??b.home)-.88*Math.cos(bearing),extend));
        g.rotation.set(0,bearing,.12*Math.cos(t*2));
        open=.19+(shot?.85*smooth(0,shot.wind,age)*(1-smooth(0,.26,age-shot.wind)):0);
      }
      crown.rotation.z=.15*Math.sin(t*2);
      for(const {pivot,lip,d} of jaws){
        pivot.rotation.x=-d*(.055+.79*open);
        lip.material=b.spitter?violet:flash?blue:amber;
      }
      throat.material=b.spitter?light:flash?blue:amber;
      throat.scale.setScalar(.89+.077*open+.052*Math.sin(t*18)*ease);
      if(flash && !r.holes.some(h=>b.aimU>=h.a && b.aimU<=h.b && b.aimX>=h.x0 && b.aimX<=h.x1)){
        target.visible=true;
        target.position.set(b.aimX,.034,-b.aimU);
        target.scale.set(1.58,1.02,1.48);
      }
      path.v1.set(base.x-side*(b.overhead?2.25:2.95),b.overhead?4.64:4.78,base.z-1.66);
      path.v2.set(g.position.x+side*(b.overhead?1.48:2.36),g.position.y+1.48,g.position.z-3.42);
      last.copy(base);
      for(let i=0;i<joints;i++){
        path.getPoint((i+1)/joints,point);
        dir.subVectors(point,last);
        const radius=.31+.087*Math.sin(i*.68+t*1.15);
        link.position.lerpVectors(last,point,.5);
        link.scale.set(radius,dir.length()+.27,radius);
        link.quaternion.setFromUnitVectors(up,dir.normalize());
        link.updateMatrix();stalk.setMatrixAt(i,link.matrix);
        if(i<joints-1){
          link.position.copy(point);
          link.rotation.set(.76,i*1.9,i%2?-.87:.87);
          link.scale.set(.265,.87,.144);link.updateMatrix();fronds.setMatrixAt(i,link.matrix);
        }
        last.copy(point);
      }
      stalk.instanceMatrix.needsUpdate=fronds.instanceMatrix.needsUpdate=true;
      if(b.active && !b.burst){
        b.burst=true;
        fx.add.emit(18,{p:[b.aimX*r.sign,1.68,r.origin-b.aimU],spread:[1,.36,.42],
          vel:[0,1.92,1.35],vs:[3,2,2],g:-8,life:.5,col:r.light,size:.088,stretch:.43});
      }
    };
  }
  const spike=group(0,0,0);
  const core=mesh(spike,kit.gem,light,0,0,0,.177,.177,.54);
  const barb=mesh(spike,kit.tip,light,0,0,.32,.126,.86,.126);
  barb.rotation.x=Math.PI/2;
  for(let i=0;i<7;i++){
    const a=i*2*Math.PI/7;
    const petal=mesh(spike,kit.tip,violet,.196*Math.cos(a),.196*Math.sin(a),-.23,.089,.84,.09);
    petal.quaternion.setFromUnitVectors(up,V(.42*Math.cos(a),.42*Math.sin(a),-.85).normalize());
  }
  const halo=mesh(spike,ring,violet,0,0,-.24,.29);
  return (t,p,dt)=>{
    const u=p?r.u(p.z):0;
    for(const b of r.blooms)b.pose(t,p,u);
    for(const b of r.spitters)b.pose(t,p,u);
    r.catcher.pose(t,p,u);
    vines(t,p,u,dt);
    const q=r.thorns.find(q=>q.start!==null && !q.done && q.u>u-1.4);
    spike.visible=!!q;
    if(!q)return;
    spike.position.set(q.x,q.y,-q.u);
    spike.rotation.set(0,Math.atan2(q.aimX-12.65*q.side,q.source-q.aimU),t*8,'YXZ');
    spike.scale.setScalar(.2+.8*smooth(0,q.wind,t-q.start));
    halo.scale.setScalar(.32+.065*Math.cos(26*t));
    core.scale.z=q.locked?.63:.27;
    if(dt>0 && !p?.dead)fx.add.emit(q.locked?6:2,{
      p:[q.x*r.sign,q.y,r.origin-q.u],spread:[.17,.17,.17],vel:[0,.22,0],vs:[.47,.64,.47],
      col:[3.5,.19,6],size:.118,life:.24,g:-.8,stretch:.38});
  };
}
