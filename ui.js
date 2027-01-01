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
  if(body.includes('class="loot"')&&battlePrizes(title,body))return;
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
  if(app.classList.contains('combat')&&modal.innerHTML){A.done();return}
  if(modal.innerHTML){closePopup();return}
  V=stack.pop()||{page:'home'};render();
}
function render(keep=false){
  const y=keep?app.querySelector('.keep')?.scrollTop:V.scroll;
  app.className=V.page;
  app.innerHTML=views[V.page]();
  const scroll=app.querySelector('.keep');if(scroll&&y)scroll.scrollTop=y;
  if(V.page==='home'){
    const c=app.querySelector('.city');
    c.scrollLeft=cityScroll;c.onscroll=()=>cityScroll=c.scrollLeft;
  }
  if(V.page==='map')centerStage();
  if(V.page==='arena'&&V.tab===0&&!y)app.querySelector('.mine')?.scrollIntoView({block:'center'});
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
  checkSettlements();
  const cache=document.querySelector('#cacheState');
  if(cache)cache.textContent=navigator.serviceWorker?.controller||document.body.dataset.offline==='ready'?'Offline ready':location.protocol==='file:'?'File preview · use Pages for offline install':document.body.dataset.offline==='failed'?'Cache unavailable':'Installing offline files…';
}
function clock(weekly=false){return `<span class="timer" data-until="${(weekly?G.week*7+4:G.day+1)*86400000}"></span>`}
function home(){
  const stops=[['Campaign','map',12,47],['Arena','arena',21,74],['Crates & Shop','shop:0',36,50],['Supply Docks','docks',51,78,8],['Studio Tower','tower',63,43,20],['Boss Raids','raid',77,71],['Clan Hub','clan',89,44]];
  return `<div class="city"><div class="panorama">${cityAir()}${stops.map(([label,to,x,y,level])=>`<button data-do="${to}" style="left:${x}%;top:${y}%" class="landmark ${to==='map'?'mainPin':''}"><span>${label}${level>G.level?' '+icon('lock'):''}</span>${level>G.level?'<small>LV '+level+'</small>':''}</button>`).join('')}</div></div>
  <header class="hubhead"><div class="brand"><img src="./assets/icon-512.webp">Studio<br>Showdown</div>${money()}${btn(icon('menu'),'menu','round')}</header>
  <div class="hubfoot">${btn(avatar(G.party[0])+`<span>${safe(G.name)}<small>LV ${G.level}</small>${bar(G.xp,profileXPToNext(G.level))}</span>`,'profile','profileTag')}
  <div class="docknav">${btn(icon('team')+' Heroes','roster','navHero')}${btn(icon('quests')+' Quests','quests','navHero')}${btn(item(32)+' Crates','shop:0','navHero')}</div></div>
  ${btn(icon('next'),'pan','pan')}`;
}
function menu(){
  const entries=[['City','home'],['Heroes','roster'],['Campaign','map'],['Arena','arena'],['Shop','shop:0'],['Supply Docks','docks'],['Studio Tower','tower'],['Boss Raids','raid'],['Clan Hub','clan'],['Quests','quests'],['Profile','profile'],['Endless Waves','endless']];
  popup('Studio Showdown',`<div class="menuGrid">${entries.map(([s,k])=>pill(s,k)).join('')}</div>`);
}
Object.assign(A,{close:closePopup,back,home:()=>go('home'),menu,pan:()=>{const el=app.querySelector('.city');el.scrollTo({left:el.scrollLeft>=el.scrollWidth-el.clientWidth-5?0:el.scrollLeft+el.clientWidth*.64,behavior:'smooth'})},
 tab:i=>{V.tab=+i;V.scroll=0;render()},
 stamina:()=>popup('Stamina',`<p>${G.stamina} / ${staminaCap(G)} · Recover 1 every 4 minutes, even while away.</p>${pill('Refill 60 · 30 '+item(30),'refill','green')}`),
 refill:()=>{if(!buy(G,0))return toast('Need 30 diamonds');closePopup();update('Stamina +60')},
 endless:()=>popup('Endless Waves',`<div class="runes">${RUNES.map((_,i)=>sprite('rune',i)).join('')}</div><p>Coming after launch. Survive escalating waves for coloured Runes, coins and XP. Runes cannot drop or be equipped in V1.</p>`)
});

// Presentation only. The economy has already granted and saved every prize.
const calmUI=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const prizeTints=['#95d6ff','#58f7b1','#4dabff','#ce85ff','#ffd05f'];
const walletSnapshot=()=>({coins:G.coins,gems:G.gems,xp:G.xp,level:G.level,medals:G.medals});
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
const xpChip='<i class="xpChip">XP</i>';
function readPrize(text){
  const match=text.match(/^([+−-]?[\d,]+)\s+(?:×\s*)?(.+)$/);
  if(!match)return prize(text,'',item(5));
  const q=Number(match[1].replaceAll(',','').replace('−','-')),label=match[2];
  const known={
    coins:['Coins',item(29),1,'coins'],diamonds:['Diamonds',item(30),4,'gems'],
    'profile XP':['Profile XP',xpChip,2,'xp'],'XP each':['XP per hero',icon('team'),1],
    'skill tokens':['Skill tokens',item(4),2],rating:['Rating',item(17),3],
    medals:['Medals',item(11),4,'medals'],'war points':['War points',item(23),3],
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
  const actions=Array.from(tmp.content.querySelectorAll('button[data-do]'),el=>el.outerHTML).join('');
  showPrizes(title,cards,{before:preFight,summary:stats?.outerHTML||'',actions,quick:!stats});
  preFight=null;return true;
}
function walletToken(key){
  return key==='xp'?xpChip:item({coins:29,gems:30,medals:11}[key]);
}
function walletBar(before,cards){
  const keys=['gems','coins','xp'];
  if(cards.some(c=>c.wallet==='medals'))keys.push('medals');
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
    <div class="prizeButtons">${pill('Claim','collect','green')}${opts.alt||''}</div></section>`;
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
// Daily war settlements and weekly medals may arrive while the game is closed.
// Remember only the reset periods already presented. Never grant from this log.
const receiptKey=SAVE_KEY+':reward-view';
let lastReceipt,queuedReceipts=[];
try{lastReceipt=JSON.parse(localStorage.getItem(receiptKey))}catch{}
function checkSettlements(){
  const prev=lastReceipt;
  if(!prev||prev.started!==G.started||prev.day!==G.day||prev.week!==G.week||prev.wars!==G.wars){
    const cards=[];
    if(prev?.started===G.started){
      if(prev.day<G.day&&prev.wars>0){
        const note=G.news.find(s=>/^War (victory|closed) · /.test(s));
        if(note){
          const win=note.startsWith('War victory');
          cards.push(readPrize((win?5000:2000)+' coins'),readPrize((win?30:10)+' diamonds'),readPrize('2 × '+CELLS[win?3:2]));
        }
      }
      if(prev.week<G.week)cards.push(readPrize((50+20*G.tier)+' medals'));
    }
    lastReceipt={started:G.started,day:G.day,week:G.week,wars:G.wars};
    if(cards.length)queuedReceipts.push(cards);
    try{localStorage.setItem(receiptKey,JSON.stringify(lastReceipt))}catch{}
  }
  if(queuedReceipts.length&&!modal.firstChild&&app.classList.contains('home')){
    showPrizes('League rewards',queuedReceipts.shift(),{kicker:'Arena & Clan Wars'});
  }
}
window.addEventListener('pagehide',checkSettlements);


