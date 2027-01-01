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
function summary(h,c){
  const q=STARS[h.stars],n=shardStage(h.id);
  return `<div class="row"><h3>${h.stars?'Level '+h.level:'Base stats'}</h3><strong>${h.stars?h.xp+' / '+num(heroXPToNext(h.level))+' XP':''}</strong></div>
  ${h.stars?bar(h.xp,heroXPToNext(h.level)):''}
  <div class="statGrid">${['HP','ATK','DEF','SPD'].map(s=>`<div>${s} <b>${c[s.toLowerCase()]}</b></div>`).join('')}</div>
  <div class="row"><div>${!q?'Max stars':h.shards+' / '+q+' shards'}${bar(h.shards,q||1,'pink')}</div>
  ${q?pill(h.stars?'Star up':'Unlock','star','green',h.shards<q):''}${pill('Find · '+nodeName(n),'find:'+n,'small')}</div>
  ${h.stars?`<div class="row trainTitle"><h3>Train</h3><small>Tap a cell to use it</small></div>
  <div class="training">${CELLS.map((s,i)=>btn(`${item(24+i)}<b>×${G.cells[i]}</b><span>+${num(CELL_XP[i])} XP</span><small>${CELL_COST[i]} coins</small>`,'feed:'+i,'cell',!G.cells[i]||h.level>=100)).join('')}</div>`:
  `<p>Collect 20 shards from crates or Campaign. Elite stages drop extra shards. Select Skills to preview the kit.</p>`}`;
}
function itemsView(h,c){
  return `<div class="itemsLayout"><div class="wheel">${BADGES.map((b,s)=>{
    const a=s*Math.PI/3,active=h.bits&(1<<s),ok=recipe(h.rank,s).every(([i,n])=>G.parts[i]>=n);
    return `<button data-do="badge:${s}" class="wheelBtn ${active?'worn':ok?'ready':''}" style="top:${50-36*Math.cos(a)}%;left:${50+36*Math.sin(a)}%">${badgeIcon(h.rank,s)}${active?icon('check'):''}</button>`;
  }).join('')}<b>${h.bits.toString(2).split('1').length-1}/6</b></div>
  <div><h3>${TIERS[h.rank]}</h3><p>Tap a badge to see its recipe and bonus.</p>${pill('Equip all','allBadges','',!h.stars)}
  ${pill(h.rank===5?'Launch cap':'Promote','promote','green',!h.stars||h.rank===5||h.bits!==63)}</div></div>`;
}
function badge(s){
  const h=G.heroes[V.id],r=h.rank,plan=recipe(r,s),hasBadge=h.bits&(1<<s),enough=plan.every(([i,q])=>G.parts[i]>=q);
  const bonus=badgeGains(CAST[h.id].role,r,s).map((n,i)=>n?'+'+n+' '+['HP','ATK','DEF','SPD'][i]:'').filter(Boolean).join(' · ');
  popup(TIERS[r]+' '+BADGES[s],`<h3 class="mint">${bonus}</h3>${plan.map(([i,q])=>{
    const n=Array.from({length:105},(_,j)=>j).find(j=>badgeAt(j)===i);
    return `<div class="row panel">${badgeIcon(Math.floor(i/6),i%6)} ${TIERS[Math.floor(i/6)]} ${BADGES[i%6]} ${i>=18?'pieces':''} · ${G.parts[i]}/${q} ${pill('Find '+nodeName(n),'find:'+n,'small')}</div>`;
  }).join('')}${pill(hasBadge?'Equipped':r>=3?'Craft & equip':'Equip','equip:'+s,'green',!h.stars||!enough||hasBadge)}`);
}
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
 star:starAction,feed:i=>trainAction(+i),
 badge:i=>badge(+i),equip:i=>badgeAction([+i]),
 allBadges:()=>badgeAction(BADGES.map((_,i)=>i)),promote:promoteAction,
 levelMove:i=>{if(levelMove(G.heroes[V.id],+i))update('Skill upgraded');else toast('Need more coins or tokens')}
});
function starAction(){
  const h=G.heroes[V.id];
  if(!starUp(h))return;
  update();
  const star=app.querySelector('.heroStars span:last-child');
  star.classList.add('newStar');
  heroBurst(h,h.stars===1?'Hero unlocked!':h.stars+' stars!','#ffdf60',170);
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
  if(power!=null)uiTween(fx.querySelector('b'),0,power,695,delay);
  const art=view.querySelector('.bodyArt');
  if(!calmUI())art.animate([{transform:'none'},{transform:'translateY(-1.15rem) scale(1.09)',filter:'brightness(1.7)'},{transform:'none'}],{duration:560,delay});
  setTimeout(()=>{
    if(!fx.isConnected)return;
    uiSpray(fx,50,51,24,h.stars===1&&label==='Hero unlocked!');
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
  const delay=calmUI()?0:540;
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


