'use strict';
function face(c,cl=''){
  return `<span class="face ${cl}" style="--edge:${COLORS[c.rank]}">${avatar(c.id)}<b>${c.level}</b><em>${stars(c.stars)}</em></span>`;
}
function heroCard(h,key='hero:'+h.id,cl=''){
  const c=CAST[h.id];
  return btn(`<span class="face ${h.stars?'':'grey'}" style="--edge:${COLORS[h.rank]}">${avatar(h.id)}
  ${h.stars?`<b>${h.level}</b><em>${stars(h.stars)}</em><small>${['G','Gr','B','B+','P','P+'][h.rank]}</small>`:`<span class="shards">${bar(h.shards,20)}<span>${h.shards}/20</span></span>`}</span>
  <span class="cardname">${c.name}</span>`,key,'heroCard '+cl);
}
function filter(id,label,values){
  return `<label>${label}<select data-filter="${id}">${values.map((x,i)=>`<option value="${i}" ${V[id]===i?'selected':''}>${x}</option>`).join('')}</select></label>`;
}
function roster(){
  const list=G.heroes.filter(h=>(!V.role||CAST[h.id].role===ROLES[V.role-1])&&(!V.studio||CAST[h.id].studio===V.studio-1));
  const cards=owned=>list.filter(h=>!!h.stars===owned).sort((a,b)=>V.sort===1?CAST[a.id].name.localeCompare(CAST[b.id].name):V.sort===2?b.level-a.level:owned?stats(b).power-stats(a).power:b.shards-a.shards).map(h=>heroCard(h)).join('');
  return screenHeader('Heroes · '+G.heroes.filter(h=>h.stars).length+'/60')+`<div class="split"><aside class="filters scroll">${filter('sort','Sort',['Power','Name','Level'])}${filter('role','Role',['All roles',...ROLES])}${filter('studio','Studio',['All studios',...STUDIOS])}
  ${pill(V.list?'Grid view':'List view','list','small')}</aside>
  <section class="scroll keep"><div class="collection ${V.list?'listing':''}">${cards(true)}</div><h3 class="separator">Not unlocked yet</h3><div class="collection ${V.list?'listing':''}">${cards(false)}</div></section></div>`;
}
function heroView(){
  const h=G.heroes[V.id],c=stats(h);
  return screenHeader('Hero file')+`<div class="heroSplit"><div class="showcase">
   <div><div class="gold heroStars">${'<span>★</span>'.repeat(h.stars)||'LOCKED'}</div><h2>${c.name}</h2>
   <strong style="color:${COLORS[h.rank]}">${TIERS[h.rank]} · ${c.role}</strong> ${h.stars?' · Power '+num(c.power):''}</div>
   ${avatar(h.id,true)}${btn(icon('prev'),'cycle:-1','prevHero')}${btn(icon('next'),'cycle:1','nextHero')}
   <small>${STUDIOS[c.studio]}</small></div>
   <div class="folio">${tabs(['Summary','Items','Skills','Runes'],V.tab)}<div class="folioBody scroll keep">${[summary,itemsView,skillsView,runeView][V.tab](h,c)}</div></div></div>`;
}
// A faceted shard marker, separate from the wallet diamond.
const shardGem=`<svg class="shardGem" viewBox="0 0 24 30" aria-hidden="true">
  <path fill="#841dc5" stroke="#fbddff" stroke-width="2" stroke-linejoin="round" d="M17 2 22 13 8 28 2 14Z"/>
  <path fill="#fe9cff" d="M17 3 12 14 3 14Z"/><path fill="#fff6ff" d="M17 3 9 13 3 14Z"/>
  <path fill="#e353ff" d="M17 3 21 13 12 14Z"/><path fill="#b038fb" d="M3 14 12 14 8 26Z"/>
  <path fill="#6e2dec" d="M12 14 21 13 8 26Z"/></svg>`;
function farmLinks(h){
  const sources=shardStages(h.id),available=n=>unlocked(G,n,true);
  const next=sources.find(n=>available(n)&&attemptsLeft(G,n))??sources.find(available)??sources[0];
  return `<div class="farmLinks"><button class="farmJump" data-do="farm:${next}">${shardGem} Find shards</button>${sources.map(n=>{
    const open=unlocked(G,n,true),left=attemptsLeft(G,n);
    return `<button class="pill small ${open&&left?'':'dark'}" data-do="farm:${n}">
      Elite ${nodeName(n)} ${!open?icon('lock'):''}<b>${left}/${ELITE_LIMIT}</b></button>`;
  }).join('')}</div>`;
}
function findShards(n){
  if(V.page!=='hero'||!shardStages(V.id).includes(n))return;
  go('map',{ch:chapterOf(n),elite:true,focus:n});
  A.stage(n);
}
function summary(h,c){
  const q=STARS[h.stars];
  return `<div class="row"><h3>${h.stars?'Level '+h.level:'Base stats'}</h3><strong>${h.stars?h.xp+' / '+num(heroXPToNext(h.level))+' XP':''}</strong></div>
  ${h.stars?bar(h.xp,heroXPToNext(h.level)):''}
  <div class="statGrid">${['HP','ATK','DEF','SPD'].map(s=>`<div>${s} <b>${c[s.toLowerCase()]}</b></div>`).join('')}</div>
  <div class="row"><div>${!q?'Max stars':h.shards+' / '+q+' shards'}${bar(h.shards,q||1,'pink')}</div>
  ${q?pill(h.stars?'Star up':'Unlock','star','green',h.shards<q):''}</div>
  ${farmLinks(h)}
  ${h.stars?`<div class="row trainTitle"><h3>Train</h3><small>Tap a cell to use it</small></div>
  <div class="training">${CELLS.map((s,i)=>btn(`${item(24+i)}<b>×${G.cells[i]}</b><span>+${num(CELL_XP[i])} XP</span><small>${CELL_COST[i]} coins</small>`,'feed:'+i,'cell',!G.cells[i]||h.level>=100)).join('')}</div>`:
  `<p>Unlock at 20 shards. Each Elite win drops 1–2 shards for this hero. Clear the matching Normal stage to unlock Elite.</p>`}`;
}
// The 48-badge wheel and crafting preview live in market.js.
function itemsView(h){return badgeWheel(h)}
function badge(s){showRecipe(s)}
function skillsView(h,c){
  return `<div class="row"><small>Skills cannot exceed hero level</small><strong>${G.tokens} tokens</strong></div>${c.moves.map((m,i)=>{
    const lock=!h.stars||i===3||i===1&&!h.rank,l=h.skills[i];
    return `<div class="skill panel">${item([0,4,3,5][i])}<div><b>${m}</b> · ${['Basic','Active','Ultimate','Red trait'][i]}<small>${MOVE_INFO[c.effects[i]]}</small></div>
    ${lock?`<span>${icon('lock')} ${i===3?'Red':!h.stars?'Locked':'Green'}</span>`:pill('Lv '+l+(l<h.level?' · +1<br>'+l*40+' coins':''),'levelMove:'+i,'small',l>=h.level)}</div>`;
  }).join('')}`;
}
function runeView(h,c){
  return `<div class="row">${sprite('rune',RUNES.indexOf(c.rune),'runeIcon')}<h3>${c.rune} Rune</h3>${icon('lock')} Post-launch</div>
    <p>Preview only · 1,415 Runes to reach level 10. No bonuses apply in V1.</p>
    ${RUNE_COST.map((q,i)=>`<div class="runeRow"><b>Lv ${i+1}</b><span>${q} Runes · ${num(RUNE_COINS[i])} coins</span><span>${runePreview(c.rune,i)}</span></div>`).join('')}`;
}
Object.assign(A,{
 roster:()=>go('roster'),list:()=>{V.list=!V.list;render()},hero:id=>go('hero',{id:+id}),
 cycle:d=>{V.id=(V.id+60+(+d))%60;V.scroll=0;render()},
 farm:n=>findShards(+n),star:starAction,feed:i=>trainAction(+i),
 badge:i=>badge(+i),equip:i=>badgeAction([+i]),
 allBadges:()=>badgeAction([0,1,2,3,4,5]),promote:promoteAction,
 levelMove:i=>{if(levelMove(G.heroes[V.id],+i))update('Skill upgraded');else toast('Need more coins or tokens')}
});
function starAction(){
  const h=G.heroes[V.id];
  if(modal.firstChild||!starUp(h))return;
  update();
  if(h.stars===1)return heroUnlock(h.id);
  const star=app.querySelector('.heroStars span:last-child');
  star.classList.add('newStar');
  heroBurst(h,h.stars+' stars!','#ffdf60',170);
}
function trainAction(i){
  const h=G.heroes[V.id],old=h.level;
  if(!feed(h,i))return toast('Need more coins or cells');
  update();
  if(h.level>old)heroBurst(h,'Level '+h.level+'!','#63faff');
  else{
    const meter=app.querySelector('.folioBody .bar');
    meter?.classList.add('trained');
    toast(CELLS[i]+' · +'+num(CELL_XP[i])+' XP');
  }
}
function badgeAction(slots){
  const h=G.heroes[V.id],equipped=slots.filter(i=>equip(h,i));
  if(!equipped.length)return toast('Tap a badge to find materials');
  closePopup();update();
  equipped.forEach((slot,index)=>{
    const el=app.querySelector(`[data-do="badge:${slot}"]`);
    el.style.setProperty('--lag',index*65+'ms');
    el.classList.add('snapBadge');
  });
  blip(760,.17,.025,'triangle');
}
function heroBurst(h,label,color,delay=0,power=null){
  const view=app.querySelector('.showcase');
  if(!view)return;
  view.querySelector('.riseFX')?.remove();
  const fx=document.createElement('div');
  fx.className='riseFX';
  fx.style.cssText=`--tone:${color};--lag:${delay}ms`;
  fx.innerHTML=`<div class="powerAura"></div><div class="powerRing"></div>
    <div class="upgradeTag">${label}${power==null?'':`<small>Team power <b>${num(power)}</b></small>`}</div>`;
  view.append(fx);
  if(power!=null&&typeof uiTween==='function')uiTween(fx.querySelector('b'),0,power,695,delay);
  const art=view.querySelector('.bodyArt');
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)art.animate([{transform:'none'},{transform:'translateY(-1.15rem) scale(1.09)',filter:'brightness(1.7)'},{transform:'none'}],{duration:560,delay});
  setTimeout(()=>{
    if(!fx.isConnected)return;
    if(typeof uiSpray==='function')uiSpray(fx,50,51,24);
    blip(980,.25,.025,'triangle');
  },delay);
  setTimeout(()=>fx.remove(),delay+1590);
}
function promoteAction(){
  const h=G.heroes[V.id],slots=[...app.querySelectorAll('.wheelBtn.worn')];
  if(slots.length!==6||!promote(h))return;
  // Capture the old wheel before repainting. The save is never dependent on
  // animation completion and the counter shows the actual active party total.
  save();
  const origins=slots.map(el=>({box:el.getBoundingClientRect(),art:el.querySelector('.item').outerHTML}));
  render(true);
  const view=app.querySelector('.heroSplit'),end=view.querySelector('.bodyArt').getBoundingClientRect();
  const delay=matchMedia('(prefers-reduced-motion: reduce)').matches?0:540;
  if(delay){
    const wheel=view.querySelector('.wheel');
    const mid=wheel.getBoundingClientRect();
    wheel.animate([{opacity:0},{opacity:1}],{duration:300,delay:320,fill:'backwards'});
    origins.forEach(({box,art},i)=>{
      const badge=document.createElement('div');
      badge.className='promoFlight';badge.innerHTML=art;
      const x=box.left+box.width/2,y=box.top+box.height/2;
      badge.style.cssText=`left:${x}px;top:${y}px;width:${box.width}px`;
      view.append(badge);
      const travel=rect=>`translate(${rect.left+rect.width/2-x}px,${rect.top+rect.height/2-y}px)`;
      badge.animate([{transform:'scale(1)'},{transform:'scale(1.19)',offset:.16},
        {transform:travel(mid)+' scale(.83) rotate(120deg)',offset:.52},
        {transform:travel(end)+' scale(.14) rotate(330deg)',opacity:0}],
        {duration:540,delay:i*18,easing:'ease-in-out',fill:'both'}).onfinish=()=>badge.remove();
    });
  }
  heroBurst(h,TIERS[h.rank]+' · Promoted!',COLORS[h.rank],delay,teamPower(G.party.map(i=>stats(G.heroes[i]))));
}


// The cutscene never modifies the save. Replays, Skip and Continue are visual only.
function heroUnlock(id,after){
  const stage=document.createElement('section'),hero=CAST[id],h=G.heroes[id];
  const quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const palette=['#ffca48','#83f6ff','#ff77d0','#9d94ff','#ff785e','#a3ffad'];
  const chips=(n,make)=>Array.from({length:n},(_,i)=>make(i)).join('');
  const particles=quiet?'':chips(30,i=>`<i style="--angle:${i*137%360}deg;--delay:${i*79%810}ms;--ray:${palette[i%6]}"></i>`);
  const fireworks=quiet?'':[[19,32,0],[81,36,85],[32,62,210],[69,64,295],[10,55,480],[91,57,520]]
    .map(([x,y,ms],i)=>`<div class="castFirework" style="left:${x}%;top:${y}%;--delay:${ms}ms;--ray:${palette[i]}">
      ${chips(14,j=>`<i style="--angle:${j*360/14+i*18}deg;--reach:${j%2?13:21}vh"></i>`)}</div>`).join('');
  stage.className='debut';
  stage.setAttribute('role','dialog');stage.setAttribute('aria-modal','true');
  stage.setAttribute('aria-label','New hero unlocked! '+hero.name);
  stage.innerHTML=`<div class="debutWorld">
    <div class="debutLight"></div><div class="debutFans"></div>
    <div class="castBeams"></div><div class="debutDust">${particles}</div>
    <div class="debutFloor"></div>${fireworks}<div class="castRipple"></div>
    <div class="debutFighter">${avatar(id,true)}</div>
    <div class="debutBanner"><h1>New hero unlocked!</h1></div>
    <div class="debutLabel"><div class="debutStars" aria-label="${h.stars} stars">${stars(h.stars)}</div>
      <h2>${hero.name}</h2><div class="debutTraits"><b>${hero.role}</b>
      <span style="--studio:${palette[hero.studio]}">${icon('play')}${STUDIOS[hero.studio]}</span></div>
    </div><div class="castFlash"></div></div>
    ${pill('Skip','debutSkip','small dark')}${pill(after?'View loot':'Continue','debutDone','green')}`;
  modal.replaceChildren(stage);
  let shown=false,closed=false;
  const skip=stage.querySelector('[data-do="debutSkip"]'),done=stage.querySelector('[data-do="debutDone"]');
  done.disabled=true;
  function show(){
    if(shown||closed||!stage.isConnected)return;
    shown=true;
    stage.classList.add('revealed');skip.hidden=true;done.disabled=false;
    done.focus({preventScroll:true});
    if(!quiet)blip(930,.27,.035,'triangle');
  }
  function finish(){
    if(!shown||closed||!stage.isConnected)return;
    closed=true;closePopup();
    delete A.debutSkip;delete A.debutDone;
    if(after)after();
  }
  A.debutSkip=show;A.debutDone=finish;
  // The animated menus delegate Back to the current skippable presentation.
  if(typeof showPrizes==='function')fanfare={stage,skip:()=>shown?finish():show()};
  if(quiet){show();return}
  skip.focus({preventScroll:true});
  blip(125,.44,.032,'sine');
  setTimeout(show,1550);
}

