// The Dead Signal's ground road. Mount after passing the two launch pads.
// A fall from the sky, an underground exit or a trip through a shaft never
// mounts the rider part-way through the obstacle sequence.
import {THREE as T, M, clamp, at, merge} from './core.js';

export function setRide(p,r,dt){
  const u=r.u(p.z);
  if(p.riding && (!r.bikeSpeed || u>=r.length-3.6 || u<2 || p.y<-.16 || p.launch)){
    p.riding=false;
    p.vz=Math.max(-9,p.vz);
    return;
  }
  if(!p.riding && r.bikeSpeed && u>=3.65 && u<6.6 && !p.launch &&
     !p.parkour && p.y>=-.03 && (p.ground||p.jumped)){
    p.riding=true;
    p.slide=p.slideBuffer=p.motor=0;
    p.crouched=false;
    r.sound('bikeStart',p.x*r.sign,u);
  }
  if(p.riding){
    p.motor-=dt;
    if(p.motor<=0){
      p.motor=.29;
      r.sound('motor',p.x*r.sign,u);
    }
  }
}

// Shared by runs, built only on the first ride. The black fork, light strips,
// grips and speed dial live in the same camera layer as the gauntlets.
function cockpit(hands){
  const g=new T.Group();
  const shell=M({color:0x112438,metalness:.68,roughness:.24,emissive:0x091226});
  const black=M({color:0x080916,roughness:.4,metalness:.32});
  const light=color=>M({color:0,emissive:color,emissiveIntensity:2.65});
  const ice=light(0x35f8ff),pink=light(0xff217b);
  const pieces=new Map();
  function add(mat,geo){
    if(!pieces.has(mat))pieces.set(mat,[]);
    pieces.get(mat).push(geo);
  }
  const bar=(mat,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>
    add(mat,at(new T.BoxGeometry(w,h,d),x,y,z,rx,ry,rz));
  for(const s of [-1,1]){
    // Swept bodywork and illuminated seams converge at the nose.
    bar(shell,.112*s,-.34,-.615,.096,.22,.69,.19,s*.25,-s*.27);
    bar(ice,.109*s,-.225,-.615,.009,.009,.59,.19,s*.25);
    bar(pink,.178*s,-.274,-.601,.005,.008,.47,.19,s*.25);
    bar(shell,.157*s,-.212,-.454,.257,.042,.056,0,-s*.49,s*.22);
    bar(ice,.153*s,-.187,-.454,.215,.004,.034,0,-s*.49,s*.22);
    add(black,at(new T.CylinderGeometry(.024,.024,.181,14),s*.274,-.184,-.401,0,0,Math.PI/2));
    for(const x of [.204,.351]){
      add(ice,at(new T.CylinderGeometry(.026,.026,.009,14),s*x,-.184,-.401,0,0,Math.PI/2));
    }
    bar(shell,s*.359,-.165,-.451,.041,.058,.148,.33,-s*.09);
    bar(pink,s*.356,-.132,-.463,.022,.006,.105,.33,-s*.09);
  }
  add(black,at(new T.CylinderGeometry(.094,.12,.28,24),0,-.252,-.57,1.12,0,0));
  add(shell,at(new T.TorusGeometry(.088,.011,8,40),0,-.19,-.445,-.45));
  add(ice,at(new T.TorusGeometry(.075,.0025,5,44,4.2),0,-.189,-.439,-.45,0,-.53));
  for(let i=0;i<19;i++){
    const a=-.49+4.11*i/18;
    bar(i<4?pink:ice,Math.cos(a)*.063,-.19+Math.sin(a)*.056,-.435-.028*Math.sin(a),
      i%3?.006:.013,.0023,.002,-.45,0,a);
  }
  for(const [mat,list] of pieces)g.add(new T.Mesh(merge(list),mat));
  const needle=new T.Mesh(new T.BoxGeometry(.055,.0035,.004).translate(.026,0,0),pink);
  needle.position.set(0,-.19,-.431);needle.rotation.x=-.45;g.add(needle);
  g.traverse(o=>{o.layers.set(1);o.frustumCulled=false;});
  hands.add(g);
  return {g,needle};
}
export function drawBike(p,t){
  if(!p.bike && !p.riding)return;
  const {g,needle}=p.bike??=cockpit(p.hands);
  g.visible=p.bikeView>.012 && !p.dead;
  if(!g.visible)return;
  g.position.y=-.024-.65*(1-p.bikeView)+.0012*Math.sin(56*t)*p.motion;
  g.rotation.z=p.lean*.057;
  needle.rotation.z=3.63-3.66*clamp(-p.vz/13.3)+.026*Math.sin(t*27);
}
