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
   <div><div class="gold">${stars(h.stars)||'LOCKED'}</div><h2>${c.name}</h2>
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
 star:()=>{if(starUp(G.heroes[V.id]))update('★ '+CAST[V.id].name+' · '+G.heroes[V.id].stars+' stars')},
 feed:i=>{const h=G.heroes[V.id],l=h.level;if(feed(h,+i))update(h.level>l?'Level up! · '+h.level:CELLS[i]+' · +'+CELL_XP[i]+' XP');else toast('Need more coins or cells')},
 badge:i=>badge(+i),equip:i=>{if(equip(G.heroes[V.id],+i)){closePopup();update('Badge equipped')}},
 allBadges:()=>{const n=BADGES.filter((_,i)=>equip(G.heroes[V.id],i)).length;update(n?n+' equipped':'Tap a badge to find materials')},
 promote:()=>{if(promote(G.heroes[V.id]))update('Promoted to '+TIERS[G.heroes[V.id].rank])},
 levelMove:i=>{if(levelMove(G.heroes[V.id],+i))update('Skill upgraded');else toast('Need more coins or tokens')}
});
