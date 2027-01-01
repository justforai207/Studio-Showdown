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
function body(u){
  const [x,y]=coordinates(u);
  return `<div class="unit ${u.side?'enemy':''} ${u.boss?'boss':''}" style="left:${x}%;top:${y}%;z-index:${y}" id="u${u.key}">
    <div class="over"><small></small><div class="hp"><b></b><i></i></div></div>
    <div class="actor">${u.foe!=null?sprite('foe',u.foe):avatar(u.id,true)}</div></div>`;
}
function ultimateCard(u){
  return btn(`${avatar(u.id)}<span class="hp"><b></b></span><span class="charge"><b></b></span><span class="levelTag">${u.level}</span><strong>ULT</strong>`,'ult:'+u.slot,'ult');
}
function startBattle(m){
  const waves=wavesFor(G,m),scene=m.type==='campaign'?SETS[chapterOf(m.n)]:m.type==='raid'?2:m.type==='war'?3:m.type==='docks'?7:1;
  const b=new Battle(G.party.map(i=>stats(G.heroes[i])),waves,G.seed+G.played,G.auto);
  live={b,m,paused:false,last:performance.now(),acc:0,speed:G.speed,els:[],cards:[],anim:[],flashes:[]};
  app.className='combat scene'+scene;
  app.innerHTML=`<div id="field"></div><div class="battleTop">${btn(icon('pause'),'pause','round')}<div class="counter">${item(29)} ${num(G.coins)}</div>
   <div class="counter" id="wave"></div><div class="counter">${icon('clock')} <span id="time">1:30</span></div><div class="battleName">${titleFor(m)}</div></div>
   <div class="controls">${btn(G.speed+'×','speed','speed')}${btn('Auto','auto','auto '+(G.auto?'on':''))}</div>
   <div id="ults">${b.party.map(ultimateCard).join('')}</div><div id="banner"></div>`;
  live.cards=Array.from(app.querySelectorAll('.ult'),el=>({el,hp:el.querySelector('.hp b'),energy:el.querySelector('.charge b')}));
  b.send=battleEvent;layoutWave();paintBattle();requestAnimationFrame(loop);
}
function layoutWave(){
  const {b,els}=live;
  const field=document.querySelector('#field');field.innerHTML=b.all.map(body).join('');
  for(const u of b.all){
    const el=document.getElementById('u'+u.key);
    els[u.key]={el,hp:el.querySelector('b'),shield:el.querySelector('i'),state:el.querySelector('small'),actor:el.querySelector('.actor')};
  }
  document.querySelector('#wave').textContent='Wave '+(b.index+1)+' / '+b.waves.length;
  announce(b.foes.some(u=>u.boss)?'Boss wave':'Wave '+(b.index+1));
}
function playMotion(el,keys,ms,remove=false){
  const a=el.animate(keys,{duration:ms,easing:'ease-out'});
  a.playbackRate=G.speed;
  const set=live.anim;
  set.push(a);
  a.onfinish=()=>{if(remove)el.remove();const i=set.indexOf(a);if(i>=0)set.splice(i,1)};
}
function announce(text){
  const el=document.querySelector('#banner');el.textContent=text;
  playMotion(el,[{opacity:0,transform:'translateY(1rem) scale(.85)'},{opacity:1,offset:.16},{opacity:1,offset:.75},{opacity:0}],950);
}
function battleEvent(kind,u,v,tag){
  if(kind==='wave'){layoutWave();return}
  const {actor,el}=live.els[u.key];
  if(kind==='float'){
    const txt=document.createElement('span');txt.className='float '+tag;txt.textContent=v;el.append(txt);
    const dx=(live.b.left*211%40-20)+'px';
    playMotion(txt,[{opacity:1,transform:'scale(.7)'},{opacity:1,transform:'translateY(-2vh) scale(1.12)',offset:.28},{opacity:0,transform:'translate('+dx+',-10vh)'}],760,true);
    if(tag==='hurt'||tag==='crit')playMotion(actor,[{filter:'brightness(2)'},{filter:'none'}],190);
    return;
  }
  const dir=u.side?-1:1;
  const end=tag===2?'scale(1.24) translateY(-1vh)':'translate('+dir*2.2+'vw,-.8vh) rotate('+dir*7+'deg)';
  playMotion(actor,[{transform:'none'},{transform:end,offset:.45},{transform:'none'}],tag===2?450:290);
  if(tag===2){announce(u.moves[2]);blip(u.side?290:690,.21,.04,'triangle')}
  else if(!u.side&&u.slot%2===0)blip(165,.08,.013,'triangle');
  if(['cover','heal','clean','restore','rally','revive','wall','taunt'].includes(u.effects[tag]))return;
  const ray=document.createElement('i'),[x,y]=coordinates(u),[tx,ty]=coordinates(v);
  ray.className='bolt '+(u.side?'red':'')+(tag===2?' super':'');
  ray.style.left=x+'%';ray.style.top=(y-10)+'%';document.querySelector('#field').append(ray);
  playMotion(ray,[{transform:'scale(.6)'},{transform:'translate('+(tx-x)+'vw,'+(ty-y)+'vh) scale(1.4)',opacity:.9}],185,true);
}
function scaleBar(el,p){el.style.transform='scaleX('+clamp(p,0,1)+')'}
function paintBattle(){
  const {b,els,cards}=live;
  const t=Math.ceil(b.left),time=document.querySelector('#time'),s=Math.floor(t/60)+':'+pad(t%60);if(time.textContent!==s)time.textContent=s;
  for(const u of b.all){
    const f=els[u.key];
    if(f.last!==u.hp||f.guard!==u.shield){
      f.last=u.hp;f.guard=u.shield;scaleBar(f.hp,u.hp/u.max);scaleBar(f.shield,u.shield/u.max);
      f.el.classList.toggle('fallen',!u.hp);
    }
    const status=u.fx.length?u.fx.map(x=>x.id.toUpperCase()).slice(-2).join(' '):'';
    if(f.state.textContent!==status)f.state.textContent=status;
    if(!u.side){
      const c=cards[u.slot];
      scaleBar(c.hp,u.hp/u.max);scaleBar(c.energy,u.energy/100);
      c.el.classList.toggle('ready',u.energy>=100&&!!u.hp);
      c.el.classList.toggle('down',!u.hp);
      c.el.classList.toggle('buffered',u.queued);
    }
  }
}
function loop(now){
  const r=live;if(!r||r.paused)return;
  r.acc+=Math.min(.25,(now-r.last)/1000)*G.speed;r.last=now;
  while(r.acc>=STEP&&!r.b.done){r.b.step();r.acc-=STEP}
  paintBattle();
  if(r.b.done)return finishBattle();
  requestAnimationFrame(loop);
}
function pauseGame(){
  if(!live||live.paused)return;
  live.paused=true;live.anim.forEach(a=>a.pause());
  popup('Paused',`<p>Tap a glowing card to use an ultimate. Auto spends energy when the meter fills.</p><div class="row">${pill('Retreat','retreat','pinkBtn')}${pill('Resume','resume','green')}</div>`,false);
}
const lootList=items=>`<div class="loot">${items.map(t=>`<span>${t}</span>`).join('')}</div>`;
function finishBattle(retreat=false){
  const {b,m}=live,alive=b.party.filter(c=>c.hp>0).length,win=!retreat&&b.win,score=win?(alive===5?3:alive>=3?2:1):0;
  live=null;
  const loot=reward(G,m,G.party,score);save();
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
Object.assign(A,{ult:i=>{if(!live)return;const u=live.b.party[i];if(u.hp&&u.energy>=100)live.b.manual(+i);else toast(u.hp?u.moves[2]+' · '+Math.floor(u.energy)+'%':'Knocked out')},
 pause:pauseGame,resume:()=>{closePopup();live.paused=false;live.last=performance.now();live.anim.forEach(a=>a.play());requestAnimationFrame(loop)},
 retreat:()=>finishBattle(true),done:()=>done(false),advance:()=>done(true),editSquad:()=>{closePopup();render()},
 speed:()=>{G.speed=G.speed===1?2:1;live.anim.forEach(a=>a.playbackRate=G.speed);app.querySelector('.speed').textContent=G.speed+'×';save()},
 auto:()=>{G.auto=live.b.auto=!G.auto;app.querySelector('.auto').classList.toggle('on',G.auto);save()}
});
