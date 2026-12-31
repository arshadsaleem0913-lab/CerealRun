// Replayable route inputs. Coordinates use the physical branch, including its mirror.
export function runTrial(s,p,name,delay=0,dt=.025,full=true,log=false){
  const r=s.route, mirrored=r.sign, sky=name.startsWith('upper'), shortcut=name==='shortcut';
  const tunnel=name==='lower'||shortcut, fall=name==='fall';
  const startX=sky||fall?(name==='upperL'||fall?-10:10):tunnel?r.entry:name==='miss'? -7.64:0;
  s.pl=p;p.reset(s);
  p.z=r.start-.46;p.x=startX*mirrored;p.best=p.z;
  let t=delay,laser=p.z+18,frame=0,low=false,high=false,rejoined=false,lowest=0,max=0,wind=0;
  const course=r.courses.find(c=>c.side===(startX<0?-1:1));
  const kinds=[],visited=new Set();
  let slides=0,jumps=0,stamina=null,drain=false,spring=false,exited=false,leftAt=null,swings=0;
  if(log)console.log(course.name,course.steps.map(b=>[b.kind,b.home,b.a,b.b,b.y]),r.attacks.map(a=>a.kind));
  s.update(t,0,p.z,true);
  const limit=22.5+r.extension/5;
  while(!p.dead && r.u(p.z)<r.length-.12 && frame*dt<limit){
    const u=r.u(p.z),x=p.x*mirrored;
    let target=startX,duck=false,jump=false,sprint=frame*dt<4.4 || sky;
    let hold=true;
    const onSpan=sky || (shortcut && r.extension && high);
    if(onSpan || fall){
      if(fall && u>16)target=-8.6;
      if(onSpan && high && !exited){
        sprint=true;
        const current=p.support;
        const i=course.steps.indexOf(current);
        const next=course.steps.find(b=>!visited.has(b) && b.b>u);
        const takeoff=i>=0 && i<course.steps.length-1 && u>current.b-1.7;
        jump=takeoff && current.kind!=='spring';
        const aim=takeoff?course.steps[i+1]:current?.shortcut?course.steps[3]:current||next||course.steps.at(-1);
        target=aim.x;
        if(current?.shortcut && u<aim.a)target=7.15;
        if(u>40+r.extension || (r.extension && u>40 && u<54 && !current?.shortcut))
          target=Math.sign(startX)*9.37;
        if(r.vines){
          if(p.vineReach)target=p.vineReach.from.x;
          if(p.swing)target=x+(p.swing.pull<.96?p.swing.v.dir*5:0);
          if(u>110 && !p.swing)target=course.steps.at(-1).x;
        }
      }
    }else if(tunnel && r.trench){
      hold=false;
      if(p.swimming){
        const wave=r.trench.find(o=>o.start===null||o.u>u-1.68);
        if(shortcut && u>16)target=7.05;
        else if(wave){
          const lane=wave.lanes[1]!==3?1:0;
          target=5.5+(lane-1)*1.94;
          hold=wave.lanes[lane]===1;
        }else target=5.5;
        duck=!hold;
      }else if(u>12)target=shortcut?7.16:5.5;
    }else if(tunnel){
      duck=u>9.7 && u<14.8;
      if(u>9.4)target=6.98;
      const [mid,fin]=r.attacks;
      if(u>20.55 && !shortcut)target=r.secret?4:5.56;
      if(!shortcut && u>23.3 && u<28.1){
        if(mid.action==='Jump')jump=u>24.5 && u<25.1 && p.ground;
        else duck=true;
      }
      if(!shortcut && u>27.4){
        target=fin.side>0?3.57:7.32;
        duck=duck || (fin.ceiling && u>32.9 && u<Math.max(39.5,fin.cu+fin.dz+.42));
      }
      if(shortcut && u>30)target=7.15;
      if(!shortcut && r.extension && u>r.pool.b){
        for(const a of r.attacks){
          if(a.sky || a.u<=fin.u || u<a.u-10.8)continue;
          if(a.side)target=5.5-a.side*1.88;
          else if(u>a.u-2.1 && u<a.u+.91){
            if(a.action==='Jump')jump=p.ground && u<a.u;
            else duck=true;
          }
        }
      }
    }else if(name==='miss'){
      if(u>4)target=-9.6;
    }else if(name==='middle'){
      jump=!r.bikeSpeed && u>35.53&&u<35.9 && p.ground;
    }
    if((onSpan||fall) && p.parkour && u>r.last-4.9 && u<r.last-.35)duck=true;
    if(name==='miss'||fall){
      if(!r.bikeSpeed && u>35.55 && u<36.1 && p.ground)jump=true;
      if(u>34)target=-9.49;
    }
    if(name==='middle'){
      const gate=r.crossingTraps;
      if(u>37.4)target=-3.22;
      if(r.bikeSpeed && u>gate.gate+1){
        if(u>gate.end-4.5 && u<gate.end-3 && p.ground)jump=true;
      }else if(u>gate.gate+1){
        const high=(target<gate.split)===gate.leftHigh;
        if(high && u>gate.end-3.6 && u<gate.end+.95)duck=true;
        if(!high && u>gate.end-1.85 && u<gate.end-1.2 && p.ground)jump=true;
      }
    }
    if(r.blooms && (name==='middle'||name==='miss') && u<33.5){
      jump=false;
      duck=!!r.bloomCue?.locked && r.bloomCue.eta<.26;
    }
    if(r.incoming && (name==='middle'||name==='miss'||fall)){
      for(const q of r.incoming){
        if(!q.called || q.u<=u-(q.action==='move'?3.2:2.95))continue;
        if(q.action==='move')target=q.aimX+q.dir*3.32;
        if(q.action==='duck')duck=true;
        if(q.action==='jump' && q.eta>0 && p.ground)jump=true;
      }
    }
    const skull=r.skullCue;
    const spike=r.thornCue;
    if(spike?.called){
      if(spike.type==='low' && p.ground && spike.eta>0)jump=true;
      if(spike.type==='high')duck=true;
      if(spike.type==='standard')target=spike.aimX+spike.dir*3.65;
    }
    if(skull?.called && skull.eta>0){
      if(skull.action==='duck')duck=true;
      else if(p.ground)jump=true;
    }
    if(s.warning?.eta<=.48 && p.y>-.6 && p.y<2){
      if(s.warning.type==='high')duck=true;
      if(s.warning.type==='low' && s.warning.eta<.32 && p.ground)jump=true;
      if(s.warning.type==='standard')target=x>0?x-2:x+2;
    }
    const right=Math.max(-1,Math.min(1,(target-x)*1.25-p.vx*mirrored*.11))*mirrored;
    if(jump){p.jump();jumps++;}
    const input={f:1,r:right,hold,sprint,crouch:duck};

    const previousSlide=p.slide,previousSwing=p.swing;
    t+=dt;
    if(full)s.update(t,dt,p.z);
    else {r.update(t,dt,p);s.afterMotion?.(t,dt,p.z,false);}
    p.update(dt,t,s,laser,input,0);
    laser-=dt*(2.7+Math.min(2.3,p.dist*.0032));
    if(p.slide>0 && !previousSlide)slides++;
    if(!previousSwing && p.swing)swings++;
    frame++;
    lowest=Math.min(lowest,p.y);max=Math.max(max,p.y);
    if((p.y<-3.9 && p.ground) || p.swimming)low=true;
    if(p.parkour){
      high=true;
      if(stamina===null)stamina=p.st;
      if(p.st!==stamina)drain=true;
      if(p.support && !visited.has(p.support)){
        visited.add(p.support);kinds.push(p.support.kind);
      }
      if(p.vy>9.1)spring=true;
    }else if(high && !exited){exited=true;leftAt=+u.toFixed(2);}

    if(p.launch?.fired)wind++;
    if( u>r.finish && Math.abs(p.y)<.1 && p.ground)rejoined=true;
    if(log && (frame%6===0||p.dead))console.log(frame,...[t,u,x,p.y,p.vy].map(n=>n.toFixed(2)),p.launch?.fired?'fly':p.ground?'walk':'air',p.dead||'');
    s.events.length=0;
  }
  const traversed=!sky || (course.steps.every(b=>visited.has(b)) && leftAt>=r.last-.4);
  const eaten=fall && !!r.vines;
  const vinesOK=!r.vines || (!(sky||shortcut) || (swings===3 && leftAt>=r.last-.4));
  const ok=eaten?high && p.dead==='flytrap' && r.catcher.snapped:
    traversed && vinesOK && !drain && (!high || exited) && !p.dead && frame*dt<limit && rejoined && low===tunnel && high===(sky||shortcut||fall) && !!wind===high;
  return {ok,name,kinds,leftAt,drain,spring,jumps,slides,...(r.vines?{swings,expectedBite:eaten}:{}),pattern:sky?course.name:null,attacks:r.attacks.map(a=>a.kind),dead:p.dead,frame,u:+r.u(p.z).toFixed(2),x:+(p.x*mirrored).toFixed(2),y:+p.y.toFixed(2),rejoined,lowest,max,high,low,wind,time:+(t-delay).toFixed(2)};
}
