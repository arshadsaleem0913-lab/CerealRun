// All positions in this file are relative to the leading edge of the charge.
// +Z faces the runner. The mirrored crossing root handles the other orientation.
import {THREE as T,M,loft,at,merge,smooth} from './core.js';
import {burrow} from './sandworm.js';
import {Tentacle,flesh} from './titans.js';
import {fx} from './fx.js';

const V=(...a)=>new T.Vector3(...a);
const sides=[-1,1];
function child(parent){
  const g=new T.Group();parent.add(g);return g;
}

// A shallow sheet follows the cut deck slabs. Never paint over a launcher shaft.
function flood(r,{own,box}){
  const sea=own(M({color:0x135271,transparent:true,opacity:.62,depthWrite:false,roughness:.2},{
    emit:`vec2 w=vW.xz*vec2(.073,.18);
      float n=texture2D(uNoise,w+vec2(.03,-.18)*uTime).g;
      float f=texture2D(uNoise,w*.74+vec2(n*.14,.09*uTime)).g;
      totalEmissiveRadiance+=vec3(.17,.66,.77)*(.08+.9*smoothstep(1.37,1.8,f+n));`
  }));
  for(const b of r.blocks){
    if(b.kind!=='road')continue;
    const a=Math.max(b.a,3.3),end=Math.min(b.b,38);
    if(end>a)box(sea,(b.x0+b.x1)/2,.022,(a+end)/2,b.x1-b.x0,.038,end-a);
  }
}

// One animal makes both passes. The mantle and eight arms submerge while
// the two longer feeding tentacles skim the surface on the return pass.
function squid(g,k){
  const {own,mesh,ball,gold,stone,ring,tip}=k;
  const skin=stone('rock',0xad3054,.61,.29);
  skin.roughness=.28;
  const black=own(M({color:0x15071a,roughness:.21}));
  const web=own(M({color:0xef6959,emissive:0xe64332,emissiveIntensity:.25,roughness:.33}));
  const arms=own(flesh(0xcc3559,{belly:[.94,.46,.28],p:{emissive:0x611223,emissiveIntensity:.42}}));
  const mantle=child(g);
  const hood=own(loft((t,p)=>p.set(0,.39+2.34*t,-.3-2.05*t),
    (t,a)=>.016+(1.02-.22*t)*Math.sin(Math.PI*t)**.62*(1+.06*Math.cos(8*a)),32,32));
  mesh(mantle,hood,skin);
  mesh(mantle,ball,skin,0,.84,-.21,.94,.8,.74);
  const dots=[];
  for(const s of sides){
    mesh(mantle,ball,web,s*.64,2.15,-1.97,.51,.97,.12).rotation.set(-.63,0,s*.68);
    mesh(mantle,ball,black,s*.64,1.07,.22,.388,.395,.39);
    mesh(mantle,ball,gold,s*.67,1.09,.36,.306,.314,.345);
    mesh(mantle,ball,black,s*.683,1.1,.638,.245,.067,.088).rotation.z=.18*s;
    mesh(mantle,ball,skin,s*.64,1.37,.365,.414,.17,.31).rotation.z=.28*s;
    for(let j=0;j<7;j++)dots.push(at(ball.clone(),s*(.92-.067*j),1.45+j*.112,-.88-j*.143,0,0,0,.058-j*.005));
  }
  mesh(mantle,own(merge(dots)),gold);
  mesh(mantle,ball,black,0,.69,.44,.35,.35,.17);
  mesh(mantle,tip,web,0,.77,.58,.17,.37,.18).rotation.x=2.72;
  const limbs=[];
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4+.39,c=Math.cos(a),s=Math.sin(a);
    const arm=new Tentacle(1.64+.28*(i%2),.235,.027,arms,{nu:25,nv:10,cast:false});
    own(arm.geo);mantle.add(arm.mesh);
    limbs.push({arm,base:V(c*.41,.69+s*.37,.14),out:V(.57*c,.41*s,.83).normalize(),
      curl:V(-c,-s,.35),a});
  }
  const lash=sides.map(s=>{
    const arm=new Tentacle(4.68,.292,.044,arms,{nu:46,nv:10,ex:3.4,cast:false});
    // The outside of the bend faces the runner. Turn the sucker rows
    // around the tube without changing the direction of the curl.
    const uv=arm.geo.attributes.aT;
    for(let j=0;j<uv.count;j++){
      const x=uv.getX(j);
      uv.setX(j,x+(x<0?.5:-.5));
    }
    own(arm.geo);g.add(arm.mesh);
    return {arm,base:V(s*.046,.299,-1.27),out:V(s*.15,0,1).normalize(),curl:V(s,0,0)};
  });
  const wake=sides.map(()=>mesh(g,ring,k.blue));
  return (t,q,rise)=>{
    const second=q.kind==='tentacles',dive=second?smooth(.13,.46,q.eta):1;
    mantle.visible=dive>.01;
    mantle.scale.set(1.19,rise*dive*1.39,1.12);
    mantle.position.set(0,.04,second?-2.27:-1.59);
    mantle.rotation.z=.058*Math.sin(t*7);
    if(mantle.visible)for(const {arm,base,out,curl,a} of limbs){
      arm.pose(base,out,curl,s=>.42+1.95*Math.sin(t*6-5*s+a)*s+3.65*s**5,s=>Math.sin(7*t+6*s+a));
    }
    for(const {arm,base,out,curl} of lash){
      arm.mesh.visible=second;
      if(!second)continue;
      arm.mesh.scale.set(smooth(0,.88,rise),rise,1);
      // Bend out of the water, then curl the tips back in opposite arcs.
      arm.pose(base,out,curl,s=>s<.24?1.307:.32*Math.cos(18*s-t*6)+3.4*s**9,
        s=>out.x*(1.26*Math.cos(19*s-t*8)-4*s**7));
    }
    for(let i=0;i<wake.length;i++){
      const w=wake[i],f=(t*2+i*.5)%1;
      w.position.set(0,.058,-.86-f);
      w.scale.set((second?3.3:1.25)+.49*f,.68+.54*f,.32);
      w.rotation.x=-Math.PI/2;
      w.visible=f<.88;
    }
  };
}

// Countershaded hide with swept fins. The jaw stays at the front of the
// hit volume as a bend travels down the spine and into the forked tail.
function shark(g,k){
  const {own,mesh,ball,ring,red}=k;
  const body=child(g);
  const bend={value:0};
  const hide=own(M({color:0x88b6c7,roughness:.33,emissive:0x2e7582,emissiveIntensity:.26},{
    uniforms:{uBreach:bend},vhead:'varying vec3 vBody; uniform float uBreach;',
    vert:`vBody=position;
      float trail=max(0.,-position.z-1.12);
      wP.x+=iM[0].x*sin(uTime*8.+position.z*1.27)*trail*trail*.058;
      wP.y+=trail*uBreach;`,
    head:'varying vec3 vBody;',
    color:`float y=vBody.y+.084*sin(vBody.z*3.)+.04*sin(vBody.x*5.);
      float m=texture2D(uNoise,vBody.zy*.41).g;
      diffuseColor.rgb=mix(vec3(.95,.94,.76),vec3(.075,.235,.32),smoothstep(-.24,-.02,y))*(.69+.5*m);`
  }));
  const black=own(M({color:0x060b14,roughness:.18}));
  const gum=own(M({color:0xbb4960,emissive:0x9f1830,emissiveIntensity:.5}));
  const tooth=own(M({color:0xfff4ce,emissive:0xffebcc,emissiveIntensity:.44}));
  const forms=[loft((t,p)=>p.set(0,.04+.07*Math.cos(t*5),-.12-4.88*t),
    t=>{const w=.02+Math.pow(Math.sin(t*Math.PI),.48)*(1.44-1.31*t);return [w,w*.85];},46,26)];
  function fin(x,y,z,dx,dy,dz,w,up){
    forms.push(loft((t,p)=>p.set(x+t*dx,y+t*dy,z+t*t*dz),
      t=>[w*(1-t)**1.34+.018,.108*(1-t)+.015],13,9,{up}));
  }
  fin(0,.48,-2,0,1.2,-.63,.63,V(1,0,0));
  for(const s of sides){
    fin(.57*s,-.09,-1.94,1.18*s,-.24,-.95,.5,V(0,1,0));
    fin(0,0,-4.83,0,s>0?1.29:-.83,-.71,.29,V(1,0,0));
  }
  forms.push(at(new T.SphereGeometry(1,32,16),0,.16,-.59,0,0,0,.743,.324,.637));
  mesh(body,own(merge(forms)),hide).frustumCulled=false;
  const jaws=child(body);
  jaws.position.set(0,-.262,-.226);
  mesh(jaws,ball,black,0,0,0,.62,.44,.23);
  mesh(jaws,ring,gum,0,0,.127,.596,.423,.91);
  const teeth=[],gills=[];
  for(const s of sides){
    mesh(body,ball,black,.591*s,.188,-.316,.116,.127,.148);
    mesh(body,ball,red,.583*s,.187,-.195,.049,.052,.04);
    for(let j=0;j<4;j++)gills.push(at(ball.clone(),s*(.893+.029*j),.02,-1.32-j*.132,.24,0,s*.17,.043,.322,.038));
    for(let i=-6;i<=6;i++){
      const a=i*.221,h=i%2?.125:.197;
      teeth.push(at(new T.ConeGeometry(.057,h,5),.56*Math.sin(a),s*(.413*Math.cos(a)-h*.37),.195,0,0,(s>0?Math.PI:0)+a*s*.59));
    }
  }
  mesh(body,own(merge(gills)),black);
  mesh(jaws,own(merge(teeth)),tooth);
  return (t,q,rise)=>{
    const breach=q.action==='duck'?smooth(.44,.81,1-q.eta):0;
    body.position.y=1.03+.056*Math.sin(6*t)+breach*.98;
    body.rotation.set(0,.13*Math.sin(8*t)+q.side*.56*(1-rise),.085*Math.sin(7*t));
    body.scale.setScalar(1.08);
    bend.value=.58*breach;
    jaws.scale.y=.51+.49*smooth(.67,.18,q.eta);
    body.position.x=q.side*(1-rise)+.125*Math.sin(8*t);
  };
}

// Use the world's actual landmark meshes for each charge. The second
// silhouette reads as a low horizontal cut or a suspended overhead attack.
function relic(g,q,k){
  const {mesh,own,prop,ball,drum,ring,gem,tip,cube,pale,deck,dark,metal,gold,glow,red}=k;
  const rush=q.action==='move', high=q.action==='duck';
  const roller=child(g);
  roller.position.set(0,rush?1.24:high?1.64:.317,rush?-1:-.45);
  switch(q.kind){
    case 'shard':
      prop(roller,'spireA',pale,1.64,2.17,1.5);
      for(const s of sides)mesh(roller,ring,glow,0,0,0,1.16).rotation.set(.38,s*.52,0);
      for(let j=0;j<6;j++)mesh(roller,gem,metal,Math.cos(j*1.047),Math.sin(j*1.047),0,.26,.28,.35);
      break;
    case 'orbit':
      mesh(roller,ring,glow,0,0,0,3.58,.39,1).rotation.x=Math.PI/2;
      for(let j=0;j<16;j++){
        const a=j*Math.PI/8;
        mesh(roller,gem,j%3?deck:glow,3.38*Math.cos(a),0,.36*Math.sin(a),.39,.51,.26).rotation.y=a;
      }
      break;
    case 'swords':
      for(let j=-2;j<=2;j++){
        const blade=child(roller);
        blade.position.set(j*(rush?.43:1.31),rush?.34*j:.08*Math.abs(j),0);
        blade.rotation.z=rush?-.9:.055*j;
        prop(blade,'flysword',pale,rush?1.38:2.1,.34,.26);
        mesh(blade,gem,red,0,-.04,.08,rush?.68:1.03,.044,.091);
        mesh(blade,drum,gold,-.43,.01,0,.042,.56,.08);
      }
      break;
    case 'spool':
      mesh(roller,drum,pale,0,0,0,.94,1.96,.94);
      for(const s of sides){
        mesh(roller,drum,metal,0,s*.98,0,1.16,.19,1.16);
        mesh(roller,drum,gold,0,s*1.09,0,.53,.1,.53);
      }
      for(let i=-3;i<=3;i++)mesh(roller,ring,glow,0,i*.23,0,.951).rotation.x=Math.PI/2+.082;
      roller.rotation.z=Math.PI/2;
      break;
    case 'thread':
      for(const s of sides){
        mesh(roller,drum,metal,3.32*s,0,0,.27,.43,.27);
        mesh(roller,ring,gold,3.32*s,0,.2,.225);
      }
      for(let j=-1;j<=1;j++)mesh(roller,drum,j?glow:red,0,.132*j,0,.053,6.5,.053).rotation.z=Math.PI/2+.034*j;
      break;
    case 'block':
      for(let i=-1;i<=1;i++){
        mesh(roller,cube,dark,i*.82,0,0,.79,2.38,1.65);
        mesh(roller,cube,glow,i*.82,0,.826,.041,2.32,.024);
        for(const s of sides){
          mesh(roller,cube,red,i*.82,s*1.14,.83,.79,.083,.055);
          mesh(roller,cube,red,i*.82,s*.33,.865,.84,.091,.05).rotation.z=.65*s;
        }
      }
      break;
    case 'scan':
      for(let i=-4;i<=4;i++){
        mesh(roller,cube,dark,i*.72,0,0,.69,.53,.86);
        mesh(roller,cube,red,i*.72,.24,0,.694,.079,.90);
      }
      for(const s of sides){
        mesh(roller,cube,dark,s*3.49,0,0,.41,.59,.81);
        mesh(roller,cube,glow,s*3.49,0,.38,.24,.47,.13);
        mesh(roller,cube,red,0,s*.152,0,6.67,.063,.082);
      }
      mesh(roller,cube,glow,0,0,.03,6.82,.054,.048);
      break;
  }
  return (t,o,rise)=>{
    roller.scale.setScalar(.32+.68*rise);
    if(o.kind==='skull'||o.kind==='spool')roller.rotation.x=-o.u*.87;
    if(o.kind==='ribs'||o.kind==='thread')roller.rotation.x=t*6;
    if(o.kind==='shard'){
      roller.position.y=1.24+2.49*(1-rise);
      roller.rotation.set(0,t*2,t*3);
    }
    if(o.kind==='orbit')roller.rotation.x=t*3;
    if(o.kind==='swords')roller.rotation.z=rush?t*4:Math.sin(t*4)*.04;
    if(o.kind==='block'){
      roller.scale.y=.96+.04*Math.sin(t*16);
      roller.scale.x*=-(q.dir||1);
    }
    if(o.kind==='scan')roller.scale.y=.76+.24*Math.sin(t*27);
  };
}

export function armRoad(r,k){
  const {group,mesh,ring,red,gold,blue,world}=k;
  const wet=world==='ocean',reef=world==='sunken';
  if(wet)flood(r,k);
  if(world==='grid'){
    // Segmented light rails on solid road only. Leave the drop and vent open.
    for(const slab of r.blocks)if(slab.kind==='road'){
      for(let x=-13.1;x<14;x+=3.2)if(x>slab.x0+.1 && x<slab.x1-.1){
        for(let u=Math.max(3.6,slab.a)+.9;u<Math.min(slab.b,r.length-3.6)-.7;u+=2.36){
          k.box(k.blue,x,.016,u,.033,.024,1.45);
        }
      }
    }
    for(const s of sides)for(let u=3.36;u<r.length-4;u+=2.15){
      k.box(k.glow,s*13.82,.15,u,.14,.32,1.91);
    }
    // Tall pink fins mark the next pair of waves. Keep the centre open
    // so the block silhouettes stay clear against the city.
    const pink=k.own(M({color:0x150d21,emissive:0xff1882,emissiveIntensity:2.3}));
    for(const i of [2,4])for(const s of sides)for(let j=0;j<3;j++){
      const u=r.incoming[i].trigger-3+j*1.18;
      const h=3.2+j*1.03;
      k.box(k.dark,s*13.85,h/2,u,.51,h,.38);
      k.box(pink,s*13.58,h/2,u,.065,h,.41);
      k.box(pink,s*13.85,h,u,.54,.12,.4);
      k.box(pink,s*12.9,.023,u,1.15,.035,.12,0,s*.54);
    }
  }
  const school=(wet||reef) && group(0,0,0);
  const swim=wet?squid(school,k):reef?shark(school,k):null;
  const moves=r.incoming.map(q=>{
    const g=swim?school:group(0,0,0);
    const animate=swim||(world==='desert'?burrow(g,q,k):relic(g,q,k));
    const shadow=mesh(g,ring,gold,0,.087,-.53,1,.72,1);
    shadow.rotation.x=-Math.PI/2;
    return {q,g,animate,shadow};
  });
  return (t,dt,p)=>{
    for(const {g,shadow} of moves)g.visible=shadow.visible=false;
    if(!p)return;
    for(const {g,q,animate,shadow} of moves){
      if(q.start===null || q.done || q.u<r.u(p.z)-3.25)continue;
      const rise=Math.max(.01,smooth(0,q.wind,t-q.start));
      g.visible=shadow.visible=true;
      g.position.set(q.x,0,-q.u);
      shadow.scale.x=(q.kind==='sandworm'?1.66:q.action==='move'?1.33:reef?1.61:3.68)*(1.2-.2*rise);
      shadow.material=q.called?(q.action==='duck'?blue:red):gold;
      animate(t,q,rise);
      if(dt>0 && !p.dead && p.y>-.1){
        const width=q.action==='move'?1:reef?1.24:3.4;
        const y=wet?.18:reef?1.05:q.action==='move'?1.24:q.action==='duck'?1.64:.32;
        if(world==='desert'){
          fx.add.emit(7,{p:[q.x*r.sign,.16,r.origin-q.u-.28],spread:[width*1.25,.12,.74],
            vel:[0,2.4,-2.6],vs:[1.8,1.25,1.7],life:.56,col:[1.38,.68,.25],size:.138,g:-8.5,stretch:.31,grow:.25});
          continue;
        }
        fx.add.emit(wet?4:2,{p:[q.x*r.sign,y,r.origin-q.u-.36],
          spread:[width,.28,.62],vel:[0,wet?2.4:reef?1.4:0,-2],vs:[.63,.87,1],life:.41,
          col:wet?[.52,1.34,1.86]:r.light,size:wet?.095:.07,g:wet?-9:0,stretch:.24,grow:.09});
      }
    }
  };
}
