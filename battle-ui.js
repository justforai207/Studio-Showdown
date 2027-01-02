'use strict';
let live=null;
const lanes=[[42,61],[31.5,45],[28,72],[18.5,46],[13.5,68]];
function coordinates(u){
  const [x,y]=lanes[u.slot];return [u.side?100-x:x,y];
}

// The ground, flight path, reaction, pose, facing and breathing each own a
// separate transform. A hit can interrupt a pose without slipping the feet.
const palette={Red:'#ff684f',Green:'#6affaa',Blue:'#56deff',Purple:'#df88ff',Yellow:'#ffdb56'};
function tint(u){return stageDirection(u).hue}
function body(u){
  const [x,y]=coordinates(u),p=stageDirection(u);
  const art=u.foe!=null?sprite('foe',u.foe):avatar(u.id,true);
  const flip=u.foe!=null?!u.side:u.side;
  return `<div id="u${u.key}" class="unit ${u.side?'enemy':''} ${u.boss?'boss':''} ${u.role} rig-${p.stance}" style="left:${x}%;top:${y}%;z-index:${y};--hue:${p.hue}">
    <div class="travel"><div class="footShadow"></div><div class="flight">
    <div class="over"><small></small><div class="hp"><b></b><i></i></div></div>
    <div class="doll"><div class="actor"><div class="stepper"><div class="roll"><div class="stance ${flip?'flip':''}">${art}<span class="handAnchor" style="left:${flip?100-p.x:p.x}%;top:${p.y}%"></span></div></div></div></div></div>
    </div></div></div>`;
}

function ultimateCard(u){
  return btn(`${avatar(u.id)}<span class="hp"><b></b></span><span class="charge"><b></b></span><span class="levelTag">${u.level}</span><strong>ULT</strong>`,'ult:'+u.slot,'ult');
}
function startBattle(m){
  const waves=wavesFor(G,m),scene=m.type==='campaign'?SETS[chapterOf(m.n)]:m.type==='raid'?2:m.type==='war'?3:m.type==='docks'?7:1;
  const b=new Battle(G.party.map(i=>stats(G.heroes[i])),waves,G.seed+G.played,G.auto);
  live={b,m,paused:false,acc:0,els:[],cards:[],anim:new Set(),clips:new Set(),jobs:[],clock:0,
    rate:1,hold:0,phase:'entry',lastContact:0,shakeAt:-500,footAt:-500,cutAt:[0,0],
    reduced:!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    decorLimit:(window.navigator?.deviceMemory||6)<=4?65:86};
  app.className='combat scene'+scene;
  app.innerHTML=`<div id="stage"><div id="scenery"><div></div><div></div><div></div></div>
   <div id="field"></div></div>
   <div class="battleTop">${btn(icon('pause'),'pause','round')}<div class="counter">${item(29)} ${num(G.coins)}</div>
   <div class="counter" id="wave"></div><div class="counter">${icon('clock')} <span id="time">1:30</span></div><div class="battleName">${titleFor(m)}</div></div>
   <div class="controls">${btn(G.speed+'×','speed','speed')}${btn('Auto','auto','auto '+(G.auto?'on':''))}</div>
   <div id="ults">${b.party.map(ultimateCard).join('')}</div><div id="banner"></div><div id="cuts"></div>`;
  live.cards=Array.from(app.querySelectorAll('.ult'),el=>({el,hp:el.querySelector('.hp b'),energy:el.querySelector('.charge b')}));
  live.field=app.querySelector('#field');
  live.timer=app.querySelector('#time');
  b.send=battleEvent;
  layoutWave();paintBattle();resumeLoop();
}

// A fight owns every animation and scheduled callback. Nothing survives retreat.
function later(ms,fn){live.jobs.push({at:live.clock+ms,fn})}
// Short action clips and simulation events share a clock. A dropped frame
// cannot run a projectile, dash or cut-in ahead of its contact callback.
// Looping idle stances are independent, so the compositor can run them freely.
function motion(el,frames,ms,opts={},remove=false){
  const r=live;
  const a=el.animate(frames,{duration:ms,easing:'ease-out',fill:'backwards',...opts});
  if(opts.iterations===Infinity){
    a.playbackRate=G.speed*r.rate;
    r.anim.add(a);
    a.oncancel=()=>r.anim.delete(a);
    return a;
  }
  a.pause();a.currentTime=0;
  const clip={
    a,start:r.clock,end:r.clock+ms*(opts.iterations||1)+(opts.delay||0),
    cancel(){
      if(!r.clips.delete(clip))return;
      a.cancel();
      if(remove)el.remove();
    }
  };
  r.clips.add(clip);
  return clip;
}
function temporary(el,frames,ms,opts){return motion(el,frames,ms,opts,true)}
function advanceClips(r){
  for(const clip of r.clips){
    if(r.clock>=clip.end)clip.cancel();
    else clip.a.currentTime=r.clock-clip.start;
  }
}
function setRate(rate){
  live.rate=rate;
  for(const a of live.anim)a.playbackRate=rate*G.speed;
}
function make(parent,cl,x,y,hue){
  const el=document.createElement('div');
  el.className=cl;
  if(x!=null){el.style.left=x+'%';el.style.top=y+'%'}
  if(hue)el.style.setProperty('--hue',hue);
  parent.append(el);return el;
}
function announce(text){
  const el=app.querySelector('#banner');el.textContent=text;
  motion(el,[{opacity:0,transform:'translateY(1rem) scale(.85)'},{opacity:1,offset:.16},{opacity:1,offset:.75},{opacity:0}],820);
}
const IDLE_STANCES={
  // full cycle, hover height, breath depth, lean
  root:  [2050,0,.42,1.5], spring:[1350,0,1.05,2.3],
  quick: [1130,0,1.14,3.2], shot:[1640,0,.58,2.3],
  sage:  [1830,0,.82,2.4], float:[2200,1.2,2.28,3.8], wing:[1660,2.5,2.15,4.4]
};
function bindUnit(u){
  const el=document.getElementById('u'+u.key),get=s=>el.querySelector(s),p=stageDirection(u);
  const f=live.els[u.key]={el,u,p,dir:u.side?-1:1,travel:get('.travel'),shadow:get('.footShadow'),
    flight:get('.flight'),doll:get('.doll'),actor:get('.actor'),step:get('.stepper'),roll:get('.roll'),
    anchor:get('.handAnchor'),stance:get('.stance'),hp:get('.hp b'),shield:get('.hp i'),
    state:get('small'),shown:u.hp,guard:u.shield,pop:0,popups:[],down:false,free:0};
  const [period,hover,depth,lean]=IDLE_STANCES[p.stance];
  const strength=live.reduced?.35:1;
  const pose=(x,y,turn,sx,sy)=>({transform:`translate(${f.dir*x*strength}%,${-hover-y*depth*strength}vh) rotate(${f.dir*turn*lean*strength}deg) scale(${sx},${sy})`});
  const base=pose(-.8,0,-.43,1.016,.981);
  f.breath=motion(f.stance,[base,pose(1.5,.38,.83,.994,1.004),pose(.2,1,.22,.989,1.025),
    pose(-1.5,.65,-.72,1,1.006),base],period+p.rhythm*3+u.slot*17,
    {iterations:Infinity,delay:-(u.key*421+p.rhythm*19),easing:'ease-in-out'});
}
function dust(f,amount=3){
  if(live.reduced||f.down||crowded())return;
  for(let i=0;i<amount;i++){
    const dir=(i%2?1:-1)*f.dir;
    const puff=make(f.travel,'dust',43+dir*18,91);
    temporary(puff,[{transform:'scale(.25)',opacity:.82},
      {transform:`translate(${dir*(4+i*1.55)}vh,${-1-i*.71}vh) scale(${1.2+i*.31})`,opacity:0}],285+i*18);
  }
}
function walk(u,duration,delay,enter){
  const f=live.els[u.key],dir=f.dir,air=['wing','float'].includes(f.p.stance);
  const count=air?2:u.role==='Tank'?5:7,stride=duration/count;
  if(enter)motion(f.travel,[{transform:`translateX(${-dir*54}vw)`},
    {transform:`translateX(${dir*.65}vw)`,offset:.90},{transform:'none'}],duration,{delay,easing:'cubic-bezier(.25,.12,.33,1)'});
  if(air){
    motion(f.step,[{transform:'scaleY(.91)'},{transform:`translateY(-4vh) rotate(${dir*14}deg)`,offset:.36},
      {transform:`translateY(-2vh) rotate(${dir*9}deg)`,offset:.8},{transform:'none'}],duration,{delay,easing:'ease-in-out'});
    later(delay+duration*.29,()=>wind(f,f.p.hue,duration*.52));
    return;
  }
  motion(f.step,[{transform:`rotate(${dir*6}deg) scale(1.04,.91)`},
    {transform:`translateY(-${u.role==='Tank'?1.2:2.2}vh) rotate(${dir*11}deg) scale(.97,1.045)`,offset:.44},
    {transform:`rotate(${dir*6}deg) scale(1.04,.91)`}],stride,{delay,iterations:count,easing:'ease-in-out'});
  for(let i=1;i<=count;i++)later(delay+i*stride,()=>{
    dust(f,1);
    if(live.clock-live.footAt>145&&!u.side){live.footAt=live.clock;AudioEngine.fx('step')}
  });
}

function layoutWave(){
  const r=live,{b,field}=r,first=b.index===0;
  AudioEngine.scene('battle',b.index===b.waves.length-1||b.foes.some(u=>u.boss));
  r.phase=first?'entry':'pan';
  if(!first){
    for(const old of r.els.splice(5)){old.breath.cancel();old.el.remove()}
    const strip=app.querySelector('#scenery'),start=(b.index-1)*-100,end=start-100;
    strip.style.transform=`translateX(${end}%)`;
    motion(strip,[{transform:`translateX(${start}%)`},{transform:strip.style.transform}],1320,{easing:'cubic-bezier(.42,0,.3,1)'});
  }
  const arriving=first?b.all:b.foes;
  field.insertAdjacentHTML('beforeend',arriving.map(body).join(''));
  arriving.forEach(bindUnit);
  b.party.filter(u=>u.hp).forEach(u=>walk(u,first?980:1300,first?u.slot*54:0,first));
  b.foes.forEach(u=>walk(u,810,(first?120:530)+u.slot*45,true));
  app.querySelector('#wave').textContent='Wave '+(b.index+1)+' / '+b.waves.length;
  later(first?300:550,()=>announce(b.foes.some(u=>u.boss)?'Boss wave':'Wave '+(b.index+1)));
  later(first?1250:1580,()=>{r.phase='fight';r.acc=0});
}

function shake(size){
  if(live.reduced||live.clock-live.shakeAt<120&&size<1)return;
  live.shakeAt=live.clock;
  motion(app.querySelector('#stage'),[0,1,-.8,.52,-.31,0].map((k,i)=>({
    transform:`scale(1.018) translate(${k*size}vh,${(i%3-1)*k*size}vh)`
  })),190,{easing:'linear'});
}
// Preserve movement and feedback on busy frames. Discard secondary
// decoration first, with a smaller budget on low-memory phones.
function crowded(){
  return live.clips.size>=(live.reduced?46:live.decorLimit);
}
function halo(parent,hue,style='ring',y=55,size=1.4){
  if(crowded()&&!['cross','ward','slam'].includes(style))return;
  const el=make(parent,'battleFX '+style,50,y,hue);
  temporary(el,[{transform:'scale(.18)',opacity:1},{opacity:.93,offset:.26},
    {transform:'scale('+size+')',opacity:0}],410);
}
function sparks(parent,hue,n=5,x=50){
  if(crowded())return;
  if(live.reduced)n=2;
  const seed=live.clock*.06;
  for(let i=0;i<n;i++){
    const a=seed+2*Math.PI*i/n,d=(i%3+2)*2.6;
    const el=make(parent,'battleFX spark',x,54,hue);
    temporary(el,[{transform:`rotate(${a}rad) translateX(1vh)`},
      {transform:`rotate(${a}rad) translateX(${d}vh) scale(.22)`,opacity:0}],210+i*10);
  }
}
function slash(parent,hue,i=0){
  if(i&&crowded())return;
  const el=make(parent,'battleFX edge',50,50,hue);
  temporary(el,[{transform:`rotate(${i*120-130}deg) scale(.4)`,opacity:1},
    {transform:`rotate(${i*120+5}deg) scale(1.1)`,offset:.5},
    {transform:`rotate(${i*120+100}deg) scale(1.25)`,opacity:0}],205,{delay:i*BEAT_MS,fill:'none'});
  if(i)el.style.opacity=0;
}
// Hand-drawn silhouettes for conjured seals, projected at the weapon anchor.
const SIGILS={
  star:'M12 1l2.3 8 8.7 3-8.7 2.5L12 23l-2.5-8.5L1 12l8.5-3Z',
  fang:'M7 3Q2 11 3 20M14 2Q8 11 9 22M21 4Q15 14 16 20',
  leaf:'M3 21L17 7M6 18Q1 6 21 3Q21 22 6 18M10 14v-4m0 4h5',
  cog:'M4 12a8 8 0 1 1 0 .1M12 2v20M2 12h20M5 5l14 14M19 5L5 19',
  moon:'M16 3A10 10 0 1 0 21 17Q6 18 16 3ZM19 4v6m-3-3h6',
  yin:'M12 2a10 10 0 1 1-.1 0M12 2a5 5 0 1 0 0 10a5 5 0 1 1 0 10M12 7h.2M12 17h.2',
  frost:'M12 2v20M3 7l18 10M3 17L21 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l3-1-1-4M20 14l-3 1 1 4',
  flower:'M12 12C-4 0 28 0 12 12C28 0 28 24 12 12C28 24-4 24 12 12C-4 24-4 0 12 12Z',
  orbit:'M12 12h.2M3 3C-4 10 15 26 21 21S9-3 3 3ZM3 21C-4 14 15-2 21 3S9 27 3 21Z',
  bolt:'M14 1 4 14h7l-1 9L21 9h-8Z',
  flame:'M12 22C-3 18 10 12 9 2Q16 5 16 12L20 9Q23 20 12 22ZM12 22q-4-2 1-8 4 5-1 8Z',
  wind:'M2 9h14c7 0 5-9 0-5M2 13h10c6 0 4 10-2 6M4 17h3',
  crystal:'M2 9 7 3h10l5 6-10 13ZM2 9h20M12 22 8 9l4-6 4 6-4 13',
  mask:'M3 5 12 8 21 5l-1 10-8 6-8-6ZM7 11l3 2m7-2-3 2',
  music:'M9 17V5l11-2v12M9 17c0-4-7-3-7 1s7 3 7-1M20 15c0-4-7-3-7 1s7 3 7-1',
  wave:'M2 16Q12-6 21 11Q12 7 15 14Q19 18 22 16M2 20q5-4 10-1t10-1'
};
function seal(parent,f,color,ms,big=false){
  const el=make(parent,'arcSeal'+(big?' floorSeal':''),big?50:0,big?94:0,color);
  el.innerHTML=`<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round"><circle r="21" cx="24" cy="24"/><circle r="17.5" cx="24" cy="24" stroke-dasharray="5 2 1 2" stroke-width="2"/><path d="M24 0l3 5h-6zM48 24l-5 3v-6zM0 24l5-3v6zM24 48l-3-5h6z" fill="white"/><path transform="translate(12 12)" stroke="white" stroke-width="2.3" d="${SIGILS[f.p.sigil]}"/></svg>`;
  const spin=big?'rotateX(67deg) ':'';
  temporary(el,[{transform:spin+'rotate(-115deg) scale(.1)',opacity:0},
    {transform:spin+'rotate(-8deg) scale(1)',opacity:1,offset:.39},
    {transform:spin+'rotate(12deg) scale(1.1)',opacity:1,offset:.72},
    {transform:spin+'rotate(46deg) scale(1.48)',opacity:0}],ms);
}
function lightHand(f,hue,ms,large){
  const orb=make(f.anchor,'handLight',0,0,hue);
  temporary(orb,[{transform:'scale(.05)',opacity:.3},{transform:`scale(${large?1.55:.9})`,opacity:.99,offset:.57},
    {transform:'scale(.4)',opacity:0}],ms);
}
function wind(f,hue,ms,reverse=false){
  if(live.reduced||crowded())return;
  const line=make(f.flight,'slipstream',50,54,hue);
  const tr=`scaleX(${(reverse?-1:1)*f.dir}) `;
  temporary(line,[{transform:tr+'scale(.17,.3)',opacity:0},{transform:tr+'scale(1,.87)',opacity:.8,offset:.3},
    {transform:tr+'scale(1.27,1)',opacity:.5,offset:.7},{transform:tr+'scale(.34,.6)',opacity:0}],ms);
}
function echo(f,hue){
  if(live.reduced||f.down||!f.el.isConnected||crowded())return;
  const [x,y]=where(f,live.clock);
  const ghost=make(live.field,'unit echoArt'+(f.u.boss?' boss':''),x,y,hue);
  ghost.innerHTML=f.stance.querySelector('.sprite').outerHTML;
  if(f.stance.classList.contains('flip'))ghost.firstChild.style.transform='scaleX(-1)';
  temporary(ghost,[{opacity:.53,transform:`translate(-50%,-100%) skewX(${-f.dir*13}deg)`},
    {opacity:0,transform:`translate(${-50-21*f.dir}%,-99%) scale(.82)`}],190);
}

// Keyframe paths use absolute times on the presentation clock. Travel moves
// along the floor, flight carries only the body so shadows stay grounded.
function where(f,at){
  const [x,y]=coordinates(f.u),p=f.path;
  if(!p||at<=p[0][0]||at>=p[p.length-1][0])return [x,y];
  let i=1;while(p[i][0]<at)i++;
  const [time,dx,dy,h]=p[i-1],[end,ex,ey,eh]=p[i];
  const a=(at-time)/(end-time);
  return [x+dx+(ex-dx)*a,y+dy-h+(ey-eh-dy+h)*a];
}
function travelPath(f,points){
  f.path=points.map(([time,x,y,h])=>[live.clock+time,x,y,h]);
  const duration=points[points.length-1][0];
  const frames=fn=>points.map(([t,x,y,h])=>({offset:t/duration,...fn(x,y,h)}));
  motion(f.travel,frames((x,y)=>({transform:`translate(${x}vw,${y}vh)`})),duration,{easing:'linear'});
  if(points.some(a=>a[3])){
    motion(f.flight,frames((x,y,h)=>({transform:`translateY(${-h}vh)`})),duration,{easing:'linear'});
    motion(f.shadow,frames((x,y,h)=>({opacity:1-h*.037,transform:`scale(${1-h*.028})`})),duration,{easing:'linear'});
  }
}
function poseTrack(f,points){
  const duration=points[points.length-1][0],s=live.reduced?.32:1;
  motion(f.step,points.map(([t,tilt,sx=1,sy=1,x=0,h=0])=>({offset:t/duration,
    transform:`translate(${s*x*f.dir}vh,${-s*h}vh) rotate(${s*tilt*f.dir}deg) scale(${1+(sx-1)*s},${1+(sy-1)*s})`})),duration,{easing:'linear'});
}
function turnOver(f,wait,duration,amount=-360){
  if(live.reduced)return;
  motion(f.roll,[{transform:'rotate(0deg)'},{transform:`rotate(${amount*f.dir}deg)`}],duration,{delay:wait,fill:'none',easing:'cubic-bezier(.28,.05,.6,1)'});
}

function cutIn(u,hue){
  const area=app.querySelector('#cuts'),el=make(area,'cutIn',null,null,hue);
  el.innerHTML=(u.foe!=null?sprite('foe',u.foe):avatar(u.id))+'<div><small></small><strong></strong></div>';
  el.querySelector('small').textContent=u.name;
  el.querySelector('strong').textContent=u.moves[2];
  const dir=u.side?1:-1;
  // A second lane keeps simultaneous enemy and friendly casts legible.
  el.style.left=u.side?'60%':'4%';
  temporary(el,[{transform:`translateX(${dir*155}%) skewX(-9deg)`,opacity:0},
    {transform:'translateX(0) skewX(-9deg)',opacity:1,offset:.18},
    {transform:`translateX(${-dir*4}%) skewX(-9deg)`,opacity:1,offset:.77},
    {transform:`translateX(${dir*60}%) skewX(-9deg)`,opacity:0}],335);
  halo(live.els[u.key].travel,hue,'aura',50,2.1);
  AudioEngine.fx('ultimate',stageDirection(u).rhythm);
}
// A hold gives a blow weight without changing the fixed combat clock or
// attack order. A multi-hit skill keeps its body at contact for the last beat.
const CLOSE_ACTIONS=new Set(['ram','palm','claw','pounce','vault','soar','dive','blink','blitz','slam']);
const AIR_ACTIONS=new Set(['soar','dive','vault','pounce']);
const SWIFT_ACTIONS=new Set(['blink','blitz']);
const BEAT_MS=59;
function strike(c){
  const {f,target,action:act,windup:t,returnAt:r,duration:end,hue,ult}=c;
  const dir=f.dir,[x,y]=coordinates(f.u);
  const arrival=live.clock+t;
  let [tx,ty]=where(target,arrival);
  // Opposing melee charges meet at the seam instead of trading sides.
  if(target.pending?.target===f&&CLOSE_ACTIONS.has(target.pending.action)&&
      !SWIFT_ACTIONS.has(act)&&!SWIFT_ACTIONS.has(target.pending.action)&&Math.abs(target.pending.contact-arrival)<125){
    const [opX,opY]=coordinates(target.u);
    tx=(opX+x)/2+dir*3.35;ty=(opY+y)/2;
  }
  const blink=SWIFT_ACTIONS.has(act),air=AIR_ACTIONS.has(act);
  const distance=target.u.boss?7.8:6.65;
  const near=tx-dir*distance;
  const dx=clamp((blink?tx+dir*5.3:near),6,94)-x,dy=ty-y;
  const land=end-66;
  const home=[0,0,0,0],rest=[end,0,0,0];
  const reach=(k,n,h=0)=>[k,dx*n,dy*n,h];
  const high=clamp(Math.min(y,ty)-32,6,ult?20:16);
  f.el.style.zIndex=String(76+f.u.slot);
  later(end,()=>{if(f.pending===c||!f.pending)f.el.style.zIndex=String(y)});
  if(blink){
    // Disappear into a short smear, turn behind the victim, then vault out.
    travelPath(f,[home,[t*.29,-dir*1.5,0,0],reach(t*.48,.12,2),reach(t*.72,.85,3.5),
      reach(t*.88,1.025,1.3),reach(t,1),reach(r,1),reach(r+(land-r)*.23,.83,high*.71),
      reach(r+(land-r)*.47,.51,high),reach(r+(land-r)*.74,.18,high*.68),[land,0,0,0],rest]);
    poseTrack(f,[[0,0],[t*.28,-13,1.16,.76],[t*.48,23,1.16,.90],[t*.74,34,1.29,.8],
      [t,-16,1.12,.98],[r,-4,1,.92],[r+37,-12,.93,1.16],[land-24,3,.96,1.06],[land,4,1.15,.8],[end,0]]);
    motion(f.stance.querySelector('.sprite'),[{opacity:1},{opacity:.18,offset:.44},{opacity:1}],
      t*.53,{delay:t*.28});
    motion(f.stance.parentElement,[{transform:'scaleX(1)'},{transform:'scaleX(-1)',offset:.1},
      {transform:'scaleX(-1)',offset:.9},{transform:'scaleX(1)'}],r-t*.78+26,{delay:t*.78});
    turnOver(f,r+26,land-r-26);
    for(const at of [.31,.49,.61,.74])later(t*at,()=>echo(f,hue));
    later(t*.3,()=>{wind(f,hue,t*.56);AudioEngine.fx('blink')});
    later(land,()=>dust(f,2));
  }else if(air){
    const acrobat=act==='vault',height=high*(act==='pounce'?.60:1),float=act==='soar'?4:0;
    travelPath(f,[home,[t*.21,-dir*1.3,0,0],reach(t*.34,.06,height*.54),reach(t*.48,.28,height*.92),
      reach(t*.59,.48,height),reach(t*.71,.64,height*.96),reach(t*.87,.88,height*.5),
      reach(t,1,float),reach(r,.98,float),reach(r+(land-r)*.2,.77,height*.5),
      reach(r+(land-r)*.42,.47,height*.68),reach(r+(land-r)*.72,.1,height*.37),[land,0,0,0],rest]);
    poseTrack(f,[[0,0],[t*.21,-10,1.19,.72],[t*.35,9,.86,1.26],[t*.57,17,1,1.04],
      [t*.73,act==='soar'?34:12],[t*.92,act==='dive'?47:25,.94,1.16],[t,15,1.22,.79],
      [r,7,1.02,.99],[r+(land-r)*.45,-17,1,.98],[land-29,-3,.95,1.08],[land,7,1.11,.86],[end,0]]);
    if(acrobat)turnOver(f,t*.28,t*.7,360);
    later(t*.21,()=>{dust(f,2);wind(f,hue,t*.8);AudioEngine.fx('lift')});
    if(act==='dive'||ult)later(t*.67,()=>echo(f,hue));
    later(r,()=>wind(f,hue,land-r,true));
    later(land,()=>dust(f,2));
  }else{
    const weight=act==='slam'||act==='ram',jump=act==='slam'?high*.62:0;
    travelPath(f,[home,[t*.31,-dir*(weight?1.7:1),0,0],
      reach(t*.47,.09,jump*.76),reach(t*.65,.46,jump),reach(t*.84,.88,jump*.7),
      reach(t,1),reach(r,1),reach(r+(end-r)*.32,.64,2),reach(r+(end-r)*.78,.035,.8),rest]);
    poseTrack(f,[[0,0],[t*.31,weight?-17:-11,1.13,.88],[t*.46,5,.93,1.11],
      [t*.85,weight?18:26,1.04,1.04],[t,weight?12:22,weight?1.19:1.09,weight?.8:.92],
      [r,8,1.03,.97],[r+.52*(end-r),-9,.97,1.04],[end-52,3,1.05,.95],[end,0]]);
    later(t*.35,()=>{dust(f,weight?3:1);if(weight)AudioEngine.fx('charge')});
    if(weight)later(t,()=>{dust(f,4);halo(f.travel,hue,'slam',94,1.64);shake(ult?.91:.39);AudioEngine.fx('slam')});
  }
}

function castPose(c){
  const {f,hue,action:act,windup:t,returnAt:r,duration:end,ult}=c;
  const gun=act==='beam'||act==='dart'||act==='volley';
  if(act==='guard'||act==='surge'){
    poseTrack(f,[[0,0],[t*.24,8,1.16,.76],[t*.55,-9,.97,1.08],[t*.87,-14,1.06,1.16],
      [t,4,1.18,.88],[r,1,1.05,1.02],[end,0]]);
    seal(f.travel,f,hue,t+210,true);
    later(t*.3,()=>lightHand(f,hue,t*.83,true));
    later(t,()=>{
      dust(f,4);halo(f.travel,hue,'slam',95,2.22);halo(f.flight,hue,'aura',48,1.48);
      if(ult||has(f.u,'taunt'))shake(.42);
      AudioEngine.fx('guard');
    });
  }else if(act==='feint'){
    poseTrack(f,[[0,0],[t*.24,16,1.15,.81],[t*.69,-19,.87,1.16,-4,2],[t,-12,1,1,-3],[r,-7],[end,0]]);
    motion(f.doll,[{opacity:1},{opacity:.14},{opacity:1}],r);
    later(t*.2,()=>{echo(f,hue);AudioEngine.fx('blink')});
    later(t,()=>halo(f.travel,hue,'mist',48,1.53));
  }else{
    // Angle into the staff or muzzle. The projectile launches at extension.
    const lift=['bloom','chant','vortex','storm'].includes(act)?3.15:1.1;
    poseTrack(f,[[0,0],[t*.22,-10,1.04,.92,-.8],[t*.43,gun?4:-8,.97,1.06,1.32,lift*.8],
      [t*.52,gun?6:9,1.03,1.02,2.25,lift],[t*.65,gun?-14:4,1.04,.98,gun?-.45:1.7,lift],
      [t,gun?2:10,1.03,.98,1.16,lift*.32],[r,2,1,.97,.75],[end,0]]);
    if(!gun)seal(f.anchor,f,hue,t+55);
    if(ult||act==='chant'||act==='vortex')seal(f.travel,f,hue,t+230,true);
    lightHand(f,hue,t*.86,ult||!gun);
    if(act==='reap')later(t*.38,()=>slash(f.flight,hue));
    if(!gun&&c.slot)later(t*.31,()=>halo(f.flight,hue,'aura',54,1.53));
  }
}

function recipientPlan(u,slot,groups){
  const move=u.kit.moves[slot],plan=new Map();
  if(groups.has('charm'))return [{u:groups.get('charm')[0],ids:['damage'],enemy:true,hue:'#ff7ad6'}];
  for(const op of move.ops){
    for(const unit of groups.get(op.to||move.target)||[]){
      if(!plan.has(unit))plan.set(unit,{u:unit,ids:[],enemy:unit.side!==u.side,hue:tint(u)});
      const p=plan.get(unit);
      p.ids.push(op.id||op.type);
      if(op.drain)p.ids.push('drain');
    }
  }
  for(const p of plan.values()){
    p.heal=p.ids.some(x=>['heal','revive','regen','clean'].includes(x));
    p.cover=p.ids.some(x=>['ward','shield','def','reflect'].includes(x))&&!p.enemy;
    const shade=p.ids.find(x=>['freeze','burn','poison','charm','revive'].includes(x));
    p.hue=({freeze:'#78edff',burn:'#ff8242',poison:'#b1ff45',charm:'#ff7bd2',revive:'#ffdf82'})[shade]||tint(u);
  }
  return Array.from(plan.values());
}
function shotType(c,p){
  if(!p.enemy)return p.heal?'remedy':p.cover?'barrier':'pulse';
  if(p.ids.includes('trap')||c.action==='lob')return 'flask';
  if(c.action==='beam')return 'laser';
  if(c.action==='volley'||c.action==='dart')return 'bullet';
  if(['gust','storm','slam','guard'].includes(c.action))return 'pulse';
  return p.ids.some(k=>['curse','silence','charm','steal','blind'].includes(k))?'hex':'bolt';
}
function project(a,b,hue,type,ms,delay=0){
  const [x,y]=a,dx=b[0]-x,dy=b[1]-y,px=dx*innerWidth/100,py=dy*innerHeight/100;
  if(Math.hypot(px,py)<5||delay&&crowded())return;
  const el=make(live.field,'shot '+type,x,y,hue),turn=`rotate(${Math.atan2(py,px)}rad)`;
  if(type==='laser'||type==='remedy'){
    el.style.width=Math.hypot(px,py)+'px';
    temporary(el,[{transform:turn+' scale(.015,.26)',opacity:.18},
      {transform:turn+' scale(.82,.74)',opacity:.93,offset:.48},
      {transform:turn+' scale(1,1.15)',opacity:1,offset:.64},
      {transform:turn+' scale(1,.08)',opacity:0}],ms+92,{delay,easing:'linear'});
  }else{
    const arc=type==='flask'?Math.min(9,Math.max(2,Math.min(y,b[1])-14)):type==='hex'?3:0;
    temporary(el,[0,.25,.5,.75,1].map(q=>({
      transform:`translate(${dx*q}vw,${dy*q-Math.sin(q*Math.PI)*arc}vh) ${turn} scale(${.55+q*.65})`,
      opacity:q===0?0:1
    })),ms,{delay,easing:'linear'});
  }
}
function fire(c){
  const {f,action,plan,contact,close}=c;
  if(f.down||!f.el.isConnected)return;
  const span=Math.max(46,contact-live.clock);
  let from=null;
  for(const p of plan){
    if(p.u===f.u||close&&p.u===c.target.u)continue;
    if(!from){
      // Sample just once per volley, after recoil, facing and idle are composed.
      const tip=f.anchor.getBoundingClientRect();
      from=[tip.left*100/innerWidth,tip.top*100/innerHeight];
    }
    const to=where(live.els[p.u.key],contact);
    to[1]-=p.u.boss?13:11;
    const type=shotType(c,p);
    project(from,to,p.hue,type,span);
    if(action==='volley')for(let j=1;j<c.hits;j++)project(from,to,p.hue,type,span,j*BEAT_MS);
  }
  if(from&&!close){
    AudioEngine.fx(plan.every(p=>!p.enemy)?'boon':action==='beam'?'beam':
      ['dart','volley'].includes(action)?'dart':action==='gust'?'lift':'spell',f.p.rhythm);
  }
}
function arrive(c){
  const {f,plan,ult,hue,action,close}=c;
  if(ult){shake(.8);AudioEngine.fx('burst')}
  if(close){
    const near=c.target.flight;
    const count=Math.max(c.hits,SWIFT_ACTIONS.has(action)?2:1);
    if(!['palm','ram','slam'].includes(action)){
      for(let i=0;i<Math.min(4,count);i++)slash(near,hue,i);
      AudioEngine.fx('slash',f.p.rhythm);
    }else halo(near,hue,'ring',49,1.05);
    if(AIR_ACTIONS.has(action)){halo(c.target.travel,hue,'slam',94,1.45);dust(c.target,2)}
  }
  let heal=false,boon=false;
  for(const p of plan){
    const dest=live.els[p.u.key],place=dest.flight;
    if(!p.enemy){
      heal||=p.heal;boon||=p.cover||c.slot>0;
      if(p.heal)halo(place,p.hue,'cross',47,1.38);
      else if(p.cover)halo(place,p.hue,'ward',53,1.15);
      else if(c.slot||dest!==f)halo(dest.travel,p.hue,'slam',94,1.42);
      if(!crowded()&&(ult||p.heal||p.cover)){
        const ribbon=make(dest.travel,'riseLight',50,91,p.hue);
        temporary(ribbon,[{transform:'scale(.78,.06)',opacity:.9},
          {transform:'scale(1,1.04)',opacity:.65,offset:.47},{transform:'scale(.65,1.23)',opacity:0}],370);
      }
      continue;
    }
    if(p.ids.includes('drain')||p.ids.includes('steal')||action==='vortex'){
      const [x,y]=where(dest,live.clock),[tx,ty]=where(f,live.clock+214);
      project([x,y-11],[tx,ty-11],p.hue,'hex',214);
    }
    if(p.ids.includes('freeze'))halo(place,p.hue,'shards',67,1.22);
    else if(p.ids.includes('poison')||p.ids.includes('burn'))halo(place,p.hue,'mist',59,1.04);
    else if(p.ids.includes('trap'))seal(dest.travel,f,p.hue,480,true);
    else if(action==='slam')halo(dest.travel,p.hue,'slam',92,1.5);
    else if(p.ids.some(s=>['silence','curse','charm','blind'].includes(s)))seal(place,f,p.hue,360,true);
    else if(ult||!close)halo(place,p.hue,ult?'flare':'ring',49,ult?1.18:.81);
  }
  if(heal)AudioEngine.fx('heal',f.p.rhythm);
  else if(boon&&action!=='guard')AudioEngine.fx('boon',f.p.rhythm);
}
function perform(c){
  const {f,hue,ult,windup:t,close,slot}=c;
  if(f.down||!f.el.isConnected)return;
  if(ult)cutIn(f.u,hue);
  else if(slot)AudioEngine.fx('skill',f.p.rhythm);
  if(close)strike(c);else castPose(c);
  later(t*.51,()=>fire(c));
  later(t,()=>arrive(c));
  later(c.duration,()=>{if(f.pending===c)f.pending=null});
}
function windUp(u,v,slot,groups){
  const f=live.els[u.key],target=live.els[v.key],ult=slot===2,move=u.kit.moves[slot];
  const action=groups.has('charm')?'hex':f.p.actions[slot];
  const close=!live.reduced&&CLOSE_ACTIONS.has(action)&&u.side!==v.side;
  const plan=recipientPlan(u,slot,groups);
  const hue=plan.find(p=>p.u===v)?.hue||tint(u);
  const hits=groups.has('charm')?1:Math.max(1,...move.ops.map(op=>op.hits||1));
  const windup=[214,278,385][slot]+(AIR_ACTIONS.has(action)?48:action==='slam'?29:0)+f.p.rhythm%24;
  const returnAt=windup+49+(hits-1)*BEAT_MS;
  const duration=returnAt+(close?(SWIFT_ACTIONS.has(action)?292:AIR_ACTIONS.has(action)?275:212):152);
  // Queue a buffered ultimate behind an unfinished recovery. Do not let this
  // actor interrupt its own landing or reset to neutral between two hits.
  // Stagger simultaneous ultimates in each lane. The banner, actual
  // movement, contact and sound all share the same reservation.
  const wait=Math.max(0,f.free-live.clock,ult?live.cutAt[u.side]-live.clock:0);
  const contact=live.clock+wait+windup;
  if(ult)live.cutAt[u.side]=live.clock+wait+318;
  const c={f,target,action,plan,close,hue,hits,slot,ult,windup,returnAt,duration,contact};
  live.cast=c;f.pending=c;f.free=live.clock+wait+duration;
  f.actedUntil=contact+(hits-1)*BEAT_MS;
  live.lastContact=Math.max(live.lastContact,f.actedUntil);
  if(!(live.contact>live.clock)||contact<live.contact)live.contact=contact;
  live.hold=Math.max(live.hold,[0,32,180][slot]+Math.max(0,wait-150));
  if(wait>0)later(wait,()=>perform(c));else perform(c);
}

function popText(f,text,tag){
  const n=f.pop++%3;
  f.popups[n]?.cancel();
  const el=make(f.flight,'float '+tag,50+(n-1)*19,14+n*14);
  el.textContent=text;
  f.popups[n]=temporary(el,[{transform:'scale(.55)',opacity:1},
    {transform:'translateY(-2vh) scale(1.17)',opacity:1,offset:.22},
    {transform:`translate(${(n-1)*3}vh,-11vh) scale(.97)`,opacity:0}],730);
}
function react(f,dir,tag,dot,blocked){
  const crit=tag==='crit',steady=f.p.stance==='root',guard=blocked>0;
  const push=(dot?.48:guard?1.1:crit?4.2:2.4)*(steady?.69:1)*(live.reduced?.25:1);
  f.flinch?.cancel();
  f.flinch=motion(f.actor,[
    {filter:'brightness(2.6)',transform:'none'},
    {filter:'brightness(1.5)',transform:`translate(${dir*push}vh,${-push*.55}vh) rotate(${dir*(guard?-6:push*3.8)}deg) scale(1.09,.87)`,offset:.24},
    {filter:'none',transform:`translate(${dir*push*.57}vh,0) rotate(${dir*push*2.5}deg) scale(.97,1.04)`,offset:.51},
    {transform:`rotate(${-dir*push}deg) scale(1.02,.98)`,offset:.82},
    {filter:'none',transform:'none'}],crit?326:guard?255:216,{easing:'linear'});
  if(dot)return;
  if(guard){
    const plate=make(f.flight,'parry',50-dir*24,54,'#adfaff');
    temporary(plate,[{transform:`scale(${-dir*.57},.27)`},{transform:`scale(${-dir},1.15)`,offset:.27},
      {transform:`translateX(${-dir*1.3}vh) scale(${-dir},.83)`,opacity:0}],268);
    sparks(f.flight,'#beefff',6,50-dir*32);
    AudioEngine.fx('block');
  }else{
    if(crit)shake(.52);
    halo(f.flight,crit?'#ffcb32':'#fff','flare',55,crit?1.07:.53);
    if(crit||steady)sparks(f.flight,crit?'#ffc238':'#eaedff',4);
    AudioEngine.fx(crit?'crit':'impact',f.p.rhythm);
  }
}
function knockout(f,dir){
  if(f.down)return;
  f.down=true;f.el.classList.add('ko');f.breath.pause();
  // Detach from the recovery path. Launch from the actual contact point.
  const [x,y]=where(f,live.clock);
  for(const clip of live.clips)if([f.travel,f.flight,f.step,f.roll,f.actor].includes(clip.a.effect.target))clip.cancel();
  f.path=null;f.pending=null;f.free=0;
  Object.assign(f.el.style,{left:x+'%',top:y+'%',zIndex:'77'});
  const launch=live.reduced?1.2:f.p.stance==='root'?7:10;
  const angle=live.reduced?10:f.u.boss?82:158+f.p.rhythm%48;
  f.exit=motion(f.doll,[
    {transform:'scale(1.17,.78)',filter:'brightness(3)',opacity:1},
    {transform:`translate(${dir*launch*.26}vw,-7vh) rotate(${dir*angle*.13}deg) scale(.95,1.1)`,filter:'brightness(1.55)',opacity:1,offset:.19},
    {transform:`translate(${dir*launch*.54}vw,-10vh) rotate(${dir*angle*.47}deg)`,opacity:1,filter:'none',offset:.45},
    {transform:`translate(${dir*launch*.8}vw,-6vh) rotate(${dir*angle*.76}deg) scale(.86)`,opacity:.8,offset:.72},
    {transform:`translate(${dir*launch}vw,5vh) rotate(${dir*angle}deg) scale(.52)`,opacity:0}],570,{easing:'linear'});
  halo(f.el,'#ffbd40','flare',50,1.5);sparks(f.el,'#fff398',7);
  popText(f,'KO!','out');AudioEngine.fx('ko');
}
function battleEvent(kind,u,v,tag,source,dot,blocked=0,beat=0){
  const r=live;
  if(kind==='wave'){layoutWave();return}
  if(kind==='castEnd'){r.cast=null;return}
  if(kind==='clear'){
    r.hold=Math.max(r.hold,110,r.lastContact-r.clock-120);
    return;
  }
  if(kind==='act'){windUp(u,v,tag,source);return}
  const f=r.els[u.key],hp=u.hp,guard=u.shield,c=r.cast;
  // The simulation resolves immediately. Preserve event order on each
  // target for sequential hits, reflected damage, periodic ticks and revives.
  const due=Math.max(f.due||0,c?c.contact+beat*BEAT_MS:r.clock,!hp?f.actedUntil||0:0);
  f.due=due;r.lastContact=Math.max(r.lastContact,due);
  const attacker=kind==='ko'?v:source;
  later(due-r.clock,()=>{
    if(!f.el.isConnected)return;
    const src=attacker?.key!=null?r.els[attacker.key]:null;
    const dir=src&&src!==f?Math.sign(where(f,r.clock)[0]-where(src,r.clock)[0])||-f.dir:-f.dir;
    if(kind==='ko'){knockout(f,dir);return}
    if(kind==='rise'){
      const [x,y]=coordinates(u);
      f.exit?.cancel();f.el.classList.remove('ko');f.down=false;f.breath.play();
      Object.assign(f.el.style,{left:x+'%',top:y+'%',zIndex:String(y)});
      motion(f.doll,[{transform:'translateY(4vh) scale(.6)',opacity:0},{transform:'none',opacity:1}],350);
      halo(f.travel,'#fff578','cross');return;
    }
    if(kind==='status'){
      const name=({immune:'EVADE',silence:'SILENCE',taunt:'TAUNT',stun:'STUN',burn:'BURN',poison:'POISON',push:'PUSH',charm:'CHARM'})[v]||v.toUpperCase()+(tag>0?' ↑':' ↓');
      popText(f,name,tag<0?'bad':'good');
      if(v==='push')motion(f.doll,[{transform:'none'},{transform:`translateX(${-f.dir*2.4}vw) rotate(${-f.dir*8}deg)`},{transform:'none'}],345);
      if(v==='taunt'){halo(f.travel,f.p.hue,'slam',91,1.77);AudioEngine.fx('guard')}
      return;
    }
    f.shown=hp;f.guard=guard;popText(f,v,tag);
    if(tag==='hurt'||tag==='crit'||blocked)react(f,dir,tag,dot,blocked);
    if(tag==='heal'&&(!c||dot))halo(f.flight,'#70ffad','ring');
    if(tag==='guard'&&!blocked&&!c)halo(f.flight,'#69faff','ward');
    if(tag==='miss'&&!dot)motion(f.actor,[{transform:'none'},{transform:`translateX(${dir*1.8}vh) rotate(${dir*14}deg)`},{transform:'none'}],238);
  });
}
function celebrate(f){
  const kind=f.p.win,delay=42*f.u.slot+f.p.rhythm*.55,hue=f.p.hue;
  later(delay,()=>{
    if(kind==='roar'){
      poseTrack(f,[[0,0],[130,10,1.2,.7],[310,-11,.98,1.18,0,4],[425,-4,1.17,.81],[630,-8,1.05,1.12],[985,-9,1.07,1.12],[1170,0]]);
      later(421,()=>{dust(f,4);halo(f.travel,hue,'slam',92,2);shake(.32)});
    }else if(kind==='bow'||kind==='salute'){
      poseTrack(f,[[0,0],[155,-12,.98,1.11],[345,kind==='bow'?27:8,1.05,.88,1],[590,kind==='bow'?19:-7,1,.99],[760,-6,.97,1.09],[1140,0]]);
      later(300,()=>{slash(f.flight,hue);lightHand(f,hue,630,true)});
    }else if(kind==='bloom'){
      poseTrack(f,[[0,0],[180,8,1.07,.9],[475,-13,1,1.08,0,5],[880,-4,1,1.05,0,4],[1150,0]]);
      seal(f.travel,f,hue,1040,true);seal(f.anchor,f,hue,930);lightHand(f,hue,640,true);
    }else{
      const twirl=kind==='spiral',h=twirl?10:8;
      poseTrack(f,[[0,0],[136,-7,1.2,.73],[255,4,.94,1.14,0,h*.77],[389,12,1,1.05,0,h],
        [505,9,1,1.06,0,h*.72],[635,4,1.12,.82],[783,-9,.96,1.06,0,3],[925,3,1.05,.96],[1110,0]]);
      if(kind!=='kick')turnOver(f,168,428,twirl?360:-360);
      later(258,()=>slash(f.flight,hue));
      later(630,()=>halo(f.travel,hue,'slam',93,1.42));
    }
    later(400,()=>sparks(f.flight,'#fff091',6));
  });
}

function scaleBar(el,p){el.style.transform='scaleX('+clamp(p,0,1)+')'}
function paintBattle(){
  const {b,els,cards,timer}=live;
  const t=Math.ceil(Math.max(0,b.left)),s=Math.floor(t/60)+':'+pad(t%60);
  if(timer.textContent!==s)timer.textContent=s;
  for(const u of b.all){
    const f=els[u.key];
    if(f.last!==f.shown||f.lastGuard!==f.guard){
      f.last=f.shown;f.lastGuard=f.guard;
      scaleBar(f.hp,f.shown/u.max);scaleBar(f.shield,f.guard/u.max);
      if(!u.side)scaleBar(cards[u.slot].hp,f.shown/u.max);
    }
    if(!f.due||live.clock>=f.due){
      const status=u.fx.length?u.fx.slice(-2).map(x=>x.id.toUpperCase()).join(' '):'';
      if(f.state.textContent!==status)f.state.textContent=status;
    }
    if(!u.side){
      const c=cards[u.slot];
      if(c.energyValue!==u.energy){scaleBar(c.energy,u.energy/100);c.energyValue=u.energy}
      c.el.classList.toggle('ready',u.energy>=100&&!!u.hp);
      c.el.classList.toggle('down',f.down);
      c.el.classList.toggle('buffered',u.queued);
    }
  }
}
function pose(){
  const {b,els,field}=live;
  live.phase='pose';
  AudioEngine.scene('menu');AudioEngine.fx(b.win?'win':'loss');
  app.querySelectorAll('.shot,.cutIn').forEach(el=>el.remove());
  field.classList.add('decided');
  if(b.win){
    for(const u of b.party)if(u.hp)celebrate(els[u.key]);
    for(let i=0;i<(live.reduced?9:34);i++){
      const bit=make(field,'confetti',i*37%100,-4,Object.values(palette)[i%5]);
      temporary(bit,[{transform:'none'},{transform:`translate(${(i%9-4)*3}vw,96vh) rotate(${450+i*23}deg)`,opacity:.3}],
        930+(i%6)*85,{delay:i%8*48,easing:'linear'});
    }
    announce('Victory!');
  }else{
    field.classList.add('lost');
    for(const u of b.party){
      const f=els[u.key];f.breath.pause();
      motion(f.doll,[{opacity:f.down?0:1,transform:'none'},{opacity:.73,transform:'translateY(1vh) rotate(22deg) scaleY(.68)'}],520);
    }
    announce(b.left<=0?'Time up':'Defeat');
  }
  later(b.win?1490:1050,()=>finishBattle());
}
function ending(){
  const r=live;r.phase='ending';
  // Commit once at the original end of simulation, even if the app is closed
  // during the celebration. Only the rewards dialog waits for the pose.
  r.payout=settle(r.b.win);
  const land=Math.max(0,r.lastContact-r.clock);
  if(r.b.win){
    later(Math.max(0,land-90),()=>setRate(.44));
    later(land+145,()=>{setRate(1);app.querySelectorAll('.shot').forEach(el=>el.remove())});
  }
  later(Math.max(825,land+585),pose);
}
function loop(now){
  const r=live;if(!r||r.paused)return;
  let dt=Math.min(100,Math.max(0,now-r.last)*G.speed*r.rate);
  // If rendering stalls, show at least one frame of the contact pose.
  if(r.contact>r.clock&&r.clock+dt>r.contact+36)dt=r.contact-r.clock;
  const wasFighting=r.phase==='fight';
  r.last=now;r.clock+=dt;advanceClips(r);
  const ready=r.jobs.filter(job=>job.at<=r.clock).sort((a,b)=>a.at-b.at);
  if(ready.length){
    r.jobs=r.jobs.filter(job=>job.at>r.clock);
    for(const job of ready){job.fn();if(live!==r)return}
  }
  if(wasFighting&&r.phase==='fight'){
    r.acc+=Math.max(0,dt-r.hold)/1000;
    r.hold=Math.max(0,r.hold-dt);
    while(r.acc>=STEP&&!r.hold&&r.phase==='fight'&&!r.b.done){
      r.acc-=STEP;r.b.step();
    }
    if(r.b.done)ending();
  }
  paintBattle();r.raf=requestAnimationFrame(loop);
}
function resumeLoop(){
  AudioEngine.pause(false);
  live.paused=false;live.last=performance.now();
  for(const a of live.anim)if(a.playState==='paused'&&!live.frozen?.has(a))a.play();
  live.raf=requestAnimationFrame(loop);
}
function pauseGame(){
  if(!live||live.paused)return;
  AudioEngine.pause(true);
  live.paused=true;cancelAnimationFrame(live.raf);
  live.frozen=new Set();
  for(const a of live.anim){
    if(a.playState==='paused')live.frozen.add(a);
    else if(a.playState==='running')a.pause();
  }
  popup('Paused',`${audioControls()}<p>Tap a glowing card to use an ultimate. Auto spends energy when the meter fills.</p><div class="row">${live.b.done?'':pill('Retreat','retreat','pinkBtn')}${pill('Resume','resume','green')}</div>`,false);
}
function settle(win){
  const {b,m}=live,n=b.party.filter(u=>u.hp).length,score=win?(n===5?3:n>=3?2:1):0;
  const loot=reward(G,m,G.party,score);save();return {score,loot};
}
const lootList=items=>`<div class="loot">${items.map(t=>`<span>${t}</span>`).join('')}</div>`;
function finishBattle(retreat=false){
  if(!live)return;
  const {b,m}=live,win=!retreat&&b.win,{score,loot}=live.payout||settle(false);
  cancelAnimationFrame(live.raf);
  for(const a of live.anim)a.cancel();
  for(const clip of live.clips)clip.cancel();
  live.jobs.length=0;
  live=null;
  const next=win&&m.type==='campaign'&&m.n<104&&unlocked(G,m.n+1,m.elite);
  const more=win&&m.type==='tower'&&G.floor<60;
  AudioEngine.pause(false);AudioEngine.scene('menu');
  if(retreat)AudioEngine.fx('retreat');
  popup(win?'Victory '+stars(score):retreat?'Retreated':'Defeat',
    `<div class="results">${b.party.map(u=>`<div>${avatar(u.id)}<small>${num(u.dealt)} DMG</small></div>`).join('')}</div>${lootList(loot)}
    ${win?'':'<p>Train your heroes, equip badges or change your lineup.</p>'}
    <div class="row">${pill('Continue','done')}${next||more?pill(next?'Next stage':'Next floor','advance','green'):!win?pill('Edit squad','editSquad','green'):''}</div>`,false);
}
function done(advance){
  const m=V.m;closePopup();V=stack.pop()||{page:'home'};
  if(V.page==='map'){V.focus=m.n+(advance?1:0);V.ch=chapterOf(V.focus)}
  render();
  if(advance)choose(m.type,m.n+1);
}
Object.assign(A,{ult:i=>{if(!live||live.b.done)return;const u=live.b.party[i];if(u.hp&&u.energy>=100)live.b.manual(+i);else toast(u.hp?u.moves[2]+' · '+Math.floor(u.energy)+'%':'Knocked out')},
 pause:pauseGame,resume:()=>{if(live?.paused){closePopup();resumeLoop()}},
 retreat:()=>finishBattle(true),done:()=>done(false),advance:()=>done(true),editSquad:()=>{closePopup();render()},
 speed:()=>{G.speed=G.speed===1?2:1;setRate(live.rate);app.querySelector('.speed').textContent=G.speed+'×';save()},
 auto:()=>{G.auto=live.b.auto=!G.auto;app.querySelector('.auto').classList.toggle('on',G.auto);save()}
});

