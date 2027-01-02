'use strict';
const app=document.querySelector('#app'),modal=document.querySelector('#modal');
const A={},stack=[];
let V={page:'home'},timer,cityScroll=0;
const num=n=>n.toLocaleString('en-US');
const stars=n=>'★'.repeat(n);
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pad=n=>String(n).padStart(2,'0');
const bar=(n,max,cl='')=>`<div class="bar ${cl}"><b style="width:${clamp(n/max*100,0,100)}%"></b></div>`;
const btn=(label,key,cl='',disabled=false)=>`<button class="${cl}" data-do="${key}" ${disabled?'disabled':''}>${label}</button>`;
const pill=(label,key,cl='',disabled=false)=>btn(label,key,'pill '+cl,disabled);
const icons={
 back:'M20 12H4m7-7-7 7 7 7',close:'M5 5l14 14M5 19 19 5',menu:'M3 5h18M3 12h18M3 19h18',
 next:'M9 4l8 8-8 8',prev:'M15 4l-8 8 8 8',pause:'M8 5v14M16 5v14',
 team:'M3 20v-2a6 6 0 0 1 12 0v2M9 10a3.6 3.6 0 1 0 0-7.2A3.6 3.6 0 1 0 9 10M16 4a3 3 0 0 1 0 6M18 13q4 1 4 7',
 quests:'M7 5H4v16h16V5h-3M9 3h6v4H9zM8 14l3 3 5-6',
 lock:'M6 10h12v10H6z M8 10V7a4 4 0 1 1 8 0v3',
 clock:'M12 3a9 9 0 1 0 .01 0M12 7v5l4 2',home:'M2 11l10-8 10 8M5 10v11h14V10',
 check:'M4 12l5 5L21 5',play:'M6 3l14 9-14 9z',help:'M12 3a9 9 0 1 0 .01 0M9 9a3 3 0 1 1 4 2.84L12 14M12 17v.15'
};
const icon=k=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.6"/></svg>`;
function toast(s){
  const el=document.querySelector('#toast');el.textContent=s;el.classList.add('show');
  clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('show'),2200);
}
function popup(title,body,closable=true){
  // Keep the existing guide in sync without changing shop or chest code.
  if(title==='Field guide'){
    body=body.replace('Three-star clears unlock quick fights.',
      'Normal costs 3 stamina. Next opens your lineup. Three stars unlock Raid for the same cost as Battle. Every win rolls 2–4 badges from the displayed pool.')
      .replace('including quick fights. Each stage gets three attempts at 00:00 UTC and one optional 10-diamond refresh per day after the three are used.',
      'including raids. Each Elite stage has three shared attempts per day, resetting at 00:00 UTC.')
      .replace('The drop bands improve at levels 20, 35 and 50.',
      'Each ship has seven tiers and three tries per UTC day. Win once to raid that tier and unlock the next. Raids, losses and retreats use one try each. Skill Points go to your skill tokens.');
  }
  if(body.includes('class="loot"')&&battlePrizes(title,body))return;
  // Failed attacks have no per-battle loot. Give a final, useful status
  // here instead of offering a rematch on an already spent war ticket.
  if(V.m?.type==='war'&&body.includes('class="results"')){
    const results=document.createElement('template'),hit=V.m.result;
    results.innerHTML=body;
    results.content.querySelector('[data-do="editSquad"]')?.remove();
    const note=results.content.querySelector('p');
    if(note)note.textContent=hit?num(hit.damage)+' damage · '+num(hit.hp)+' HP left · Daily attack used':
      'The attack phase ended. Return to Clan Wars for the result.';
    preFight=null;
    body=results.innerHTML;
  }
  modal.innerHTML=`<div class="veil"><article class="dialog"><div class="row"><h2>${title}</h2>${closable?btn(icon('close'),'close','round'):''}</div><div class="dialogbody scroll">${body}</div></article></div>`;
}
function closePopup(){fanfare=null;modal.innerHTML=''}
function currency(id,n,key){return btn(item(id)+`<span>${n}</span><b>+</b>`,key,'currency')}
function money(){
  return `<div class="money">${currency(30,num(G.gems),'shop:1')}${currency(29,num(G.coins),'shop:1')}${currency(31,`<span id="stam">${G.stamina}/${staminaCap(G)}</span>`,'stamina')}</div>`;
}
function screenHeader(title='',right=''){
  return `<header>${btn(icon('back'),'back','round')}<h1>${title}</h1>${right||money()}${btn(icon('menu'),'menu','round')}</header>`;
}
function tabs(labels,active,key='tab'){
  return `<nav class="tabs">${labels.map((s,i)=>btn(s,key+':'+i,active===i?'active':'')).join('')}</nav>`;
}
function go(page,data={}){
  closePopup();
  const scroll=app.querySelector('.keep');if(scroll)V.scroll=scroll.scrollTop;
  if(page==='home')stack.length=0;else stack.push(V);
  V={page,tab:0,...data};render();
}
function back(){
  if(fanfare){if(!fanfare.busy)A.collect();return}
  if(modal.querySelector('.profileBack')){A.profileBack();return}
  if(app.classList.contains('combat')&&modal.innerHTML){A.done();return}
  if(modal.innerHTML){closePopup();return}
  V=stack.pop()||{page:'home'};render();
}
function render(keep=false){
  const y=keep?app.querySelector('.keep')?.scrollTop:V.scroll;
  app.className=V.page;
  if(['clan','browse','leaders','warLog'].includes(V.page)){
    const rev=G.social.revision;
    advanceClans(G);
    if(G.social.revision!==rev)save();
  }
  const html=views[V.page]();
  app.innerHTML=V.page==='shop'&&V.tab===2?html.replaceAll(' medals',' tokens'):
    V.page==='profile'?html.replace('150 clans',G.social.clubs.length+' clans'):html;
  const scroll=app.querySelector('.keep');if(scroll&&y)scroll.scrollTop=y;
  if(V.page==='home'){
    const c=app.querySelector('.city');
    c.scrollLeft=cityScroll;c.onscroll=()=>cityScroll=c.scrollLeft;
  }
  if(V.page==='map'){markEliteNodes();centerStage()}
  if(V.page==='arena'&&V.tab===0&&!y&&!keep)app.querySelector('.mine')?.scrollIntoView({block:'center'});
  refreshClocks();
}
function update(msg){
  save();render(true);if(msg)toast(msg);
}
function clockText(ms){
  const n=Math.max(0,Math.floor(ms/1000)),h=Math.floor(n/3600);
  return (h>23?Math.floor(h/24)+'d ':'')+pad(h%24)+':'+pad(Math.floor(n/60)%60)+':'+pad(n%60);
}
function refreshClocks(){
  const now=Date.now();
  document.querySelectorAll('[data-until]').forEach(e=>e.textContent=clockText(+e.dataset.until-now));
  const el=document.querySelector('#stam');if(el)el.textContent=G.stamina+'/'+staminaCap(G);
  if(V.page==='home'&&app.classList.contains('home'))refreshPips();
  updateCampaignControls();
  refreshDockControls(now);
  if(typeof refreshArenaClocks==='function')refreshArenaClocks(now);
  if(typeof refreshWarClock==='function')refreshWarClock(now);
  checkSettlements();
  const cache=document.querySelector('#cacheState');
  if(cache)cache.textContent=navigator.serviceWorker?.controller||document.body.dataset.offline==='ready'?'Offline ready':location.protocol==='file:'?'File preview · use Pages for offline install':document.body.dataset.offline==='failed'?'Cache unavailable':'Installing offline files…';
}
function clock(weekly=false){return `<span class="timer" data-until="${(weekly?G.week*7+4:G.day+1)*86400000}"></span>`}
const monumentArt='<img src="./assets/leaderboard_monument.webp" alt="" draggable="false">';
function home(){
  const stops=[['Campaign','map',12,47],['Arena','arena',21,72],['Crates & Shop','shop:0',36,50],['Supply Docks','docks',51,72,8],['Studio Tower','tower',63,43,20],['Boss Raids','raid',77,71],['Clan Hub','clan',89,44]];
  return `<div class="city"><div class="panorama">${cityAir()}${stops.map(([label,to,x,y,level])=>`<button data-do="${to}" style="left:${x}%;top:${y}%" class="landmark ${to==='map'?'mainPin':''}"><span>${label}${level>G.level?' '+icon('lock'):''}</span>${level>G.level?'<small>LV '+level+'</small>':''}</button>`).join('')}
  <button class="landmark monument" data-do="leaders">${monumentArt}<span>Leaderboards</span></button></div></div>
  <header class="hubhead"><div class="brand"><img src="./assets/icon-512.webp">Studio<br>Showdown</div>${money()}${btn(icon('menu'),'menu','round')}</header>
  <div class="hubfoot">${btn(avatar(G.party[0])+`<span>${safe(G.name)}<small>LV ${G.level}</small>${bar(G.xp,profileXPToNext(G.level))}</span>`,'profile','profileTag')}
  <div class="docknav">${btn(icon('team')+' Heroes','roster','navHero')}${btn(icon('quests')+' Quests','quests','navHero')}${btn(item(32)+' Crates','shop:0','navHero')}${btn(monumentArt+' Leaderboards','leaders','navHero rankNav')}</div></div>
  ${btn(icon('next'),'pan','pan')}`;
}
function menu(){
  const entries=[['City','home'],['Heroes','roster'],['Campaign','map'],['Arena','arena'],['Shop','shop:0'],['Supply Docks','docks'],['Studio Tower','tower'],['Boss Raids','raid'],['Clan Hub','clan'],['Leaderboards','leaders'],['Quests','quests'],['Profile','profile'],['Endless Waves','endless']];
  popup('Studio Showdown',`<div class="menuGrid">${entries.map(([s,k])=>pill(s,k)).join('')}</div>`);
}
Object.assign(A,{close:closePopup,back,home:()=>go('home'),menu,pan:()=>{const el=app.querySelector('.city');el.scrollTo({left:el.scrollLeft>=el.scrollWidth-el.clientWidth-5?0:el.scrollLeft+el.clientWidth*.64,behavior:'smooth'})},
 tab:i=>{V.tab=+i;V.scroll=0;render()},
 stamina:()=>popup('Stamina',`<p>${G.stamina} / ${staminaCap(G)} · Recover 1 every 4 minutes, even while away.</p>${pill('Refill 60 · 30 '+item(30),'refill','green')}`),
 refill:()=>{if(!buy(G,0))return toast('Need 30 diamonds');closePopup();update('Stamina +60')},
 endless:()=>popup('Endless Waves',`<div class="runes">${RUNES.map((_,i)=>sprite('rune',i)).join('')}</div><p>Coming after launch. Survive escalating waves for coloured Runes, coins and XP. Runes cannot drop or be equipped in V1.</p>`)
});

// Keep a pinned card outside the list scroller. A pinned result never
// consumes a place in the top 100 players or top 50 clans.
function boardRow(row,guilds){
  const {id,rank,own,score}=row;
  const c=G.social.clubs[guilds?id:guildByPlayer(G,id)];
  const label=guilds?guildName(c):clanWho(id);
  const level=guilds?clanLevel(c):own?G.level:G.people[id][2];
  const subtitle=guilds?'Lv '+level+' · '+clubCount(c)+'/20 members':'Profile Lv '+level;
  const badge=guilds?warBadge(c):c?clanCrest(c.crest)+'<span>'+guildName(c)+'</span>':'Free agent';
  const art=guilds?clanCrest(c.crest):guildAvatar(id);
  const status=own?'<b class="boardYou">'+(guilds?'Your clan':'You')+'</b>':'';
  const medal=rank<=3?' medal'+rank:'';
  return btn(`<span class="boardPlace"><b>#${rank}</b></span>${art}
    <span class="boardIdentity"><span><strong>${label}</strong>${status}</span><small>${subtitle}</small></span>
    <span class="boardClub">${badge}</span>
    <strong class="boardValue">${num(score)}</strong>${icon('next')}`,
    (guilds?'profileClan:':'member:')+id,'boardRow'+medal+(own?' boardOwn':''));
}
function leaderboards(){
  const guilds=V.tab===2;
  const {top,pinned,count,limit}=globalStandings(G,V.tab);
  const totals=`<span class="boardCount">Top ${limit} <span>of ${num(count)} ${guilds?'clans':'players'}</span></span>`;
  return screenHeader(monumentArt+'Leaderboards',totals+pill('Find clans','browseClans','small dark'))+
    `<section class="globalBoard">
      ${tabs(['Best Team Power','Total Roster Power','Clan Power'],V.tab)}
      ${pinned?'<div class="boardPin">'+boardRow(pinned,guilds)+'</div>':''}
      <div class="scroll keep boardList">${top.map(row=>boardRow(row,guilds)).join('')}</div>
    </section>`;
}
// Populate the in-memory scores during spare frames on the initial city
// screen. Opening a table early still calculates any remaining rivals.
function warmStandings(){
  if(!window.requestIdleCallback)return;
  const world=G;
  let i=0;
  function batch(deadline){
    if(world!==G||V.page!=='home'||document.hidden)return;
    const stop=performance.now()+4;
    while(i<world.people.length&&deadline.timeRemaining()>1&&performance.now()<stop)
      playerPower(world,i++);
    if(i<world.people.length)window.requestIdleCallback(batch);
  }
  window.requestIdleCallback(batch);
}

// Presentation only. The economy has already granted and saved every prize.
const calmUI=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const prizeTints=['#95d6ff','#58f7b1','#4dabff','#ce85ff','#ffd05f'];
const walletSnapshot=()=>({coins:G.coins,gems:G.gems,xp:G.xp,level:G.level,medals:G.medals,clanCoins:G.clanCoins});
let fanfare=null,preFight=null;
document.addEventListener('click',e=>{
  const key=e.target.closest('button[data-do]')?.dataset.do;
  if(key==='fight'||key?.startsWith('quick:'))preFight=walletSnapshot();
},true);

function uiTween(el,from,to,ms=520,delay=0,format=num){
  const start=performance.now()+delay;
  function frame(now){
    if(!el.isConnected)return;
    const p=calmUI()?1:clamp((now-start)/ms,0,1);
    el.textContent=format(Math.round(from+(to-from)*(1-(1-p)**3)));
    if(p<1)requestAnimationFrame(frame);
  }
  frame(performance.now());
}
function uiSpray(parent,x,y,n=20,fall=false){
  if(calmUI())return;
  const rect=parent.getBoundingClientRect();
  for(let i=0;i<n;i++){
    const dot=document.createElement('i'),a=i*2.4,d=(.18+.24*(i%7)/6)*rect.height;
    dot.className='uiSpark'+(fall?' ribbon':'');
    dot.style.cssText=`left:${x}%;top:${y}%;background:${prizeTints[i%5]}`;
    parent.append(dot);
    const dx=fall?(i*71%101-50)*rect.width/100:Math.cos(a)*d;
    const dy=fall?rect.height*(.78+(i%5)/12):Math.sin(a)*d;
    const spin=i%2?435:-320;
    const fx=dot.animate([{transform:'scale(.36)',opacity:0},
      {opacity:1,offset:.13},
      {transform:`translate(${dx*.7}px,${fall?-rect.height*.24:dy*.65}px) rotate(${spin/2}deg)`,opacity:1,offset:.42},
      {transform:`translate(${dx}px,${dy}px) rotate(${spin}deg) scale(.55)`,opacity:0}],
      {duration:(fall?1130:515)+i%7*36,delay:i%6*19,fill:'both',easing:fall?'linear':'ease-out'});
    fx.onfinish=()=>dot.remove();
  }
}
function prize(label,q,art,tier=0,wallet=''){
  return {label,q,art,tier,wallet};
}
// Keep Arena currency visually separate from crafting badges.
const arenaToken=`<svg class="item arenaToken" viewBox="0 0 64 64" role="img" aria-label="Arena Tokens">
  <circle cx="32" cy="32" r="30" fill="#3662ad" stroke="#06365a" stroke-width="3"/>
  <circle cx="32" cy="30" r="28" fill="#1fdfff" stroke="#b8faff" stroke-width="2"/>
  <circle cx="32" cy="30" r="22" fill="#234095" stroke="#159dbf" stroke-width="2"/>
  <path fill="#9ee9ff" stroke="#51afff" d="M17 19h30v14L32 47 17 33Z"/>
  <path fill="#362d85" d="M20 22h24v10L32 43 20 32Z"/>
  <path fill="#ffcd50" stroke="#fff294" stroke-width="1.5" d="m32 16 4.6 9.4L47 27l-7.5 7.3 1.8 10.4-9.3-5-9.3 5 1.8-10.4L17 27l10.4-1.6Z"/>
  <path fill="#fff" d="m13 6 2 6 7 2-7 2-2 7-2-7-7-2 7-2Z"/></svg>`;
const xpChip='<i class="xpChip">XP</i>';
function readPrize(text){
  const match=text.match(/^([+−-]?[\d,]+)\s+(?:×\s*)?(.+)$/);
  if(!match)return prize(text,'',item(5));
  const q=Number(match[1].replaceAll(',','').replace('−','-')),label=match[2];
  const known={
    coins:['Coins',item(29),1,'coins'],diamonds:['Diamonds',item(30),4,'gems'],
    'profile XP':['Profile XP',xpChip,2,'xp'],'XP each':['XP per hero',icon('team'),1],
    'skill tokens':['Skill tokens',item(4),2],'skill points':['Skill Points',item(4),2],rating:['Rating',item(17),3],
    medals:['Arena Tokens',arenaToken,4,'medals'],'war points':['War points',item(23),3],
    stamina:['Stamina',item(31),1]
  };
  if(known[label]){
    const [name,art,tier,key]=known[label];return prize(name,q,art,tier,key);
  }
  const cell=CELLS.indexOf(label);
  if(cell>=0)return prize(label,q,item(24+cell),cell);
  const hero=CAST.find(c=>label===c.name+' shards');
  if(hero)return prize(label,q,avatar(hero.id),q>=20?4:3);
  for(let i=0;i<24;i++){
    const rank=Math.floor(i/6);
    if(label===TIERS[rank]+' '+BADGES[i%6]+(rank===3?' pieces':''))return prize(label,q,item(i),rank);
  }
  return prize(label,q,item(5));
}
function battlePrizes(title,body){
  // Both quick fights and live results supply the same loot list. Preserve the
  // original damage summary and navigation buttons, including Next floor.
  const tmp=document.createElement('template');tmp.innerHTML=body;
  const loot=tmp.content.querySelector('.loot'),stats=tmp.content.querySelector('.results');
  if(!loot?.children.length)return false;
  const cards=Array.from(loot.children,el=>readPrize(el.textContent));
  if(!cards.some(c=>c.q>0))return false;
  if(V.m?.type==='war')tmp.content.querySelector('[data-do="editSquad"]')?.remove();
  const actions=Array.from(tmp.content.querySelectorAll('button[data-do]'),el=>el.outerHTML).join('');
  const duel=V.m?.type==='arena'?V.m.result:null;
  const hit=V.m?.type==='war'?V.m.result:null;
  const kicker=hit?'War · '+num(hit.damage)+' DMG · '+(hit.hp?Math.ceil(hit.hp*100/hit.max)+'% HP':'Cleared'):duel?'Arena · #'+duel.before+' → #'+duel.after:'';
  const dock=validDock(V.m)?titleFor(V.m)+' · Raid ready':'';
  showPrizes(title,cards,{before:preFight,kicker:dock||kicker,summary:stats?.outerHTML||'',actions,quick:!stats});
  preFight=null;return true;
}
function walletToken(key){
  return key==='xp'?xpChip:key==='medals'?arenaToken:key==='clanCoins'?guildCoin:item({coins:29,gems:30}[key]);
}
function walletBar(before,cards){
  const keys=['gems','coins','xp'];
  if(cards.some(c=>c.wallet==='medals'))keys.push('medals');
  if(cards.some(c=>c.wallet==='clanCoins'))keys.push('clanCoins');
  return `<div class="prizeWallet">${keys.map(k=>`<span data-bank="${k}">${walletToken(k)}
    ${k==='xp'?`<small>Lv ${before.level}</small>`:''}<b>${num(before[k])}</b></span>`).join('')}</div>`;
}
function prizeCard(c,i){
  const amount=typeof c.q==='number'?(c.q>0?'+':'')+num(c.q):c.q;
  return `<div class="prizeCard" data-reward="${c.wallet}" style="--inked:${prizeTints[c.tier]};--lag:${Math.min(i*78,600)}ms">
    <div class="prizeArt">${c.art}</div><strong>${amount}</strong><span>${safe(c.label)}</span></div>`;
}
function showPrizes(title,cards,opts={}){
  const after=walletSnapshot(),before=opts.before||{...after};
  if(!opts.before)for(const c of cards)if(c.wallet)before[c.wallet]=Math.max(0,before[c.wallet]-c.q);
  const levels=after.level-before.level;
  if(levels>0){
    const extra=after.gems-before.gems-cards.filter(c=>c.wallet==='gems').reduce((s,c)=>s+c.q,0);
    if(extra>0)cards.push(prize('Level bonus',extra,item(30),4,'gems'));
    cards.push(readPrize(14*levels+' stamina'));
  }
  const stage=opts.stage||document.createElement('div');
  if(!opts.stage)modal.replaceChildren(stage);
  const state=fanfare={stage,before,after,cards,opts,busy:false};
  stage.className='prizeStage'+(opts.stage?' openedCrate':'')+(opts.summary?' battlePrizes':'');
  stage.style.setProperty('--tone',prizeTints[opts.tier??4]);
  const eyebrow=levels>0?'Profile level '+after.level:opts.kicker||'Rewards';
  const compact=cards.length>5;
  stage.innerHTML=`<div class="prizeRays"></div>${walletBar(before,cards)}
    <section class="prizeSheet" role="dialog" aria-modal="true">
    <div class="prizeHead"><small>${safe(eyebrow)}</small><h2>${title}</h2></div>
    ${opts.spot||''}${opts.summary||''}
    <div class="prizeCards ${compact?'compact':''}" style="--columns:${compact?Math.ceil(cards.length/2):cards.length}">${cards.map(prizeCard).join('')}</div>
    <div class="prizeButtons">${pill(opts.season||opts.warReceipt!=null?'Continue':'Claim','collect','green')}${opts.alt||''}</div></section>`;
  if(opts.spot)uiSpray(stage,50,31,43,true);
  if(opts.stage)uiSpray(stage,50,48,26);
  if(!calmUI())stage.querySelector('.prizeButtons').animate([{opacity:0},{opacity:1}],{delay:Math.min(cards.length*68,560),duration:180,fill:'backwards'});
  blip(875,.23,.028,'triangle');
  return state;
}
function flyWallet(r,key){
  const {stage,before,after,cards}=r;
  const source=stage.querySelector(`[data-reward="${key}"] .prizeArt`);
  if(!source)return;
  const bank=stage.querySelector(`[data-bank="${key}"]`);
  const a=source.getBoundingClientRect(),b=bank.getBoundingClientRect();
  const x=a.left+a.width/2,y=a.top+a.height/2,dx=b.left+b.width*.25-x,dy=b.top+b.height/2-y;
  if(!calmUI())for(let i=0;i<6;i++){
    const coin=document.createElement('div');coin.className='lootFlight';coin.innerHTML=walletToken(key);
    coin.style.left=x+'px';coin.style.top=y+'px';stage.append(coin);
    const bend=(i%2?1:-1)*(22+i*7);
    const frames=Array.from({length:13},(_,j)=>{
      const t=j/12,k=Math.sin(Math.PI*t);
      return {transform:`translate(${dx*t+k*bend}px,${dy*t-k*innerHeight*.23}px) scale(${.62+.55*k})`,opacity:j===12?0:1};
    });
    coin.animate(frames,{duration:490,delay:i*49,fill:'both',easing:'cubic-bezier(.31,0,.6,1)'}).onfinish=()=>coin.remove();
  }
  const xp=key==='xp',amount=cards.filter(c=>c.wallet===key).reduce((s,c)=>s+c.q,0);
  const levelLabel=bank.querySelector('small');
  uiTween(bank.querySelector('b'),before[key],xp?before.xp+amount:after[key],475,385,value=>{
    if(!xp)return num(value);
    let lv=before.level;
    while(lv<100&&value>=profileXPToNext(lv))value-=profileXPToNext(lv++);
    levelLabel.textContent='Lv '+lv;
    return num(lv===100?0:value);
  });
  if(!calmUI())bank.animate([{scale:1},{scale:1.14,filter:'brightness(1.7)'},{scale:1}],{duration:340,delay:430});
}
A.collect=action=>{
  const r=fanfare;if(!r||r.busy)return;
  if(r.skip){r.skip();return}
  r.busy=true;
  const buttons=r.stage.querySelector('.prizeButtons');
  buttons.querySelectorAll('button').forEach(el=>el.disabled=true);
  const keys=[...new Set(r.cards.map(c=>c.wallet).filter(Boolean))];
  keys.forEach(key=>flyWallet(r,key));
  r.stage.classList.add('banking');
  if(!calmUI())uiSpray(r.stage,50,60,14);
  setTimeout(()=>{
    if(r!==fanfare)return;
    blip(1060,.16,.022,'triangle');
    if(r.opts.actions){
      fanfare=null;
      buttons.innerHTML=(r.opts.quick?pill('Continue','close','dark'):'')+r.opts.actions;
      r.stage.classList.add('banked');
      return;
    }
    if(r.opts.warReceipt!=null){
      const queue=G.social.receipts;
      if(queue[0]?.start===r.opts.warReceipt)queue.splice(0,action==='allWars'?queue.length:1);
      closePopup();save();render(true);return;
    }
    if(r.opts.season){
      const queue=G.arena.receipts;
      if(queue[0]?.season===r.opts.season)queue.splice(0,action==='allSeasons'?queue.length:1);
      closePopup();save();render(true);return;
    }
    closePopup();
    if(action==='hero')A.hero(r.opts.id);
    else if(action==='unlock'){A.hero(r.opts.id);A.star()}
  },calmUI()?0:keys.length?930:310);
};


function cityAir(){
  return `<div class="cityAir" aria-hidden="true"><i></i><i></i><i></i>${Array.from({length:21},(_,i)=>
    `<b style="left:${i*43%99}%;top:${16+i*27%67}%;animation-delay:-${i*.77}s"></b>`).join('')}</div>`;
}
function refreshPips(){
  const ready=weekly=>QUESTS.some(([k,,d,w])=>{
    const bag=weekly?G.weekly:G.daily;
    return !bag['got'+k]&&(bag[k]||0)>=(weekly?w:d);
  });
  for(const [key,active] of [['shop:0',G.free],['quests',ready(false)||ready(true)]]){
    app.querySelectorAll(`[data-do="${key}"]`).forEach(el=>{
      const pip=el.querySelector('.ping');
      if(active&&!pip)(el.querySelector('span')||el).insertAdjacentHTML('beforeend','<b class="ping">!</b>');
      if(!active)pip?.remove();
    });
  }
}
// Payouts are already part of the saved season transition. The queue only
// controls presentation, so resuming a fanfare can never grant it twice.
function showArenaReceipt(r){
  const {season,rank,division,focus,pay,next}=r;
  const cards=[readPrize(pay.diamonds+' diamonds'),readPrize(pay.tokens+' medals'),readPrize(pay.coins+' coins')];
  if(pay.shards)cards.push(readPrize(pay.shards+' '+CAST[focus].name+' shards'));
  const outcome=arenaOutcome(division,rank),before=ARENA_DIVISIONS[division],after=ARENA_DIVISIONS[next];
  const spot=`<div class="seasonRibbon ${arenaBand(rank)}">${arenaCrest(rank,division)}
    <div><strong>${outcome}</strong><small>${before}${division===next?' · Division retained':' → '+after}</small></div></div>`;
  const count=G.arena.receipts.length;
  const alt=count>1?pill('Dismiss all ('+count+')','collect:allSeasons','dark'):'';
  showPrizes('Season complete',cards,{season,spot,alt,kicker:'Arena · Season '+season+' · Final rank #'+rank});
  fanfare.stage.classList.add('seasonClose');
}

// War rewards are committed together with the cycle result by tick().
// Acknowledging a receipt never grants the rewards a second time.
function showWarReceipt(r){
  const {cycle,clanId,outcome,reason,pay,focus,rank,next}=r;
  const cards=[readPrize(pay.diamonds+' diamonds'),prize('Clan Coins',pay.clanCoins,guildCoin,1,'clanCoins'),
    readPrize(pay.coins+' coins'),readPrize(pay.shards+' '+CAST[focus].name+' shards'),
    prize('Clan XP',pay.xp,'<i class="xpChip">XP</i>',2)];
  const rankText=WAR_RANKS[rank]+(rank===next?'':' → '+WAR_RANKS[next]);
  const spot=`<div class="seasonRibbon warRibbon">${clanCrest(G.social.clubs[clanId].crest)}
    <div><strong>${rankText}</strong><small>${guildName(G.social.clubs[clanId])} · ${safe(reason)}</small></div></div>`;
  const n=G.social.receipts.length;
  showPrizes('Clan War · '+safe(outcome),cards,{warReceipt:r.start,kicker:'War '+cycle+' · Rewards earned',spot,
    alt:n>1?pill('Dismiss all ('+n+')','collect:allWars','dark'):''});
  fanfare.stage.classList.add('seasonClose','warClose');
}
function checkSettlements(){
  if(document.hidden||modal.firstChild||!app.classList.contains(V.page)||V.page==='squad')return;
  if(G.social?.receipts.length)showWarReceipt(G.social.receipts[0]);
  else if(G.arena?.receipts.length)showArenaReceipt(G.arena.receipts[0]);
}

// Campaign navigation: map → intel → squad. Neither preview spends stamina.
// Every route uses the same stage index and difficulty until the player leaves it.
function campaignHeader(center){
  return `<header class="cpHead">${btn(icon('back'),'back','round')}${center}${btn(icon('menu'),'menu','round')}</header>`;
}
function campaignRemaining(m){
  return m.elite?`<span class="cpRemaining">${attemptsLeft(G,m.n)}/${ELITE_LIMIT} Remaining</span>`:'Unlimited runs';
}
function cpCost(m){return `<span class="cpPrice">${item(31)}${costOf(m)}</span>`}
function campaignStars(n){
  return `<span class="cpMastery" aria-label="${n} of 3 stars">${[0,1,2].map(i=>`<i class="${i<n?'lit':''}">★</i>`).join('')}</span>`;
}
// Crop only the small preview, using the existing full-body enemy atlas.
// Each entry gives the horizontal and vertical offset (%) and zoom by foe ID.
const cpFoeCrops=[
  [-51,-39,1.65],[0,-20,1.45],[-7,-41,1.45],[-16,-17,1.47],[-16,-65,1.65],
  [-26,0,1.65],[-26,-8,1.61],[-40,-12,1.8],[0,-14,1.35],[0,-20,1.62],
  [-15,0,1.72],[-48,0,1.75],[-18,-7,1.47],[0,-2,1.57],[-16,-35,1.58]
];
function scoutTile(u,index){
  const art=u.foe==null?avatar(u.id):sprite('foe',u.foe,'cpFoe');
  const [x,y,zoom]=cpFoeCrops[u.foe]||[0,0,1];
  const detail=`${u.name} · Level ${u.level} · ${TIERS[u.rank]} · ${u.stars} stars`;
  return `<button class="cpScout" style="--edge:${COLORS[u.rank]}" data-do="scout:${index}" aria-label="${detail}">
    <span class="cpPortrait" style="--crop:translate(${x}%,${y}%) scale(${zoom})">${art}<b>${u.level}</b><em>${stars(u.stars)}</em>
      ${u.boss?'<small>BOSS</small>':''}</span></button>`;
}
function cpBadgeTile(id){
  const grade=CAMPAIGN_GRADES[dropGrade(id)];
  return `<button class="cpPoolItem" aria-label="${BADGES[id]} · ${grade}" data-do="stageLoot">
    ${badgeSprite(id)}<small style="color:${badgeColour(id)}">${grade}</small></button>`;
}
function cpFocusTile(m,loot){
  if(!m.elite&&!loot.bossShards)return '';
  const h=CAST[shardAt(m.n)];
  return `<button class="cpFocus" data-do="stageLoot" aria-label="${h.name} shards">
    <span>${avatar(h.id)}${shardGem}</span><small>${m.elite?'1–2 shards':'×'+loot.bossShards+' once'}</small></button>`;
}
function intelScreen(){
  const m=V.m,n=m.n,ch=chapterOf(n),score=G[gridKey(m)][n];
  const {foes,power,loot}=campaignIntel(G,m),open=unlocked(G,n,m.elite);
  const note=m.elite?'Focused hero · '+CAST[shardAt(n)].name:
    loot.bossShards?'First clear · '+CAST[shardAt(n)].name+' ×'+loot.bossShards:
    score===3?'Raid available':'Earn 3 stars to raid';
  const sub=m.elite?'Elite':'Normal';
  const next=!open&&m.elite?pill('Go to Normal '+icon('next'),'cpNormal','cpGo'):
    pill('Next '+cpCost(m),'cpNext','cpGo green',!open||!!canPlay(G,m));
  return campaignHeader(money())+`<section class="cpIntel">
    <div class="cpHeading">
      <div><div class="cpChapter"><b class="${m.elite?'eliteTag':''}">${sub}</b> ${nodeName(n)} <i></i> ${CHAPTERS[ch]}</div>
        <h1>${CAMPAIGN_TITLES[n]}</h1></div>
      ${campaignStars(score)}
    </div>
    <p class="cpStory">${STORIES[ch]}</p>
    <div class="cpBand">
      <div class="cpRowLabel">Enemies<small>Wave 3 / 3</small></div>
      <div class="cpTray"><div class="cpRowArt">${foes.map(scoutTile).join('')}</div>
        <div class="cpTotal">Enemy power<strong>${num(power)}</strong></div></div>
    </div>
    <div class="cpBand">
      <div class="cpRowLabel">Loot<small>Possible drops</small></div>
      <div class="cpTray"><div class="cpRowArt">${loot.pool.map(cpBadgeTile).join('')}${cpFocusTile(m,loot)}</div>
        <button data-do="stageLoot" class="cpTotal cpOdds"><strong>2–4 badges</strong>All rewards ${icon('next')}</button></div>
    </div>
    <footer class="cpIntelFoot">
      <div class="cpLimits"><div>${campaignRemaining(m)}${m.elite?' · Resets in '+clock():''}</div>
        <small data-cp-note>${!open?(m.elite?'Clear this stage on Normal first':'Clear the previous Normal stage first'):note}</small></div>
      ${next}
    </footer>
  </section>`;
}
function scoutDetails(index){
  if(V.page!=='intel')return;
  const u=campaignIntel(G,V.m).foes[index];if(!u)return;
  popup(u.name,`<div class="cpDetails"><div>${u.foe==null?avatar(u.id,true):sprite('foe',u.foe)}</div>
    <section><h3>${u.boss?'Boss · ':''}${u.role} <em>${stars(u.stars)}</em></h3>
    <p>Level ${u.level} · <b style="color:${COLORS[u.rank]}">${TIERS[u.rank]}</b> · Power ${num(u.power)}</p>
    <div class="statGrid">${['hp','atk','def','spd'].map(k=>`<div>${k.toUpperCase()} <b>${num(Math.round(u[k]))}</b></div>`).join('')}</div>
    <small>Final wave · ${u.moves.filter((_,i)=>i===0||i===2||i===1&&u.rank).join(' · ')}</small></section></div>`);
}
function stageLootDetails(){
  if(V.page!=='intel')return;
  const m=V.m,d=campaignLoot(G,m.n,m.elite),id=shardAt(m.n);
  const extra=m.elite?' · 2 skill tokens'+(d.first?' · 10 diamonds':''):'';
  popup('Rewards · '+nodeName(m.n),`<section class="cpLootDetails">
    <p>Win 2–4 badges. Each draw has a 1 in ${d.pool.length} chance for each badge. Repeats count.</p>
    <div class="cpLootGrid">${d.pool.map(b=>`<div>${badgeSprite(b)}<div>${BADGES[b]}<small style="color:${badgeColour(b)}">${CAMPAIGN_GRADES[dropGrade(b)]} · ${num(badgeCount(G,b))} owned</small></div></div>`).join('')}</div>
    ${m.elite||d.bossShards?`<div class="cpDropHero">${avatar(id)}${shardGem} ${CAST[id].name} · ${m.elite?'1–2 shards per win':d.bossShards+' shards on first clear'}</div>`:''}
    <p>${item(29)} ${num(d.coins)} coins &nbsp; ${item(24+d.cell)} ${CELLS[d.cell]} ×1${extra}</p>
    <small>+${d.xp} profile XP · +${d.hxp} XP per selected hero</small></section>`);
}

function campaignSquad(){
  const {m,squad}=V,team=arrange(squad.map(i=>stats(G.heroes[i]))).reverse();
  const ready=campaignSquadReady(G,squad),mastered=G[gridKey(m)][m.n]===3;
  const header=`<h1>Choose your heroes!</h1>`;
  const bench=G.heroes.filter(h=>h.stars).map(h=>heroCard(h,'pick:'+h.id,squad.includes(h.id)?'picked':'')).join('');
  return campaignHeader(header)+`<div class="cpContext">
    <span>${m.elite?'Elite':'Normal'} ${nodeName(m.n)} · ${CAMPAIGN_TITLES[m.n]}</span>
    <span>${campaignRemaining(m)}</span>${currency(31,`<span id="stam">${G.stamina}/${staminaCap(G)}</span>`,'stamina')}
  </div>
  <section class="cpLineup">
    ${team.map(c=>`<button class="cpActor" data-do="pick:${c.id}" aria-label="Remove ${c.name}">${avatar(c.id,true)}<small>${c.name}</small></button>`).join('')}
    ${Array.from({length:5-team.length},()=>'<div class="cpVacant" aria-hidden="true">+</div>').join('')}
  </section>
  <div class="cpSquadBar">
    ${pill('Best five','best','small dark')}${pill('Clear','clear','small pinkBtn',!team.length)}
    <div class="cpPower">Team power <b>${num(teamPower(team))}</b>
      <small data-cp-note>${!ready?'Select five heroes':!mastered?'Earn 3 stars to raid':'Raid available'}</small></div>
    ${pill((mastered?'':icon('lock'))+' Raid '+cpCost(m),'raidStage','green cpDeploy cpRaid',!canRaidCampaign(G,m,squad))}
    ${pill('Battle '+cpCost(m),'fight','green cpDeploy',!ready||!!canPlay(G,m))}
  </div>
  <div class="bench cpBench">${bench}</div>`;
}

function enterIntel(n){
  if(V.page!=='map'||!Number.isInteger(n)||n<0||n>=campaignPools.length)return;
  const elite=!!V.elite;
  V.focus=n;V.ch=chapterOf(n);
  go('intel',{elite,m:{type:'campaign',n,elite}});
}
function enterSquad(){
  if(V.page!=='intel'||modal.firstChild)return;
  const m=V.m,why=canPlay(G,m);
  if(why)return toast(why);
  go('squad',{m:{...m},elite:m.elite,squad:G.party.slice()});
}
function raidStage(){
  if(V.page!=='squad'||V.m.type!=='campaign'||!app.classList.contains('squad'))return;
  if(fanfare||modal.firstChild&&!modal.querySelector('.prizeStage.banked'))return;
  const {m,squad}=V,before=walletSnapshot();
  const drops=raidCampaign(G,m,squad);
  if(!drops)return toast(canPlay(G,m)||'Raid requires three stars and five heroes');
  closePopup();update();
  const again=canRaidCampaign(G,m,squad);
  const actions=again?pill('Raid again '+cpCost(m),'raidStage','green'):
    pill('Stage info','backToIntel','dark');
  showPrizes('Raid · '+nodeName(m.n),drops.map(readPrize),{
    before,quick:true,actions,kicker:m.elite?attemptsLeft(G,m.n)+'/'+ELITE_LIMIT+' remaining':'Instant clear'
  });
}
function updateCampaignControls(){
  const intel=V.page==='intel';
  if(!intel&&!(V.page==='squad'&&V.m.type==='campaign'&&app.classList.contains('squad')))return;
  const m=V.m,why=canPlay(G,m),note=app.querySelector('[data-cp-note]');
  if(!note)return;
  if(!note.dataset.hint)note.dataset.hint=note.textContent;
  note.textContent=unlocked(G,m.n,m.elite)&&why?why:note.dataset.hint;
  const next=app.querySelector('[data-do="cpNext"]');
  if(next)next.disabled=!!why;
  if(!intel){
    app.querySelector('[data-do="fight"]').disabled=!!why||!campaignSquadReady(G,V.squad);
    app.querySelector('[data-do="raidStage"]').disabled=!canRaidCampaign(G,m,V.squad);
  }
  if(m.elite){
    const counter=app.querySelector('.cpRemaining');
    if(counter)counter.textContent=attemptsLeft(G,m.n)+'/'+ELITE_LIMIT+' Remaining';
    const reset=app.querySelector('.cpLimits .timer');
    if(reset&&Number(reset.dataset.until)!==(G.day+1)*86400000){
      reset.dataset.until=(G.day+1)*86400000;
      reset.textContent=clockText(+reset.dataset.until-Date.now());
    }
  }
}
function markEliteNodes(){
  if(!V.elite)return;
  app.querySelectorAll('.node').forEach(node=>{
    const n=Number(node.dataset.do.split(':')[1]),count=attemptsLeft(G,n);
    node.querySelector('small').innerHTML=`${nodeName(n)}<b>${count}/${ELITE_LIMIT} Remaining</b>`;
    node.classList.toggle('spentNode',count===0);
  });
}

// Use the standard squad controls without assigning the saved Arena lineup.
function warSquad(){
  const {m,squad}=V,placing=m.type==='warDefense';
  const team=arrange(squad.map(i=>stats(G.heroes[i]))).reverse();
  const location='Row '+(1+Math.floor(m.seat/5))+' · Slot '+(1+m.seat%5);
  const label=placing?location:clanWho(m.n)+' · '+location;
  const picks=team.map(c=>btn(avatar(c.id,true)+'<small>'+safe(c.name)+'</small>','pick:'+c.id,'pick'));
  const bench=G.heroes.filter(h=>h.stars).map(h=>heroCard(h,'pick:'+h.id,squad.includes(h.id)?'picked':''));
  return screenHeader(placing?'War Defense':'War Attack','<span class="sub">'+label+'</span>')+
    `<div class="lineup">${picks.join('')}${'<span class="emptySlot">+</span>'.repeat(5-team.length)}</div>
    <div class="squadActions">${pill('Best five','best','small')}${pill('Clear','clear','small pinkBtn')}
      <strong>Team power <b class="gold">${num(teamPower(team))}</b></strong>
      ${pill(placing?'Place team':'Fight · 1 ticket','fight','green fightBtn',!campaignSquadReady(G,squad))}</div>
    <div class="bench">${bench.join('')}</div>`;
}

// The document listeners in the legacy map finish first. At the window
// phase install the Campaign and Arena routes, retaining all other modes.
function installCampaign(){
  warmStandings();
  const previousClears=G.dockClears;
  if(dockProgress(G)!==previousClears)save();
  views.docks=dockHarbor;
  views.dockScout=dockScoutView;
  const otherSquad=views.squad,otherFight=A.fight,otherAdvance=A.advance;
  views.intel=intelScreen;
  views.leaders=leaderboards;
  views.browse=clubBoard;
  views.warLog=warLogPage;
  const otherChoose=A.choose;
  A.choose=(type,n,season)=>{
    if(type==='docks')return A.dockShip(n);
    if(type==='war'||type==='warDefense')return toast('Choose an active war slot');
    if(type!=='arena'&&type!=='defense')return otherChoose(type,n);
    if(modal.firstChild||V.page!=='arena')return;
    const m={type,n:+n,season:season==null?G.arena.season:+season};
    const why=canPlay(G,m);
    if(why){update(why);return}
    go('squad',{m,squad:(type==='defense'?G.defense:G.party).slice()});
  };
  views.squad=()=>{
    if(V.m.type==='campaign')return campaignSquad();
    if(V.m.type==='warDefense'||V.m.type==='war')return warSquad();
    const html=otherSquad();
    if(V.m.type==='defense')return html.replace('Arena Defense</span>','Changes lock defense for 12 hours</span>');
    if(V.m.type==='arena')return html.replace('Arena · ','Rank #'+(G.arena.order.indexOf(V.m.n)+1)+' · ');
    return html;
  };
  A.stage=n=>enterIntel(+n);
  A.cpNext=enterSquad;
  A.scout=i=>scoutDetails(+i);
  A.stageLoot=stageLootDetails;
  A.cpNormal=()=>{
    if(V.page!=='intel'||!V.m.elite)return;
    const n=V.m.n;
    V=stack.pop();V.elite=false;V.focus=n;V.ch=chapterOf(n);render();
    enterIntel(n);
  };
  A.raidStage=raidStage;
  A.backToIntel=()=>{closePopup();back()};
  // Remove the old map shortcut and the optional paid reset. Raids and
  // battles both spend an attempt through the same canPlay/spendAttempt gate.
  delete A.askRefill;delete A.refillElite;delete A.quick;
  A.fight=()=>{
    if(V.page!=='squad'||!app.classList.contains('squad')||modal.firstChild)return;
    if(V.m.type==='campaign'&&!campaignSquadReady(G,V.squad))return;
    if(V.m.type==='docks'){
      if(!campaignSquadReady(G,V.squad))return toast('Choose five unlocked heroes');
      if(!spendAttempt(G,V.m))return toast(canPlay(G,V.m)||'Choose the tier again');
      G.party=V.squad.slice();G.played++;save();startBattle(V.m);return;
    }
    if(V.m.type==='warDefense'){
      if(V.m.start!==G.social.war?.start)return back();
      const why=setWarDefense(G,V.m.seat,V.squad);
      if(why)return toast(why);
      save();back();toast('War defense placed');return;
    }
    if(V.m.type==='war'){
      if(!campaignSquadReady(G,V.squad))return toast('Choose five unlocked heroes');
      if(!spendAttempt(G,V.m)){back();toast('Slot or attack unavailable');return}
      G.party=V.squad.slice();G.played++;save();startBattle(V.m);return;
    }
    if(V.m.type==='defense'){
      const why=setArenaDefense(G,V.squad);
      if(why)return toast(why);
      save();back();toast('Defense locked for 12 hours');return;
    }
    if(V.m.type==='arena'){
      if(!campaignSquadReady(G,V.squad))return toast('Choose five unlocked heroes');
      if(!spendAttempt(G,V.m)){
        const why=canPlay(G,V.m);
        back();toast(why||'Choose a rival again');return;
      }
      G.party=V.squad.slice();G.played++;save();startBattle(V.m);return;
    }
    otherFight();
  };
  A.advance=()=>{
    if(V.m?.type!=='campaign')return otherAdvance();
    const n=V.m.n+1;
    if(n>=campaignPools.length||!unlocked(G,n,V.m.elite))return;
    // Pop the finished squad and replace its summary, including chapter
    // boundaries. Back always returns to the right map node.
    closePopup();V=stack.pop();
    if(V.page==='intel')V=stack.pop();
    enterIntel(n);
  };
}
window.addEventListener('DOMContentLoaded',installCampaign,{once:true});


// Supply Docks · three independent routes, one shared selector.
const DOCK_GOODS=['Energy Consumables','Coins','Skill Points'];
const dockTries=n=>`${DOCK_LIMIT-G.docks[n]}/${DOCK_LIMIT} Daily Tries`;
const dockMission=()=>({type:'docks',n:V.ship,tier:V.tier});
const dockColor=t=>t.grade==='Green +1'?'#95f89c':t.grade==='Blue +2'?'#aaeefe':COLORS[t.rank];

// Small vector ship silhouettes sit over the existing Port scenery. All
// currency, badge and enemy images still come from the installed atlases.
function dockVessel(n){
  const cabins=[
    `<path fill="#e7ffff" d="M44 96V55H52V35H69V55H89V96Z"/>
     <path fill="#ff6750" d="M50 35H71V43H50ZM38 54H95V60H38Z"/>
     <path fill="#48deff" d="M50 66H64V77H50ZM71 66H83V77H71Z"/>
     <path fill="currentColor" d="M98 88V55H147V88ZM154 88V66H199V88Z"/>
     <path stroke="#1b4775" stroke-width="3" d="M108 62V81M119 62V81M130 62V81M140 62V81M165 72V82M177 72V82M188 72V82"/>
     <path d="M154 60V18L212 48V66M155 33L198 48M153 23L118 49" fill="none"/>
     <path d="M46 27Q27 24 24 14M70 26Q56 20 56 14" stroke-width="7" stroke="#fff" opacity=".54"/>`,
    `<path d="M123 10V96M67 34V99M171 96L218 84M123 22L42 94M124 24L209 87" fill="none"/>
     <path fill="#fff8cd" d="M117 29Q91 55 99 79L163 83Q154 57 161 31ZM70 48L92 45Q77 62 84 84L48 87Q46 63 70 48ZM175 46L180 79L207 79Z"/>
     <path fill="currentColor" d="M123 9L85 14L99 21L123 19ZM69 34L38 37L67 43ZM106 47Q90 68 99 79L163 83L159 72L106 70Z"/>
     <path fill="#f60" stroke-width="2.5" d="M132 38L136 47L146 48L138 55L139 65L131 60L122 64L124 54L117 47L127 46Z"/>`,
    `<path fill="#d8caff" d="M43 91L56 54H87V35H106V57H142L178 90Z"/>
     <path fill="currentColor" d="M51 53H142L152 62H50ZM102 48V17L132 31L105 36Z"/>
     <path fill="#122e77" d="M62 68H94V80H58ZM103 68H137L148 80H103Z"/>
     <path d="M37 30L68 12Q83 46 51 46Z" fill="#fff"/>
     <path d="M53 27L42 14M67 38L71 53M167 42L181 74M182 59L202 69"/>
     <path fill="currentColor" d="M184 30L192 39L184 48L176 39ZM208 47L214 54L208 61L201 54Z"/>`
  ];
  return `<svg viewBox="0 0 240 150" class="portShip" aria-hidden="true">
    <g stroke="#101939" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
      ${cabins[n]}
      <path fill="#263e6f" d="M20 87L145 87L167 78L228 76L198 119L47 125Z"/>
      <path fill="currentColor" d="M25 96L161 94L220 87L201 111L43 117Z"/>
      <path stroke="#fff" stroke-width="2" d="M32 99L154 97L210 91"/>
      ${[54,74,94,114,134,154,174].map(x=>`<circle cx="${x}" cy="${x>150?101:105}" r="4" fill="#fffddb" stroke-width="3"/>`).join('')}
      <path d="M30 121L69 127L99 123L128 126L185 118L201 119L229 111L216 123L160 135L73 138Z" fill="#29beed" stroke-width="2"/>
      <path stroke="white" d="M14 119L61 126L100 123L124 127L186 117L203 119L235 108M34 135H60M99 134L150 131M173 136L209 130"/>
    </g></svg>`;
}
function dockHeader(title){
  return screenHeader(title,`<span class="portReset">${icon('clock')} Resets in ${clock()}</span>`+
    btn(icon('help'),'dockHelp','round portHelp'));
}
function dockHarbor(){
  const cleared=dockProgress(G),locked=G.level<8;
  return dockHeader('Supply Docks')+`<div class="portBerths" data-dock-day="${G.day}">${DOCKS.map((name,n)=>
    btn(`<span class="portSky">${dockVessel(n)}<i class="portEmblem">${item([26,29,4][n])}</i></span>
      <span class="portCaption"><small>${name}</small><strong>${DOCK_GOODS[n]}</strong></span>
      <span class="portPath">${DOCK_TIERS.map((t,i)=>`<i class="${i<cleared[n]?'won':''}"></i>`).join('')}</span>
      <span class="portProgress">${cleared[n]}/7 tiers cleared</span>
      <span class="portEnter">${locked?icon('lock')+' Profile level 8':'Scout tiers '+icon('next')}</span>
      <span class="portLeft">${dockTries(n)}</span>`,
      'dockShip:'+n,'portRoute portRoute'+n,locked)).join('')}</div>`;
}
function dockTierList(cleared){
  return `<nav class="portList scroll keep" aria-label="Difficulty tiers">
    ${DOCK_TIERS.map((t,i)=>{
      const done=i<cleared,locked=i>cleared,selected=i===V.tier;
      const status=done?'Raid Ready':locked?'Locked':'Unlocked';
      return `<button class="portTier ${done?'won':locked?'sealed':'open'}" style="--edge:${dockColor(t)}"
        aria-pressed="${selected}" data-do="dockTier:${i}">
        <span class="portNumeral"><small>Tier</small>${t.roman}</span>
        <span class="portTierName">${t.name}<span class="portMeta"><b>${t.grade}</b>
        <small>${icon(done?'check':locked?'lock':'play')}${status}</small></span></span>
      </button>`;
    }).join('')}
  </nav>`;
}
function dockFace(u,i){
  const [x,y,z]=cpFoeCrops[u.foe];
  const detail=`${u.name} · Level ${u.level} · ${u.grade} · ${u.stars} stars`;
  return `<button class="portFace" style="--edge:${dockColor(u)}" data-do="dockFoe:${i}" aria-label="${detail}">
    <span class="cpPortrait" style="--crop:translate(${x}%,${y}%) scale(${z})">
    ${sprite('foe',u.foe,'cpFoe')}<b>Lv ${u.level}</b>${u.boss?'<small>BOSS</small>':''}<em>${stars(u.stars)}</em></span>
    <span>${u.name}</span><small>${u.grade}</small></button>`;
}
function dockManifest(m){
  const d=dockLoot(G,m);
  const coin=[item(29),d.coins,'Coins'],points=[item(4),d.tokens,'Skill Points'];
  const cells=d.cells.map(([id,q])=>[item(24+id),q,CELLS[id]]);
  const items=m.n===0?[...cells,coin,points]:m.n===1?[coin,points,...cells]:[points,coin,...cells];
  items.push([badgeSprite(d.badge),d.count,BADGES[d.badge]]);
  return `<div class="portRewards">
    <div class="portRewardTitle"><h3>Victory rewards</h3><span>+${d.xp} Profile XP &nbsp; · &nbsp; +${d.hxp} XP per hero</span></div>
    <div class="portItems">${items.map(([art,qty,label],i)=>`<div class="${i<cells.length&&m.n===0||i===0?'primary':''}">
      <strong>${art} ${num(qty)}</strong><small>${label}</small></div>`).join('')}</div></div>`;
}
function dockScoutView(){
  const m=dockMission(),t=DOCK_TIERS[m.tier],n=m.n;
  const why=dockAccess(G,m),cleared=dockProgress(G)[n],locked=m.tier>cleared;
  const [crew]=wavesFor(G,m),hint=DOCK_CREWS[n][m.tier][1];
  return dockHeader(DOCKS[n]+' · Tier Scout')+`<div class="portSplit" data-dock-day="${G.day}">
    ${dockTierList(cleared)}
    <section class="portChart" aria-live="polite">
      <div class="portIntel">
        <div class="portHeadline"><h2>Tier ${t.roman} · ${t.name}</h2>
          <span>Enemy Team Power <b>${num(teamPower(crew))}</b></span></div>
        <div class="portTeam">${crew.map(dockFace).join('')}</div>
        <div class="portHint">${hint}</div>
      </div>
      ${dockManifest(m)}
      <div class="portActions"><div><b>${dockTries(n)}</b>
        <small>${locked?'Clear Tier '+DOCK_TIERS[m.tier-1].roman+' first':why?'Reset at 00:00 UTC':m.tier<cleared?'1 try per clear':'Win to unlock Raid'}</small></div>
        ${pill(icon('play')+' Battle','dockBattle','green',!!why)}
        ${pill((m.tier<cleared?'':icon('lock'))+' Raid','dockRaid','',!!why||m.tier>=cleared)}
      </div>
    </section></div>`;
}
function refreshDockControls(now){
  const squad=V.page==='squad'&&V.m?.type==='docks';
  if(!squad&&V.page!=='dockScout'&&V.page!=='docks')return;
  if(!app.classList.contains(V.page))return; // Battle owns the screen.
  if(G.day<Math.floor(now/86400000)){tick(G,now);save()}
  if(squad){
    const fight=app.querySelector('[data-do="fight"]');
    if(fight){
      fight.disabled=!!canPlay(G,V.m)||!campaignSquadReady(G,V.squad);
      const title=G.docks[V.m.n]>=DOCK_LIMIT?'No tries left':'Fight';
      if(fight.textContent!==title)fight.textContent=title;
    }
  }else{
    const list=app.querySelector('[data-dock-day]');
    if(list&&+list.dataset.dockDay!==G.day)render(true);
  }
}
function focusDockTier(){
  const list=app.querySelector('.portList'),row=list?.querySelector('[aria-pressed="true"]');
  if(row)row.scrollIntoView({block:'nearest',inline:'nearest'});
}
A.dockHelp=()=>popup('Supply Docks',`<p>Each ship has three daily tries shared across all seven tiers. They refill at 00:00 UTC. No stamina required.</p>
  <p>Tap a tier to scout its single wave. Tap an enemy for skills and counters. Battle opens squad selection. Deploying spends one try, even if you lose or retreat.</p>
  <p>Any win unlocks the next tier on that ship. Raid spends one try for an instant clear of a beaten tier. Your current squad gets the XP.</p>
  <p>The Cargo Barge carries Energy Consumables, the Bullion Ferry carries Coins and the Script Ship awards Skill Points. Spend those tokens in Hero File → Skills. Bonus badges rotate daily.</p>`);
A.dockShip=value=>{
  const ship=Number(value);
  if(V.page!=='docks'||modal.firstChild||!validDock({type:'docks',n:ship,tier:0}))return;
  if(G.level<8)return toast('Unlocks at profile level 8');
  go('dockScout',{ship,tier:Math.min(DOCK_TIERS.length-1,dockProgress(G)[ship])});
  focusDockTier();
};
A.dockTier=value=>{
  const tier=Number(value);
  if(V.page!=='dockScout'||modal.firstChild||!validDock({...dockMission(),tier}))return;
  V.tier=tier;render(true);focusDockTier();
};
A.dockFoe=i=>{
  if(V.page!=='dockScout')return;
  const u=dockWave(dockMission())[+i];if(!u)return;
  popup(u.name,`<div class="row"><h3>${u.job} · Lv ${u.level}</h3><strong style="color:${dockColor(u)}">${u.grade} · ${stars(u.stars)}</strong></div>
    <div class="row"><span>HP ${num(u.hp)}</span><span>ATK ${u.atk}</span><span>DEF ${u.def}</span><span>SPD ${u.spd}</span><span class="gold">Power ${num(u.power)}</span></div>`+
    enemyAdvice(u)+enemyMoves(u));
};
A.dockBattle=()=>{
  if(V.page!=='dockScout'||modal.firstChild)return;
  const m=dockMission(),why=canPlay(G,m);
  if(why)return toast(why);
  go('squad',{m,squad:G.party.slice()});
};
A.dockRaid=()=>{
  if(V.page!=='dockScout'||fanfare||modal.firstChild&&!modal.querySelector('.prizeStage.banked'))return;
  const m=dockMission(),before=walletSnapshot(),drops=raidDock(G,m);
  if(!drops)return toast(dockAccess(G,m,true)||'Choose five unlocked heroes');
  closePopup();save();
  const actions=dockAccess(G,m,true)?'':pill('Raid again','dockRaid','green');
  showPrizes('Raid · Tier '+DOCK_TIERS[m.tier].roman,drops.map(readPrize),{
    before,actions,quick:true,kicker:DOCKS[m.n]+' · '+dockTries(m.n)
  });
  render(true);
};

