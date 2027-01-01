'use strict';
const SAVE_KEY='studio-showdown-v1:'+location.pathname.replace(/index\.html$/,'');
const utcDay=()=>Math.floor(Date.now()/86400000);
const weekOf=d=>Math.floor((d+3)/7);
const staminaCap=g=>90+2*g.level;
function blank(){
  const {stages}=worldLimits();
  const seed=Math.floor(Math.random()*1e8),day=utcDay(),now=Date.now();
  return {version:1,name:'Director',level:1,xp:0,coins:6000,gems:300,stamina:92,tokens:40,
    heroes:CAST.map(c=>blankHero(c.id)),party:STARTERS.slice(),defense:STARTERS.slice(),
    cells:[12,3,1,0,0],parts:Array(24).fill(0),normal:Array(stages).fill(0),elite:Array(stages).fill(0),
    seed,people:population(seed),ai:{version:AI_PACING},started:now,tick:0,clock:now,day,week:weekOf(day),
    tier:0,rating:990,medals:0,logs:[],clan:-1,warPts:0,wars:0,fights:0,raids:0,docks:[0,0,0],
    attempts:Array(stages).fill(0),floor:0,free:true,donated:false,daily:{},weekly:{},messages:[],
    speed:1,auto:true,sound:true,played:0,seen:[],news:[],clanSwitch:-1};
}
function valid(s){
  const cap=worldLimits();
  const int=(x,max=Number.MAX_SAFE_INTEGER,min=0)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
  const validList=(a,n,max)=>Array.isArray(a)&&a.length===n&&a.every(v=>int(v,max));
  if(s?.version!==1||typeof s.name!=='string'||s.name.length>16)return false;
  if(!['coins','gems','medals','stamina','xp','tokens','day','week','played','clock','started','tick','rating','seed','warPts','clanSwitch']
      .every(k=>int(s[k],Number.MAX_SAFE_INTEGER,k==='clanSwitch'?-1:0)))return false;
  if(!int(s.level,cap.profile,1)||!int(s.clan,149,-1)||!int(s.tier,5)||!int(s.floor,60)||!int(s.speed,2,1)||
     !int(s.fights,5)||!int(s.wars,3)||!int(s.raids,3))return false;
  if(!validList(s.cells,5)||!validList(s.parts,24)||!validList(s.docks,3,3)||
      !Array.isArray(s.normal)||s.normal.length<Math.min(105,cap.stages)||s.normal.length>cap.stages||
      ![s.normal,s.elite,s.attempts].every(a=>validList(a,s.normal.length,3)))return false;
  if(!Array.isArray(s.heroes)||s.heroes.length!==60||!s.heroes.every((h,i)=>h?.id===i&&
    int(h.level,cap.hero,1)&&int(h.xp)&&int(h.shards)&&int(h.stars,5)&&int(h.rank,cap.rank)&&int(h.bits,63)&&
    validList(h.skills,4,h.level)&&h.skills[3]===0))return false;
  if(![s.party,s.defense].every(p=>validList(p,5,59)&&new Set(p).size===5&&p.every(i=>s.heroes[i].stars)))return false;
  if(!Array.isArray(s.people)||s.people.length!==AI_COUNT||!s.people.every((p,i)=>
    validList(p,4)&&p[0]===i&&p[1]<=2&&int(p[2],cap.profile,1)))return false;
  if(![s.daily,s.weekly].every(b=>b&&typeof b==='object'&&Object.values(b).every(x=>x===true||int(x))))return false;
  return [s.messages,s.news].every(a=>Array.isArray(a)&&a.every(x=>typeof x==='string'))&&
    Array.isArray(s.logs)&&s.logs.every(x=>int(x.id,2999)&&int(x.time)&&int(x.delta,9,-7));
}
// Expand only the missing tail on future chapter releases. Do this after
// validation, for both normal loading and JSON imports, before daily resets.
function prepareWorld(g,now){
  const {stages}=worldLimits();
  for(const grid of [g.normal,g.elite,g.attempts]){
    while(grid.length<stages)grid.push(0);
  }
  // Legacy V1 saves do not have the pacing marker. Rebuild their existing
  // AI tuples once, then persist the marker with the regular tick/save.
  if(g.ai?.version!==AI_PACING)syncRivals(g,now);
  return g;
}
function loadGame(){
  let s;
  try{s=JSON.parse(localStorage.getItem(SAVE_KEY))}catch{}
  if(valid(s))return prepareWorld(s,Date.now());
  return blank();
}
let G=loadGame(),storageOK=true;
function save(){
  try{localStorage.setItem(SAVE_KEY,JSON.stringify(G));storageOK=true}
  catch{storageOK=false}
  document.body.classList.toggle('saveError',!storageOK);
}
function tick(g=G,now=Date.now()){
  const day=Math.floor(now/86400000),week=weekOf(day);
  simulate(g,now);
  if(g.day<day){
    if(g.clan>=0&&g.wars>0){
      const w=warScore(g),win=w.ours>w.theirs;
      g.cells[win?3:2]+=2;g.coins+=win?5000:2000;g.gems+=win?30:10;
      g.news.unshift('War '+(win?'victory · 5,000 coins, 30 diamonds, 2 Studio Cores':'closed · 2,000 coins, 10 diamonds, 2 Arc Capacitors'));
    }
    Object.assign(g,{day,wars:0,warPts:0,fights:0,raids:0,docks:[0,0,0],attempts:Array(g.normal.length).fill(0),free:true,donated:false,daily:{}});
  }
  if(g.week<week){
    const rank=ladder(g).rank;
    if(rank<=500&&g.tier<5){g.tier++;g.news.unshift('Arena promotion · '+leagues[g.tier])}
    g.medals+=50+g.tier*20;g.weekly={};g.week=week;
  }
  const units=Math.floor((now-g.clock)/240000);
  if(units>0){g.clock+=units*240000;if(g.stamina<staminaCap(g))g.stamina=Math.min(staminaCap(g),g.stamina+units)}
  g.news=g.news.slice(0,5);
}
function starUp(h){
  if(h.stars>=5||h.shards<STARS[h.stars])return false;
  h.shards-=STARS[h.stars];h.stars++;return true;
}
function feed(h,i){
  if(!h.stars||h.level>=worldLimits().hero||G.cells[i]<=0||G.coins<CELL_COST[i])return false;
  G.cells[i]--;G.coins-=CELL_COST[i];addHeroXP(h,CELL_XP[i]);track(G,'train');return true;
}
function equip(h,s){
  const plan=recipe(h.rank,s);
  if(!h.stars||h.bits&(1<<s)||plan.some(([i,q])=>G.parts[i]<q))return false;
  plan.forEach(([i,q])=>G.parts[i]-=q);h.bits|=1<<s;track(G,'items');return true;
}
function promote(h){
  if(h.bits!==63||h.rank>=worldLimits().rank||!h.stars)return false;
  h.rank++;h.bits=0;return true;
}
function levelMove(h,i){
  const l=h.skills[i];
  if(i>2||!h.stars||!l||!G.tokens||G.coins<l*40||l>=h.level||(i===1&&!h.rank))return false;
  h.skills[i]++;G.tokens--;G.coins-=l*40;return true;
}
function backup(){
  const url=URL.createObjectURL(new Blob([JSON.stringify(G)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='Studio-Showdown-'+G.day+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
function restore(){
  const el=document.createElement('input');el.type='file';el.accept='.json,application/json';
  el.onchange=async()=>{
    try{
      const s=JSON.parse(await el.files[0].text());
      if(!valid(s))throw Error();
      if(confirm('Replace this profile with the selected save?')){
        const previous=G;G=prepareWorld(s,Date.now());tick();save();
        if(storageOK)location.reload();
        else{G=previous;toast('Import could not be saved')}
      }
    }catch{toast('This file is not a V1 save')}
  };
  el.click();
}
tick();save();
function refreshWorld(){
  tick();save();refreshClocks();
  if(typeof refreshStandings==='function')refreshStandings();
}
window.addEventListener('pagehide',save);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){save();if(typeof pauseGame==='function')pauseGame()}
  else refreshWorld();
});
setInterval(refreshWorld,30000);
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){
  navigator.serviceWorker.register('./service-worker.js').then(()=>navigator.serviceWorker.ready).then(()=>{document.body.dataset.offline='ready';refreshClocks()}).catch(()=>document.body.dataset.offline='failed');
}

