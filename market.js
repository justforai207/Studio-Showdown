'use strict';
function shop(){
  const f=featured(G);
  const cards=CHESTS.map((s,i)=>`<div class="panel offer" style="gap:.22rem;padding:.44rem .18rem">
  <h3 style="font-size:.93rem">${s}</h3>${sprite('item',32+i,'item',3.85)}
  <div>${[4,6,20,40][i]} shards<small>${i===3?CAST[f].name:'Random hero'}</small></div>
  ${pill('3 badges · odds','badgeOdds:'+i,'small dark')}
  ${pill(i?num(CHEST_COST[i])+item(i===1?29:30):G.free?'Free':'Claimed','crate:'+i,'green',!i&&!G.free)}</div>`).join('');
  const goods=offers(G).map(([label,wallet,cost,fn,art],i)=>((wallet==='medals')===(V.tab===2))?
  `<div class="panel offer">${typeof art==='object'?badgeSprite(art.badge):art<0?avatar(-art-1):item(art)}<strong>${label}</strong>${pill(num(cost)+(wallet==='medals'?' medals':item(wallet==='gems'?30:29)),'buy:'+i)}</div>`:'').join('');
  return screenHeader('Shop')+`<div class="market">${tabs(['Crates','General','Arena · '+G.medals],V.tab)}<div class="scroll keep"><div class="row"><span>${V.tab===0?'Spotlight · '+CAST[f].name:V.tab===1?'Supplies & badge materials':'Arena medals'}</span>${pill('Badge book','badgeBook:0','small dark')}<span>Daily reset · ${clock()}</span></div>
    <div class="goods">${V.tab===0?cards:goods}</div></div></div>`;
}
function quests(){
  const weekly=V.tab===1,bag=weekly?G.weekly:G.daily;
  return screenHeader('Quests')+`<div class="market">${tabs(['Daily','Weekly'],V.tab)}<div class="scroll keep"><div class="row"><span>Rewards · ${weekly?'65 diamonds, 3,000 coins, 180 XP':'15 diamonds, 600 coins, 30 XP'}</span>${clock(weekly)}</div>
  ${QUESTS.map(([k,label,d,w],i)=>{
    const bonus=missionBadge(G,i,weekly);
    const got=bag['got'+k],n=bag[k]||0,limit=weekly?w:d;
    return `<div class="row panel">${badgeSprite(bonus.id)}<div class="flex">${label} · ${n}/${limit}<small>+${bonus.qty} ${badgeName(bonus.id)}</small>${bar(n,limit)}</div>${pill(got?'Claimed':'Claim','claim:'+i,'green',got||n<limit)}</div>`;
  }).join('')}</div></div>`;
}
function profile(){
  return screenHeader('Profile')+`<div class="split"><aside class="league scroll">${face(G.heroes[G.party[0]])}<h2>${safe(G.name)}</h2>Level ${G.level} · ${num(G.xp)}/${num(profileXPToNext(G.level))} XP
   ${bar(G.xp,profileXPToNext(G.level))}${pill('Rename','rename','small')}<p class="mint" id="cacheState"></p></aside><section class="scroll keep">
   <div class="panel"><div class="row"><h3>Device save</h3>${pill('Export','backup')}${pill('Import','restore','dark')}</div><p>Saved in this browser. Export a backup before clearing site data, moving between Spck and Pages or changing phones.</p></div>
   <div class="row panel">${pill('Sound · '+(G.sound?'On':'Off'),'sound','small')}${pill('Full screen','full','small')}${pill('Field guide','guide','small')}${pill('Refresh files','refreshFiles','small')}</div>
   <div class="panel">${G.heroes.filter(h=>h.stars).length}/60 heroes · ${G.normal.filter(Boolean).length}/105 Normal · ${G.elite.filter(Boolean).length}/105 Elite<p>Offline world · 3,000 simulated rivals · 150 clans</p></div>
   ${G.news.map(s=>`<div class="panel">${safe(s)}</div>`).join('')}</section></div>`;
}
function guide(){
  popup('Field guide',`<h3>First take</h3><p>Tap Campaign, select 1–1 and fight with your five starters. Three-star clears unlock quick fights. Each stage shows a hero shard and a badge material. Elite unlocks per Normal clear.</p>
   <h3>Battle</h3><p>Your squad attacks automatically. When the gold bar fills, tap a portrait to queue an ultimate. Auto does this for you. Tanks stand in front and supports take the back. Win with five, three to four, or fewer survivors to earn three, two or one stars.</p>
   <h3>Progress</h3><p>Train in Summary. Equip the six badges in your hero’s wheel to promote. Tap a slot for its ingredients. Green and higher ranks consume extra lower-colour materials. Equipped gear stays on the hero. Use Shop → Badge book to find all sources in Campaign. Green unlocks the second skill. Upgrade skills using a token and coins. Studio tags never change stats.</p>
   <h3>Daily trips</h3><p>Supply Docks opens at level 8. The Cargo Barge gives XP cells, the Bullion Ferry coins and the Script Ship skill tokens. All three ships also award badges. The drop bands improve at levels 20, 35 and 50. At level 20, climb 60 free Tower floors with guaranteed badge drops. Arena, Clan War and Raid wins also earn badges. Daily reset is 00:00 UTC. Weekly reset is Monday.</p>
   <h3>Enemy files</h3>${FOES.map((s,i)=>`<div class="panel row">${sprite('foe',i,'runeIcon')}<b>${s}</b> ${i<5?'Minion':i<10?'Elite':'Boss'} · ${enemy(i,1).effects[1]}</div>`).join('')}`);
}
Object.assign(A,{shop:i=>go('shop',{tab:+i||0}),quests:()=>go('quests'),profile:()=>go('profile'),guide,backup,restore,
 refreshFiles:async()=>{
   if(!navigator.serviceWorker?.controller)return toast('Open the installed game online and try again');
   if(!confirm('Download the current game files and restart? Your profile stays on this device.'))return;
   save();if(!storageOK)return toast('Export your save before refreshing');
   toast('Downloading game files…');
   const channel=new MessageChannel();
   const handle=setTimeout(()=>{channel.port1.close();toast('Update timed out. Try again online.')},45000);
   channel.port1.onmessage=event=>{
     clearTimeout(handle);channel.port1.close();
     if(event.data==='updated')location.reload();
     else toast('Could not update. Your installed files are still available.');
   };
   navigator.serviceWorker.controller.postMessage('refresh',[channel.port2]);
 },
 sound:()=>{G.sound=!G.sound;update()},
 full:async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else{await document.documentElement.requestFullscreen();await screen.orientation?.lock?.('landscape').catch(()=>{})}}catch{toast('Full screen unavailable in this preview')}},
 rename:()=>{const s=prompt('Director name',G.name)?.trim().slice(0,16);if(s){G.name=s;update()}},
 claim:i=>questRewards(+i),
 buy:i=>{if(buy(G,+i))update('Purchased · '+offers(G)[i][0]);else toast('Not enough '+offers(G)[i][1])},
 crate:i=>openStage(+i)
});
// A crate is paid for exactly once, before any skippable animation.
function openStage(i){
  if(modal.firstChild||V.page!=='shop')return;
  const pull=openCrate(G,i);
  if(!pull)return toast(i?'Not enough currency':'Daily crate already claimed');
  update();
  const {id,q,c,b}=pull,h=G.heroes[id],ready=!h.stars&&h.shards>=STARS[0];
  const spotlight=ready||q>=20;
  if(typeof showPrizes!=='function'){
    popup(CHESTS[i],`<div class="row panel pull">${avatar(id)}<div>${CAST[id].name}<small>+${q} shards</small></div>
      ${item(c+24)} ×2</div><div class="row panel">${badgeSprite(b)} <span class="flex">${badgeName(b)}</span>×3</div>
      ${pill('View hero','hero:'+id,'green')}`);
    return;
  }
  const stage=document.createElement('div');
  stage.className='prizeStage crateShow';
  stage.style.setProperty('--tone',prizeTints[[1,2,4,3][i]]);
  stage.innerHTML=`<div class="prizeRays"></div><div class="crateHalo"></div>
    <div class="crateDrop"><div class="crateBox"><div class="crateLid">${item(32+i)}</div><div class="crateBase">${item(32+i)}</div></div></div>
    <div class="crateFlash"></div><h2>${CHESTS[i]}</h2>${pill('Skip','collect','small dark')}`;
  modal.replaceChildren(stage);
  const opening=fanfare={stage,skip:reveal};
  function reveal(){
    if(fanfare!==opening)return;
    const spot=spotlight?`<div class="castSpot">${avatar(id,true)}<div><small>${ready?'Hero unlock ready':'Rare shard pull'}</small>
      <h3>${CAST[id].name}</h3><b>+${q} shards · ${h.shards} owned</b></div></div>`:'';
    const alt=ready?pill('Unlock · '+STARS[0]+' shards','collect:unlock'):pill('View hero','collect:hero','dark');
    const cards=[prize(CAST[id].name+' shards',q,avatar(id),spotlight?4:2),prize(CELLS[c],2,item(24+c),c),
      prize(BADGES[b],3,badgeSprite(b),badgeTier(b))];
    showPrizes(CHESTS[i],cards,{id,stage,tier:[1,2,4,3][i],kicker:'Crate opened',spot,alt});
  }
  if(calmUI())return reveal();
  setTimeout(()=>{if(fanfare===opening)blip(143,.17,.05,'triangle')},340);
  setTimeout(()=>{
    if(fanfare!==opening)return;
    blip(490,.3,.05,'triangle');uiSpray(stage,50,49,42);
  },1270);
  setTimeout(reveal,1690);
}
function questRewards(i){
  const weekly=V.tab===1,drop=missionBadge(G,i,weekly);
  const before=typeof walletSnapshot==='function'?walletSnapshot():null;
  if(modal.firstChild||!claim(G,i,weekly))return;
  update();
  if(!before)return popup('Rewards claimed',`<div class="row panel">${badgeSprite(drop.id)}
    <div class="flex">${badgeName(drop.id)} ×${drop.qty}<small>${weekly?'65 diamonds · 3,000 coins · 180 XP':'15 diamonds · 600 coins · 30 XP'}</small></div></div>${pill('Continue','close','green')}`);
  const cards=[(weekly?65:15)+' diamonds',(weekly?3000:600)+' coins',(weekly?180:30)+' profile XP'].map(readPrize);
  cards.push(prize(BADGES[drop.id],drop.qty,badgeSprite(drop.id),badgeTier(drop.id)));
  showPrizes(QUESTS[i][1],cards,{before,kicker:weekly?'Weekly quest':'Daily quest'});
}


// V1 routes the sheet and the equip handlers through global functions in
// earlier scripts. Adapt just those entry points so existing animation,
// saving, promotion, navigation and skill handlers stay in control.
const badgeColour=id=>['#ceddee','#64f299','#68caff','#e5a2ff'][badgeTier(id)];
function badgeWheel(h){
  const ids=CAST[h.id].badgeIds[h.rank];
  const ready=ids.filter((_,s)=>canCraftBadge(G,h,s)).length;
  const worn=ids.filter((_,s)=>h.bits&(1<<s)).length;
  return `<div class="itemsLayout"><div class="wheel">${ids.map((id,s)=>{
    const a=s*Math.PI/3,active=h.bits&(1<<s),ok=canCraftBadge(G,h,s);
    const state=active?'Equipped':ok?'Ready':'Needs materials';
    const mark=active?icon('check'):ok?'<b class="ico" style="line-height:1.2">+</b>':'';
    return `<button data-do="badge:${s}" title="${BADGES[id]}" aria-label="${BADGES[id]} · ${state}"
      class="wheelBtn ${active?'worn':ok?'ready':''}" style="top:${50-36*Math.cos(a)}%;left:${50+36*Math.sin(a)}%;${active||ok?'':'filter:brightness(.8)'}">
      ${badgeIcon(h.rank,s,h.id)}${mark}</button>`;
  }).join('')}<b>${worn}/6</b></div>
  <div style="flex:1;min-width:0"><h3 style="color:${COLORS[h.rank]}">${TIERS[h.rank]}</h3>
  <small style="margin:.34rem 0">${ready?ready+' ready · ':''}Tap a badge to find parts</small>
  ${pill('Equip all','allBadges','',!ready)}
  ${pill(h.rank===5?'Launch cap':'Promote','promote','green',!h.stars||h.rank===5||worn!==6)}
  ${pill('Badge book','badgeBook:'+BADGE_RANK[h.rank],'small dark')}</div></div>`;
}
function showRecipe(s){
  const h=G.heroes[V.id],id=CAST[h.id].badgeIds[h.rank][s];
  const plan=CAST[h.id].recipes[h.rank][s],worn=h.bits&(1<<s),ok=canCraftBadge(G,h,s);
  const bonus=badgeGains(CAST[h.id].role,h.rank,s).map((n,i)=>n?'+'+n+' '+['HP','ATK','DEF','SPD'][i]:'').filter(Boolean).join(' · ');
  const rows=plan.map(([part,need])=>{
    const have=badgeCount(G,part),n=badgeStages[part][0];
    return `<div class="row panel" style="padding:.4rem .65rem">
      ${badgeSprite(part)}<div class="flex">${BADGES[part]}<small style="color:${badgeColour(part)}">${BADGE_TIERS[badgeTier(part)]}</small></div>
      <b class="${have>=need?'mint':'gold'}">${num(have)} / ${need}</b>
      ${pill('Find '+nodeName(n),'find:'+n,'small')}</div>`;
  }).join('');
  popup(BADGES[id],`<div class="row" style="margin-bottom:.55rem"><h3 class="mint">${bonus}</h3>
    <span style="color:${badgeColour(id)}">${TIERS[h.rank]} · ${CAST[h.id].name}</span></div>
    ${rows}${pill(worn?'Equipped':plan.length>1?'Craft & equip':'Equip','equip:'+s,'green',!ok)}`);
}
function badgeBook(tier){
  const cells=BADGES.slice(tier*12,tier*12+12).map((label,i)=>{
    const id=tier*12+i;
    return `<button data-do="badgeInfo:${id}" class="panel" style="margin:0;padding:.23rem .08rem;line-height:1.04">
      ${badgeSprite(id)} <b style="vertical-align:middle;color:${badgeColour(id)}">×${num(badgeCount(G,id))}</b><small>${label}</small></button>`;
  }).join('');
  popup('Badge book',tabs(BADGE_TIERS,tier,'badgeBook')+
    `<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.35rem;margin-top:.5rem">${cells}</div>`);
}
function badgeInfo(id){
  const tier=badgeTier(id);
  const links=badgeStages[id].map(n=>pill(nodeName(n)+(G.normal[n]?' ★':'') ,'find:'+n,'small')).join('');
  const need=G.heroes.filter(h=>h.stars&&CAST[h.id].recipes[h.rank].some((plan,s)=>
    !(h.bits&(1<<s))&&plan.some(([p])=>p===id)));
  popup(BADGES[id],`<div class="row panel">${badgeSprite(id)}<div class="flex">
    <h3 style="color:${badgeColour(id)}">${BADGE_TIERS[tier]} · ${num(badgeCount(G,id))} owned</h3>
    <small>Normal and Elite · ★ Normal cleared</small></div></div>
    <div class="row">${links}</div><p>Used by ${need.length?need.map(h=>CAST[h.id].name).join(', '):'no current unfinished wheels'}.</p>
    ${pill('Back to badges','badgeBook:'+tier,'dark')}`);
}
function badgeStage(n){
  const elite=V.elite,m={type:'campaign',n,elite},s=G[gridKey(m)][n],grid=unlocked(G,n,elite);
  const shard=CAST[shardAt(n)],id=badgeAt(n),ch=chapterOf(n);
  V.focus=n;
  const desc=!grid?(elite?'Clear this stage on Normal first.':'Clear the previous Normal stage first.'):
    n===104?'Final boss rush · Three encounters':n%15===14?'Chapter boss · '+FOES[BOSS_IDS[ch]]:n%5===4?'Mini-boss wave':'Three waves · Keep all five heroes alive for 3 stars.';
  popup((elite?'Elite ':'Normal ')+nodeName(n),`<div class="row"><h3>${CHAPTERS[ch]}</h3><span class="gold">${stars(s)}${'☆'.repeat(3-s)}</span></div>
    <div class="arc"><b>${STUDIO_ARCS[ch]}</b> · ${STORIES[ch]}</div>
    <div class="row panel">${avatar(shard.id)}<span class="flex">${shard.name}<small>${elite?s?4:8:s?1:3} shards</small></span>
    ${badgeSprite(id)}<span class="flex">${BADGES[id]}<small style="color:${badgeColour(id)}">${BADGE_TIERS[badgeTier(id)]} ×${stageQuantity(n,!s,elite)} · ${badgeCount(G,id)} owned</small></span></div>
    <p>${desc}</p><div class="row">${pill('Quick fight '+item(31)+costOf(m),'quick:'+n,'',s!==3)}${pill('Choose squad','choose:campaign:'+n,'green',!grid)}</div>`);
}
function badgeOdds(k){
  popup(CHESTS[k],`<p>Three copies of one badge per chest. Each of the 12 badges in a colour has the same chance within that colour.</p>`+
    BADGE_ODDS[k].map((p,t)=>`<div class="panel row" style="padding:.35rem .55rem">${badgeSprite(12*t)}<span class="flex">${BADGE_TIERS[t]}</span><b>${p}%</b>${pill('Browse','badgeBook:'+t,'small')}</div>`).join(''));
}
function badgeReward(text){
  const split=text.indexOf(' '),qty=Number(text.slice(0,split));
  if(!Number.isInteger(qty)||qty<=0)return null;
  const id=BADGES.findIndex((_,i)=>badgeName(i)===text.slice(split+1));
  return id<0?null:{id,qty};
}
function installBadgeUI(){
  if(migrateBadges(G))save();
  itemsView=badgeWheel;
  badge=showRecipe;
  equip=(h,s)=>equipBadge(G,h,s);
  A.badge=s=>showRecipe(+s);
  A.allBadges=()=>{
    const slots=[0,1,2,3,4,5];
    if(typeof badgeAction==='function')return badgeAction(slots);
    const n=slots.filter(s=>equip(G.heroes[V.id],s)).length;
    update(n?n+' equipped':'Tap a badge to find materials');
  };
  A.badgeBook=t=>badgeBook(+t);
  A.badgeInfo=i=>badgeInfo(+i);
  A.badgeOdds=k=>badgeOdds(+k);
  // missions.js loads after this file. Bind the stage preview once its
  // actions have been registered, without rewriting the map or fight flow.
  const bindPreview=()=>{A.stage=n=>badgeStage(+n)};
  if(document.readyState==='complete')bindPreview();
  else document.addEventListener('DOMContentLoaded',bindPreview,{once:true});
  if(typeof readPrize==='function'){
    const originalPrize=readPrize;
    readPrize=text=>{
      const drop=badgeReward(text);
      return drop?prize(BADGES[drop.id],drop.qty,badgeSprite(drop.id),badgeTier(drop.id)):originalPrize(text);
    };
  }else{
    const originalPopup=popup;
    popup=(title,body,closable)=>{
      originalPopup(title,body,closable);
      for(const el of modal.querySelectorAll('.loot span')){
        const drop=badgeReward(el.textContent);
        if(drop)el.insertAdjacentHTML('afterbegin',badgeSprite(drop.id)+' ');
      }
    };
  }
}
installBadgeUI();

