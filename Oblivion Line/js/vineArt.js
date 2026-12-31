import {THREE as T,lerp,smooth} from './core.js';
import {gripHeight,suspension} from './vines.js';
import {fx} from './fx.js';

// The hanging knot and the swinging runner use the same support point.
// After release the unloaded liana rocks back across the gap.
export function growVines(r,k){
  const {root,group,mesh,line,put,drum,ball,ring,gem,green,leaf,wall,gold,paint}=k;
  const lime=paint(0xe3ff61,0xbaff27,2.48);
  const wood=paint(0x422c14,0x411900,.28);
  const h=r.high,top=h+suspension+gripHeight;
  const up=new T.Vector3(0,1,0),axis=new T.Vector3(),base=new T.Vector3();
  const rope=new T.Object3D(),grips=[];
  for(const v of r.vines){
    const {from,to,lip,dir}=v;
    const ax=(from.x+to.x)*.5,au=lip+5.8;
    const side=Math.sign(from.x);
    // Rooted forks also frame the view from the road below.
    line(wall,[side*15.5,h-2,au],[side*14.6,top-1,au+1],.72);
    line(wall,[side*14.6,top-1,au+1],[ax,top,au],.47);
    line(wall,[side*15,h+3,au],[side*9.2,top-.52,au+.62],.32);
    for(let j=0;j<12;j++){
      const f=j/11;
      put(ball,j%2?leaf:green,lerp(ax,side*14.5,f),top-f+.14*Math.cos(j),
        au+f+.44*Math.sin(j),1.53,.31,.8,.18,j*.7,.27*Math.cos(j));
    }
    const knot=group(from.x,h+gripHeight,lip+.68);
    const cord=mesh(root,drum,green);
    const glint=mesh(knot,ring,gold,0,-.04,0,.34);
    const seed=mesh(knot,gem,lime,0,0,0,.15,.29,.15);
    mesh(knot,drum,wood,0,.14,0,.088,1.38,.088);
    for(let j=0;j<4;j++){
      const band=mesh(knot,ring,gold,0,.16+j*.1,0,.102,.102,.34);
      band.rotation.x=Math.PI/2;
      const frond=mesh(knot,ball,j%2?leaf:green,Math.sin(j*3)*.25,.71+j*.31,0,.16,.49,.081);
      frond.rotation.z=(j%2?1:-1)*.91;
    }
    const fronds=new T.InstancedMesh(ball,leaf,10);
    fronds.frustumCulled=false;
    root.add(fronds);
    const band=group(to.x,h+.04,to.a+.12);
    for(const d of [-1,1]){
      const x=to.x+d*2.18;
      line(wall,[x,h-.4,to.a+.25],[x,h+1.65,to.a+.25],.076);
      put(gem,lime,x,h+1.59,to.a+.25,.15,.34,.15);
      mesh(band,drum,lime,d*.45,.55,0,.055,1.23,.055).rotation.z=d*.84;
    }
    // A little trail along the true direction of travel, visible at takeoff.
    for(let j=1;j<=6;j++){
      const f=j/7;
      put(gem,gold,lerp(from.x,to.x,f),h+.22-1.24*Math.sin(f*Math.PI),
        lerp(lip,to.a,f),.078,.14,.078);
    }
    // Pose the hand end after the player and camera have moved this tick.
    // This avoids a one-frame separation at the fast bottom of the swing.
    v.follow=p=>{
      const hand=knot.position;
      hand.copy(p.armR.position).applyQuaternion(p.hands.quaternion).add(p.hands.position);
      hand.y+=.025;hand.z-=.026;
      hand.applyQuaternion(p.cam.quaternion).add(p.cam.position);
      hand.x*=r.sign;hand.z-=r.origin;
      base.set(p.swing.ax,top,-p.swing.au);
      axis.subVectors(base,hand);
      cord.position.lerpVectors(hand,base,.5);
      cord.scale.set(.039,axis.length(),.039);
      cord.quaternion.setFromUnitVectors(up,axis.normalize());
      knot.quaternion.copy(cord.quaternion);
      knot.scale.setScalar(.33);
    };
    grips.push({v,ax,au,cord,knot,glint,seed,band,fronds});
  }
  return (t,p,u,dt)=>{
    for(const a of grips){
      const {v,cord,knot,glint,seed,band,fronds}=a;
      const ride=p?.swing?.v===v?p.swing:null;
      const near=p && p.y>h-4.9 && u>v.lip-33 && u<v.to.b+4;
      const selected=ride || p?.support===v.from || p?.vineReach===v;
      const visible=!!near && (selected || u<v.lip+16);
      knot.visible=cord.visible=fronds.visible=visible;
      band.visible=!!(near && selected);
      if(!visible)continue;
      const age=t-(a.last??-10),rest=smooth(.07,1.94,age);
      const x=v.from.x+.12*Math.sin(t*1.75+v.lip),z=v.lip+.68;
      if(ride){
        a.last=t;
        a.x=p.x*r.sign;a.u=u+.42;a.y=p.y+gripHeight;
        a.pivotX=ride.ax;a.pivotU=ride.au;
      }
      const back=ride?0:rest;
      if(!ride){knot.quaternion.identity();knot.scale.setScalar(1);}
      knot.position.set(lerp(a.x??x,x,back),lerp(a.y??h+gripHeight,h+gripHeight,back)-
        (ride?0:1.9*Math.sin(back*Math.PI)), -lerp(a.u??z,z,back));
      base.set(lerp(a.pivotX??a.ax,a.ax,back),top,-lerp(a.pivotU??a.au,a.au,back));
      axis.subVectors(base,knot.position);
      cord.position.lerpVectors(knot.position,base,.5);
      cord.scale.set(.09,axis.length(),.09);
      cord.quaternion.setFromUnitVectors(up,axis.normalize());
      for(let j=0;j<10;j++){
        rope.position.lerpVectors(knot.position,base,.21+.075*j);
        rope.rotation.set(.15,j*2.26,(j%2?1:-1)*(.84+.11*Math.sin(t*4+j)));
        rope.scale.set(.17,.58,.084);rope.updateMatrix();fronds.setMatrixAt(j,rope.matrix);
      }
      fronds.instanceMatrix.needsUpdate=true;
      glint.visible=seed.visible=!ride;
      glint.rotation.y=.46*v.dir;
      glint.scale.setScalar(.36+.045*Math.sin(t*8));
      band.position.y=h+.29+.1*Math.sin(6*t);
      if(dt>0 && selected && !ride && !p.dead && u>v.lip-6)
        fx.add.emit(1,{p:[x*r.sign,h+1.6,r.origin-z],spread:[.31,.32,.31],vel:[0,.87,0],
          vs:[.41,.7,.41],life:.39,size:.05,col:[2.6,3.4,.32],g:-2,stretch:.12});
    }
  };
}
