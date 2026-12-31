import {THREE as T, M, at, merge, smooth} from './core.js';

// A conical throat with inward-facing hooks and interlocking stone scutes.
// Everything emerges above y=0 so the underside of the road stays sealed.
export function burrow(g,q,k){
  const {own,mesh,stone,ball,tip,gem,ring,pale,metal,red}=k;
  const shell=stone('rock',0x9b5432,.87,.12);
  const scales=stone('sandstone',0xbd8356,1.12,.16);
  const rush=q.action==='move';
  const arch=new T.Group();
  g.add(arch);
  const collar=own(new T.TorusGeometry(1,.166,10,38));
  if(rush){
    const throat=own(M({color:0x250e0b,roughness:.61,emissive:0x501103,emissiveIntensity:.25}));
    const enamel=own(M({color:0xffe4ac,roughness:.45,emissive:0xffbb5e,emissiveIntensity:.26}));
    const teeth=[],armor=[],hooks=[];
    for(let row=0;row<4;row++){
      const radius=.98-row*.196,z=-row*.182,n=41-row*7;
      mesh(arch,collar,row===0?shell:throat,0,0,z,radius);
      mesh(arch,ring,red,0,0,z-.065,radius-.103);
      for(let i=0;i<n;i++){
        const a=(i+row*.53+.15*Math.sin(36*i))*Math.PI*2/n;
        const len=(.406-.07*row)*(.91+.22*Math.sin(13*i+row));
        const w=.041-.005*row;
        teeth.push(at(tip.clone(),0,radius-.14,z+.044,2.6,0,.17*Math.cos(a*9),w,len,w).rotateZ(-a));
        if(row===0 && i%2===0){
          armor.push(at(gem.clone(),0,1.086,-.27,.04,0,0,.268,.201,.66).rotateZ(-a));
          hooks.push(at(tip.clone(),0,1.11,.083,1.29,0,0,.085,.49,.1).rotateZ(-a));
        }
      }
    }
    mesh(arch,own(merge(teeth)),enamel);
    mesh(arch,own(merge(armor)),scales);
    mesh(arch,own(merge(hooks)),pale);
    mesh(arch,ball,throat,0,0,-1.18,1.26,1.26,.62);
    mesh(arch,ball,throat,0,0,-.58,.21,.21,.14);
    for(let i=1;i<=6;i++){
      const radius=1.05-.046*i;
      mesh(arch,collar,i%2?shell:scales,0,-.018*i*i,-.86-.46*i,radius);
      mesh(arch,ball,shell,0,-.018*i*i,-.86-.46*i,radius,radius,.56);
    }
  }
  const hump=[];
  for(let i=-9;i<=9;i++){
    if(rush){
      const size=.66-.044*Math.abs(i);
      hump.push(mesh(g,ball,scales,i*.182,0,-.77+.28*Math.cos(i*7),size,size,1.18));
    }else{
      const part=new T.Group();
      part.position.set(i*.38,.21,-.54);
      const w=.44-.099*(i/9)**4;
      mesh(part,ball,shell,0,0,0,.38,w,w);
      mesh(part,collar,i%2?scales:metal,0,0,0,w*.93).rotation.y=Math.PI/2;
      mesh(part,gem,pale,0,.36,.02,.19,.119,.19);
      g.add(part);
      hump.push(part);
    }
  }
  return (t,o,rise)=>{
    if(rush){
      const breach=smooth(.34,1,rise);
      arch.visible=breach>.01;
      arch.scale.set(1.32,1.35*breach,1);
      arch.position.set(0,.05+1.64*breach,-.34);
      arch.rotation.set(-.44*(1-breach)-.04,.055*Math.sin(t*6),t*.49);
      hump.forEach((part,i)=>{
        part.scale.y=(.24+.16*Math.sin(t*12+i))*(1.3-.81*breach);
      });
    }else{
      hump.forEach((part,i)=>{
        part.scale.y=.25+.75*rise;
        part.position.y=rise*(.147+.049*Math.cos(t*11-i*.98));
        part.rotation.x=.2*Math.sin(t*8-i);
      });
    }
  };
}
