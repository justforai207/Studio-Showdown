'use strict';
let live=null,context;
function blip(hz=480,duration=.055,vol=.023,type='sine'){
  if(!G.sound||!window.AudioContext)return;
  try{
    if(!context)context=new AudioContext();
    if(context.state==='suspended')context.resume();
    const osc=context.createOscillator(),gain=context.createGain(),t=context.currentTime;
    osc.type=type;osc.frequency.value=hz;osc.frequency.exponentialRampToValueAtTime(hz*.57,t+duration);
    gain.gain.setValueAtTime(vol,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(gain).connect(context.destination);osc.start();osc.stop(t+duration+.02);
  }catch{}
}
const lanes=[[42,61],[31.5,45],[28,72],[18.5,46],[13.5,68]];
function coordinates(u){
  const [x,y]=lanes[u.slot];return [u.side?100-x:x,y];
}

// Each visual layer has a single job: formation, travel, reaction, stance and facing.
const HIT_MS=160;
const palette={Red:'#ff684f',Green:'#6affaa',Blue:'#56deff',Purple:'#df88ff',Yellow:'#ffdb56'};
function tint(u){return palette[u.rune]||['#fb74ff','#ff7947','#8df46c','#ffb541','#51eaff'][u.foe%5]||'#ffe673'}
function body(u){
  const [x,y]=coordinates(u);
  const art=u.foe!=null?sprite('foe',u.foe):avatar(u.id,true);
  const flip=u.foe!=null?!u.side:u.side;
  return `<div id="u${u.key}" class="unit ${u.side?'enemy':''} ${u.boss?'boss':''} ${u.role}" style="left:${x}%;top:${y}%;z-index:${y};--hue:${tint(u)}">
    <div class="travel"><div class="over"><small></small><div class="hp"><b></b><i></i></div></div>
    <div class="doll"><div class="actor"><div class="stepper"><div class="stance ${flip?'flip':''}">${art}</div></div></div></div></div></div>`;
}
function ultimateCard(u){
  return btn(`${avatar(u.id)}<span class="hp"><b></b></span><span class="charge"><b></b></span><span class="levelTag">${u.level}</span><strong>ULT</strong>`,'ult:'+u.slot,'ult');
}
function startBattle(m){
  const waves=wavesFor(G,m),scene=m.type==='campaign'?SETS[chapterOf(m.n)]:m.type==='raid'?2:m.type==='war'?3:m.type==='docks'?7:1;
  const b=new Battle(G.party.map(i=>stats(G.heroes[i])),waves,G.seed+G.played,G.auto);
  live={b,m,paused:false,acc:0,els:[],cards:[],anim:new Set(),clips:new Set(),jobs:[],clock:0,
    rate:1,hold:0,phase:'entry',lastHit:-500,shakeAt:-500,footAt:-500,cutAt:[0,0]};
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
function bindUnit(u){
  const el=document.getElementById('u'+u.key),get=s=>el.querySelector(s);
  const f=live.els[u.key]={el,travel:get('.travel'),doll:get('.doll'),actor:get('.actor'),step:get('.stepper'),
    hp:get('.hp b'),shield:get('.hp i'),state:get('small'),shown:u.hp,guard:u.shield,
    pop:0,down:false};
  const [period,lift,tilt]=({Tank:[1940,.32,1],DPS:[875,1.65,3],Support:[1710,2.6,4],Specialist:[1210,1.1,2.6]})[u.role];
  const dir=u.side?-1:1;
  f.breath=motion(get('.stance'),[
    {transform:`rotate(${-dir*tilt*.45}deg) scaleY(.985)`},
    {transform:`translate(${dir*tilt*.13}vh,-${lift}vh) rotate(${dir*tilt}deg) scaleY(1.017)`}
  ],period+(u.id%7)*26,{direction:'alternate',iterations:Infinity,delay:-u.key*327,easing:'ease-in-out'});
}
function walk(u,duration,delay,enter){
  const f=live.els[u.key],dir=u.side?-1:1;
  const stride=duration/(u.role==='Tank'?6:8);
  if(enter)motion(f.travel,[{transform:`translateX(${-dir*54}vw)`},
    {transform:`translateX(${dir*.65}vw)`,offset:.92},{transform:'none'}],duration,{delay,easing:'cubic-bezier(.25,.12,.33,1)'});
  motion(f.step,[{transform:`rotate(${dir*8}deg) scaleY(.94)`},
    {transform:`translateY(-${u.role==='Tank'?1.1:2.1}vh) rotate(${dir*3}deg)`},
    {transform:`rotate(${dir*8}deg) scaleY(.94)`}],stride,{delay,iterations:Math.round(duration/stride),easing:'ease-in-out'});
  for(let i=1;i<=Math.round(duration/stride);i++)later(delay+i*stride,()=>{
    const puff=make(f.travel,'dust',dir===1?26:74,93);
    temporary(puff,[{transform:'scale(.3)',opacity:.85},{transform:`translate(${-dir*5}vh,-1vh) scale(1.7)`,opacity:0}],310);
    if(live.clock-live.footAt>130&&!u.side){live.footAt=live.clock;blip(99,.08,.018,'triangle')}
  });
}
function layoutWave(){
  const r=live,{b,field}=r,first=b.index===0;
  r.phase=first?'entry':'pan';
  if(!first){
    for(const old of r.els.slice(5)){old.breath.cancel();old.el.remove()}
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

// Weapon families follow stable roster IDs, independent of display names.
const weaponStyles=[
  'hand hand hand hand hand hand pulse hand laser hand',
  'hand hand hand hand laser bolt pulse bolt bullet bolt',
  'hand hand pulse bolt hand hand hand bolt laser laser',
  'hand bullet hand bullet bullet hand hand pulse bolt hand',
  'hand hand hand pulse bullet hand laser bolt hand hand',
  'hand hand hand hand hand pulse bullet hand bolt hand'
].join(' ').split(' ');
function weapon(u){
  if(u.role==='Tank')return 'hand';
  return weaponStyles[u.id]||['bolt','bullet','hand','hand','hand','laser','hand','pulse','bolt','hand'][u.foe]||'hand';
}
function shake(size){
  if(live.clock-live.shakeAt<120&&size<1)return;
  live.shakeAt=live.clock;
  motion(app.querySelector('#stage'),[0,1,-.8,.52,-.31,0].map((k,i)=>({
    transform:`scale(1.018) translate(${k*size}vh,${(i%3-1)*k*size}vh)`
  })),190,{easing:'linear'});
}
function halo(parent,hue,style='ring',y=55,size=1.4){
  const el=make(parent,'battleFX '+style,50,y,hue);
  temporary(el,[{transform:'scale(.18)',opacity:1},{opacity:.93,offset:.26},
    {transform:'scale('+size+')',opacity:0}],410);
}
function sparks(parent,hue,n=5){
  const seed=live.clock*.06;
  for(let i=0;i<n;i++){
    const a=seed+2*Math.PI*i/n,d=(i%3+2)*2.6;
    const el=make(parent,'battleFX spark',50,54,hue);
    temporary(el,[{transform:`rotate(${a}rad) translateX(1vh)`},
      {transform:`rotate(${a}rad) translateX(${d}vh) scale(.22)`,opacity:0}],210+i*10);
  }
}
function slash(parent,hue,i=0){
  const el=make(parent,'battleFX edge',50,50,hue);
  temporary(el,[{transform:`rotate(${i*120-130}deg) scale(.4)`,opacity:1},
    {transform:`rotate(${i*120+5}deg) scale(1.1)`,offset:.5},
    {transform:`rotate(${i*120+100}deg) scale(1.25)`,opacity:0}],245,{delay:i*47});
}
// Aim at the target's projected position when lunges overlap.
function contactPoint(u){
  const [x,y]=coordinates(u),dash=live.els[u.key].dash;
  if(!dash)return [x,y];
  const progress=clamp((dash.end-live.clock-HIT_MS)/190,0,1);
  return [x+dash.dx*progress,y+dash.dy*progress];
}
function shoot(u,v,type,hue){
  const [x,y]=coordinates(u),[tx,ty]=contactPoint(v);
  if(u===v){halo(live.els[v.key].travel,hue);return}
  const dx=tx-x,dy=ty-y,angle=Math.atan2(dy*innerHeight,dx*innerWidth);
  const el=make(live.field,'shot '+type,x,y-10,hue);
  if(type==='laser'||type==='remedy'){
    el.style.width=Math.hypot(dx*innerWidth,dy*innerHeight)/100+'px';
    const turn=`rotate(${angle}rad) `;
    temporary(el,[{transform:turn+'scale(0,.4)'},{transform:turn+'scale(1,1.3)',offset:.5},
      {transform:turn+'scale(1,.1)',opacity:0}],320,{easing:'linear'});
  }else{
    temporary(el,[{transform:`rotate(${angle}rad) scale(.45)`},
      {transform:`translate(${dx}vw,${dy}vh) rotate(${angle}rad) scale(1.35)`}],HIT_MS,{easing:'linear'});
  }
}
function cutIn(u,hue){
  const area=app.querySelector('#cuts'),el=make(area,'cutIn',null,null,hue);
  el.innerHTML=(u.foe!=null?sprite('foe',u.foe):avatar(u.id))+'<div><small></small><strong></strong></div>';
  el.querySelector('small').textContent=u.name;
  el.querySelector('strong').textContent=u.moves[2];
  const dir=u.side?1:-1;
  // A second lane keeps simultaneous enemy and friendly casts legible.
  el.style.left=u.side?'54%':'9%';
  const delay=Math.max(0,(live.cutAt[u.side]||0)-live.clock);
  live.cutAt[u.side]=live.clock+delay+345;
  temporary(el,[{transform:`translateX(${dir*155}%) skewX(-9deg)`,opacity:0},
    {transform:'translateX(0) skewX(-9deg)',opacity:1,offset:.18},
    {transform:`translateX(${-dir*4}%) skewX(-9deg)`,opacity:1,offset:.77},
    {transform:`translateX(${-dir*60}%) skewX(-9deg)`,opacity:0}],410,{delay});
  halo(live.els[u.key].travel,hue,'aura',50,2.1);
  blip(u.side?310:710,.25,.035,'triangle');
}
function signature(kind,u,v,targets,hue){
  const target=live.els[v.key].travel;
  shake(1.05);
  if(kind==='flurry'||kind==='hunt'||kind==='burst'){
    for(let i=0;i<(kind==='flurry'?3:2);i++)slash(target,hue,i);
    halo(target,hue,kind==='hunt'?'ring':'flare',52,2.1);
  }else if(kind==='leech'||kind==='drain'){
    for(const t of targets)shoot(t,u,'bolt',hue);
    later(HIT_MS,()=>halo(live.els[u.key].travel,hue,'aura'));
  }else{
    const shape={wall:'ward',quake:'slam',nova:'flare',freeze:'shards',plague:'mist',restore:'cross',revive:'cross'}[kind]||'ring';
    for(const t of targets){
      const parent=live.els[t.key].travel;
      halo(parent,hue,shape,kind==='quake'?93:53,kind==='quake'?2.3:1.6);
      if(kind==='freeze'||kind==='quake')halo(parent,'#fff','slam',91,1.8);
    }
  }
}
function windUp(u,v,slot){
  const f=live.els[u.key],target=live.els[v.key],kind=u.effects[slot],ult=slot===2,dir=u.side?-1:1;
  const friendly=u.side===v.side;
  const hue=({burn:'#ff7537',freeze:'#64edff',plague:'#a6ff49',leech:'#ff477d',restore:'#62ffae',heal:'#62ffae',revive:'#fff183',wall:'#4eeaff'})[kind]||tint(u);
  const area=['slow','weaken','rally','clean','restore','wall','plague','nova','quake','drain','freeze'].includes(kind)||
    (kind==='revive'&&v.hp);
  const targets=area?live.b.all.filter(t=>t.hp&&t.side===v.side):[v];
  const style=weapon(u),melee=!friendly&&style==='hand'&&!['slow','weaken','plague','freeze','drain'].includes(kind);
  if(!(live.contact>live.clock))live.contact=live.clock+HIT_MS;
  if(ult){cutIn(u,hue);live.hold=Math.max(live.hold,215)}
  if(f.attack)f.attack.cancel();
  if(melee){
    const [x,y]=coordinates(u),[tx,ty]=contactPoint(v);
    // Hold the extended strike for 55 ms before the spring back.
    const dx=dir*Math.max(1.25,(tx-x)*dir-(6.7+u.slot*.45)),dy=ty-y;
    f.dash={dx,dy,end:live.clock+395};
    const end=`translate(${dx}vw,${dy}vh)`;
    f.attack=motion(f.travel,[{transform:'none'},{transform:`translateX(${-dir*1.35}vw)`,offset:.13},
      {transform:end,offset:.38},{transform:end,offset:.52},{transform:'none'}],395,{easing:'linear'});
    motion(f.step,[{transform:'none'},{transform:`rotate(${dir*15}deg) scale(1.12)`,offset:.4},{transform:'none'}],395);
    later(HIT_MS,()=>{slash(target.travel,hue);sparks(target.travel,hue);if(!ult&&u.role==='Tank')shake(.35)});
  }else{
    f.dash=null;
    f.attack=motion(f.step,[{transform:'none'},{transform:`translate(${-dir*1.3}vw,-1.2vh) rotate(${-dir*10}deg)`,offset:.28},
      {transform:`rotate(${dir*6}deg) scale(1.05)`,offset:.55},{transform:'none'}],330,{easing:'ease-in-out'});
    const type=friendly?'remedy':area?'pulse':kind==='burn'?'bolt':kind==='silence'?'laser':style;
    for(const t of targets)shoot(u,t,type,hue);
  }
  if(ult)later(HIT_MS,()=>signature(kind,u,v,targets,hue));
  else if(friendly)later(HIT_MS,()=>targets.forEach(t=>halo(live.els[t.key].travel,hue,kind==='heal'?'cross':'ring')));
}

function popText(f,text,tag){
  const n=f.pop++%3;
  const el=make(f.el,'float '+tag,50+(n-1)*19,14+n*14);
  el.textContent=text;
  temporary(el,[{transform:'scale(.55)',opacity:1},
    {transform:'translateY(-2vh) scale(1.17)',opacity:1,offset:.22},
    {transform:`translate(${(n-1)*3}vh,-11vh) scale(.97)`,opacity:0}],730);
}
function react(u,f,tag,dot){
  const dir=u.side?1:-1,crit=tag==='crit',push=dot?.45:crit?4.6:2.35;
  if(f.flinch)f.flinch.cancel();
  f.flinch=motion(f.actor,[{filter:'brightness(3)',transform:'none'},
    {filter:'brightness(1.7)',transform:`translate(${dir*push}vh,-.8vh) rotate(${dir*push*3}deg)`,offset:.27},
    {filter:'none',transform:'none'}],crit?300:215);
  if(crit)shake(.56);
  if(!dot)halo(f.travel,crit?'#ffcb32':'#fff','flare',55,crit?1.25:.65);
  if(live.clock-live.lastHit>85){blip(crit?158:117,.085,.02,'triangle');live.lastHit=live.clock}
}
function knockout(u,f){
  f.down=true;f.el.classList.add('ko');f.breath.pause();
  const dir=u.side?1:-1;
  f.exit=motion(f.doll,[{transform:'none',filter:'brightness(3)',opacity:1},
    {transform:`translate(${dir*4}vw,-9vh) rotate(${dir*51}deg)`,opacity:1,filter:'none',offset:.48},
    {transform:`translate(${dir*10}vw,3vh) rotate(${dir*182}deg) scale(.57)`,opacity:0}],560,{easing:'linear'});
  halo(f.el,'#ffbd40','flare',50,1.65);sparks(f.el,'#fff398',8);
  popText(f,'KO!','out');blip(140,.21,.04,'sawtooth');
}
function battleEvent(kind,u,v,tag,source,dot){
  if(kind==='wave'){layoutWave();return}
  if(kind==='clear'){live.hold=Math.max(live.hold,110);return}
  if(kind==='act'){windUp(u,v,tag);return}
  const f=live.els[u.key],hp=u.hp,guard=u.shield;
  // A DOT may land while a strike is in flight. Preserve simulation order on
  // each recipient so a late popup cannot undo a KO or a revival.
  const instant=dot;
  const wait=Math.max((f.due||0)-live.clock,instant?0:HIT_MS);
  f.due=live.clock+wait;
  later(wait,()=>{
    if(kind==='ko'){knockout(u,f);return}
    if(kind==='rise'){
      f.exit?.cancel();f.el.classList.remove('ko');f.down=false;f.breath.play();
      motion(f.doll,[{transform:'translateY(4vh) scale(.6)',opacity:0},{transform:'none',opacity:1}],350);
      halo(f.travel,'#fff578','cross');return;
    }
    if(kind==='status'){
      const name=({dot:'BURN',immune:'EVADE',silence:'SILENCE',taunt:'TAUNT',stun:'STUN'})[v]||v.toUpperCase()+(tag>0?' ↑':' ↓');
      popText(f,v==='dot'&&source==='plague'?'POISON':name,tag<0?'bad':'good');
      return;
    }
    f.shown=hp;f.guard=guard;popText(f,v,tag);
    if(tag==='hurt'||tag==='crit')react(u,f,tag,dot);
    if(tag==='heal')halo(f.travel,'#70ffad','ring');
    if(tag==='guard')halo(f.travel,'#69faff','ward');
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
    const status=u.fx.length?u.fx.slice(-2).map(x=>x.id.toUpperCase()).join(' '):'';
    if(f.state.textContent!==status)f.state.textContent=status;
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
  app.querySelectorAll('.shot,.cutIn').forEach(el=>el.remove());
  field.classList.add('decided');
  if(b.win){
    for(const u of b.party.filter(t=>t.hp)){
      const f=els[u.key],dir=u.slot%2?1:-1;
      motion(f.step,[{transform:'scaleY(.89)'},{transform:`translateY(-${u.role==='Tank'?6:9}vh) rotate(${dir*12}deg) scale(1.06)`},
        {transform:'scaleY(.92)'},{transform:'none'}],545,{iterations:2,delay:65*u.slot,easing:'ease-in-out'});
      later(145+65*u.slot,()=>{slash(f.travel,tint(u));sparks(f.travel,'#fff091',7)});
    }
    for(let i=0;i<45;i++){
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
  if(r.b.win){
    setRate(.4);
    later(265,()=>{setRate(1);app.querySelectorAll('.shot').forEach(el=>el.remove())});
  }
  later(825,pose);
}
function loop(now){
  const r=live;if(!r||r.paused)return;
  let dt=Math.min(100,Math.max(0,now-r.last)*G.speed*r.rate);
  // If rendering stalls, show at least one frame of the contact pose.
  if(r.contact>r.clock&&r.clock+dt>r.contact+36)dt=r.contact-r.clock;
  const wasFighting=r.phase==='fight';
  r.last=now;r.clock+=dt;advanceClips(r);
  const ready=r.jobs.filter(job=>job.at<=r.clock);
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
  live.paused=false;live.last=performance.now();
  for(const a of live.anim)if(a.playState==='paused'&&!live.frozen?.has(a))a.play();
  live.raf=requestAnimationFrame(loop);
}
function pauseGame(){
  if(!live||live.paused)return;
  live.paused=true;cancelAnimationFrame(live.raf);
  live.frozen=new Set();
  for(const a of live.anim){
    if(a.playState==='paused')live.frozen.add(a);
    else if(a.playState==='running')a.pause();
  }
  popup('Paused',`<p>Tap a glowing card to use an ultimate. Auto spends energy when the meter fills.</p><div class="row">${live.b.done?'':pill('Retreat','retreat','pinkBtn')}${pill('Resume','resume','green')}</div>`,false);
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
  blip(win?890:240,.45,.06);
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

