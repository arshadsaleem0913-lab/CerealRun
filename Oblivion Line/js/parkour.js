import {rng} from './core.js';

// Each figure has three take-offs between two broad refuges. The two outside
// lines get different figures. No RNG from the main obstacle sets is used.

const figures = {
  steps:  ['step', 'tile'],
  drift:  ['moving', 'step'],
  spine:  ['tile', 'beam'],
  spring: ['spring', 'moving'],
  pulse:  ['moving', 'phase'],
  rush:   ['phase', 'tile'],
  vault:  ['beam', 'spring']
};
const signature = {
  jungle: 'spine', desert: 'spring', ocean: 'drift', space: 'pulse',
  heaven: 'rush', sunken: 'drift', loom: 'vault', grid: 'pulse'
};

export function planSky(r,random) {
  const level=r.d>=1.8?3:r.d>=1.15?2:r.d>=.55?1:0;
  const bag=['steps','drift','spine','spring'];
  if(level)bag.push('pulse','vault');
  if(level>=2)bag.push('rush','pulse','vault');
  const first=random()<.64?signature[r.biome]:random.pick(bag);
  const second=random.pick(bag.filter(k=>k!==first));
  r.courses=[];
  r.level=level;
  for(const side of [-1,1]){
    const name=side<0?first:second;
    const steps=[];
    let roll=random;
    const make=(kind,x,a,end,y,width)=>{
      const b=r.box(x-width/2,x+width/2,a,end,y,.46,kind);
      Object.assign(b,{sky:true,side,x,home:x,width,time:-1,phase:roll()*6.28});
      if(kind==='tile')r.tiles.push(b);
      steps.push(b);
      return b;
    };
    const direction=random.sign(), h=r.high, start=22.7+random.range(-.22,.22);
    make('landing',side*10,10.9,start,h,4.6);
    function figure(pieces,direction,lip,landingEnd){
      const firstFigure=steps.length===1;
      // Adjacent lips are 8.6 m apart. At 12.78 m/s a held jump travels
      // ~7.4 m, leaving space to land and set up the next diagonal.
      for(let i=0;i<2;i++){
        const kind=pieces[i], offset=(i?-1:1)*direction;
        const spring=steps.at(-1).kind==='spring';
        const gap=spring?5.7:roll.range(2.55,2.96)+level*.16;
        // On repeated diagonals allow for both walkways drifting in
        // opposite vertical directions at the instant of takeoff.
        const raise=offset*roll.range(.20,firstFigure?.34+level*.045:.28);
        const width=kind==='beam'?1.86:2.83-level*.20;
        // Leave a vertical corridor over the buried launcher even at full drift.
        const home=side*(10.33+offset*(1.32+level*.045));
        const end=lip+(spring?10.45:8.58);
        const b=make(kind,home,lip+gap,end,h+raise,width);
        // Later laps combine the learned figures without stretching a jump.
        // A cracked span can drift. In the next lap a fading span can drift too.
        b.drift=r.loop>0 && (kind==='tile' || (r.loop>1 && kind==='phase'));
        b.amplitude=kind==='moving'?.46+level*.055:b.drift?.39:0;
        if(r.secret && firstFigure && side>0 && offset<0)
          b.x=b.home=Math.max(b.home,8.29+width/2+b.amplitude);
        b.rate=1.86+level*.21;
        lip=end;
      }
      const finalStart=lip+(pieces[1]==='spring'?5.76:2.84+level*.15);
      make('landing',side*10.24,finalStart,landingEnd,h,4.32);
    }
    const firstEnd=r.vines?start+34.3:r.extension?start+r.extension/2:r.last;
    figure(figures[name],direction,start,firstEnd);
    if(side>0 && r.secret){
      const b=r.box(5.45,8.08,37.65,firstEnd,h,.46,'landing');
      b.sky=true;b.shortcut=true;
    }
    // Keep the original two lines, vent and attack rolls seed-stable.
    // The added figures use a private generator and the same jump limits.
    if(r.vines){
      // Two mirrored, interlaced lines. The next deck always lies across
      // the centre and beyond the reach of an unassisted sprint jump.
      roll=rng((r.phase*1e7|0)+side);
      for(let i=0;i<3;i++){
        const from=steps.at(-1),lip=from.b;
        const x=side*[-3.65,3.65,-10.24][i];
        const to=make('landing',x,lip+11.8,i===2?r.last:lip+22.5,h,4.7);
        to.side=Math.sign(x);
        const v={from,to,lip,dir:Math.sign(x-from.x),index:i};
        from.vine=v;
        r.vines.push(v);
      }
    }else if(r.extension){
      roll=rng((r.phase*1e7|0)+side);
      const next=roll.pick(bag.filter(k=>k!==name));
      const last=roll.pick(bag.filter(k=>k!==next));
      figure(figures[next],roll.sign(),firstEnd,start+r.extension);
      figure(figures[last],roll.sign(),start+r.extension,r.last);
    }
    r.courses.push({side,name,steps});
  }
}

// Keep the collision boxes and the rider on the same transform. A phase
// platform locks in when approached, so its first jump never requires a wait.
export function moveSky(r,t,p,u){
  for(const course of r.courses)for(const b of course.steps){
    if(b.kind==='landing')continue;
    const old=b.y;
    b.warn=false;
    b.y=b.base;
    if(b.amplitude){
      const a=t*b.rate+b.phase;
      const x=b.home+b.amplitude*Math.sin(a);
      b.dx=(x-b.x)*r.sign;b.x=x;
      b.x0=x-b.width/2;b.x1=x+b.width/2;
      b.y+=.12*Math.cos(a);
    }
    if(b.kind==='tile'){
      if(b.time<0 && p?.ground && p.support===b){
        b.time=t;r.sound('crack',b.x,b.a);
      }
      if(b.time>=0){
        const age=t-b.time;
        b.warn=true;b.y-=Math.min(2.6,14*Math.max(0,age-.48)**2);
        b.gone=age>.61;
        if(age>3.2){b.time=-1;b.gone=false;b.y=b.base;}
      }
    }else if(b.kind==='phase'){
      if(b.time<0 && p?.parkour && p.x*r.sign*b.side>0 && u>b.a-8.4)b.time=t;
      const cycle=b.time<0?0:(t-b.time)%2.3;
      b.warn=cycle>1.12;
      b.gone=cycle>1.72;
      if(b.warn&&!b.alert && !b.gone && u<b.b)r.sound('crack',b.x,b.a);
      b.alert=b.warn;
    }
    b.dy=b.y-old;
  }
}

export function skyHint(r,p,u){
  const course=r.courses.find(c=>c.side*p.x*r.sign>0);
  if(!course)return '';
  if(p.support?.shortcut){
    if(!r.extension || u<course.steps[3].a)return '';
    return 'Join the gold span on the '+(r.sign>0?'right':'left');
  }
  const next=course.steps.slice(1).find(b=>b.a>u);
  if(!next || p.y<r.high-.78)return '';
  if(!p.ground)return next.kind==='spring'?'Spring   ·   Sprint over the crest':'';
  if(p.support?.kind==='spring')return 'Spring   ·   Sprint over the crest';
  const dir=(next.x*r.sign>p.x?'right':'left');
  if(next.kind==='landing')return 'Jump to the gold span';
  const note={moving:'Moving span',phase:'Fading span',tile:'Cracked span',spring:'Spring',beam:'Narrow beam',step:'Step'};
  return note[next.kind]+'   ·   Jump '+dir;
}
