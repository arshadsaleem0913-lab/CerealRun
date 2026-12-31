// Replayable route inputs. Coordinates use the physical branch, including its mirror.
export function runTrial(s,p,name,delay=0,dt=.025,full=true,log=false){
  const r=s.route, mirrored=r.sign, sky=name.startsWith('upper'), shortcut=name==='shortcut';
  const tunnel=name==='lower'||shortcut, fall=name==='fall';
  const startX=sky||fall?(name==='upperL'||fall?-10:10):tunnel?r.entry:name==='miss'? -7.64:0;
  s.pl=p;p.reset(s);
  p.z=r.start-.46;p.x=startX*mirrored;p.best=p.z;
  let t=delay,laser=p.z+18,frame=0,low=false,high=false,rejoined=false,lowest=0,max=0,wind=0,last=-1;
  const moves=[];
  s.update(t,0,p.z,true);
  while(!p.dead && r.u(p.z)<r.length-.12 && frame<900){
    const u=r.u(p.z),x=p.x*mirrored;
    let target=startX,duck=false,jump=false,sprint=frame<265;
    if(tunnel){
      duck=u>9.7 && u<14.8;
      if(u>9.4)target=6.98;
      if(u>20.6 && !shortcut)target=3.68;
      if(shortcut && u>30)target=7.15;
    }else if(sky || fall){
      duck=u>21 && u<27;
      if(fall && u>16)target=-8.6;
    }else if(name==='miss'){
      if(u>4)target=-9.6;
    }else if(name==='middle'){
      jump=(u>13.87&&u<14.23 || u>35.53&&u<35.9) && p.ground;
      duck=u>26.5 && u<33;
    }
    if(s.warning?.eta<=.48 && p.y>-.6 && p.y<2){
      if(s.warning.type==='high')duck=true;
      if(s.warning.type==='low' && s.warning.eta<.32 && p.ground)jump=true;
      if(s.warning.type==='standard')target=x>0?x-2:x+2;
    }
    const right=Math.max(-1,Math.min(1,(target-x)*1.25-p.vx*mirrored*.11))*mirrored;
    if(jump)p.jump();
    const input={f:1,r:right,hold:true,sprint,crouch:duck};
    moves.push([right,sprint,duck,jump]);
    t+=dt;
    if(full)s.update(t,dt,p.z);
    else {r.update(t,dt,p);s.afterMotion?.(t,dt,p.z,false);}
    p.update(dt,t,s,laser,input,0);
    laser-=dt*(2.7+Math.min(2.3,p.dist*.0032));
    frame++;
    lowest=Math.min(lowest,p.y);max=Math.max(max,p.y);
    if(p.y<-3.9 && p.ground)low=true;
    if(p.y>6.4 && p.ground)high=true;
    if(p.launch?.fired)wind++;
    if( u>r.finish && Math.abs(p.y)<.1 && p.ground)rejoined=true;
    if(log && (frame%6===0||p.dead))console.log(frame,...[t,u,x,p.y,p.vy].map(n=>n.toFixed(2)),p.launch?.fired?'fly':p.ground?'walk':'air',p.dead||'');
    s.events.length=0;
  }
  const ok=!p.dead && frame<900 && rejoined && low===tunnel && high===(sky||shortcut||fall) && !!wind===high;
  return {ok,name,dead:p.dead,frame,u:+r.u(p.z).toFixed(2),x:+(p.x*mirrored).toFixed(2),y:+p.y.toFixed(2),rejoined,lowest,max,high,low,wind,time:+(t-delay).toFixed(2)};
}
