// Reef hunters in the submerged temple. The origin is the centre of each
// fish, with the jaw facing +z. All fins undulate from the same spine.
import {THREE as T,M,at,merge,loft,smooth} from './core.js';
import {fx} from './fx.js';

export function dressTrench(r,{mesh,group,own,box,ball,tip,ring,gold,blue}){
  const flanks=own(M({color:0x1e8397,roughness:.25,emissive:0x084056,emissiveIntensity:.44},{
    vhead:'varying vec3 vSkin;',
    vert:`vSkin=position;
      float tail=max(0.,.26-position.z);
      wP.x+=iM[0].x*.11*tail*tail*sin(uTime*11.+position.z*4.+iM[3].x);`,
    head:'varying vec3 vSkin;',
    color:`float stripe=sin(vSkin.z*24.+3.*vSkin.y);
      diffuseColor.rgb=mix(vec3(.016,.064,.092),vec3(.19,.72,.69),smoothstep(.05,.8,stripe));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.7,.38),smoothstep(.2,.43,-vSkin.y));`
  }));
  const fins=own(M({color:0xbd3826,emissive:0xfd5227,emissiveIntensity:.52,roughness:.35}));
  const black=own(M({color:0x130e1c,roughness:.28}));
  const ivory=own(M({color:0xffecbf,emissive:0xffdf97,emissiveIntensity:.48}));
  const trunk=loft((s,p)=>p.set(0,.04,.62-1.58*s),s=>{
    const w=.04+Math.sin(Math.PI*s)**.58*(.66-.54*s);
    return [w,.97*w];
  },24,20);
  const tail=[trunk],spines=[],teeth=[],eyes=[],sockets=[];
  for(const d of [-1,1]){
    tail.push(at(ball.clone(),0,d*.18,-1.07,-d*.72,0,0,.066,.34,.145));
    spines.push(at(ball.clone(),d*.544,-.064,-.04,.08,-d*.65,d*.3,.389,.064,.156));
    for(let j=0;j<4;j++){
      const a=.48+j*.31;
      spines.push(at(tip.clone(),d*(.26+.178*Math.sin(a)),.04+.44*Math.cos(a),.02,
        -.46,0,-d*a,.075,.54,.14));
    }
    eyes.push(at(ball.clone(),d*.307,.178,.394,0,0,0,.103,.109,.095));
    sockets.push(at(ball.clone(),d*.315,.18,.469,0,0,0,.032,.069,.04));
    for(let j=-4;j<=4;j++){
      const a=j*.32;
      teeth.push(at(tip.clone(),.29*Math.sin(a),-.087+d*.153*Math.cos(a),.593,
        0,0,d>0?Math.PI+d*a*.46:d*a*.46,.033,j%2?.133:.083,.042));
    }
  }
  for(let j=0;j<6;j++)spines.push(at(tip.clone(),0,.43-.025*j,.25-.149*j,
    -.55,0,0,.037,.42-j*.038,.105));
  sockets.push(at(ball.clone(),0,-.083,.535,0,0,0,.318,.203,.065));
  const layers=[[tail,flanks],[spines,fins],[teeth,ivory],[eyes,gold],[sockets,black]]
    .map(([parts,mat])=>[own(merge(parts)),mat]);
  for(const wave of r.trench)for(const f of wave.fish){
    const g=f.model=group(0,0,0);
    g.visible=false;
    for(const [geo,mat] of layers)mesh(g,geo,mat);
    mesh(g,ring,fins,0,-.084,.561,.315,.206,.46);
  }

  // Inlays on both sides, visible at either depth. Restrict water shimmer
  // to the trench floor so the overhead road and exit stay solid.
  const caustics=own(M({color:0x08383b,roughness:.32,opacity:.52,transparent:true,depthWrite:false},{
    emit:`vec2 w=vW.xz*.17;
      float a=texture2D(uNoise,w+.032*uTime).b;
      float b=texture2D(uNoise,w*1.73-.059*uTime).b;
      totalEmissiveRadiance+=vec3(.03,.45,.42)*(.084+smoothstep(.68,.97,1.-abs(a-b)*2.));`
  }));
  box(caustics,5.5,-4.481,(r.ramp+3.4)/2,6.45,.006,r.ramp-3.4);
  for(let u=6;u<r.ramp;u+=3.1)for(const s of [-1,1]){
    box(blue,5.5+2.83*s,-4.46,u,.044,.029,1.94);
    box(blue,5.5+3.116*s,-1.17,u,.026,.068,1.25);
  }
  return (t,dt,p)=>{
    for(const wave of r.trench)for(const f of wave.fish){
      const g=f.model;
      g.visible=wave.active;
      if(!g.visible)continue;
      g.position.set(f.x,f.y,-f.u);
      g.rotation.set(.05*Math.cos(t*6+f.phase),.19*Math.sin(t*9+f.phase),.09*Math.cos(4*t+f.phase));
      g.scale.setScalar(.25+.75*smooth(0,.21,t-wave.start));
    }
    if(!dt || !p?.swimming || p.dead)return;
    fx.add.emit(2,{p:[p.x,p.y+.28,p.z-4.3],spread:[2.84,1.34,3.2],vel:[0,.51,.12],
      vs:[.08,.31,.09],life:.79,col:[.19,.81,.86],size:.038,g:.33,stretch:.05,grow:.035});
  };
}
