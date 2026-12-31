import {THREE as T, M, at, merge, smooth} from './core.js';
import {fx} from './fx.js';

// The same model that sat in each recess becomes the flying skull. Its
// origin, scale and lateral bone spurs follow the three collision volumes.
export function dressSkulls(r,{own,group,mesh,prop,ball,tip,gem,cube,blue,red,pale,metal}){
  const a=r.skulls,high=a.action==='duck',signal=high?blue:red;
  const tint=high?0x65eaff:0xff5123;
  const lit=own(M({color:0x372323,emissive:tint,roughness:.37}));
  const eyes=own(merge([-1,1].map(s=>at(ball.clone(),s*.186,.037,.357,0,0,s*.22,.055,.038,.065))));
  const pieces=[];
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      const length=1.54-.23*i;
      pieces.push(at(tip.clone(),side*length*.5,i*.12-.13,.02-i*.08,
        0,0,side*(-Math.PI/2+.14*i),.122,length,.146));
      pieces.push(at(gem.clone(),side*(.68+.22*i),-.047,.086,
        0,0,.4*side,.15,.184,.115));
    }
  }
  const spurs=own(merge(pieces));
  const parts=a.heads.map(h=>{
    const g=group(h.x,h.y,h.u);
    const face=new T.Group();g.add(face);
    prop(face,'skull',pale,1,1,1);
    mesh(face,eyes,lit);
    const bone=mesh(g,spurs,metal);
    const edge=[];
    for(const side of [-1,1]){
      // Opposite chevrons converge toward the correct dodge height.
      const sign=high?1:-1;
      edge.push(mesh(g,cube,signal,side*.93,0,.205,1.23,.064,.047));
      const arrow=mesh(h.frame.body,cube,lit,side*.27,sign*.96,.255,.68,.088,.059);
      arrow.rotation.z=sign*side*.56;
      mesh(h.frame.body,cube,lit,side*(h.frame.x1-h.frame.x0)*.42,0,.039,.044,2.53,.04);
    }
    return {g,h,face,bone,edge};
  });
  let thrown=false;
  return (t,dt,p)=>{
    const age=a.age,flight=a.flight,wind=a.charge*(1-flight);
    const pulse=.5+.5*Math.cos(t*29);
    lit.emissiveIntensity=.15+a.charge*(2.21+1.63*pulse);
    for(const {g,h,face,bone,edge} of parts){
      g.visible=age<.92 && !!h.frame.body.visible;
      if(!g.visible)continue;
      const arc=Math.sin(flight*Math.PI);
      const bounce=age>.82?1-smooth(.82,.92,age):1;
      g.position.set(h.x,h.y+.029*wind*Math.sin(45*t),-h.u+.078*wind);
      g.scale.setScalar(bounce);
      face.scale.set(h.w,h.h,.77-.33*flight);
      face.rotation.set(-.35*arc,h.side*.57*arc,.057*wind*Math.cos(34*t)+h.side*.22*arc);
      bone.visible=h.spread>.001;
      const span=h.spread*h.reach/1.62;
      bone.scale.set(span,high?1.42:1,1);
      for(let i=0;i<2;i++){
        const o=edge[i];
        o.visible=bone.visible;
        o.scale.x=1.23*span;
        o.position.x=(i?1:-1)*.93*span;
        o.position.y=high?-.34:-.057;
      }
      if(!dt || !p || p.dead || age<0)continue;
      const burst=!thrown;
      fx.add.emit(burst?13:2,{
        p:[h.x*r.sign,h.y,r.origin-h.u],spread:burst?[.94,1.12,.22]:[.74,.17,.12],
        vel:[0,burst?1.45:.2,burst?2.1:-1.5],vs:[1.5,1.55,.91],
        g:-6,life:burst?.37:.19,col:burst?[2.51,1.46,.61]:high?[.31,1.52,2.67]:[2.73,.41,.095],
        size:burst?.091:.057,stretch:.29,grow:.034
      });
    }
    thrown=age>=0;
  };
}
