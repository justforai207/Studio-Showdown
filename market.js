'use strict';
function shop(){
  const f=featured(G);
  const cards=CHESTS.map((s,i)=>`<div class="panel offer"><h3>${s}</h3>${item(32+i)}
  <div>${[4,6,20,40][i]} shards<small>${i===3?CAST[f].name:'Random hero'}</small></div>
  ${pill(i?num(CHEST_COST[i])+item(i===1?29:30):G.free?'Free':'Claimed','crate:'+i,'green',!i&&!G.free)}</div>`).join('');
  const goods=offers(G).map(([label,wallet,cost,fn,art],i)=>((wallet==='medals')===(V.tab===2))?
  `<div class="panel offer">${art<0?avatar(-art-1):item(art)}<strong>${label}</strong>${pill(num(cost)+(wallet==='medals'?' medals':item(wallet==='gems'?30:29)),'buy:'+i)}</div>`:'').join('');
  return screenHeader('Shop')+`<div class="market">${tabs(['Crates','General','Arena · '+G.medals],V.tab)}<div class="scroll keep"><div class="row"><span>${V.tab===0?'Spotlight · '+CAST[f].name:V.tab===1?'Supplies & badge materials':'Arena medals'}</span><span>Daily reset · ${clock()}</span></div>
    <div class="goods">${V.tab===0?cards:goods}</div></div></div>`;
}
function quests(){
  const weekly=V.tab===1,bag=weekly?G.weekly:G.daily;
  return screenHeader('Quests')+`<div class="market">${tabs(['Daily','Weekly'],V.tab)}<div class="scroll keep"><div class="row"><span>Rewards · ${weekly?'65 diamonds, 3,000 coins, 180 XP':'15 diamonds, 600 coins, 30 XP'}</span>${clock(weekly)}</div>
  ${QUESTS.map(([k,label,d,w],i)=>{
    const got=bag['got'+k],n=bag[k]||0,limit=weekly?w:d;
    return `<div class="row panel">${item(18+i)}<div class="flex">${label} · ${n}/${limit}${bar(n,limit)}</div>${pill(got?'Claimed':'Claim','claim:'+i,'green',got||n<limit)}</div>`;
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
   <h3>Progress</h3><p>Train in Summary. Equip six badges and promote to keep their bonuses and open the next wheel. Green unlocks the second skill. Upgrade skills using a token and coins. Studio tags never change stats.</p>
   <h3>Daily trips</h3><p>Supply Docks opens at level 8. The Cargo Barge gives XP cells, the Bullion Ferry coins and the Script Ship skill tokens. At level 20, climb 60 free Tower floors. Daily reset is 00:00 UTC. Weekly reset is Monday.</p>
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
  if(fanfare||V.page!=='shop')return;
  const pull=openCrate(G,i);
  if(!pull)return toast(i?'Not enough currency':'Daily crate already claimed');
  update();
  const {id,q,c,b}=pull,h=G.heroes[id],ready=!h.stars&&h.shards>=STARS[0];
  const spotlight=ready||q>=20;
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
      prize(TIERS[Math.floor(b/6)]+' '+BADGES[b%6],3,item(b),Math.floor(b/6))];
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
  const before=walletSnapshot(),weekly=V.tab===1;
  if(fanfare||!claim(G,i,weekly))return;
  update();
  const cards=[(weekly?65:15)+' diamonds',(weekly?3000:600)+' coins',(weekly?180:30)+' profile XP'].map(readPrize);
  showPrizes(QUESTS[i][1],cards,{before,kicker:weekly?'Weekly quest':'Daily quest'});
}


