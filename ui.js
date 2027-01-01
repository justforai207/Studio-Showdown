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
  modal.innerHTML=`<div class="veil"><article class="dialog"><div class="row"><h2>${title}</h2>${closable?btn(icon('close'),'close','round'):''}</div><div class="dialogbody scroll">${body}</div></article></div>`;
}
function closePopup(){modal.innerHTML=''}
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
  const cache=document.querySelector('#cacheState');
  if(cache)cache.textContent=navigator.serviceWorker?.controller||document.body.dataset.offline==='ready'?'Offline ready':location.protocol==='file:'?'File preview · use Pages for offline install':document.body.dataset.offline==='failed'?'Cache unavailable':'Installing offline files…';
}
function clock(weekly=false){return `<span class="timer" data-until="${(weekly?G.week*7+4:G.day+1)*86400000}"></span>`}
function home(){
  const stops=[['Campaign','map',12,47],['Arena','arena',21,74],['Crates & Shop','shop:0',36,50],['Supply Docks','docks',51,78,8],['Studio Tower','tower',63,43,20],['Boss Raids','raid',77,71],['Clan Hub','clan',89,44]];
  return `<div class="city"><div class="panorama">${stops.map(([label,to,x,y,level])=>`<button data-do="${to}" style="left:${x}%;top:${y}%" class="landmark ${to==='map'?'mainPin':''}"><span>${label}${level>G.level?' '+icon('lock'):''}${to==='shop:0'&&G.free?'<b class="ping">!</b>':''}</span>${level>G.level?'<small>LV '+level+'</small>':''}</button>`).join('')}</div></div>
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
