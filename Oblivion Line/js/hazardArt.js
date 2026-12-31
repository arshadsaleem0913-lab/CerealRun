import {dressSkulls} from './skullArt.js';
import {armRoad} from './roadArt.js';
import { THREE as T, MDL, FAR, clamp } from './core.js';

// Fit existing world props to the active volumes without scaling shared
// geometry. A rotating child keeps the centre of mass on the attack path.
export function armEncounters(r,kit){
  const {group,mesh,box,put,world,cube,ball,drum,tip,gem,ring,
    deck,pale,metal,dark,glow,red,blue,gold,wall}=kit;
  function prop(g,id,mat,x,y,z){
    const geo=FAR[id]||MDL[id];
    if(!geo.boundingBox)geo.computeBoundingBox();
    const size=geo.boundingBox.getSize(new T.Vector3()), c=geo.boundingBox.getCenter(new T.Vector3());
    const m=mesh(g,geo,mat,0,0,0,x/size.x,y/size.y,z/size.z);
    m.position.copy(c).multiply(m.scale).negate();
    return m;
  }
  // A row of moving sentinels and a two-height exit. The matching world
  // props are framed by the edges of the actual crushing faces.
  const idol={jungle:'stump',desert:'skull',ocean:'crate',space:'spireA',
    heaven:'arhat',sunken:'coralA',loom:'needleeye',grid:'sentry'}[world];
  for(const o of r.crossingTraps.traps){
    const g=o.body=group(o.x,o.y,o.u), w=o.x1-o.x0;
    if(o.kind==='guard'){
      mesh(g,cube,dark,0,0,-.18,w,2.91,.4);
      if(!r.skulls)prop(g,idol,deck,w*.92,2.82,.77);
      for(const sign of [-1,1]){
        mesh(g,cube,red,sign*(w/2-.05),0,.15,.082,2.96,.32);
        mesh(g,cube,glow,0,sign*1.41,.22,w,.078,.42);
      }
      continue;
    }
    const high=o.kind==='high', edge=high?blue:red;
    mesh(g,cube,dark,0,0,0,w,.96,.47);
    mesh(g,cube,edge,0,high?-.39:.39,.24,w,.19,.08);
    for(const sign of [-1,1]){
      mesh(g,cube,glow,sign*(w*.5-.083),0,0,.12,1,.54);
      // The inlaid chevrons on the face and approach agree. Down for
      // ducking and up for jumping. Keep the landing's gold marks visible.
      const tilt=(high?1:-1)*sign;
      mesh(g,cube,edge,sign*.23,0,.27,.56,.095,.045).rotation.z=tilt*.6;
      for(const dist of [2.4,3.32]){
        box(edge,o.x+sign*.37,o.y+.024,o.u-dist,.91,.032,.069,0,tilt*.62);
      }
    }
    if(world==='grid'||world==='loom'){
      mesh(g,cube,glow,0,high?.31:-.31,.24,w,.065,.045);
    }else{
      const shell=mesh(g,drum,world==='desert'?pale:metal,0,0,.01,.36,w,.254);
      shell.rotation.z=Math.PI/2;
    }
  }
  for(const x of [-3.16,-9.48])for(const side of [-1,1]){
    for(let i=0;i<3;i++)box(gold,x+side*.34,.027,r.crossingTraps.gate-2.9+i*.94,
      .87,.033,.068,0,-side*.65);
  }
  for(const o of r.attacks){
    const k=o.kind, high=o.action==='Duck', mat=high?blue:red;
    const g=o.body=group(o.x,o.y,o.u);
    const marker=o.marker=group(o.x,o.y+.031,o.u);
    const length=o.sky?1.88:o.width|| (o.ceiling?6.32:2.85);
    mesh(marker,cube,mat,0,0,0,length,.044,.072);
    for(const s of [-1,1]){
      const arrow=mesh(marker,cube,mat,.25*s,.015,.45,.07,.028,.72);
      arrow.rotation.y=(high?1:-1)*s*.76;
    }
    if(o.side&&!o.ceiling){
      const safe=o.sky?9.15*o.side:5.5-1.92*o.side;
      for(let n=0;n<3;n++)
        box(o.sky?gold:blue,safe,o.y+.023,o.u-1-n*.73,.76,.032,.058,0,.22*o.side);
    }
    if(o.sky){
      switch(k){
        case 'bell':
          prop(g,'bell',metal,1.87,2.08,1.23);
          mesh(g,drum,red,0,-.78,0,.94,.097,.63);
          mesh(g,drum,dark,0,2.18,0,.057,2.37,.057);
          break;
        case 'spirit':
          mesh(g,cube,red,0,0,0,1.65,1.57,.085);
          for(const i of [-1,0,1])mesh(g,cube,gold,0,i*.38,.055,1.25,.062,.063);
          break;
        case 'bones':
          prop(g,'handReach',pale,2.16,2.18,1.28);
          mesh(g,ring,red,0,0,0,1.13);
          break;
        case 'manta':
          prop(g,'manta',deck,2.86,1.68,1.65);
          for(const s of [-1,1])mesh(g,ball,red,s*.35,.12,.64,.086);
          break;
        case 'spool':
          mesh(g,drum,glow,0,0,0,.72,1.7,.61);
          for(const s of [-1,1])mesh(g,drum,metal,0,s*.83,0,.99,.22,.75);
          break;
        case 'mast': case 'vine':
          mesh(g,drum,k==='vine'?deck:dark,0,.82,0,.28,3.63,.28);
          for(let i=-2;i<=2;i++){
            mesh(g,k==='vine'?tip:drum,i%2?red:metal,0,i*.38,0,.123,1.87,.15).rotation.z=1.47;
          }
          break;
        case 'fragment':
          prop(g,'spireA',pale,1.91,2.16,1.28);
          mesh(g,ring,glow,0,0,0,1.16);
          break;
        case 'cube':
          mesh(g,cube,dark,0,0,0,1.62,1.62,1.15);
          for(const s of [-1,1])mesh(g,cube,red,0,s*.63,.59,1.72,.115,.085);
          break;
      }
    }else if(o.shot){
      const y=o.y+(high?1.51:.34);
      put(drum,dark,2.35,y,o.u,.47,.29,.47,0,0,-Math.PI/2);
      put(ring,mat,2.53,y,o.u,.42,.42,.42,0,Math.PI/2);
      if(k==='spear'||k==='needle'){
        mesh(g,tip,pale,0,0,0,.22,1.1,.18).rotation.z=-Math.PI/2;
        mesh(g,drum,mat,-.32,0,0,.21,.19,.21).rotation.z=Math.PI/2;
      }else if(k==='charm'||k==='glitch'){
        mesh(g,cube,mat,0,0,0,.56,.44,.1);
        mesh(g,cube,gold,0,0,.071,.2,.22,.05).rotation.z=.77;
      }else{
        mesh(g,ball,k==='spores'?glow:metal,0,0,0,.31);
        mesh(g,ring,mat,0,0,.03,.36);
      }
    }else if(o.strip){
      if(k==='roots'){
        for(let j=-7;j<=7;j++){
          mesh(g,tip,wall,j*.43,0,0,.26,.97,.27).rotation.z=Math.PI+.13*Math.cos(j);
        }
        mesh(g,cube,blue,0,-.4,0,o.width,.06,.13);
      }else if(k==='grid'){
        for(let i=-2;i<=2;i++)mesh(g,cube,mat,0,i*.22,0,o.width,.065,.22);
      }else{
        const n=Math.ceil(o.width/.4);
        for(let j=0;j<n;j++){
          mesh(g,k==='spikes'?tip:gem,j%2?red:glow,o.width*((j+.5)/n-.5),0,0,.21,k==='spikes'?1:.56,.32);
        }
      }
    }else if(o.ceiling){
      mesh(g,cube,deck,0,.05,0,6.46,.9,k==='collapse'?3.46:1.65);
      mesh(g,cube,blue,0,-.42,0,6.44,.115,k==='collapse'?3.54:1.76);
      if(world==='heaven'){
        for(let j=-1;j<=1;j++){
          const face=new T.Group();face.position.set(j*1.87,0,.98);g.add(face);
          prop(face,'arhat',metal,1.44,.98,.66);
        }
      }else if(world==='jungle'){
        for(let j=-3;j<=3;j++)mesh(g,drum,dark,j*.86,0,.69,.36,1.03,.29).rotation.z=.3*j;
      }else for(let j=-3;j<=3;j++)mesh(g,cube,metal,j*.93,0,0,.12,1.01,k==='collapse'?3.55:1.78);
    }else if(k==='roll'){
      if(world==='desert')prop(g,'skull',pale,1.91,1.91,1.91);
      else mesh(g,world==='space'?gem:ball,metal,0,0,0,.95);
      mesh(g,ring,red,0,0,0,.975).rotation.y=Math.PI/2;
    }else if(k==='rotor'){
      mesh(g,drum,dark,0,0,0,.91,.29,.91).rotation.x=Math.PI/2;
      mesh(g,ring,red,0,0,.17,.76);
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5;
        mesh(g,tip,metal,Math.sin(a),Math.cos(a),0,.22,.42,.19).rotation.z=-a;
      }
    }else if(k==='rootWall'){
      for(let j=-2;j<=2;j++){
        mesh(g,drum,wall,j*.51,0,0,.33,2.75,.43).rotation.z=.14*Math.sin(j);
        mesh(g,tip,red,j*.51,.3,.43,.14,.7,.13).rotation.x=1.22;
      }
    }else if(k==='charge'){
      prop(g,world==='jungle'?'croc':'isopod',deck,2.04,1.89,2.26);
      for(const s of [-1,1])mesh(g,ball,red,s*.42,.19,.93,.103);
    }else if(k==='tentacle'){
      for(let j=-3;j<4;j++){
        mesh(g,ball,deck,Math.sin(j*.74)*.66,j*.34,0,.56,.55,.43);
        mesh(g,ring,red,Math.sin(j*.74)*.66,j*.34,.4,.17);
      }
    }else{
      mesh(g,cube,deck,0,0,0,2.61,2.72,1.05);
      for(let i=-1;i<=1;i++)mesh(g,cube,red,i*.77,0,.54,.09,2.62,.07);
    }
  }
  const skulls=r.skulls && dressSkulls(r,{...kit,prop});
  const road=r.incoming && armRoad(r,{...kit,prop});
  return (t,p,dt)=>{
    road?.(t,dt,p);
    const u=p?r.u(p.z):0;
    for(const o of r.crossingTraps.traps){
      const g=o.body;
      g.visible=u>o.u-58 && u<o.u+19;
      g.position.set(o.x+o.dx,(o.low+o.top)/2,-o.u);
      if(o.kind!=='guard')g.scale.y=o.top-o.low;
    }
    skulls?.(t,dt,p);
    for(const o of r.attacks){
      const g=o.body,m=o.marker;
      const near=Math.abs(u-o.u)<39 && (!p || (o.sky?p.y>1:p.y<0));
      m.visible=!!near && (o.age<0||o.warning||o.active);
      g.visible=!!near && (o.active||o.warning);
      if(!m.visible&&!g.visible)continue;
      m.position.x=o.ceiling?5.5:o.x;
      m.position.z=-o.cu;
      m.scale.z=o.warning?1.6+.54*Math.sin(24*t):1;
      g.position.set(o.cx,(o.top+o.low)/2,-o.cu);
      if(o.ceiling || o.strip)g.scale.y=Math.max(.01,o.top-o.low);
      else if(o.shot)g.scale.setScalar(o.warning?.43+.44*clamp(o.age/.59):1);
      else if(o.kind==='roll')g.rotation.x=(o.u-o.cu)/.94;
      else if(o.kind==='rotor')g.rotation.z=5.6*t;
      else if(o.sky){
        g.rotation.z=['vine','mast','bell','manta'].includes(o.kind)?.34*Math.sin(4.2*(o.age-.69)):1.91*t;
        if(o.kind==='spool')g.rotation.y=t*3.5;
      }
    }
  };
}
