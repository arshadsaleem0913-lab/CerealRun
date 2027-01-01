// Route architecture. Static pieces are batched per geometry and material.
// Coordinates are local to the crossing, with +x toward the hidden shaft.
import { THREE as T, MDL, FAR, M, m4, clamp, smooth, rng } from './core.js';
import {dressTrench} from './trenchArt.js';
import { growBlooms } from './bloomArt.js';
import { armEncounters } from './hazardArt.js';
import { fx } from './fx.js';
const palette={
  jungle:['bark','moss',0x897850,0x90955c,0xd0fc73],
  desert:['sandstone','rock',0xe2c497,0xffe2bb,0xff6121],
  ocean:['planks','planks',0x998675,0xc3a583,0x62deff],
  space:['rock','regolith',0x908a96,0xb3aac8,0xafa2ff],
  heaven:['planks','rock',0xa14c35,0xa88878,0xff6238],
  sunken:['rock','sandstone',0x72a69a,0xb4dfc7,0x51ffcc],
  loom:['fabric','fabric',0x925478,0xb78794,0xff87eb],
  grid:['metal','metal',0x284054,0x5b7385,0x46fbff]
};
const V=(x,y,z)=>new T.Vector3(x,y,z);
const up=V(0,1,0);
export function dressCrossing(r,S){
  const world=r.biome, h=r.high, roll=rng((r.phase*1e7)|0);
  const [main,trim,shade,bone,tint]=palette[world];
  const root=new T.Group();
  root.position.z=r.origin; root.scale.x=r.sign; S.group.add(root);
  const own=o=>(S.own.push(o),o);
  const stone=(name,col,n=2,k=.055)=>own(M({roughness:.86,emissive:col,emissiveIntensity:k},
    {tri:{wall:name,s:n,tint:col,bump:1.24}}));
  const lit=(col,intensity)=>own(M({color:0x141115,roughness:.4,emissive:col,emissiveIntensity:intensity}));
  const wall=stone(main,shade,2.9), deck=stone(trim,bone,2.4), dark=stone(main,0x50403c,1.35);
  const metal=stone('rock',0xb3844e,.64), pale=stone(trim,bone,1.2,.14);
  const gold=lit(0xffb332,3.25), blue=lit(0x4bdeff,2.55), glow=lit(tint,2.5), red=lit(0xff3917,2.45);
  const magma=lit(world==='desert'?0xff420b:tint,1.2);
  const signal=world==='grid'?lit(0x20dbff,2):glow;
  r.light=new T.Color(tint).multiplyScalar(3.5).toArray();
  const cube=own(new T.BoxGeometry()), ball=own(new T.SphereGeometry(1,12,8));
  const drum=own(new T.CylinderGeometry(1,1,1,16)), tip=own(new T.CylinderGeometry(.06,1,1,9));
  const ring=own(new T.TorusGeometry(1,.037,6,36)), gem=own(new T.OctahedronGeometry(1));
  const batches=new Map(), buried=[];
  let underRoad=false;
  function put(geo,mat,x,y,u,sx=1,sy=sx,sz=sx,rx=0,ry=0,rz=0){
    const key=geo.id+'/'+mat.id;
    if(!batches.has(key))batches.set(key,{geo,mat,list:[],interior:[]});
    const batch=batches.get(key);
    (underRoad?batch.interior:batch.list).push(m4(x,y,-u,rx,ry,rz,sx,sy,sz));
  }
  // The laser heaves vertices near its front. A single long face interpolates
  // that displacement all the way to the far end, burying road markings.
  // Keep the deformation local without adding joints or changing support.
  const longBox=own(new T.BoxGeometry(1,1,1,1,1,Math.ceil(r.length/1.5)));
  const box=(mat,x,y,u,w,height,len,...angles)=>
    put(len>5?longBox:cube,mat,x,y,u,w,height,len,...angles);
  const model=(id,mat,...a)=>put(FAR[id]||MDL[id],mat,...a);
  function line(mat,a,b,r,geo=drum){
    const dir=V(b[0]-a[0],b[1]-a[1],a[2]-b[2]);
    const mid=a.map((p,i)=>(p+b[i])*.5);
    const len=dir.length(), e=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
    put(geo,mat,...mid,r,len,r,e.x,e.y,e.z);
  }
  const roots=new Map();
  function arc(mat,points,w){
    if(r.vines){
      // Every rib of a given shape repeats down the road. One continuous
      // tapered tube replaces fourteen overlapping cylinders and spheres.
      const u=points[0][2],key=[w,points[0][0],points.at(-1)[1]].join('/');
      if(!roots.has(key)){
        const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>V(x,y,u-z)));
        const tube=own(new T.TubeGeometry(path,14,w,10,false));
        const {position,normal}=tube.attributes;
        for(let i=0;i<position.count;i++){
          const shrink=w*.24*Math.floor(i/11)/14;
          position.setXYZ(i,position.getX(i)-normal.getX(i)*shrink,
            position.getY(i)-normal.getY(i)*shrink,position.getZ(i)-normal.getZ(i)*shrink);
        }
        roots.set(key,tube);
      }
      put(roots.get(key),mat,0,0,u);
      put(ball,mat,...points.at(-1),w*.76);
      return;
    }
    const path=new T.CatmullRomCurve3(points.map(v=>V(v[0],v[1],-v[2])));
    const p=path.getPoints(14);
    for(let i=1;i<p.length;i++){
      const a=p[i-1],b=p[i];
      line(mat,[a.x,a.y,-a.z],[b.x,b.y,-b.z],w*(1-.24*i/p.length));
      if(w>.16)put(ball,mat,b.x,b.y,-b.z,w*(1-.24*i/p.length));
    }
  }
  const mesh=(parent,geo,mat,x=0,y=0,z=0,sx=1,sy=sx,sz=sx)=>{
    const o=new T.Mesh(geo,mat);
    o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.receiveShadow=true;parent.add(o);return o;
  };
  const group=(x,y,u)=>{
    const g=new T.Group();g.position.set(x,y,-u);root.add(g);return g;
  };
  function lamp(x,y,u,mat=glow){
    put(drum,metal,x,y-.22,u,.16,.12,.16);
    put(ball,mat,x,y,u,.13,.29,.13);
    put(drum,metal,x,y+.23,u,.158,.09,.158);
    if(world==='heaven')model('lantern',wall,x,y-.38,u,.28);
    S.lampPts.push([x*r.sign,y,r.origin-u,.8]);
  }
  // Draw deck seams, soffits and stone lips from the actual collision boxes.
  for(const b of r.blocks){
    const {kind,a,y}=b,x=(b.x0+b.x1)/2,u=(a+b.b)/2,w=b.x1-b.x0,len=b.b-a;
    if(kind==='incline'){
      const angle=Math.atan2(4.5,len);
      box(deck,x,-2.25-.25/Math.cos(angle),u,w,.5,Math.hypot(4.5,len),angle);
      for(const side of [-1,1])box(blue,x+side*2.66,-2.23,u,.048,.024,Math.hypot(4.5,len),angle);
      continue;
    }
    if(b.sky && kind!=='landing'){
      const g=b.mesh=group(x,y,u);
      const rim=kind==='tile'?red:kind==='phase'?blue:kind==='spring'?glow:gold;
      mesh(g,cube,kind==='tile'?wall:deck,0,-b.h/2,0,w,b.h,len);
      const lip=b.lip=mesh(g,cube,rim,0,-.035,len/2,w,.09,.065);
      for(const side of [-1,1]){
        mesh(g,cube,rim,side*(w/2-.085),.01,0,.048,.023,len);
        // Paired gold inlays mark the last stride and face the next gap.
        const arrow=mesh(g,cube,gold,side*.26,.019,-len/2+1.42,.068,.03,.81);
        arrow.rotation.y=-side*.78;
        if(kind==='tile'){
          const seam=mesh(g,cube,red,.18*side,.011,.44*side,.048,.017,1.25);
          seam.rotation.y=side*.61;
        }
        if(b.amplitude)mesh(g,cube,blue,.65*side,-.23,len/2,.42,.045,.05);
      }
      if(kind==='phase')b.echo=mesh(root,cube,blue,x,y-.11,-u,w,.036,.04);
      if(kind==='spring'){
        for(let i=0;i<3;i++){
          const hoop=mesh(g,ring,glow,0,.035,-len/2+1.12,.85-i*.17);
          hoop.rotation.x=Math.PI/2;
        }
        mesh(g,drum,metal,0,-.49,-len/2+1.1,.89,.36,.89);
      }
      if(world==='desert'||world==='sunken'){
        mesh(g,FAR[world==='desert'?'vert':'coralC']||MDL[world==='desert'?'vert':'coralC'],pale,
          0,-1.3,0,world==='desert'?.128:.84);
      }
      if(world==='grid')mesh(g,cube,signal,0,-.47,0,w*.86,.058,len*.91);
      if(world==='ocean' && kind==='moving'){
        mesh(g,drum,wall,.82,-.93,0,.085,1.7,.085);
        mesh(g,cube,pale,0,-1.11,0,1.66,1.25,.09).rotation.y=.36;
      }
      continue;
    }
    const mat=kind==='wall'?wall:kind==='road'?wall:kind==='lintel'?pale:deck;
    // End the tunnel walls inside the deck instead of drawing a second
    // top face exactly level with the road.
    const inset=kind==='wall'?.35:0;
    box(mat,x,y-(b.h+inset)/2,u,w,b.h-inset,len);
    if(kind==='road'||kind==='landing'||kind==='vault'){
      const spacing=world==='ocean'||world==='jungle'?.56:2.15;
      for(let c=a+.07;c<b.b;c+=spacing)box(dark,x,y+.003,c,w,.007,.024);
      if(kind==='landing')for(const s of [-1,1])box(gold,x+s*(w/2-.13),y+.014,u,.055,.025,len);
    }
    if(kind==='landing' && b.b<r.last && !b.shortcut){
      for(const sign of [-1,1])for(let j=0;j<2;j++)
        line(gold,[x+.51*sign,y+.022,b.b-1.86-j*.56],[x,y+.022,b.b-1.29-j*.56],.041);
    }
    if(b.shortcut && r.extension){
      for(const s of [-1,1])for(let j=0;j<3;j++)
        line(gold,[6.56+j*.54+s*.39,y+.024,47+j*1.5-s*.39],[7.12+j*.54,y+.024,47.56+j*1.5],.042);
    }
    if(kind==='hurdle'||kind==='lintel'){
      const low=y-b.h;
      for(const c of [a-.012,b.b+.012]){
        box(red,x,kind==='hurdle'?y-.10:low+.1,c,w,.065,.05);
        for(let i=b.x0+.32;i<b.x1;i+=.66)
          put(gem,metal,i,kind==='hurdle'?y-.42:low+.4,c,.16,.27,.065);
      }
      if(kind==='lintel'){
        line(pale,[2.35,low+.25,u-.8],[8.65,low+.25,u-.8],.24);
        for(let i=0;i<4;i++)model('vert',deck,3.05+i*1.6,low+.67,u-.64,.088);
      }
    }
  }
  for(const hole of r.holes){
    const {x0,x1,a,b}=hole, mat=hole.kind==='vent'?gold:blue;
    for(const x of [x0,x1]){
      box(mat,x,.022,(a+b)/2,.079,.039,b-a);
      box(metal,x,-.32,(a+b)/2,.095,.63,b-a);
      if(hole.kind!=='exit')lamp(x,.54,a-.24,mat);
    }
    if(hole.kind!=='exit'){
      box(mat,(x0+x1)/2,.024,a,x1-x0,.046,.11);
      for(const x of [x0+.14,x1-.14])box(mat,x,-1.23,a+.04,.044,2.37,.06);
    }
  }
  // Inlaid directional feathers point toward the three mouths from a distance.
  for(const x of [-10,r.entry,10]){
    const down=x===r.entry, mat=down?blue:gold;
    for(let j=0;j<4;j++)for(const side of [-1,1])
      line(mat,[x+side*.47,.026,-2.6-j*1.33],[x,.026,-2.04-j*1.33],.036);
    for(const side of [-1,1]){
      const px=x+side*1.63;
      put(drum,metal,px,.61,-.4,.12,1.22,.12);
      put(gem,mat,px,1.38,-.4,.14,.34,.14);
    }
    for(const side of [-1,1])for(let n=0;n<2;n++){
      const y=1.42+n*.32;
      line(mat,[x+side*.43,y,-.1],[x,y+(down?-.32:.32),-.1],.045);
    }
  }
  // Lamps at the ribs catch the colour of real stationary lights from the game.
  // A full-width slab covers the long stretch from the last shaft to the
  // return ramp. Keep the ribs nearest either opening in the regular batch.
  const cover=r.extension && r.blocks.find(b=>b.kind==='road' && b.b-b.a>r.extension);
  for(let i=1;i<r.ramp;i+=3.65){
    underRoad=cover && i>cover.a+2 && i<cover.b-2;
    for(const side of [-1,1]){
      const x=5.5+side*3.14;
      box(dark,x,-2.6,i,.23,3.86,.33);
      if(i<r.ramp-2)lamp(x-side*.12,-2.62,i,i>25?blue:glow);
      if(i<8.8 || (i>22.8 && i<34 && r.secret))continue;
      line(metal,[x,-1.88,i],[x-side*.92,-.72,i],.14);
      if(world==='desert'){
        model('skull',pale,x-side*.20,-3.99,i,.017,.017,.017,0,-side*1.08);
        model('coffin',wall,x,-4.06,i+1.52,.58,.48,.64,0,Math.PI/2);
      } else if(world==='sunken')model('coralC',pale,x,-4.49,i+.28,.82);
      else if(world==='jungle')arc(wall,[[x,-4.4,i],[x-side*.43,-3.4,i+.4],[x,-.8,i+.32]],.19);
      else if(world==='space')model('graveA',pale,x,-4.48,i+.6,.89);
      else if(world==='loom'||world==='grid'){
        put(ring,metal,x-side*.15,-3.43,i+.48,.53,.53,.53,0,Math.PI/2);
        for(let j=0;j<12;j++){
          const a=j*Math.PI/6;
          box(deck,x-side*.16,-3.43+.55*Math.sin(a),i+.48+.55*Math.cos(a),.18,.11,.17,a);
        }
      }else if(world==='ocean')model('rope',pale,x,-4.46,i+.45,.72);
    }
  }
  underRoad=false;
  const swimArt=r.trench && dressTrench(r,{mesh,group,own,box,ball,tip,ring,gold,blue});
  if(!r.trench)for(let i=0;i<r.ramp;i+=2.1){
    box(blue,i>28 && (!r.extension || i<r.pool.b) && r.pool.enabled && r.pool.side<0?8.09:2.89,-4.485,i,.054,.03,1.41);
    if(i>25 && !r.pool.enabled)box(blue,3.89,-4.484,i,.046,.032,1.36);
  }
  const pool=mesh(root,cube,magma,5.5+1.4*r.pool.side,-4.5,-(r.pool.a+r.pool.b)/2,3.7,.25,r.pool.b-r.pool.a);
  pool.visible=r.pool.enabled;
  const animateBlooms=r.blooms && growBlooms(r,{own,root,group,mesh,put,line,stone,drum,ball,ring,blue,wall,gem,gold,tip});
  const animateAttacks=armEncounters(r,{own,stone,root,group,mesh,box,put,world,cube,ball,drum,tip,gem,ring,
    deck,pale,metal,dark,glow,red,blue,gold,wall});
  // A suspended roadway with a different load-bearing structure in each world.
  for(const side of [-1,1]){
    const x=10*side, end=r.last;
    for(let a=11;a<end;a+=5.4){
      const edge=side*13.66;
      const under=a>19 && a<46?2.35:0;
      lamp(edge,h+.66,a,gold);
      put(drum,metal,edge,h-.29,a,.075,1.5,.075);
      if(world==='desert')line(pale,[side*12.59,h*.45,a],[edge,h+.1,a],.125);
      if(world==='heaven'){
        model('roof',wall,x,h-1.57-under,a,.5,.5,.5);
        if(a>18)model('rail',metal,edge,h,a,.82);
      } else if(world==='space'){
        model('pillar',pale,edge,h-.13,a,.74);
        model('slab0',wall,x,h-1.65-under,a,1.25,.65,1.12,0,.05,.12);
      } else if(world==='sunken'){
        model('coralA',pale,edge,h-.27,a,1.24);
        model('pylon',deck,edge,-1,a,.71);
      } else if(world==='ocean'){
        put(drum,wall,edge,h*.54,a,.19,h+5,.19);
        line(deck,[edge,h+2.76,a],[x,h-.45-under,a+2.72],.049);
        line(deck,[edge,h+2.76,a],[x,h-.45-under,a-2.72],.049);
        model('rope',deck,edge,h-.1,a,.51);
      } else if(world==='jungle'){
        model('trunkA',wall,edge+side*1.5,-1,a,.055,.10,.055);
        arc(wall,[[edge+side*1.7,1,a],[edge,4.4,a+.6],[x,h-.42-under,a]],.38);
        for(let j=0;j<6;j++)put(ball,deck,edge+side*roll.range(.23,1.3),h+roll.range(1.4,3.8),a+roll.range(-1.8,1.8),.94,.18,.46,0,roll()*3,roll()-.5);
      } else if(world==='grid'){
        box(dark,edge,h*.5,a,.41,h+1,.62);
        box(glow,edge,h*.5,a+.33,.05,h+1,.05);
      } else if(world==='loom'){
        put(drum,metal,edge,h/2,a,.19,h+3,.19);
        put(ring,gold,edge,h+1.6,a,.46,.69,.46);
        line(glow,[edge,h+1.4,a],[x,h-.34-under,a-2.8],.042);
      } else {
        model('vert',pale,x,h-1.27-under,a,.172,.113,.24);
        arc(pale,[[side*13,-.5,a],[side*12.6,h*.47,a],[side*11.85,h-.9-under,a],[x,h-.58-under,a]],.57);
      }
    }
    for(const k of [-1,1]){
      const edge=x+k*1.01,base=h-2.2;
      if(world==='desert'||world==='sunken'){
        for(let a=11;a<end-4;a+=11.2)
          arc(pale,[[edge,base-3.7,a],[edge,base-1.3,a+1.8],[edge,base-.35,a+5.6],[edge,base-1.3,a+9.4],[edge,base-3.7,a+11.2]],.46);
      }else if(world==='loom'||world==='jungle'||world==='ocean'){
        for(let i=0;i<4;i++)line(i%2?metal:deck,[edge-k*i*.25,base-.44,11],[edge-k*i*.25,base-.44,r.vines?56:end],.077);
      }else if(world==='grid'){
        for(let a=11;a<end;a+=1.8)box(signal,edge,base-.31,a,.09,.19,1.22);
      }
    }
    for(let a=12;a<=42+r.extension;a+=10){
      box(deck,side*13.62,-1.06,a,.72,4,1);
      lamp(side*13.62,1.12,a);
    }
  }
  for(const pad of r.pads){
    const {x,u,y}=pad;
    const body=pad.mesh=group(x,y,u);
    const circle=mesh(body,ring,gold,0,.13,0,1.36);circle.rotation.x=-Math.PI/2;
    const surface=world==='jungle'?ball:world==='grid'?cube:drum;
    mesh(body,surface,world==='loom'?pale:wall,0,-.06,0,
      world==='grid'?2.45:1.27,world==='jungle'?.31:.33,world==='grid'?2.45:1.32);
    if(world==='jungle'){
      mesh(body,drum,deck,0,-.42,0,.48,1,.48);
      for(let i=0;i<14;i++){
        const q=i*2.4,k=.91*Math.sqrt(i/14);
        mesh(body,ball,pale,Math.cos(q)*k,.24-k*.12,Math.sin(q)*k,.135,.04,.11);
      }
    } else if(world==='ocean'){
      mesh(body,MDL.boat,deck,0,-.17,0,.48,.38,.58);
      for(const k of [-1,1])mesh(body,cube,pale,k*.5,.15,0,.3,.09,2.04).rotation.y=.15*k;
    } else if(world==='grid'){
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
        mesh(body,cube,(i+j)%2?signal:metal,i*.75,.125,j*.75,.66,.04,.66);
    } else if(world==='space'||world==='sunken'||world==='heaven'){
      const halo=mesh(body,ring,glow,0,.25,0,.91);halo.rotation.x=Math.PI/2;
      for(let k=0;k<6;k++)put(gem,glow,x+1.29*Math.cos(k*1.047),y+.18,u+1.29*Math.sin(k*1.047),.095,.24,.095);
      if(world==='space')pad.orbit=mesh(body,ring,pale,0,.51,0,1.18);
      if(world==='heaven')mesh(body,MDL.slab0,deck,0,.12,0,.85,.17,.85);
      if(world==='sunken')for(const k of [-1,1])model('coralC',pale,x+k*1.41,y,u,.38);
    } else if(world==='loom'){
      for(let i=-3;i<4;i++)mesh(body,cube,metal,i*.25,.12,0,.039,.056,Math.sqrt(5.2-i*i*.25));
    } else if(world==='desert'){
      mesh(body,MDL.slab1,deck,0,.01,0,.83,.16,.85);
      for(let i=0;i<14;i++)put(gem,dark,x+1.56*Math.cos(i*.45),y+.04,u+1.56*Math.sin(i*.45),.23,.19,.27);
    }
    put(drum,magma,x,y+.036,u,1.59,.05,1.59);
    pad.jet=mesh(root,world==='grid'?cube:drum,signal,x,y,-u,.44,.01,.44);
    if(y<0)for(let i=0;i<3;i++){
      line(gold,[x-.43,y+.015,u-2.3-i*.71],[x+.25,y+.015,u-2.0-i*.71],.03);
    }
  }
  for(const o of r.traps){
    const g=o.mesh=group(o.x,o.y,o.u);
    if(o.kind==='cargo'){
      mesh(g,MDL.crate,deck,0,0,0,1.67);
    }else if(o.kind==='debris'){
      mesh(g,gem,pale,0,.86,0,1.02);
      mesh(g,ring,glow,0,.86,0,1).rotation.y=1;
    }else if(o.kind==='censer'){
      mesh(g,ball,metal,0,.58,0,.56,.59,.56);
      mesh(g,drum,glow,0,.7,0,.59,.19,.59);
      o.chain=mesh(root,drum,metal,5.5,-1.7,-o.u,.045,2.22,.045);
    }else if(o.kind==='clam'){
      mesh(g,MDL.clam,deck,0,.12,0,.5,.62,.38);
    }else if(o.kind==='root'){
      for(let j=-2;j<=2;j++)mesh(g,tip,deck,j*.31,.5,0,.24,1,.35).rotation.z=j*.18;
    }else if(o.kind==='column'){
      mesh(g,drum,pale,0,.5,0,1.03,1,.65);
      for(const y of [.08,.86])mesh(g,drum,metal,0,y,0,1.085,.15,.66);
      mesh(g,drum,red,0,.18,0,1.075,.022,.67);
    }else{
      for(let j=-2;j<=2;j++){
        mesh(g,cube,j%2?metal:red,j*.38,.5,0,.255,1,.52);
      }
    }
    o.tell=mesh(root,ring,red,o.x,-4.465,-o.u,1.19,.73,.9);
    o.tell.rotation.x=-Math.PI/2;
  }
  for(const {geo,mat,list,interior} of batches.values()){
    const o=new T.InstancedMesh(geo,mat,list.length+interior.length);
    list.forEach((m,i)=>o.setMatrixAt(i,m));
    if(interior.length){
      interior.forEach((m,i)=>o.setMatrixAt(i+list.length,m));
      o.computeBoundingSphere();
      buried.push({o,visible:list.length,all:o.count});
    }
    o.receiveShadow=true; o.castShadow=mat===wall||mat===deck||mat===pale;
    root.add(o);
  }
  r.animate=(t,dt,p)=>{
    root.visible=!p || (r.u(p.z)>-110 && r.u(p.z)<r.length+65);
    if(!root.visible)return;
    const near=p && r.u(p.z)>-30 && r.u(p.z)<r.length+4;
    if(world==='grid'){
      signal.emissiveIntensity=1.95+.85*Math.sin(t*14)+.5*Math.sin(t*31.3);
      // Both the camera and the hidden instances project inside the same
      // slab, even looking backwards. Skip them without extra draw calls.
      const above=cover && p && p.y>=0 && !p.dead && r.u(p.z)>cover.a+1 && r.u(p.z)<cover.b-1;
      for(const b of buried)b.o.count=above?b.visible:b.all;
    }
    pool.position.y=r.pool.y-.125;
    swimArt?.(t,dt,p);
    animateAttacks(t,p,dt);
    animateBlooms?.(t,p,dt);
    for(const b of r.surfaces)if(b.mesh){
      b.mesh.visible=!b.gone; b.mesh.position.y=b.y;
      b.mesh.position.x=b.x;
      b.lip.material=b.warn?red:b.kind==='phase'?blue:b.kind==='spring'?glow:b.kind==='tile'?red:gold;
      b.lip.scale.y=b.warn?.15+.07*Math.sin(32*t):.09;
      if(b.echo){b.echo.visible=b.gone;b.echo.position.x=b.x;}
      if(b.kind==='tile')b.mesh.rotation.z=b.time>=0?.026*Math.sin(t*43):0;
    }
    for(const o of r.traps){
      o.mesh.position.x=o.cx;
      o.mesh.position.y=o.low;
      o.tell.position.x=o.cx; o.tell.scale.x=o.dx*(o.warn?1.15+.15*Math.cos(t*28):1);
      if(o.chain){
        o.chain.rotation.z=o.angle;
        o.chain.position.set(4.6+.835*Math.sin(o.angle),-1.65-1.11*Math.cos(o.angle),-o.u);
      }
      if(!['cargo','debris','censer'].includes(o.kind)){
        o.mesh.scale.y=Math.max(.001,o.top-o.low);
        o.mesh.scale.x=o.dx;
      }
      if(o.kind==='debris')o.mesh.rotation.y=t*1.5;
    }
    for(const pad of r.pads){
      const age=t-(pad.trigger??-10), burst=age>.18 && age<.84;
      const rider=p?.launch?.fired && p.launch.pad===pad;
      const carry=rider?1-smooth(.32,.66,age):0;
      const stroke=burst?Math.sin((age-.18)/.66*Math.PI)*(pad.y<0?4.6:2.2):0;
      const y=carry?(p.y-pad.y)*carry+stroke*(1-carry):stroke;
      const px=carry?pad.x+(p.x*r.sign-pad.x)*carry:pad.x;
      const pu=carry?pad.u+(r.u(p.z)-pad.u)*carry:pad.u;
      const shake=(age<.18?.084:.021)*Math.sin(t*33);
      pad.mesh.position.set(px,pad.y+y+shake-.13*carry,-pu);
      if(pad.orbit)pad.orbit.rotation.set(t*.81,t*.31,0);
      pad.jet.visible=burst;
      if(burst){
        const jet=V(px-pad.x,y,pad.u-pu);
        pad.jet.position.set((pad.x+px)/2,pad.y+y*.5,-(pad.u+pu)/2);
        pad.jet.scale.y=Math.max(.01,jet.length());
        if(jet.lengthSq()>.0001)pad.jet.quaternion.setFromUnitVectors(up,jet.normalize());
      }
      if(near && dt && Math.abs(p.z-(r.origin-pad.u))<25 && (burst||Math.random()<.42)){
        fx.add.emit(burst?7:1,{p:[pad.x*r.sign,pad.y+.21,r.origin-pad.u],spread:[1.26,.06,1.3],
          vel:[0,burst?12:2.35,0],vs:[.42,1.1,.42],life:burst?.58:1.04,size:.10,
          col:burst?r.light:[5,2.53,.28],g:-2,stretch:.34,grow:.16});
      }
    }
  };
}
